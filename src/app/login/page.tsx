import { ClientDoor, type AuthQuery } from "@/components/client-door"
import { redirect } from "next/navigation"
import { currentUser } from "@/server/guard"

export default async function LoginPage({ searchParams }: { searchParams: Promise<AuthQuery> }) {
  const query = await searchParams
  if (await currentUser()) redirect("/enter")
  return <ClientDoor register={false} query={query} />
}
