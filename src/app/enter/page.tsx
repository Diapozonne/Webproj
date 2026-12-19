import { redirect } from "next/navigation"
import { homeFor, type AppRole } from "@/lib/permissions"
import { requirePageUser } from "@/server/guard"

export default async function EnterPage() {
  const user = await requirePageUser()
  redirect(homeFor(user.role as AppRole))
}
