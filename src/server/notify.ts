import "server-only"
import { revalidatePath } from "next/cache"
import { publish } from "@/lib/realtime"
import type { Db } from "@/server/audit"

export async function notifyMany(
  db: Db,
  userIds: Array<string | null | undefined>,
  input: { title: string; body: string; href?: string },
) {
  const ids = [...new Set(userIds.filter((id): id is string => Boolean(id)))]
  if (!ids.length) return []
  await db.notification.createMany({
    data: ids.map((userId) => ({
      userId,
      title: input.title,
      body: input.body,
      href: input.href,
      channel: "IN_APP" as const,
      deliveryNote: "email:demo-queued; sms:demo-queued",
    })),
  })
  return ids
}

export function broadcastOrder(orderId: string, status: string, userIds: string[]) {
  publish(`order:${orderId}`, { type: "order", orderId, status })
  for (const role of ["LOGIST", "ADMIN", "DIRECTOR", "MASTER", "CLIENT"]) {
    publish(`feed:${role}`, { type: "order", orderId, status })
  }
  for (const userId of userIds) publish(`user:${userId}`, { type: "notification", userId })
  for (const path of [
    "/client",
    "/master",
    "/logist",
    "/admin",
    "/director",
    `/client/orders/${orderId}`,
    `/master/orders/${orderId}`,
    `/logist/orders/${orderId}`,
    `/admin/orders/${orderId}`,
    `/director/orders/${orderId}`,
  ]) {
    revalidatePath(path)
  }
}

export function broadcastLocation(input: { orderId: string | null; masterId: string; lat: number; lng: number }) {
  const event = { type: "location" as const, ...input }
  if (input.orderId) publish(`order:${input.orderId}`, event)
  for (const role of ["LOGIST", "ADMIN", "DIRECTOR"]) publish(`feed:${role}`, event)
}
