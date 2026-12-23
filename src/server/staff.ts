import "server-only"
import type { EmploymentStatus, MasterLevel, Role } from "@prisma/client"
import { randomBytes, randomInt } from "node:crypto"
import { newEmailSchema } from "@/lib/new-email"
import { hash } from "bcryptjs"
import { isTerminal } from "@/lib/order-machine"
import { orderNumber } from "@/lib/utils"
import { prisma } from "@/lib/prisma"
import { can } from "@/lib/rbac"
import { fail, type Result } from "@/lib/types"
import { releaseMaster } from "@/server/assignment"
import { writeAudit } from "@/server/audit"
import { currentUser } from "@/server/guard"
import { broadcastOrder } from "@/server/notify"

function password() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
  let value = "Fov-"
  for (let index = 0; index < 8; index += 1) value += alphabet[randomInt(alphabet.length)]
  return value
}

async function director() {
  const user = await currentUser()
  if (!user) return fail("Нужно войти")
  if (!(await can(user.role, "staff.manage"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  return user
}

export async function createStaff(input: {
  role: "MASTER" | "LOGIST" | "ADMIN"
  name: string
  email: string
  phone: string
  hiredAt: string
  confirm: boolean
  title?: string
  team?: string
  zoneId?: string
  level?: MasterLevel
  hourlyRate?: number
  serviceRadiusKm?: number
  mentorId?: string
  categoryIds?: string[]
  documentTitle?: string
}): Promise<Result<{ userId: string; email: string; password: string }>> {
  const actor = await director()
  if (!("id" in actor)) return actor
  if (!input.confirm) return fail("Подтвердите кадровое действие")
  const name = input.name.trim()
  if (name.length < 3) return fail("Укажите ФИО")
  const parsedEmail = newEmailSchema.safeParse(input.email)
  if (!parsedEmail.success) return fail(parsedEmail.error.issues[0].message)
  const email = parsedEmail.data
  if (input.phone.trim().length < 6) return fail("Укажите телефон")
  const exists = await prisma.user.findUnique({ where: { email } })
  if (exists) return fail("Такая почта уже есть")
  if (input.role === "MASTER" && !input.categoryIds?.length) return fail("Выберите специализации")
  const plain = password()
  const passwordHash = await hash(plain, 10)
  const hiredAt = input.hiredAt ? new Date(input.hiredAt) : new Date()
  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        name,
        phone: input.phone.trim(),
        passwordHash,
        role: input.role,
        employmentStatus: input.role === "MASTER" ? "PENDING" : "ACTIVE",
      },
    })
    if (input.role === "MASTER") {
      const profile = await tx.masterProfile.create({
        data: {
          userId: user.id,
          level: input.level ?? "JUNIOR",
          hourlyRate: input.hourlyRate ?? 1500,
          serviceRadiusKm: input.serviceRadiusKm ?? 12,
          zoneId: input.zoneId || null,
          team: input.team || null,
          mentorId: input.mentorId || null,
          hiredAt,
          bio: "Добавлен директором, ожидает верификации",
        },
      })
      await tx.masterSpecialization.createMany({
        data: (input.categoryIds ?? []).map((categoryId) => ({ masterProfileId: profile.id, categoryId })),
      })
      if (input.documentTitle?.trim()) {
        await tx.masterDocument.create({
          data: { masterProfileId: profile.id, title: input.documentTitle.trim(), verified: false },
        })
      }
    } else {
      await tx.staffProfile.create({
        data: {
          userId: user.id,
          title: input.title?.trim() || (input.role === "LOGIST" ? "Логист" : "Администратор"),
          team: input.team || null,
          hiredAt,
        },
      })
    }
    await tx.invitation.create({
      data: {
        email,
        role: input.role,
        token: randomBytes(16).toString("hex"),
        expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
        createdById: actor.id,
      },
    })
    await writeAudit(tx, {
      actorId: actor.id,
      action: "USER_HIRED",
      entityType: "User",
      entityId: user.id,
      summary: `${actor.name} добавил сотрудника ${name} (${input.role})`,
      critical: true,
      payload: { role: input.role, email },
    })
    return user
  })
  return { ok: true, userId: created.id, email, password: plain }
}

export async function setEmployment(input: {
  userId: string
  status: Extract<EmploymentStatus, "ACTIVE" | "ON_LEAVE" | "TERMINATED">
  reason?: string
  confirm: boolean
  phrase?: string
  transfer?: boolean
}): Promise<Result> {
  const actor = await director()
  if (!("id" in actor)) return actor
  if (!input.confirm) return fail("Подтвердите кадровое действие")
  if (input.userId === actor.id) return fail("Нельзя изменить собственный статус")
  const target = await prisma.user.findUnique({ where: { id: input.userId }, include: { masterProfile: true, staffProfile: true } })
  if (!target || target.role === "CLIENT") return fail("Сотрудник не найден")
  if (target.role === "DIRECTOR") return fail("Статус директора меняется отдельно")
  if (input.status === "TERMINATED") {
    if (input.phrase !== "УВОЛИТЬ") return fail("Введите УВОЛИТЬ для подтверждения")
    if (!input.reason || input.reason.trim().length < 3) return fail("Укажите причину увольнения")
    const open = await prisma.order.findMany({
      where: { masterId: target.id, status: { notIn: ["CLOSED", "CANCELLED"] } },
      select: { id: true, number: true, description: true },
    })
    if (open.length && !input.transfer) {
      return fail("Есть незакрытые заказы. Передайте их логистам или дождитесь завершения.", {
        code: "ACTIVE_ORDERS",
        orders: open.map((order) => ({
          id: order.id,
          number: orderNumber(order.number),
          title: order.description.slice(0, 80),
        })),
      })
    }
    if (input.transfer) {
      for (const order of open) {
        const released = await releaseMaster(order.id, actor.id, `Передача при увольнении: ${input.reason.trim()}`)
        if (released.ok) broadcastOrder(order.id, released.status, released.notified)
      }
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: {
        employmentStatus: input.status,
        sessionVersion: input.status === "TERMINATED" ? { increment: 1 } : undefined,
      },
    })
    if (target.masterProfile) {
      await tx.masterProfile.update({
        where: { userId: target.id },
        data: {
          terminatedAt: input.status === "TERMINATED" ? new Date() : null,
          terminationReason: input.status === "TERMINATED" ? input.reason?.trim() : null,
          onlineStatus: input.status === "ACTIVE" ? target.masterProfile.onlineStatus : "OFFLINE",
        },
      })
    }
    if (target.staffProfile) {
      await tx.staffProfile.update({
        where: { userId: target.id },
        data: {
          terminatedAt: input.status === "TERMINATED" ? new Date() : null,
          terminationReason: input.status === "TERMINATED" ? input.reason?.trim() : null,
        },
      })
    }
    await writeAudit(tx, {
      actorId: actor.id,
      action: input.status === "TERMINATED" ? "USER_TERMINATED" : "USER_STATUS_CHANGED",
      entityType: "User",
      entityId: target.id,
      summary: `${actor.name}: ${target.name} → ${input.status}${input.reason ? `. ${input.reason.trim()}` : ""}`,
      critical: true,
      payload: { status: input.status, transfer: Boolean(input.transfer) },
    })
  })
  return { ok: true }
}

export async function verifyMaster(userId: string, confirm: boolean): Promise<Result> {
  const user = await currentUser()
  if (!user) return fail("Нужно войти")
  if (!(await can(user.role, "masters.verify"))) return fail("Недостаточно прав", { code: "FORBIDDEN" })
  if (!confirm) return fail("Подтвердите верификацию")
  const master = await prisma.user.findUnique({ where: { id: userId }, include: { masterProfile: { include: { documents: true } } } })
  if (!master || master.role !== "MASTER" || !master.masterProfile) return fail("Мастер не найден")
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { employmentStatus: "ACTIVE" } })
    await tx.masterDocument.updateMany({ where: { masterProfileId: master.masterProfile!.id }, data: { verified: true } })
    await writeAudit(tx, {
      actorId: user.id,
      action: "USER_VERIFIED",
      entityType: "User",
      entityId: userId,
      summary: `${user.name} верифицировал мастера ${master.name}`,
      critical: true,
    })
  })
  return { ok: true }
}

export async function updateEmployee(input: {
  userId: string
  confirm: boolean
  level?: MasterLevel
  zoneId?: string
  team?: string
  hourlyRate?: number
  serviceRadiusKm?: number
  mentorId?: string
  categoryIds?: string[]
  title?: string
}): Promise<Result> {
  const actor = await director()
  if (!("id" in actor)) return actor
  if (!input.confirm) return fail("Подтвердите изменение")
  const target = await prisma.user.findUnique({ where: { id: input.userId }, include: { masterProfile: true, staffProfile: true } })
  if (!target) return fail("Сотрудник не найден")
  await prisma.$transaction(async (tx) => {
    if (target.masterProfile) {
      await tx.masterProfile.update({
        where: { userId: target.id },
        data: {
          level: input.level,
          zoneId: input.zoneId || null,
          team: input.team || null,
          hourlyRate: input.hourlyRate,
          serviceRadiusKm: input.serviceRadiusKm,
          mentorId: input.mentorId || null,
        },
      })
      if (input.categoryIds) {
        await tx.masterSpecialization.deleteMany({ where: { masterProfileId: target.masterProfile.id } })
        await tx.masterSpecialization.createMany({
          data: input.categoryIds.map((categoryId) => ({ masterProfileId: target.masterProfile!.id, categoryId })),
        })
      }
    }
    if (target.staffProfile && input.title) {
      await tx.staffProfile.update({
        where: { userId: target.id },
        data: { title: input.title, team: input.team || null },
      })
    }
    await writeAudit(tx, {
      actorId: actor.id,
      action: "USER_UPDATED",
      entityType: "User",
      entityId: target.id,
      summary: `${actor.name} изменил карточку ${target.name}`,
      critical: true,
    })
  })
  return { ok: true }
}

export async function addNote(userId: string, body: string): Promise<Result> {
  const actor = await director()
  if (!("id" in actor)) return actor
  if (body.trim().length < 3) return fail("Заметка слишком короткая")
  await prisma.disciplinaryNote.create({ data: { userId, authorId: actor.id, body: body.trim() } })
  await writeAudit(prisma, {
    actorId: actor.id,
    action: "NOTE_ADDED",
    entityType: "User",
    entityId: userId,
    summary: `${actor.name} добавил заметку сотруднику`,
    critical: true,
  })
  return { ok: true }
}

export async function resetAccess(userId: string, confirm: boolean): Promise<Result<{ password: string }>> {
  const actor = await director()
  if (!("id" in actor)) return actor
  if (!confirm) return fail("Подтвердите сброс доступа")
  const target = await prisma.user.findUnique({ where: { id: userId } })
  if (!target || target.role === "CLIENT") return fail("Сотрудник не найден")
  const plain = password()
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hash(plain, 10), sessionVersion: { increment: 1 } } })
  await writeAudit(prisma, {
    actorId: actor.id,
    action: "ACCESS_RESET",
    entityType: "User",
    entityId: userId,
    summary: `${actor.name} выдал новый временный доступ ${target.name}`,
    critical: true,
  })
  return { ok: true, password: plain }
}

export async function transferOpenOrders(masterId: string, actorId: string, reason: string) {
  const open = await prisma.order.findMany({
    where: { masterId, NOT: { status: { in: ["CLOSED", "CANCELLED"] } } },
  })
  for (const order of open) {
    if (isTerminal(order.status)) continue
    const released = await releaseMaster(order.id, actorId, reason)
    if (released.ok) broadcastOrder(order.id, released.status, released.notified)
  }
}

export type StaffRole = Extract<Role, "MASTER" | "LOGIST" | "ADMIN">
