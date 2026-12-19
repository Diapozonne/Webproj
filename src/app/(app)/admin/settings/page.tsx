import { SettingsForm } from "@/components/admin-panels"
import { PageHeader } from "@/components/ui"
import { getSettings } from "@/server/settings"
import { requirePageUser } from "@/server/guard"

export default async function SettingsPage() {
  await requirePageUser("ADMIN")
  const settings = await getSettings()
  return (
    <>
      <PageHeader eyebrow="Настройки" title="Комиссия, SLA и автоподбор" />
      <div className="max-w-xl rounded-3xl border border-line bg-card p-5"><SettingsForm {...settings} /></div>
    </>
  )
}
