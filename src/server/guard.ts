import "server-only"
import { connection } from "next/server"
import { redirect } from "next/navigation"
import type { Role } from "@prisma/client"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { homeFor, type AppRole } from "@/lib/permissions"

export async function currentUser() {
  await connection()
  const session = await auth()
  if (!session?.user?.id) return null
  const user = await prisma.user.findUnique({ where: { id: session.user.id } })
  if (!user || user.blocked || user.employmentStatus === "TERMINATED") return null
  if (user.sessionVersion !== session.user.sessionVersion) return null
  return user
}

export async function requirePageUser(role?: Role) {
  const user = await currentUser()
  if (!user) redirect("/")
  if (role && user.role !== role) redirect(homeFor(user.role as AppRole))
  return user
}
