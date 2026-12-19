import Link from "next/link"
import { OrderCard } from "@/components/order-card"
import { PageHeader } from "@/components/ui"
import { requirePageUser } from "@/server/guard"
import { listAllOrders } from "@/server/queries"

const tabs = [
  ["all", "Все заказы"],
  ["pool", "Свободный пул"],
] as const

export default async function DirectorOrders({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requirePageUser("DIRECTOR")
  const { tab = "all" } = await searchParams
  const current = tab === "pool" ? "pool" : "all"
  const orders = await listAllOrders(current === "pool" ? "POOL" : undefined)
  return (
    <>
      <PageHeader eyebrow="Директор" title="Заказы" description="Свободный пул и все заказы, которые уже есть в компании." />
      <div className="mb-4 flex gap-2 overflow-auto">
        {tabs.map(([id, label]) => (
          <Link key={id} href={id === "all" ? "/director/orders" : "/director/orders?tab=pool"} className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${current === id ? "bg-copper text-white" : "bg-white"}`}>{label}</Link>
        ))}
      </div>
      <div className="grid gap-3">
        {orders.length === 0 ? <p className="text-muted">{current === "pool" ? "Свободный пул пуст." : "Заказов пока нет."}</p> : null}
        {orders.map((order) => <OrderCard key={order.id} item={order} href={`/director/orders/${order.id}`} />)}
      </div>
    </>
  )
}
