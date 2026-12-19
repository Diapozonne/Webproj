import { PageHeader } from "@/components/ui"
import { opsSnapshot } from "@/server/analytics"
import { requirePageUser } from "@/server/guard"

export default async function LogistStatsPage() {
  await requirePageUser("LOGIST")
  const stats = await opsSnapshot()
  return (
    <>
      <PageHeader eyebrow="Статистика" title="SLA и нагрузка" description="Реакция считается до назначения или публикации в пул." />
      <div className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-3xl bg-card p-4"><p className="text-sm text-muted">SLA реакции</p><p className="font-display text-3xl">{Math.round(stats.sla * 100)}%</p></article>
        <article className="rounded-3xl bg-card p-4"><p className="text-sm text-muted">Просрочено в очереди</p><p className="font-display text-3xl">{stats.overdue}</p></article>
        <article className="rounded-3xl bg-card p-4"><p className="text-sm text-muted">Мастера онлайн</p><p className="font-display text-3xl">{stats.onlineMasters}</p></article>
      </div>
      <div className="mt-6 grid gap-2">
        {stats.logists.map((logist) => (
          <p key={logist.id} className="rounded-2xl border border-line bg-white px-4 py-3 text-sm">{logist.name}: {logist.assigned} назначений, среднее {logist.avgMinutes} мин</p>
        ))}
      </div>
    </>
  )
}
