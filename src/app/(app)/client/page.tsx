import Link from "next/link"
import { OrderCard } from "@/components/order-card"
import { PageHeader } from "@/components/ui"
import { requirePageUser } from "@/server/guard"
import { listForClient } from "@/server/queries"

export default async function ClientHome() {
  const user = await requirePageUser("CLIENT")
  const orders = await listForClient(user.id)
  return (
    <>
      <PageHeader
        eyebrow="Кабинет клиента"
        title={`Здравствуйте, ${user.name.split(" ")[0]}`}
        description="Статусы обновляются по мере работы мастера. Повторить закрытый заказ можно из его карточки."
        action={<Link href="/client/orders/new" className="rounded-xl bg-copper px-4 py-3 text-sm font-semibold text-white">Новый заказ</Link>}
      />
      <div className="grid gap-3">
        {orders.length === 0 ? <p className="text-muted">Заказов пока нет.</p> : null}
        {orders.map((order) => <OrderCard key={order.id} item={order} href={`/client/orders/${order.id}`} />)}
      </div>
    </>
  )
}
