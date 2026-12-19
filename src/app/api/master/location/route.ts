import { prisma } from "@/lib/prisma"
import { currentUser } from "@/server/guard"
import { broadcastLocation } from "@/server/notify"

export async function POST(request: Request) {
  const user = await currentUser()
  if (!user || user.role !== "MASTER") return Response.json({ error: "Нет доступа" }, { status: 403 })
  const body = (await request.json()) as { lat?: number; lng?: number; orderId?: string }
  const lat = Number(body.lat)
  const lng = Number(body.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return Response.json({ error: "Нет координат" }, { status: 400 })
  await prisma.masterProfile.update({ where: { userId: user.id }, data: { lat, lng, locationAt: new Date() } })
  let orderId: string | null = null
  if (body.orderId) {
    const order = await prisma.order.findFirst({ where: { id: body.orderId, masterId: user.id } })
    orderId = order?.id ?? null
  }
  broadcastLocation({ orderId, masterId: user.id, lat, lng })
  return Response.json({ ok: true })
}
