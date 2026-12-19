import Link from "next/link"
import { OrderCard } from "@/components/order-card"
import { PageHeader } from "@/components/ui"
import { ONLINE_LABEL } from "@/lib/labels"
import { prisma } from "@/lib/prisma"
import { expireStaleAssignments } from "@/server/assignment"
import { requirePageUser } from "@/server/guard"
import { listForMaster } from "@/server/queries"
import { setOnline } from "@/server/account"

const tabs = [
  ["work", "В работе"],
  ["assigned", "Назначенные"],
  ["pool", "Пул"],
  ["history", "История"],
]

export default async function MasterHome({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requirePageUser("MASTER")
  await expireStaleAssignments()
  const { tab = "work" } = await searchParams
  const [orders, profile] = await Promise.all([
    listForMaster(user.id, tab),
    prisma.masterProfile.findUnique({ where: { userId: user.id } }),
  ])
  return (
    <>
      <PageHeader
        eyebrow="Кабинет мастера"
        title={profile ? ONLINE_LABEL[profile.onlineStatus] : "Профиль не найден"}
        description={`Рейтинг ${profile?.rating.toFixed(1) ?? "—"} · радиус ${profile?.serviceRadiusKm ?? "—"} км`}
        action={
          <form action={async () => {
            "use server"
            await setOnline(profile?.onlineStatus === "OFFLINE" ? "ONLINE" : "OFFLINE")
          }}>
            <button className={profile?.onlineStatus === "OFFLINE" ? "rounded-xl bg-copper px-4 py-3 text-sm font-semibold text-white" : "rounded-xl bg-[#8d3b32] px-4 py-3 text-sm font-semibold text-white hover:bg-[#6e2d26]"}>
              {profile?.onlineStatus === "OFFLINE" ? "Стать онлайн" : "Уйти оффлайн"}
            </button>
          </form>
        }
      />
      <div className="mb-4 flex gap-2 overflow-auto">
        {tabs.map(([id, label]) => (
          <Link key={id} href={`/master?tab=${id}`} className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${tab === id ? "bg-copper text-white" : "bg-white"}`}>{label}</Link>
        ))}
      </div>
      <div className="grid gap-3">
        {orders.length === 0 ? <p className="text-muted">В этой ленте пусто.</p> : null}
        {orders.map((order) => <OrderCard key={order.id} item={order} href={`/master/orders/${order.id}`} />)}
      </div>
    </>
  )
}
