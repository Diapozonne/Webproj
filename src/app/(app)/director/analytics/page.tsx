import { PageHeader } from "@/components/ui"
import { LEVEL_LABEL, formatMoney } from "@/lib/labels"
import { companyAnalytics } from "@/server/analytics"
import { requirePageUser } from "@/server/guard"

export default async function AnalyticsPage() {
  await requirePageUser("DIRECTOR")
  const stats = await companyAnalytics()
  return (
    <>
      <PageHeader eyebrow="Отчёты" title="Мастера и логисты" description="Загрузка, качество, средний чек и скорость распределения." />
      <div className="overflow-auto rounded-3xl border border-line bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead><tr className="border-b border-line"><th className="p-3">Мастер</th><th>Статус</th><th>Уровень</th><th>Рейтинг</th><th>В работе</th><th>Закрыто</th><th>Средний чек</th><th>Заработок</th></tr></thead>
          <tbody>
            {stats.masters.map((master) => (
              <tr key={master.id} className="border-b border-line">
                <td className="p-3">{master.name}</td>
                <td>{master.online}</td>
                <td>{LEVEL_LABEL[master.level]}</td>
                <td>{master.rating.toFixed(1)}</td>
                <td>{master.load}</td>
                <td>{master.done}</td>
                <td>{formatMoney(master.avgCheck)}</td>
                <td>{formatMoney(master.earned)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 grid gap-2">
        {stats.logists.map((logist) => (
          <p key={logist.id} className="rounded-2xl border border-line bg-card px-4 py-3 text-sm">{logist.name}: {logist.assigned} распределений, среднее {logist.avgMinutes} мин до назначения</p>
        ))}
      </div>
    </>
  )
}
