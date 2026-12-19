// Контракт внутреннего мессенджера. Тот же JSON отдают /api/staff-chat.

export type StaffChatRoom = {
  id: string | null
  logistId: string
  masterId: string
  kind: "GROUP"
  title: string
  subtitle: string
  unread: number
  lastBody: string | null
  lastAt: string | null
}

export type StaffChatReply = {
  id: string
  author: string
  body: string
}

export type StaffChatMessage = {
  id: string
  body: string
  at: string
  mine: boolean
  author: string
  reply: StaffChatReply | null
  editedAt: string | null
}

export function chatEligible(status: string, blocked: boolean) {
  return !blocked && (status === "ACTIVE" || status === "ON_LEAVE")
}

export function canUseStaffChat(role: string) {
  return role === "MASTER" || role === "LOGIST" || role === "DIRECTOR"
}

/** Мини-группа: мастер, логист и все директора. */
export function canJoinGroup(role: string, userId: string, logistId: string, masterId: string) {
  if (role === "DIRECTOR") return true
  if (role === "LOGIST") return userId === logistId
  if (role === "MASTER") return userId === masterId
  return false
}

export function groupKey(logistId: string, masterId: string) {
  return `g:${logistId}:${masterId}`
}

export function parseGroupKey(key: string | null) {
  if (!key?.startsWith("g:")) return null
  const [, logistId, masterId] = key.split(":")
  if (!logistId || !masterId) return null
  return { logistId, masterId }
}

export function groupTitle(role: string, masterName: string, logistName: string) {
  if (role === "MASTER") return { title: logistName, subtitle: "Логист и директор" }
  if (role === "LOGIST") return { title: masterName, subtitle: "Мастер и директор" }
  return { title: masterName, subtitle: `логист ${logistName}` }
}
