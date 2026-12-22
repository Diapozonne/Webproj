import { ClientDoor, type AuthQuery } from "@/components/client-door"
import { redirect } from "next/navigation"
import { currentUser } from "@/server/guard"

export default async function RegisterPage({ searchParams }: { searchParams: Promise<AuthQuery> }) {
  const query = await searchParams
  if (await currentUser()) {
    const params = new URLSearchParams()
    if (query.order === "1") params.set("order", "1")
    if (typeof query.category === "string") params.set("category", query.category)
    if (typeof query.device === "string") params.set("device", query.device)
    redirect("/enter?" + params.toString())
  }
  return <ClientDoor register={true} query={query} />
}
