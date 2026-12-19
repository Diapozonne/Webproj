import { PageHeader } from "@/components/ui"
import { PAYOUT_LABEL, formatDate, formatMoney } from "@/lib/labels"
import { prisma } from "@/lib/prisma"
import { requirePageUser } from "@/server/guard"

export default async function EarningsPage() {
  const user = await requirePageUser("MASTER")
  const payouts = await prisma.payout.findMany({ where: { masterId: user.id }, include: { order: true }, orderBy: { createdAt: "desc" } })
  const total = payouts.reduce((sum, payout) => sum + payout.net, 0)
  const pending = payouts.filter((payout) => payout.status === "PENDING").reduce((sum, payout) => sum + payout.net, 0)
  return (
    <>
      <PageHeader eyebrow="Заработок" title={formatMoney(total)} description={`К выплате ${formatMoney(pending)}. Себестоимость запчастей возвращается полностью, комиссия берётся с остатка.`} />
      <div className="grid gap-2">
        {payouts.map((payout) => (
          <article key={payout.id} className="rounded-2xl border border-line bg-card px-4 py-3 text-sm">
            <div className="flex justify-between"><span>Заказ {payout.order.number}</span><strong>{formatMoney(payout.net)}</strong></div>
            <p className="text-muted">
              {PAYOUT_LABEL[payout.status]} · комиссия {formatMoney(payout.commission)}
              {payout.order.partsCost > 0 ? ` · запчасти ${formatMoney(payout.order.partsCost)} вернулись` : ""} · {formatDate(payout.createdAt)}
            </p>
          </article>
        ))}
      </div>
    </>
  )
}
