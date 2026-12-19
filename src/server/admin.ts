import "server-only"
import type { ReviewStatus } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { can, clearPermissionCache } from "@/lib/rbac"
import { DEFAULT_MATRIX, DIRECTOR_FLOOR, PERMISSIONS, type AppRole, type Permission } from "@/lib/permissions"
import { fail, type Result } from "@/lib/types"
import { writeAudit } from "@/server/audit"
import { currentUser } from "@/server/guard"

async function actor() {
  const user = await currentUser()
  if (!user) return fail("Нужно войти")
  return user
}

export async function setBlocked(userId: string, blocked: boolean, confirm: boolean): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  if (!(await can(user.role, "users.block"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  if (!confirm) return fail("Подтвердите блокировку")
  if (userId === user.id) return fail("Нельзя заблокировать себя")
  const target = await prisma.user.findUnique({ where: { id: userId } })
  if (!target || target.role === "DIRECTOR") return fail("Этого пользователя нельзя блокировать")
  await prisma.user.update({
    where: { id: userId },
    data: { blocked, sessionVersion: blocked ? { increment: 1 } : undefined },
  })
  await writeAudit(prisma, {
    actorId: user.id,
    action: blocked ? "USER_BLOCKED" : "USER_UNBLOCKED",
    entityType: "User",
    entityId: userId,
    summary: `${user.name} ${blocked ? "заблокировал" : "разблокировал"} ${target.name}`,
    critical: true,
  })
  return { ok: true }
}

export async function moderateReview(reviewId: string, status: ReviewStatus): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  if (!(await can(user.role, "reviews.moderate"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  const review = await prisma.review.update({ where: { id: reviewId }, data: { status } })
  const aggregate = await prisma.review.aggregate({
    where: { masterId: review.masterId, status: "PUBLISHED" },
    _avg: { rating: true },
    _count: true,
  })
  await prisma.masterProfile.update({
    where: { userId: review.masterId },
    data: { rating: aggregate._avg.rating ?? 5, reviewCount: aggregate._count },
  })
  await writeAudit(prisma, {
    actorId: user.id,
    action: "REVIEW_MODERATED",
    entityType: "Review",
    entityId: reviewId,
    summary: `${user.name} поставил отзыву статус ${status}`,
  })
  return { ok: true }
}

export async function markPayoutPaid(payoutId: string): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  if (!(await can(user.role, "finance.manage"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  await prisma.payout.update({ where: { id: payoutId }, data: { status: "PAID", paidAt: new Date() } })
  await writeAudit(prisma, {
    actorId: user.id,
    action: "PAYOUT_PAID",
    entityType: "Payout",
    entityId: payoutId,
    summary: `${user.name} отметил выплату как проведённую`,
  })
  return { ok: true }
}

export async function saveSettings(input: {
  confirm: boolean
  commissionPercent: number
  assignmentTimeoutMinutes: number
  slaResponseMinutes: number
  slaCompleteHours: number
  autoAssignEnabled: boolean
  maxMasterLoad: number
}): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  if (!(await can(user.role, "settings.manage"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  if (!input.confirm) return fail("Подтвердите изменение правил")
  if (input.commissionPercent < 0 || input.commissionPercent > 50) return fail("Комиссия от 0 до 50%")
  await prisma.platformSetting.upsert({
    where: { id: "default" },
    update: {
      commissionPercent: input.commissionPercent,
      assignmentTimeoutMinutes: input.assignmentTimeoutMinutes,
      slaResponseMinutes: input.slaResponseMinutes,
      slaCompleteHours: input.slaCompleteHours,
      autoAssignEnabled: input.autoAssignEnabled,
      maxMasterLoad: input.maxMasterLoad,
    },
    create: {
      id: "default",
      companyName: "FOVорит",
      commissionPercent: input.commissionPercent,
      assignmentTimeoutMinutes: input.assignmentTimeoutMinutes,
      slaResponseMinutes: input.slaResponseMinutes,
      slaCompleteHours: input.slaCompleteHours,
      autoAssignEnabled: input.autoAssignEnabled,
      maxMasterLoad: input.maxMasterLoad,
    },
  })
  await writeAudit(prisma, {
    actorId: user.id,
    action: "SETTINGS_CHANGED",
    entityType: "PlatformSetting",
    entityId: "default",
    summary: `${user.name} изменил правила платформы`,
    payload: input,
    critical: true,
  })
  return { ok: true }
}

export async function saveTariff(input: {
  id?: string
  name: string
  categoryId?: string
  basePrice: number
  urgentMultiplier: number
  emergencyMultiplier: number
  confirm: boolean
}): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  if (!(await can(user.role, "settings.manage")) && !(await can(user.role, "catalog.manage"))) {
    return fail("Недостаточно прав", { code: "FORBIDDEN" })
  }
  if (!input.confirm) return fail("Подтвердите изменение тарифа")
  if (!input.name.trim() || input.basePrice < 0) return fail("Проверьте тариф")
  const data = {
    name: input.name.trim(),
    categoryId: input.categoryId || null,
    basePrice: Math.round(input.basePrice),
    urgentMultiplier: input.urgentMultiplier,
    emergencyMultiplier: input.emergencyMultiplier,
  }
  const tariff = input.id
    ? await prisma.tariff.update({ where: { id: input.id }, data })
    : await prisma.tariff.create({ data })
  await writeAudit(prisma, {
    actorId: user.id,
    action: "TARIFF_CHANGED",
    entityType: "Tariff",
    entityId: tariff.id,
    summary: `${user.name} изменил тариф «${tariff.name}»`,
    critical: true,
  })
  return { ok: true }
}

export async function createCategory(name: string, description: string): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  if (!(await can(user.role, "catalog.manage"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  const slug = name.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-zа-я0-9-]/gi, "")
  if (name.trim().length < 2) return fail("Укажите название")
  await prisma.serviceCategory.create({ data: { name: name.trim(), slug: slug || `cat-${Date.now()}`, description } })
  return { ok: true }
}

export async function createFault(categoryId: string, name: string): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  if (!(await can(user.role, "catalog.manage"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  if (name.trim().length < 2) return fail("Укажите неисправность")
  await prisma.faultType.create({ data: { categoryId, name: name.trim() } })
  return { ok: true }
}

export async function createZone(input: { city: string; name: string; lat: number; lng: number; radiusKm: number }): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  if (!(await can(user.role, "catalog.manage"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  await prisma.zone.create({ data: input })
  return { ok: true }
}

export async function savePermissions(input: { grants: Partial<Record<AppRole, Permission[]>>; confirm: boolean }): Promise<Result> {
  const user = await actor()
  if (!("id" in user)) return user
  if (!(await can(user.role, "permissions.manage"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  if (!input.confirm) return fail("Подтвердите изменение матрицы прав")
  const rows: { role: AppRole; permission: Permission }[] = []
  for (const role of Object.keys(DEFAULT_MATRIX) as AppRole[]) {
    const picked = new Set(input.grants[role] ?? [])
    if (role === "DIRECTOR") for (const permission of DIRECTOR_FLOOR) picked.add(permission)
    for (const permission of picked) {
      if (PERMISSIONS.includes(permission)) rows.push({ role, permission })
    }
  }
  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany()
    await tx.rolePermission.createMany({ data: rows })
    await writeAudit(tx, {
      actorId: user.id,
      action: "PERMISSIONS_CHANGED",
      entityType: "RolePermission",
      summary: `${user.name} изменил матрицу прав`,
      critical: true,
    })
  })
  clearPermissionCache()
  return { ok: true }
}
