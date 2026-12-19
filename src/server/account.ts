import "server-only"
import { prisma } from "@/lib/prisma"
import { can } from "@/lib/rbac"
import { fail, type Result } from "@/lib/types"
import { currentUser } from "@/server/guard"
import { FIELD_STATUSES } from "@/lib/order-machine"

export async function updateProfile(input: { name: string; phone: string }): Promise<Result> {
  const user = await currentUser()
  if (!user) return fail("Нужно войти")
  if (!(await can(user.role, "profile.own"))) return fail("Недостаточно прав")
  if (input.name.trim().length < 2) return fail("Укажите имя")
  await prisma.user.update({ where: { id: user.id }, data: { name: input.name.trim(), phone: input.phone.trim() } })
  return { ok: true }
}

export async function saveAddress(input: {
  id?: string
  label: string
  city: string
  street: string
  lat: number
  lng: number
}): Promise<Result> {
  const user = await currentUser()
  if (!user || user.role !== "CLIENT") return fail("Адреса доступны клиенту")
  if (input.street.trim().length < 3) return fail("Укажите улицу")
  const count = await prisma.address.count({ where: { userId: user.id } })
  if (input.id) {
    await prisma.address.updateMany({
      where: { id: input.id, userId: user.id },
      data: { label: input.label, city: input.city, street: input.street, lat: input.lat, lng: input.lng },
    })
  } else {
    await prisma.address.create({
      data: { userId: user.id, ...input, isDefault: count === 0 },
    })
  }
  return { ok: true }
}

export async function setOnline(status: "ONLINE" | "OFFLINE"): Promise<Result> {
  const user = await currentUser()
  if (!user || user.role !== "MASTER") return fail("Только для мастера")
  if (user.employmentStatus !== "ACTIVE" && status === "ONLINE") return fail("Сначала дождитесь верификации")
  let onlineStatus: "ONLINE" | "OFFLINE" | "BUSY" = status
  if (status === "ONLINE") {
    const active = await prisma.order.count({ where: { masterId: user.id, status: { in: FIELD_STATUSES } } })
    if (active > 0) onlineStatus = "BUSY"
  }
  await prisma.masterProfile.update({ where: { userId: user.id }, data: { onlineStatus } })
  return { ok: true }
}

export async function updateMasterSelf(input: { bio: string; serviceRadiusKm: number }): Promise<Result> {
  const user = await currentUser()
  if (!user || user.role !== "MASTER") return fail("Только для мастера")
  await prisma.masterProfile.update({
    where: { userId: user.id },
    data: { bio: input.bio.trim(), serviceRadiusKm: Math.min(40, Math.max(3, input.serviceRadiusKm)) },
  })
  return { ok: true }
}

export async function markNotificationsRead(): Promise<Result> {
  const user = await currentUser()
  if (!user) return fail("Нужно войти")
  await prisma.notification.updateMany({ where: { userId: user.id, read: false }, data: { read: true } })
  return { ok: true }
}
