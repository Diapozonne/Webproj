import { PayButton } from "@/components/admin-panels"
import { PageHeader } from "@/components/ui"
import { PAYOUT_LABEL, formatMoney } from "@/lib/labels"
import { prisma } from "@/lib/prisma"
import { requirePageUser } from "@/server/guard"

export default async function FinancePage() {
  await requirePageUser("ADMIN")
  const payouts = await prisma.payout.findMany({ include: { master: true, order: true }, orderBy: { createdAt: "desc" } })
  return (
    <>
      <PageHeader eyebrow="Финансы" title="Выплаты мастерам" description="Комиссия фиксируется в момент закрытия заказа." />
      <div className="grid gap-3">
        {payouts.map((payout) => (
          <article key={payout.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-card p-4">
            <div>
              <p className="font-medium">{payout.master.name} · {formatMoney(payout.net)}</p>
              <p className="text-sm text-muted">Заказ {payout.order.number} · комиссия {formatMoney(payout.commission)} · {PAYOUT_LABEL[payout.status]}</p>
            </div>
            {payout.status === "PENDING" ? <PayButton id={payout.id} /> : null}
          </article>
        ))}
      </div>
    </>
  )
}
