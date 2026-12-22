import Link from "next/link"
import { OrderCard } from "@/components/order-card"
import { PageHeader } from "@/components/ui"
import { STATUS_LABEL, formatDate, formatMoney } from "@/lib/labels"
import { companyAnalytics } from "@/server/analytics"
import { requirePageUser } from "@/server/guard"
import { listAllOrders } from "@/server/queries"

export default async function DirectorHome() {
  await requirePageUser("DIRECTOR")
  const [stats, pool, orders] = await Promise.all([companyAnalytics(), listAllOrders("POOL"), listAllOrders()])
  const rest = orders.filter((order) => order.status !== "POOL")
  const max = Math.max(...stats.days.map((day) => day.value), 1)
  return (
    <>
      <PageHeader
        eyebrow="Директор"
        title="Компания сегодня"
        description="Сюда попадает согласованная стоимость, как только ремонт выполнен или передан клиенту."
        action={<Link href="/director/staff/new" className="rounded-xl bg-copper px-4 py-3 text-sm font-semibold text-white">Добавить сотрудника</Link>}
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Выручка", formatMoney(stats.revenue)],
          ["Маржа", `${Math.round(stats.margin * 100)}%`],
          ["Фонд мастерам", formatMoney(stats.masterPay)],
          ["К выплате", formatMoney(stats.pendingPayout)],
          ["Конверсия", `${Math.round(stats.conversion * 100)}%`],
          ["SLA", `${Math.round(stats.sla * 100)}%`],
          ["Активные мастера", String(stats.activeMasters)],
          ["Онлайн", String(stats.onlineMasters)],
        ].map(([label, value]) => (
          <article key={label} className="rounded-3xl border border-line bg-card p-4">
            <p className="text-sm text-muted">{label}</p>
            <p className="font-display text-2xl">{value}</p>
          </article>
        ))}
      </div>
      <section className="mt-6 rounded-3xl border border-line bg-card p-5">
        <h2 className="font-display text-xl">Выручка за 14 дней</h2>
        <div className="mt-5 flex h-40 items-end gap-1.5">
          {stats.days.map((day) => (
            <div key={day.day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
              <div
                className="w-full rounded-t-lg bg-gradient-to-t from-copper-dark to-copper"
                style={{ height: day.value ? `${Math.max(14, (day.value / max) * 100)}%` : "3px", opacity: day.value ? 1 : 0.28 }}
              />
              <span className="text-[10px] text-muted">{day.day.slice(3)}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="mt-4 rounded-3xl border border-line bg-card p-5">
        <h2 className="font-display text-xl">Выполненные</h2>
        <div className="mt-3 grid gap-2">
          {stats.doneOrders.length === 0 ? <p className="text-sm text-muted">Пока нет выполненных заказов со стоимостью.</p> : null}
          {stats.doneOrders.map((order) => (
            <Link key={order.id} href={`/director/orders/${order.id}`} className="flex min-w-0 items-start justify-between gap-3 rounded-2xl bg-foam px-3 py-3">
              <span className="min-w-0">
                <span className="block font-medium">{order.number}</span>
                <span className="block truncate text-sm text-muted">{order.title}</span>
                <span className="mt-1 block text-xs text-muted">{STATUS_LABEL[order.status]} · {formatDate(order.at)}</span>
              </span>
              <span className="shrink-0 font-display text-lg">{formatMoney(order.price)}</span>
            </Link>
          ))}
        </div>
      </section>
      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl">Свободный пул</h2>
          <Link href="/director/orders?tab=pool" className="text-sm text-copper">Все</Link>
        </div>
        <div className="grid gap-3">
          {pool.length === 0 ? <p className="text-sm text-muted">Свободный пул пуст.</p> : null}
          {pool.map((order) => <OrderCard key={order.id} item={order} href={`/director/orders/${order.id}`} />)}
        </div>
      </section>
      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl">Заказы</h2>
          <Link href="/director/orders" className="text-sm text-copper">Все</Link>
        </div>
        <div className="grid gap-3">
          {rest.length === 0 ? <p className="text-sm text-muted">Других заказов пока нет.</p> : null}
          {rest.slice(0, 5).map((order) => <OrderCard key={order.id} item={order} href={`/director/orders/${order.id}`} />)}
        </div>
      </section>
      <section className="mt-4 flex flex-wrap gap-2">
        {stats.funnel.filter((item) => item.count).map((item) => (
          <Link key={item.status} href={item.status === "POOL" ? "/director/orders?tab=pool" : "/director/orders"} className="rounded-full bg-white px-3 py-1 text-sm">{STATUS_LABEL[item.status]} · {item.count}</Link>
        ))}
      </section>
    </>
  )
}
