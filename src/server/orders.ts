import "server-only"
import type { MediaKind, OrderStatus, Prisma } from "@prisma/client"
import { z } from "zod"
import {
  FIELD_STATUSES,
  canRoleTransition,
  getTransition,
  isTerminal,
  permissionFor,
  type OrderRole,
} from "@/lib/order-machine"
import { settlement } from "@/lib/settlement"
import { orderNumber } from "@/lib/utils"
import { prisma } from "@/lib/prisma"
import { can } from "@/lib/rbac"
import { fail, type Result } from "@/lib/types"
import { autoAssign, publishPool, releaseMaster } from "@/server/assignment"
import { writeAudit, type Db } from "@/server/audit"
import { currentUser } from "@/server/guard"
import { broadcastOrder, notifyMany } from "@/server/notify"
import { getSettings } from "@/server/settings"

async function actor() {
  const user = await currentUser()
  if (!user) return fail("Нужно войти")
  return user
}

async function syncPresence(db: Db, masterId: string | null) {
  if (!masterId) return
  const profile = await db.masterProfile.findUnique({ where: { userId: masterId } })
  if (!profile || profile.onlineStatus === "OFFLINE") return
  const active = await db.order.count({ where: { masterId, status: { in: FIELD_STATUSES } } })
  const onlineStatus = active > 0 ? "BUSY" : "ONLINE"
  if (profile.onlineStatus !== onlineStatus) {
    await db.masterProfile.update({ where: { userId: masterId }, data: { onlineStatus } })
  }
}

async function recomputeRating(db: Db, masterId: string) {
  const aggregate = await db.review.aggregate({
    where: { masterId, status: "PUBLISHED" },
    _avg: { rating: true },
    _count: true,
  })
  await db.masterProfile.update({
    where: { userId: masterId },
    data: { rating: aggregate._avg.rating ?? 5, reviewCount: aggregate._count },
  })
}

const createSchema = z
  .object({
    categoryId: z.string().min(1, "Выберите категорию"),
    faultTypeId: z.string().optional(),
    description: z.string().trim().min(10, "Опишите проблему хотя бы в 10 символах"),
    urgency: z.enum(["NORMAL", "URGENT", "EMERGENCY"]),
    budget: z.number().int().positive().optional(),
    desiredAt: z.string().optional(),
    addressId: z.string().optional(),
    address: z
      .object({
        label: z.string().trim().min(1),
        city: z.string().trim().min(2),
        street: z.string().trim().min(3, "Укажите улицу и дом"),
        lat: z.number().gte(-90).lte(90),
        lng: z.number().gte(-180).lte(180),
        save: z.boolean(),
      })
      .optional(),
    mediaUrls: z.array(z.string()).max(6),
  })
  .refine((value) => value.addressId || value.address, { message: "Укажите адрес" })

export async function createOrder(input: z.infer<typeof createSchema>): Promise<Result<{ id: string }>> {
  const user = await actor()
  if (!("id" in user)) return user
  if (user.role !== "CLIENT" || !(await can(user.role, "orders.create"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  const parsed = createSchema.safeParse(input)
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Проверьте поля", { code: "VALIDATION" })
  const data = parsed.data
  const category = await prisma.serviceCategory.findUnique({ where: { id: data.categoryId } })
  if (!category || !category.active) return fail("Категория недоступна")

  let addressLine = ""
  let lat = 0
  let lng = 0
  let addressId: string | null = null
  if (data.addressId) {
    const saved = await prisma.address.findFirst({ where: { id: data.addressId, userId: user.id } })
    if (!saved) return fail("Адрес не найден")
    addressLine = `${saved.city}, ${saved.street}`
    lat = saved.lat
    lng = saved.lng
    addressId = saved.id
  } else if (data.address) {
    addressLine = `${data.address.city}, ${data.address.street}`
    lat = data.address.lat
    lng = data.address.lng
    if (data.address.save) {
      const count = await prisma.address.count({ where: { userId: user.id } })
      const created = await prisma.address.create({
        data: {
          userId: user.id,
          label: data.address.label,
          city: data.address.city,
          street: data.address.street,
          lat,
          lng,
          isDefault: count === 0,
        },
      })
      addressId = created.id
    }
  }

  const settings = await getSettings()
  const order = await prisma.$transaction(async (tx) => {
    const created = await tx.order.create({
      data: {
        clientId: user.id,
        categoryId: data.categoryId,
        faultTypeId: data.faultTypeId || null,
        addressId,
        addressLine,
        lat,
        lng,
        description: data.description,
        urgency: data.urgency,
        budget: data.budget,
        desiredAt: data.desiredAt ? new Date(data.desiredAt) : null,
        slaDeadline: new Date(Date.now() + settings.slaResponseMinutes * 60 * 1000),
        status: "NEW",
      },
    })
    await tx.orderStatusHistory.create({
      data: { orderId: created.id, toStatus: "NEW", actorId: user.id, comment: "Клиент создал заказ" },
    })
    if (data.mediaUrls.length) {
      await tx.orderMedia.createMany({
        data: data.mediaUrls.map((url) => ({ orderId: created.id, authorId: user.id, kind: "PROBLEM" as const, url })),
      })
    }
    const logists = await tx.user.findMany({
      where: { role: "LOGIST", employmentStatus: "ACTIVE", blocked: false },
      select: { id: true },
    })
    await notifyMany(tx, logists.map((item) => item.id), {
      title: `Новый заказ ${orderNumber(created.number)}`,
      body: `${category.name}: ${data.description.slice(0, 120)}`,
      href: `/logist/orders/${created.id}`,
    })
    await writeAudit(tx, {
      actorId: user.id,
      action: "ORDER_CREATED",
      entityType: "Order",
      entityId: created.id,
      summary: `Создан заказ ${orderNumber(created.number)}`,
    })
    return created
  })
  broadcastOrder(order.id, "NEW", [])
  return { ok: true, id: order.id }
}

export async function transitionOrder(input: {
  orderId: string
  to: OrderStatus
  comment?: string
  lat?: number | null
  lng?: number | null
  price?: number | null
  rating?: number | null
  review?: string | null
  partsCost?: number | null
  receiptUrl?: string | null
}): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  const order = await prisma.order.findUnique({ where: { id: input.orderId } })
  if (!order) return fail("Заказ не найден")
  const transition = getTransition(order.status, input.to)
  if (!transition || !canRoleTransition(order.status, input.to, user.role as OrderRole)) {
    return fail("Такой переход статуса запрещён")
  }
  if (!(await can(user.role, permissionFor(transition)))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  if (user.role === "MASTER" && order.masterId && order.masterId !== user.id && input.to !== "ACCEPTED") {
    return fail("Это не ваш заказ")
  }
  if (input.to === "ACCEPTED" && order.status === "ASSIGNED" && order.masterId !== user.id) {
    return fail("Заказ назначен другому мастеру")
  }
  if (transition.needsReason && (input.comment ?? "").trim().length < 3) return fail("Укажите причину")
  if (transition.needsPrice && (!input.price || input.price < 100)) return fail("Укажите стоимость от 100 ₽")
  if (transition.requiresApprovedPrice && order.priceStatus !== "APPROVED") {
    return fail("Сначала клиент должен согласовать стоимость")
  }
  if (input.to === "CLOSED" && user.role === "CLIENT" && (!input.rating || input.rating < 1 || input.rating > 5)) {
    return fail("Поставьте оценку от 1 до 5")
  }
  let partsCost = order.partsCost
  if (transition.needsCost) {
    if (user.role !== "MASTER" || order.masterId !== user.id) return fail("Себестоимость указывает мастер заказа")
    const cost = input.partsCost == null || !Number.isFinite(input.partsCost) ? null : Math.round(input.partsCost)
    if (cost == null || cost < 0) return fail("Укажите себестоимость в рублях. 0, если расходов не было")
    if (cost > (order.agreedPrice ?? 0)) return fail("Себестоимость не может быть больше согласованной стоимости")
    if (cost > 0 && !input.receiptUrl) return fail("Прикрепите чек на запчасти и расходы")
    if (input.receiptUrl && !input.receiptUrl.startsWith("/uploads/")) return fail("Некорректный файл")
    partsCost = cost
  }

  let masterId = order.masterId
  if (input.to === "ACCEPTED" && order.status === "POOL") {
    if (user.employmentStatus !== "ACTIVE") return fail("Аккаунт ещё не допущен к заказам")
    const profile = await prisma.masterProfile.findUnique({
      where: { userId: user.id },
      include: { specializations: true },
    })
    if (!profile || profile.onlineStatus === "OFFLINE") return fail("Включите статус «Онлайн», чтобы взять заказ")
    if (!profile.specializations.some((item) => item.categoryId === order.categoryId)) {
      return fail("Заказ не входит в вашу специализацию")
    }
    const load = await prisma.order.count({ where: { masterId: user.id, status: { in: FIELD_STATUSES.concat(["ASSIGNED", "DISPUTED"]) } } })
    if (load >= profile.maxActiveOrders) return fail("Достигнут предел одновременных заказов")
    masterId = user.id
  }

  const settings = await getSettings()
  const gross = input.to === "DIAGNOSIS_DONE" ? Math.round(input.price ?? 0) : (order.agreedPrice ?? 0)
  const notified = await prisma.$transaction(async (tx) => {
    const patch: Prisma.OrderUpdateInput = { status: input.to }
    if (input.to === "PROCESSING" && (user.role === "LOGIST" || user.role === "ADMIN")) patch.logist = { connect: { id: user.id } }
    if (input.to === "ACCEPTED") {
      patch.master = { connect: { id: masterId ?? user.id } }
      patch.acceptedAt = new Date()
      const accepted = await tx.orderAssignment.updateMany({
        where: { orderId: order.id, state: "PENDING" },
        data: { state: "ACCEPTED", respondedAt: new Date(), masterId: user.id },
      })
      if (accepted.count === 0) {
        await tx.orderAssignment.create({
          data: { orderId: order.id, masterId: user.id, mode: "POOL", state: "ACCEPTED", respondedAt: new Date() },
        })
      }
    }
    if (input.to === "DIAGNOSIS_DONE") {
      patch.agreedPrice = gross
      patch.priceStatus = "PROPOSED"
    }
    if (input.to === "COMPLETED") {
      patch.completedAt = new Date()
      patch.partsCost = partsCost
      if (input.receiptUrl) {
        await tx.orderMedia.create({
          data: { orderId: order.id, authorId: user.id, kind: "RECEIPT", url: input.receiptUrl },
        })
      }
    }
    if (input.to === "CANCELLED") patch.cancelReason = input.comment?.trim()
    if (input.to === "CLOSED") {
      const money = settlement(gross, partsCost, settings.commissionPercent)
      patch.closedAt = new Date()
      patch.completedAt = order.completedAt ?? new Date()
      patch.commission = money.commission
      patch.masterPayout = money.pay
      if (order.masterId && gross > 0) {
        await tx.payout.upsert({
          where: { orderId: order.id },
          update: { gross, commission: money.commission, net: money.pay },
          create: { orderId: order.id, masterId: order.masterId, gross, commission: money.commission, net: money.pay },
        })
      }
      if (user.role === "CLIENT" && order.masterId && input.rating) {
        await tx.review.create({
          data: {
            orderId: order.id,
            authorId: user.id,
            masterId: order.masterId,
            rating: input.rating,
            text: input.review?.trim() || null,
            status: "PENDING",
          },
        })
      }
    }
    await tx.order.update({ where: { id: order.id }, data: patch })
    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: input.to,
        actorId: user.id,
        comment: transition.needsCost
          ? [input.comment?.trim(), `Себестоимость ${partsCost} ₽`].filter(Boolean).join(". ")
          : input.comment?.trim() || transition.label,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
      },
    })
    if (input.lat != null && input.lng != null && user.role === "MASTER") {
      await tx.masterProfile.update({
        where: { userId: user.id },
        data: { lat: input.lat, lng: input.lng, locationAt: new Date() },
      })
    }
    await syncPresence(tx, masterId)
    if (order.masterId && order.masterId !== masterId) await syncPresence(tx, order.masterId)
    await writeAudit(tx, {
      actorId: user.id,
      action: "ORDER_STATUS_CHANGED",
      entityType: "Order",
      entityId: order.id,
      summary: `${orderNumber(order.number)}: ${order.status} → ${input.to}`,
      critical: input.to === "CANCELLED" || input.to === "CLOSED",
    })
    const masters = input.to === "POOL"
      ? (
          await tx.user.findMany({
            where: {
              role: "MASTER",
              employmentStatus: "ACTIVE",
              masterProfile: { specializations: { some: { categoryId: order.categoryId } } },
            },
            select: { id: true },
          })
        ).map((item) => item.id)
      : []
    return notifyMany(tx, [order.clientId, masterId, order.logistId, ...masters], {
      title: `${orderNumber(order.number)}: ${transition.label}`,
      body: input.comment?.trim() || order.description.slice(0, 140),
      href: `/client/orders/${order.id}`,
    })
  })
  broadcastOrder(order.id, input.to, notified)
  return { ok: true }
}

export async function declineOrder(orderId: string, comment: string): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  const order = await prisma.order.findUnique({ where: { id: orderId } })
  if (!order || order.masterId !== user.id || order.status !== "ASSIGNED") return fail("Нельзя отказаться от этого заказа")
  const assignment = await prisma.orderAssignment.findFirst({
    where: { orderId, masterId: user.id, state: "PENDING" },
    orderBy: { createdAt: "desc" },
  })
  const notified = await prisma.$transaction(async (tx) => {
    if (assignment) {
      await tx.orderAssignment.update({
        where: { id: assignment.id },
        data: { state: "DECLINED", respondedAt: new Date(), comment: comment.trim() || "Отказ мастера" },
      })
    }
    await tx.order.update({ where: { id: orderId }, data: { status: "PROCESSING", masterId: null } })
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: "ASSIGNED",
        toStatus: "PROCESSING",
        actorId: user.id,
        comment: comment.trim() || "Мастер отказался",
      },
    })
    return notifyMany(tx, [order.clientId, order.logistId], {
      title: `${orderNumber(order.number)}: мастер отказался`,
      body: comment.trim() || "Нужно назначить другого",
      href: `/logist/orders/${orderId}`,
    })
  })
  if (assignment?.mode === "AUTO") {
    const next = await autoAssign(orderId, order.logistId)
    if (next.ok) broadcastOrder(orderId, next.status, [...notified, ...next.notified])
    else broadcastOrder(orderId, "PROCESSING", notified)
  } else {
    broadcastOrder(orderId, "PROCESSING", notified)
  }
  return { ok: true }
}

export async function approvePrice(orderId: string): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  const order = await prisma.order.findUnique({ where: { id: orderId } })
  if (!order || order.clientId !== user.id) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  if (order.status !== "DIAGNOSIS_DONE" || order.priceStatus !== "PROPOSED" || !order.agreedPrice) {
    return fail("Сейчас нечего согласовывать")
  }
  const notified = await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: orderId }, data: { priceStatus: "APPROVED" } })
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: order.status,
        toStatus: order.status,
        actorId: user.id,
        comment: `Клиент согласовал стоимость ${order.agreedPrice} ₽`,
      },
    })
    return notifyMany(tx, [order.masterId, order.logistId], {
      title: `${orderNumber(order.number)}: стоимость согласована`,
      body: `${order.agreedPrice} ₽`,
      href: `/master/orders/${orderId}`,
    })
  })
  broadcastOrder(orderId, order.status, notified)
  return { ok: true }
}

export async function rejectPrice(orderId: string, comment: string): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  const order = await prisma.order.findUnique({ where: { id: orderId } })
  if (!order || order.clientId !== user.id) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  if (comment.trim().length < 3) return fail("Напишите, почему стоимость не подходит")
  const notified = await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: orderId }, data: { priceStatus: "REJECTED" } })
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: order.status,
        toStatus: order.status,
        actorId: user.id,
        comment: `Стоимость отклонена: ${comment.trim()}`,
      },
    })
    return notifyMany(tx, [order.masterId, order.logistId], {
      title: `${orderNumber(order.number)}: стоимость отклонена`,
      body: comment.trim(),
      href: `/master/orders/${orderId}`,
    })
  })
  broadcastOrder(orderId, order.status, notified)
  return { ok: true }
}

export async function proposePrice(orderId: string, price: number): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  const order = await prisma.order.findUnique({ where: { id: orderId } })
  if (!order || order.masterId !== user.id || order.status !== "DIAGNOSIS_DONE") return fail("Сейчас нельзя менять стоимость")
  if (price < 100) return fail("Укажите стоимость от 100 ₽")
  const notified = await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: orderId }, data: { agreedPrice: Math.round(price), priceStatus: "PROPOSED" } })
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: order.status,
        toStatus: order.status,
        actorId: user.id,
        comment: `Новая стоимость: ${Math.round(price)} ₽`,
      },
    })
    return notifyMany(tx, [order.clientId], {
      title: `${orderNumber(order.number)}: новая стоимость`,
      body: `${Math.round(price)} ₽`,
      href: `/client/orders/${orderId}`,
    })
  })
  broadcastOrder(orderId, order.status, notified)
  return { ok: true }
}

export async function forceStatus(input: { orderId: string; to: OrderStatus; comment: string }): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  if (!(await can(user.role, "orders.intervene"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  if (input.comment.trim().length < 5) return fail("Комментарий к вмешательству обязателен")
  if (isTerminal(input.to) && input.to !== "CANCELLED" && input.to !== "CLOSED") return fail("Некорректный статус")
  const order = await prisma.order.findUnique({ where: { id: input.orderId } })
  if (!order) return fail("Заказ не найден")
  const notified = await prisma.$transaction(async (tx) => {
    const clearMaster = input.to === "NEW" || input.to === "PROCESSING" || input.to === "POOL"
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: input.to,
        masterId: clearMaster ? null : order.masterId,
        cancelReason: input.to === "CANCELLED" ? input.comment.trim() : order.cancelReason,
        closedAt: input.to === "CLOSED" ? new Date() : order.closedAt,
      },
    })
    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: input.to,
        actorId: user.id,
        comment: `Вмешательство: ${input.comment.trim()}`,
      },
    })
    await writeAudit(tx, {
      actorId: user.id,
      action: "ORDER_INTERVENE",
      entityType: "Order",
      entityId: order.id,
      summary: `Принудительно ${orderNumber(order.number)}: ${order.status} → ${input.to}`,
      payload: { comment: input.comment.trim() },
      critical: true,
    })
    await syncPresence(tx, order.masterId)
    return notifyMany(tx, [order.clientId, order.masterId, order.logistId], {
      title: `${orderNumber(order.number)} изменён администратором`,
      body: input.comment.trim(),
      href: `/admin/orders/${order.id}`,
    })
  })
  broadcastOrder(order.id, input.to, notified)
  return { ok: true }
}

export async function sendMessage(orderId: string, body: string): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  if (!(await can(user.role, "chat.use"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  const text = body.trim()
  if (text.length < 1 || text.length > 2000) return fail("Сообщение должно быть от 1 до 2000 символов")
  const order = await prisma.order.findUnique({ where: { id: orderId } })
  if (!order) return fail("Заказ не найден")
  const allowed =
    user.role === "ADMIN" ||
    user.role === "LOGIST" ||
    (user.role === "CLIENT" && order.clientId === user.id) ||
    (user.role === "MASTER" && order.masterId === user.id)
  if (!allowed) return fail("Чат доступен участникам заказа")
  await prisma.message.create({ data: { orderId, senderId: user.id, body: text } })
  const ids = await prisma.$transaction((tx) =>
    notifyMany(tx, [order.clientId, order.masterId, order.logistId].filter((id) => id !== user.id), {
      title: `Сообщение по ${orderNumber(order.number)}`,
      body: text.slice(0, 140),
      href: `/client/orders/${orderId}`,
    }),
  )
  const { publish } = await import("@/lib/realtime")
  publish(`order:${orderId}`, { type: "message", orderId })
  broadcastOrder(orderId, order.status, ids)
  return { ok: true }
}

export async function addMedia(orderId: string, url: string, kind: MediaKind): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  const order = await prisma.order.findUnique({ where: { id: orderId } })
  if (!order) return fail("Заказ не найден")
  const masterMedia = user.role === "MASTER" && order.masterId === user.id && (kind === "BEFORE" || kind === "AFTER")
  const clientMedia = user.role === "CLIENT" && order.clientId === user.id && kind === "PROBLEM"
  if (!masterMedia && !clientMedia) return fail("Нельзя приложить этот файл")
  if (!url.startsWith("/uploads/")) return fail("Некорректный файл")
  await prisma.orderMedia.create({ data: { orderId, authorId: user.id, kind, url } })
  broadcastOrder(orderId, order.status, [])
  return { ok: true }
}

export async function runAutoAssign(orderId: string): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  if (!(await can(user.role, "orders.assign"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  const order = await prisma.order.findUnique({ where: { id: orderId } })
  if (!order || isTerminal(order.status)) return fail("Заказ уже закрыт")
  const result = await autoAssign(orderId, user.id)
  if (!result.ok) return result
  broadcastOrder(orderId, result.status, result.notified)
  return { ok: true }
}

export async function runManualAssign(orderId: string, masterId: string): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  if (!(await can(user.role, "orders.assign"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  const { manualAssign } = await import("@/server/assignment")
  const result = await manualAssign(orderId, masterId, user.id)
  if (!result.ok) return result
  broadcastOrder(orderId, result.status, result.notified)
  return { ok: true }
}

export async function runPublishPool(orderId: string): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  if (!(await can(user.role, "orders.assign"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  const result = await publishPool(orderId, user.id)
  if (!result.ok) return result
  broadcastOrder(orderId, result.status, result.notified)
  return { ok: true }
}

export async function runRelease(orderId: string, comment: string): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  if (!(await can(user.role, "orders.reassign"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  if (comment.trim().length < 3) return fail("Опишите причину переназначения")
  const result = await releaseMaster(orderId, user.id, comment.trim())
  if (!result.ok) return result
  broadcastOrder(orderId, result.status, result.notified)
  return { ok: true }
}
