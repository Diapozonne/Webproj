import Link from "next/link"
import { PageHeader } from "@/components/ui"
import { STATUS_LABEL, formatMoney } from "@/lib/labels"
import { opsSnapshot } from "@/server/analytics"
import { requirePageUser } from "@/server/guard"

export default async function AdminHome() {
  await requirePageUser("ADMIN")
  const stats = await opsSnapshot()
  const cards = [
    ["Заказы", String(stats.orders)],
    ["Выручка", formatMoney(stats.revenue)],
    ["Конверсия", `${Math.round(stats.conversion * 100)}%`],
    ["SLA", `${Math.round(stats.sla * 100)}%`],
    ["Мастера онлайн", String(stats.onlineMasters)],
    ["Просрочено", String(stats.overdue)],
  ]
  return (
    <>
      <PageHeader eyebrow="Администратор" title="Операционный обзор" description="Заказы, люди, справочники и выплаты. Кадровые решения — у директора." />
      <div className="grid gap-3 sm:grid-cols-3">
        {cards.map(([label, value]) => (
          <article key={label} className="rounded-3xl border border-line bg-card p-4">
            <p className="text-sm text-muted">{label}</p>
            <p className="font-display text-3xl">{value}</p>
          </article>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        {stats.funnel.filter((item) => item.count > 0).map((item) => (
          <Link key={item.status} href={`/admin/orders?status=${item.status}`} className="rounded-full bg-white px-3 py-1 text-sm">
            {STATUS_LABEL[item.status]} · {item.count}
          </Link>
        ))}
      </div>
    </>
  )
}
