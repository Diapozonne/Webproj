import "server-only"
import type { Role } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { DEFAULT_MATRIX, DIRECTOR_FLOOR, type Permission } from "@/lib/permissions"

type Cache = { at: number; rows: { role: Role; permission: string }[] }
const globalCache = globalThis as unknown as { __nadoPerms?: Cache }

export function clearPermissionCache() {
  globalCache.__nadoPerms = undefined
}

async function loadRows() {
  const now = Date.now()
  if (globalCache.__nadoPerms && now - globalCache.__nadoPerms.at < 5000) {
    return globalCache.__nadoPerms.rows
  }
  const rows = await prisma.rolePermission.findMany({ select: { role: true, permission: true } })
  globalCache.__nadoPerms = { at: now, rows }
  return rows
}

export async function can(role: Role, permission: Permission) {
  if (role === "DIRECTOR" && DIRECTOR_FLOOR.includes(permission)) return true
  const rows = await loadRows()
  if (rows.length === 0) return DEFAULT_MATRIX[role].includes(permission)
  return rows.some((row) => row.role === role && row.permission === permission)
}
