import "server-only"
import { prisma } from "@/lib/prisma"
import type { Db } from "@/server/audit"

export async function getSettings(db: Db = prisma) {
  const settings = await db.platformSetting.findUnique({ where: { id: "default" } })
  if (settings) return settings
  return {
    id: "default",
    commissionPercent: 20,
    assignmentTimeoutMinutes: 5,
    slaResponseMinutes: 15,
    slaCompleteHours: 24,
    autoAssignEnabled: true,
    maxMasterLoad: 3,
    companyName: "FOVорит",
  }
}
