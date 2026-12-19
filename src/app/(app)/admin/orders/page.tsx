import Link from "next/link"
import { OrderCard } from "@/components/order-card"
import { PageHeader } from "@/components/ui"
import { ORDER_STATUSES } from "@/lib/order-machine"
import { STATUS_LABEL } from "@/lib/labels"
import { requirePageUser } from "@/server/guard"
import { listAllOrders } from "@/server/queries"

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePageUser("ADMIN")
  const { status } = await searchParams
  const orders = await listAllOrders(status)
  return (
    <>
      <PageHeader eyebrow="Заказы" title="Все заказы" />
      <div className="mb-4 flex gap-2 overflow-auto">
        <Link href="/admin/orders" className="rounded-full bg-white px-3 py-1 text-sm">Все</Link>
        {ORDER_STATUSES.map((item) => (
          <Link key={item} href={`/admin/orders?status=${item}`} className={`rounded-full px-3 py-1 text-sm ${status === item ? "bg-copper text-white" : "bg-white"}`}>{STATUS_LABEL[item]}</Link>
        ))}
      </div>
      <div className="grid gap-3">{orders.map((order) => <OrderCard key={order.id} item={order} href={`/admin/orders/${order.id}`} />)}</div>
    </>
  )
}
