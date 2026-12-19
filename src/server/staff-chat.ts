import "server-only"
import type { Role } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { publish } from "@/lib/realtime"
import {
  canJoinGroup,
  canUseStaffChat,
  chatEligible,
  groupKey,
  groupTitle,
  parseGroupKey,
  type StaffChatMessage,
  type StaffChatReply,
  type StaffChatRoom,
} from "@/lib/staff-chat"
import { currentUser } from "@/server/guard"

type Person = { id: string; name: string; role: Role }

function fail(error: string, status: number) {
  return { ok: false as const, error, status }
}

function isUnique(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "P2002"
}

const staffWhere = {
  blocked: false,
  employmentStatus: { in: ["ACTIVE", "ON_LEAVE"] as ("ACTIVE" | "ON_LEAVE")[] },
}

async function viewer() {
  const user = await currentUser()
  if (!user || !canUseStaffChat(user.role) || !chatEligible(user.employmentStatus, user.blocked)) return null
  return user
}

async function people() {
  return prisma.user.findMany({
    where: { ...staffWhere, role: { in: ["MASTER", "LOGIST", "DIRECTOR"] } },
    select: { id: true, name: true, role: true },
    orderBy: { name: "asc" },
  })
}

function pairsFor(user: { id: string; role: Role }, roster: Person[]) {
  const masters = roster.filter((person) => person.role === "MASTER")
  const logists = roster.filter((person) => person.role === "LOGIST")
  const rows: { master: Person; logist: Person }[] = []
  for (const logist of logists) {
    for (const master of masters) {
      if (!canJoinGroup(user.role, user.id, logist.id, master.id)) continue
      rows.push({ master, logist })
    }
  }
  return rows
}

async function unreadMap(userId: string, roomIds: string[]) {
  if (!roomIds.length) return new Map<string, number>()
  const members = await prisma.staffRoomMember.findMany({ where: { userId, roomId: { in: roomIds } } })
  const counts = await Promise.all(
    roomIds.map(async (roomId) => {
      const read = members.find((item) => item.roomId === roomId)?.lastReadAt
      const count = await prisma.staffMessage.count({
        where: { roomId, senderId: { not: userId }, ...(read ? { createdAt: { gt: read } } : {}) },
      })
      return [roomId, count] as const
    }),
  )
  return new Map(counts)
}

async function ensureGroup(logistId: string, masterId: string, directorIds: string[]) {
  const key = groupKey(logistId, masterId)
  const room = await prisma.staffRoom.upsert({
    where: { directKey: key },
    create: { kind: "DIRECT", directKey: key },
    update: {},
  }).catch(async (error: unknown) => {
    if (!isUnique(error)) throw error
    return prisma.staffRoom.findUnique({ where: { directKey: key } })
  })
  if (!room) return null
  const memberIds = [...new Set([logistId, masterId, ...directorIds])]
  await prisma.staffRoomMember.createMany({
    data: memberIds.map((userId) => ({ roomId: room.id, userId })),
    skipDuplicates: true,
  })
  return room
}

export async function staffChatInbox() {
  const user = await viewer()
  if (!user) return fail("Чат доступен действующим сотрудникам", 403)
  const roster = await people()
  const pairs = pairsFor(user, roster)
  const keys = pairs.map((pair) => groupKey(pair.logist.id, pair.master.id))
  const existing = keys.length
    ? await prisma.staffRoom.findMany({
        where: { directKey: { in: keys } },
        include: {
          messages: { orderBy: { createdAt: "desc" }, take: 1, include: { sender: { select: { id: true, name: true } } } },
        },
      })
    : []
  const directors = roster.filter((person) => person.role === "DIRECTOR").map((person) => person.id)
  await Promise.all(existing.map((room) => {
    const pair = parseGroupKey(room.directKey)
    return pair ? ensureGroup(pair.logistId, pair.masterId, directors) : Promise.resolve(null)
  }))
  const unread = await unreadMap(user.id, existing.map((room) => room.id))
  const rooms: StaffChatRoom[] = pairs.map((pair) => {
    const key = groupKey(pair.logist.id, pair.master.id)
    const room = existing.find((item) => item.directKey === key)
    const last = room?.messages[0]
    const names = groupTitle(user.role, pair.master.name, pair.logist.name)
    const text = last ? (last.senderId === user.id ? last.body : `${last.sender.name}: ${last.body}`) : null
    return {
      id: room?.id ?? null,
      logistId: pair.logist.id,
      masterId: pair.master.id,
      kind: "GROUP",
      ...names,
      unread: room ? (unread.get(room.id) ?? 0) : 0,
      lastBody: text && text.length > 90 ? `${text.slice(0, 89)}…` : text,
      lastAt: last ? last.createdAt.toISOString() : null,
    }
  })
  rooms.sort((a, b) => {
    if (a.lastAt && b.lastAt) return b.lastAt.localeCompare(a.lastAt)
    if (a.lastAt) return -1
    if (b.lastAt) return 1
    return a.title.localeCompare(b.title, "ru")
  })
  return { ok: true as const, me: { id: user.id, name: user.name, role: user.role }, rooms }
}

async function roomFor(user: { id: string; role: Role }, roomId: string) {
  const room = await prisma.staffRoom.findUnique({ where: { id: roomId } })
  const pair = parseGroupKey(room?.directKey ?? null)
  if (!room || !pair || !canJoinGroup(user.role, user.id, pair.logistId, pair.masterId)) return null
  const directors = await prisma.user.findMany({ where: { ...staffWhere, role: "DIRECTOR" }, select: { id: true } })
  await ensureGroup(pair.logistId, pair.masterId, directors.map((person) => person.id))
  return prisma.staffRoom.findUnique({
    where: { id: room.id },
    include: { members: { include: { user: { select: { id: true, name: true, role: true } } } } },
  })
}

function titlesFromRoom(room: NonNullable<Awaited<ReturnType<typeof roomFor>>>, role: string) {
  const pair = parseGroupKey(room.directKey)
  const master = room.members.find((member) => member.userId === pair?.masterId)?.user
  const logist = room.members.find((member) => member.userId === pair?.logistId)?.user
  return groupTitle(role, master?.name ?? "Мастер", logist?.name ?? "Логист")
}

export async function staffChatOpen(logistId: string, masterId: string) {
  const user = await viewer()
  if (!user) return fail("Чат доступен действующим сотрудникам", 403)
  if (!canJoinGroup(user.role, user.id, logistId, masterId)) return fail("Этот чат недоступен", 403)
  const [logist, master, directors] = await Promise.all([
    prisma.user.findFirst({ where: { id: logistId, role: "LOGIST", ...staffWhere }, select: { id: true } }),
    prisma.user.findFirst({ where: { id: masterId, role: "MASTER", ...staffWhere }, select: { id: true } }),
    prisma.user.findMany({ where: { ...staffWhere, role: "DIRECTOR" }, select: { id: true } }),
  ])
  if (!logist || !master) return fail("Сотрудник не найден", 404)
  const room = await ensureGroup(logist.id, master.id, directors.map((person) => person.id))
  if (!room) return fail("Не удалось открыть чат", 500)
  return { ok: true as const, id: room.id }
}

export async function staffChatMessages(roomId: string) {
  const user = await viewer()
  if (!user) return fail("Чат доступен действующим сотрудникам", 403)
  const room = await roomFor(user, roomId)
  if (!room) return fail("Чат недоступен", 404)
  const rows = await prisma.staffMessage.findMany({
    where: { roomId },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { sender: { select: { name: true } }, replyTo: { include: { sender: { select: { name: true } } } } },
  })
  const member = room.members.find((item) => item.userId === user.id)
  const readBefore = member?.lastReadAt?.toISOString() ?? null
  await prisma.staffRoomMember.upsert({
    where: { roomId_userId: { roomId, userId: user.id } },
    create: { roomId, userId: user.id, lastReadAt: new Date() },
    update: { lastReadAt: new Date() },
  })
  const messages: StaffChatMessage[] = rows.reverse().map((row) => toMessage(row, user.id))
  return { ok: true as const, room: { id: room.id, kind: "GROUP" as const, ...titlesFromRoom(room, user.role) }, messages, readBefore }
}

function toReply(row: { id: string; body: string; sender: { name: string } } | null): StaffChatReply | null {
  if (!row) return null
  return { id: row.id, author: row.sender.name, body: row.body.length > 140 ? `${row.body.slice(0, 139)}…` : row.body }
}

function toMessage(row: { id: string; body: string; createdAt: Date; editedAt: Date | null; senderId: string; sender: { name: string }; replyTo: { id: string; body: string; sender: { name: string } } | null }, userId: string): StaffChatMessage {
  return {
    id: row.id,
    body: row.body,
    at: row.createdAt.toISOString(),
    editedAt: row.editedAt?.toISOString() ?? null,
    mine: row.senderId === userId,
    author: row.sender.name,
    reply: toReply(row.replyTo),
  }
}

function notify(room: { members: { userId: string }[] }, roomId: string) {
  const event = { type: "staff-chat" as const, roomId }
  for (const member of room.members) publish(`user:${member.userId}`, event)
}

async function ownedMessage(roomId: string, messageId: string) {
  const user = await viewer()
  if (!user) return { error: fail("Чат доступен действующим сотрудникам", 403) }
  const room = await roomFor(user, roomId)
  if (!room) return { error: fail("Чат недоступен", 404) }
  const message = await prisma.staffMessage.findFirst({ where: { id: messageId, roomId, senderId: user.id } })
  if (!message) return { error: fail("Можно менять только свои сообщения", 403) }
  return { user, room, message }
}

export async function staffChatSend(roomId: string, body: string, replyToId?: string) {
  const user = await viewer()
  if (!user) return fail("Чат доступен действующим сотрудникам", 403)
  const text = body.trim()
  if (text.length < 1 || text.length > 2000) return fail("Сообщение должно быть от 1 до 2000 символов", 400)
  const room = await roomFor(user, roomId)
  if (!room) return fail("Чат недоступен", 404)
  const replyTo = replyToId
    ? await prisma.staffMessage.findFirst({ where: { id: replyToId, roomId }, include: { sender: { select: { name: true } } } })
    : null
  if (replyToId && !replyTo) return fail("Сообщение для ответа не найдено", 404)
  const message = await prisma.staffMessage.create({
    data: { roomId, senderId: user.id, body: text, replyToId: replyTo?.id },
    include: { sender: { select: { name: true } }, replyTo: { include: { sender: { select: { name: true } } } } },
  })
  await prisma.staffRoom.update({ where: { id: roomId }, data: { updatedAt: new Date() } })
  notify(room, roomId)
  const payload = toMessage(message, user.id)
  return { ok: true as const, message: payload }
}

export async function staffChatEdit(roomId: string, messageId: string, body: string) {
  const text = body.trim()
  if (text.length < 1 || text.length > 2000) return fail("Сообщение должно быть от 1 до 2000 символов", 400)
  const owned = await ownedMessage(roomId, messageId)
  if (owned.error) return owned.error
  const message = await prisma.staffMessage.update({
    where: { id: messageId },
    data: { body: text, editedAt: new Date() },
    include: { sender: { select: { name: true } }, replyTo: { include: { sender: { select: { name: true } } } } },
  })
  await prisma.staffRoom.update({ where: { id: roomId }, data: { updatedAt: new Date() } })
  notify(owned.room, roomId)
  return { ok: true as const, message: toMessage(message, owned.user.id) }
}

export async function staffChatDelete(roomId: string, messageId: string) {
  const owned = await ownedMessage(roomId, messageId)
  if (owned.error) return owned.error
  await prisma.staffMessage.delete({ where: { id: messageId } })
  await prisma.staffRoom.update({ where: { id: roomId }, data: { updatedAt: new Date() } })
  notify(owned.room, roomId)
  return { ok: true as const }
}

export async function staffChatUnread(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, blocked: true, employmentStatus: true },
  })
  if (!user || !canUseStaffChat(user.role) || !chatEligible(user.employmentStatus, user.blocked)) return 0
  const rooms = await prisma.staffRoom.findMany({
    where: { directKey: { startsWith: "g:" }, members: { some: { userId } } },
    select: { id: true },
  })
  const unread = await unreadMap(userId, rooms.map((room) => room.id))
  let total = 0
  for (const count of unread.values()) total += count
  return total
}
