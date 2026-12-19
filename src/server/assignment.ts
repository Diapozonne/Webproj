import "server-only"
import type { OrderStatus, Prisma } from "@prisma/client"
import { haversineKm } from "@/lib/geo"
import { orderNumber } from "@/lib/utils"
import { prisma } from "@/lib/prisma"
import type { CandidateView } from "@/lib/types"
import { writeAudit, type Db } from "@/server/audit"
import { notifyMany } from "@/server/notify"
import { getSettings } from "@/server/settings"

const LOAD_STATUSES: OrderStatus[] = [
  "ASSIGNED",
  "ACCEPTED",
  "ON_THE_WAY",
  "ARRIVED",
  "DIAGNOSING",
  "DIAGNOSIS_DONE",
  "AWAITING_PARTS",
  "IN_PROGRESS",
  "COMPLETED",
  "HANDED_OVER",
  "DISPUTED",
]

type OrderPoint = { id: string; lat: number; lng: number; categoryId: string; status: OrderStatus; masterId: string | null; number: number }

export async function rankCandidates(order: OrderPoint): Promise<CandidateView[]> {
  const masters = await prisma.user.findMany({
    where: { role: "MASTER", blocked: false },
    include: {
      masterProfile: { include: { zone: true, specializations: true } },
    },
  })
  const loads = await prisma.order.groupBy({
    by: ["masterId"],
    where: { masterId: { not: null }, status: { in: LOAD_STATUSES } },
    _count: { _all: true },
  })
  const loadOf = new Map(loads.map((row) => [row.masterId, row._count._all]))

  const ranked = masters.flatMap((master) => {
    const profile = master.masterProfile
    if (!profile) return []
    const origin =
      profile.lat != null && profile.lng != null
        ? { lat: profile.lat, lng: profile.lng }
        : profile.zone
          ? { lat: profile.zone.lat, lng: profile.zone.lng }
          : null
    const distanceKm = origin ? haversineKm(origin, order) : null
    const load = loadOf.get(master.id) ?? 0
    const reasons: string[] = []
    if (master.employmentStatus !== "ACTIVE") reasons.push("не активен")
    if (profile.onlineStatus !== "ONLINE") reasons.push(profile.onlineStatus === "BUSY" ? "занят" : "оффлайн")
    if (!profile.specializations.some((item) => item.categoryId === order.categoryId)) reasons.push("другая специализация")
    if (profile.zone) {
      const zoneDistance = haversineKm({ lat: profile.zone.lat, lng: profile.zone.lng }, order)
      if (zoneDistance > profile.zone.radiusKm) reasons.push("вне зоны")
    } else {
      reasons.push("нет зоны")
    }
    if (distanceKm == null || distanceKm > profile.serviceRadiusKm) reasons.push("дальше радиуса")
    if (load >= profile.maxActiveOrders) reasons.push("высокая загрузка")
    return [
      {
        id: master.id,
        name: master.name,
        level: profile.level,
        rating: profile.rating,
        distanceKm,
        load,
        maxLoad: profile.maxActiveOrders,
        onlineStatus: profile.onlineStatus,
        zoneName: profile.zone?.name ?? null,
        eligible: reasons.length === 0,
        reasons,
      },
    ]
  })

  ranked.sort((a, b) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1
    const left = a.distanceKm ?? 10_000
    const right = b.distanceKm ?? 10_000
    if (left !== right) return left - right
    if (a.rating !== b.rating) return b.rating - a.rating
    return a.load - b.load
  })
  return ranked
}

async function history(
  db: Db,
  input: { orderId: string; from: OrderStatus | null; to: OrderStatus; actorId?: string | null; comment?: string | null },
) {
  await db.orderStatusHistory.create({
    data: {
      orderId: input.orderId,
      fromStatus: input.from,
      toStatus: input.to,
      actorId: input.actorId ?? null,
      comment: input.comment ?? null,
    },
  })
}

async function clearPending(db: Db, orderId: string, state: "REASSIGNED" | "TIMEOUT" | "DECLINED") {
  await db.orderAssignment.updateMany({
    where: { orderId, state: "PENDING" },
    data: { state, respondedAt: new Date() },
  })
}

export async function autoAssign(orderId: string, actorId: string | null) {
  const order = await prisma.order.findUnique({ where: { id: orderId } })
  if (!order) return { ok: false as const, error: "Заказ не найден" }
  const settings = await getSettings()
  const tried = await prisma.orderAssignment.findMany({
    where: { orderId, state: { in: ["DECLINED", "TIMEOUT"] } },
    select: { masterId: true },
  })
  const skip = new Set(tried.map((row) => row.masterId).filter((id): id is string => Boolean(id)))
  const candidates = (await rankCandidates(order)).filter((item) => item.eligible && !skip.has(item.id))
  const next = settings.autoAssignEnabled ? candidates[0] : undefined

  if (!next) {
    const notified = await prisma.$transaction(async (tx) => {
      await clearPending(tx, orderId, "REASSIGNED")
      await tx.order.update({
        where: { id: orderId },
        data: { status: "POOL", masterId: null, assignedAt: order.assignedAt ?? new Date(), logistId: actorId ?? order.logistId },
      })
      await tx.orderAssignment.create({
        data: { orderId, logistId: actorId, mode: "POOL", state: "PENDING", comment: "Нет доступного мастера" },
      })
      await history(tx, {
        orderId,
        from: order.status,
        to: "POOL",
        actorId,
        comment: "Автоподбор не нашёл мастера, заказ опубликован в пул",
      })
      const logists = await tx.user.findMany({
        where: { role: "LOGIST", employmentStatus: "ACTIVE", blocked: false },
        select: { id: true },
      })
      const ids = await notifyMany(tx, [order.clientId, ...logists.map((item) => item.id)], {
        title: `Заказ ${orderNumber(order.number)} в пуле`,
        body: "Свободные мастера могут забрать его сами.",
        href: `/logist/orders/${orderId}`,
      })
      return ids
    })
    return { ok: true as const, status: "POOL" as const, notified }
  }

  const expiresAt = new Date(Date.now() + settings.assignmentTimeoutMinutes * 60 * 1000)
  const notified = await prisma.$transaction(async (tx) => {
    await clearPending(tx, orderId, "REASSIGNED")
    await tx.order.update({
      where: { id: orderId },
      data: {
        status: "ASSIGNED",
        masterId: next.id,
        logistId: actorId ?? order.logistId,
        assignedAt: new Date(),
      },
    })
    await tx.orderAssignment.create({
      data: {
        orderId,
        masterId: next.id,
        logistId: actorId,
        mode: "AUTO",
        state: "PENDING",
        distanceKm: next.distanceKm,
        expiresAt,
        comment: "Ближайший доступный мастер",
      },
    })
    await history(tx, {
      orderId,
      from: order.status,
      to: "ASSIGNED",
      actorId,
      comment: `Автоподбор: ${next.name}, ${next.distanceKm?.toFixed(1) ?? "?"} км`,
    })
    await writeAudit(tx, {
      actorId,
      action: "ORDER_ASSIGNED",
      entityType: "Order",
      entityId: orderId,
      summary: `Автоназначение заказа ${orderNumber(order.number)} на ${next.name}`,
    })
    return notifyMany(tx, [order.clientId, next.id], {
      title: `Заказ ${orderNumber(order.number)} назначен`,
      body: `${next.name} должен принять его за ${settings.assignmentTimeoutMinutes} мин.`,
      href: `/master/orders/${orderId}`,
    })
  })
  return { ok: true as const, status: "ASSIGNED" as const, masterId: next.id, notified }
}

export async function manualAssign(orderId: string, masterId: string, actorId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } })
  const master = await prisma.user.findUnique({ where: { id: masterId }, include: { masterProfile: true } })
  if (!order || !master || master.role !== "MASTER") return { ok: false as const, error: "Мастер не найден" }
  const settings = await getSettings()
  const candidates = await rankCandidates(order)
  const candidate = candidates.find((item) => item.id === masterId)
  const expiresAt = new Date(Date.now() + settings.assignmentTimeoutMinutes * 60 * 1000)
  const notified = await prisma.$transaction(async (tx) => {
    await clearPending(tx, orderId, "REASSIGNED")
    await tx.order.update({
      where: { id: orderId },
      data: { status: "ASSIGNED", masterId, logistId: actorId, assignedAt: new Date() },
    })
    await tx.orderAssignment.create({
      data: {
        orderId,
        masterId,
        logistId: actorId,
        mode: "MANUAL",
        state: "PENDING",
        distanceKm: candidate?.distanceKm,
        expiresAt,
        comment: candidate?.eligible ? "Ручное назначение" : "Ручное назначение вне автофильтров",
      },
    })
    await history(tx, {
      orderId,
      from: order.status,
      to: "ASSIGNED",
      actorId,
      comment: `Назначен ${master.name}`,
    })
    await writeAudit(tx, {
      actorId,
      action: "ORDER_ASSIGNED",
      entityType: "Order",
      entityId: orderId,
      summary: `Ручное назначение заказа ${orderNumber(order.number)} на ${master.name}`,
    })
    return notifyMany(tx, [order.clientId, masterId], {
      title: `Вам назначен заказ ${orderNumber(order.number)}`,
      body: order.description.slice(0, 140),
      href: `/master/orders/${orderId}`,
    })
  })
  return { ok: true as const, status: "ASSIGNED" as const, notified }
}

export async function publishPool(orderId: string, actorId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } })
  if (!order) return { ok: false as const, error: "Заказ не найден" }
  const masters = await prisma.user.findMany({
    where: {
      role: "MASTER",
      employmentStatus: "ACTIVE",
      blocked: false,
      masterProfile: { onlineStatus: "ONLINE", specializations: { some: { categoryId: order.categoryId } } },
    },
    select: { id: true },
  })
  const notified = await prisma.$transaction(async (tx) => {
    await clearPending(tx, orderId, "REASSIGNED")
    await tx.order.update({
      where: { id: orderId },
      data: { status: "POOL", masterId: null, logistId: actorId, assignedAt: order.assignedAt ?? new Date() },
    })
    await tx.orderAssignment.create({
      data: { orderId, logistId: actorId, mode: "POOL", state: "PENDING" },
    })
    await history(tx, { orderId, from: order.status, to: "POOL", actorId, comment: "Опубликован в свободный пул" })
    return notifyMany(tx, [order.clientId, ...masters.map((item) => item.id)], {
      title: `Заказ ${orderNumber(order.number)} в пуле`,
      body: "Кто первый примет — тот и исполнитель.",
      href: `/master/orders/${orderId}`,
    })
  })
  return { ok: true as const, status: "POOL" as const, notified }
}

export async function releaseMaster(orderId: string, actorId: string, comment: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } })
  if (!order) return { ok: false as const, error: "Заказ не найден" }
  const previousMaster = order.masterId
  const notified = await prisma.$transaction(async (tx) => {
    await clearPending(tx, orderId, "REASSIGNED")
    if (previousMaster) {
      await tx.orderAssignment.updateMany({
        where: { orderId, masterId: previousMaster, state: "ACCEPTED" },
        data: { state: "REASSIGNED", respondedAt: new Date() },
      })
    }
    await tx.order.update({
      where: { id: orderId },
      data: { status: "PROCESSING", masterId: null, logistId: actorId },
    })
    await history(tx, { orderId, from: order.status, to: "PROCESSING", actorId, comment })
    await writeAudit(tx, {
      actorId,
      action: "ORDER_REASSIGNED",
      entityType: "Order",
      entityId: orderId,
      summary: `Снято назначение с заказа ${orderNumber(order.number)}`,
    })
    const logists = await tx.user.findMany({
      where: { role: "LOGIST", employmentStatus: "ACTIVE", blocked: false },
      select: { id: true },
    })
    return notifyMany(tx, [order.clientId, previousMaster, ...logists.map((item) => item.id)], {
      title: `Заказ ${orderNumber(order.number)} ждёт нового мастера`,
      body: comment,
      href: `/logist/orders/${orderId}`,
    })
  })
  return { ok: true as const, status: "PROCESSING" as const, notified }
}

export async function expireStaleAssignments() {
  const stale = await prisma.orderAssignment.findMany({
    where: { state: "PENDING", mode: { in: ["AUTO", "MANUAL"] }, expiresAt: { lt: new Date() } },
    include: { order: true },
  })
  for (const row of stale) {
    if (row.order.status !== "ASSIGNED" || row.order.masterId !== row.masterId) continue
    await prisma.orderAssignment.update({
      where: { id: row.id },
      data: { state: "TIMEOUT", respondedAt: new Date() },
    })
    await prisma.order.update({ where: { id: row.orderId }, data: { status: "PROCESSING", masterId: null } })
    await prisma.orderStatusHistory.create({
      data: {
        orderId: row.orderId,
        fromStatus: "ASSIGNED",
        toStatus: "PROCESSING",
        comment: "Мастер не принял заказ вовремя",
      },
    })
    const result = await autoAssign(row.orderId, row.logistId)
    if (result.ok) {
      const { broadcastOrder } = await import("@/server/notify")
      broadcastOrder(row.orderId, result.status, result.notified)
    }
  }
}

export type AssignmentPayload = Prisma.InputJsonValue
