import { redirect } from "next/navigation"
import { homeFor, type AppRole } from "@/lib/permissions"
import { requirePageUser } from "@/server/guard"

export default async function EnterPage({ searchParams }: { searchParams: Promise<{ order?: string; category?: string; device?: string }> }) {
  const user = await requirePageUser()
  const { order, category, device } = await searchParams
  if (order === "1" && user.role === "CLIENT") {
    const params = new URLSearchParams()
    if (category) params.set("category", category)
    if (device) params.set("device", device)
    redirect("/client/orders/new" + (params.size ? "?" + params.toString() : ""))
  }
  redirect(homeFor(user.role as AppRole))
}
