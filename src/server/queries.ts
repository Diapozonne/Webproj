import "server-only"
import type { OrderStatus, Prisma, Role } from "@prisma/client"
import { TRANSITIONS, type OrderRole } from "@/lib/order-machine"
import { orderNumber } from "@/lib/utils"
import { formatMoney } from "@/lib/labels"
import { prisma } from "@/lib/prisma"
import { can } from "@/lib/rbac"
import type { OrderListItem, OrderView } from "@/lib/types"
import { rankCandidates } from "@/server/assignment"
import type { User } from "@prisma/client"

const include = {
  client: true,
  master: { include: { masterProfile: true } },
  logist: true,
  category: true,
  faultType: true,
  history: { include: { actor: true }, orderBy: { createdAt: "asc" as const } },
  messages: { include: { sender: true }, orderBy: { createdAt: "asc" as const } },
  media: { orderBy: { createdAt: "asc" as const } },
  review: true,
} satisfies Prisma.OrderInclude

type OrderRecord = Prisma.OrderGetPayload<{ include: typeof include }>

export async function canViewOrder(user: Pick<User, "id" | "role">, order: { clientId: string; masterId: string | null; status: OrderStatus; categoryId: string }) {
  if (user.role === "LOGIST" || user.role === "ADMIN" || user.role === "DIRECTOR") return can(user.role, "orders.view.all")
  if (user.role === "CLIENT") return order.clientId === user.id && (await can(user.role, "orders.view.own"))
  if (user.role === "MASTER") {
    if (order.masterId === user.id) return can(user.role, "orders.view.assigned")
    if (order.status !== "POOL") return false
    if (!(await can(user.role, "orders.view.pool"))) return false
    const profile = await prisma.masterProfile.findUnique({
      where: { userId: user.id },
      include: { specializations: true },
    })
    return Boolean(profile?.specializations.some((item) => item.categoryId === order.categoryId))
  }
  return false
}

function toList(order: {
  id: string
  number: number
  status: string
  urgency: string
  description: string
  addressLine: string
  createdAt: Date
  agreedPrice: number | null
  budget: number | null
  category: { name: string }
  client: { name: string }
  master: { name: string } | null
}, viewerRole: Role): OrderListItem {
  return {
    id: order.id,
    number: orderNumber(order.number),
    status: order.status,
    urgency: order.urgency,
    title: order.description,
    category: order.category.name,
    addressLine: order.addressLine,
    when: order.createdAt.toISOString(),
    counterpart: viewerRole === "CLIENT" ? (order.master?.name ?? "Мастер не назначен") : order.client.name,
    price: order.agreedPrice ? formatMoney(order.agreedPrice) : order.budget ? `бюджет ${formatMoney(order.budget)}` : null,
  }
}

const listInclude = { category: true, client: true, master: true } as const

export async function listForClient(userId: string) {
  const orders = await prisma.order.findMany({
    where: { clientId: userId },
    include: listInclude,
    orderBy: { createdAt: "desc" },
  })
  return orders.map((order) => toList(order, "CLIENT"))
}

export async function listForMaster(userId: string, tab: string) {
  const profile = await prisma.masterProfile.findUnique({
    where: { userId },
    include: { specializations: true },
  })
  const categories = profile?.specializations.map((item) => item.categoryId) ?? []
  const where =
    tab === "pool"
      ? { status: "POOL" as const, categoryId: { in: categories } }
      : tab === "assigned"
        ? { status: "ASSIGNED" as const, masterId: userId }
        : tab === "history"
          ? { masterId: userId, status: { in: ["CLOSED", "CANCELLED"] as OrderStatus[] } }
          : {
              masterId: userId,
              status: {
                in: ["ACCEPTED", "ON_THE_WAY", "ARRIVED", "DIAGNOSING", "DIAGNOSIS_DONE", "AWAITING_PARTS", "IN_PROGRESS", "COMPLETED", "HANDED_OVER", "DISPUTED"] as OrderStatus[],
              },
            }
  const orders = await prisma.order.findMany({ where, include: listInclude, orderBy: { updatedAt: "desc" } })
  return orders.map((order) => toList(order, "MASTER"))
}

export async function listForLogist(tab: string) {
  const where =
    tab === "new"
      ? { status: "NEW" as const }
      : tab === "processing"
        ? { status: { in: ["PROCESSING", "ASSIGNED"] as OrderStatus[] } }
        : tab === "pool"
          ? { status: "POOL" as const }
          : { status: { notIn: ["NEW", "CLOSED", "CANCELLED", "POOL"] as OrderStatus[] } }
  const orders = await prisma.order.findMany({ where, include: listInclude, orderBy: { createdAt: "asc" } })
  return orders.map((order) => toList(order, "LOGIST"))
}

export async function listAllOrders(status?: string) {
  const orders = await prisma.order.findMany({
    where: status ? { status: status as OrderStatus } : undefined,
    include: listInclude,
    orderBy: { createdAt: "desc" },
    take: 80,
  })
  return orders.map((order) => toList(order, "ADMIN"))
}

export async function getOrderView(id: string, user: User): Promise<{ order: OrderView; candidates: Awaited<ReturnType<typeof rankCandidates>> } | null> {
  const order = await prisma.order.findUnique({ where: { id }, include })
  if (!order || !(await canViewOrder(user, order))) return null
  const participant =
    user.role === "ADMIN" ||
    user.role === "LOGIST" ||
    (user.role === "CLIENT" && order.clientId === user.id) ||
    (user.role === "MASTER" && order.masterId === user.id)
  const actions = TRANSITIONS[order.status].filter((transition) => {
    if (!transition.roles.includes(user.role as OrderRole)) return false
    if (transition.to === "ACCEPTED") return false
    if (user.role === "MASTER" && order.masterId !== user.id) return false
    return true
  })
  const view: OrderView = {
    id: order.id,
    number: orderNumber(order.number),
    status: order.status,
    urgency: order.urgency,
    description: order.description,
    category: order.category.name,
    categoryId: order.categoryId,
    fault: order.faultType?.name ?? null,
    addressLine: order.addressLine,
    lat: order.lat,
    lng: order.lng,
    budget: order.budget,
    agreedPrice: order.agreedPrice,
    partsCost: order.partsCost,
    priceStatus: order.priceStatus,
    desiredAt: order.desiredAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
    slaDeadline: order.slaDeadline?.toISOString() ?? null,
    cancelReason: order.cancelReason,
    clientName: order.client.name,
    clientPhone: participant ? order.client.phone : null,
    masterId: order.masterId,
    masterName: order.master?.name ?? null,
    masterLat: order.master?.masterProfile?.lat ?? null,
    masterLng: order.master?.masterProfile?.lng ?? null,
    logistName: order.logist?.name ?? null,
    viewerRole: user.role,
    viewerIsClient: user.id === order.clientId,
    viewerIsMaster: user.id === order.masterId,
    actions,
    canAssign:
      (await can(user.role, "orders.assign")) &&
      !["NEW", "CLOSED", "CANCELLED", "COMPLETED", "HANDED_OVER"].includes(order.status),
    canForce: await can(user.role, "orders.intervene"),
    canChat: (await can(user.role, "chat.use")) && participant,
    history: order.history.map((item) => ({
      id: item.id,
      fromStatus: item.fromStatus,
      toStatus: item.toStatus,
      actorName: item.actor?.name ?? "Система",
      comment: item.comment,
      lat: item.lat,
      lng: item.lng,
      at: item.createdAt.toISOString(),
    })),
    messages: order.messages.map((item) => ({
      id: item.id,
      body: item.body,
      senderName: item.sender.name,
      senderRole: item.sender.role,
      own: item.senderId === user.id,
      at: item.createdAt.toISOString(),
    })),
    media: order.media.map((item) => ({ id: item.id, url: item.url, kind: item.kind, at: item.createdAt.toISOString() })),
    review: order.review ? { rating: order.review.rating, text: order.review.text, status: order.review.status } : null,
  }
  const candidates = view.canAssign ? await rankCandidates(order) : []
  return { order: view, candidates }
}

export async function orderSource(id: string, clientId: string) {
  return prisma.order.findFirst({
    where: { id, clientId },
    include: { category: true, address: true },
  })
}

export async function catalog() {
  const [categories, zones, tariffs, faults] = await Promise.all([
    prisma.serviceCategory.findMany({ where: { active: true }, include: { faults: true }, orderBy: { name: "asc" } }),
    prisma.zone.findMany({ orderBy: { name: "asc" } }),
    prisma.tariff.findMany({ include: { category: true }, orderBy: { name: "asc" } }),
    prisma.faultType.findMany({ include: { category: true }, orderBy: { name: "asc" } }),
  ])
  return { categories, zones, tariffs, faults }
}

export async function shellNotes(userId: string) {
  const [notes, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId, channel: "IN_APP" },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.notification.count({ where: { userId, channel: "IN_APP", read: false } }),
  ])
  return {
    unread,
    notes: notes.map((note) => ({
      id: note.id,
      title: note.title,
      body: note.body,
      href: note.href,
      read: note.read,
      at: note.createdAt.toISOString(),
    })),
  }
}

export type { OrderRecord }
