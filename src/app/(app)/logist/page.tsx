import Link from "next/link"
import { OrderCard } from "@/components/order-card"
import { PageHeader } from "@/components/ui"
import { expireStaleAssignments } from "@/server/assignment"
import { requirePageUser } from "@/server/guard"
import { listForLogist } from "@/server/queries"

const tabs = [
  ["new", "Новые"],
  ["processing", "В работе логиста"],
  ["active", "У мастеров"],
  ["pool", "Пул"],
]

export default async function LogistHome({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requirePageUser("LOGIST")
  await expireStaleAssignments()
  const { tab = "new" } = await searchParams
  const orders = await listForLogist(tab)
  return (
    <>
      <PageHeader eyebrow="Кабинет логиста" title="Очередь заказов" description="Сначала возьмите новый заказ в обработку, затем назначьте мастера автоматически, вручную или в пул." />
      <div className="mb-4 flex gap-2 overflow-auto">
        {tabs.map(([id, label]) => (
          <Link key={id} href={`/logist?tab=${id}`} className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${tab === id ? "bg-copper text-white" : "bg-white"}`}>{label}</Link>
        ))}
      </div>
      <div className="grid gap-3">
        {orders.length === 0 ? <p className="text-muted">В этой очереди пусто.</p> : null}
        {orders.map((order) => <OrderCard key={order.id} item={order} href={`/logist/orders/${order.id}`} />)}
      </div>
    </>
  )
}
