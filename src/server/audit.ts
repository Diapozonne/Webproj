import "server-only"
import type { Prisma, PrismaClient } from "@prisma/client"
import { prisma } from "@/lib/prisma"

export type Db = Prisma.TransactionClient | PrismaClient

export async function writeAudit(
  db: Db,
  input: {
    actorId?: string | null
    action: string
    entityType: string
    entityId?: string | null
    summary: string
    payload?: Prisma.InputJsonValue
    critical?: boolean
  },
) {
  await db.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary,
      payload: input.payload,
      critical: input.critical ?? false,
    },
  })
}
