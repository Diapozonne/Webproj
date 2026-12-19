import { SettingsForm, TariffEditor } from "@/components/admin-panels"
import { PageHeader } from "@/components/ui"
import { prisma } from "@/lib/prisma"
import { getSettings } from "@/server/settings"
import { requirePageUser } from "@/server/guard"

export default async function TariffsPage() {
  await requirePageUser("DIRECTOR")
  const [tariffs, categories, settings] = await Promise.all([
    prisma.tariff.findMany({ orderBy: { name: "asc" } }),
    prisma.serviceCategory.findMany({ where: { active: true } }),
    getSettings(),
  ])
  return (
    <>
      <PageHeader eyebrow="Стратегия" title="Тарифы и правила распределения" />
      <TariffEditor
        tariffs={tariffs.map((tariff) => ({ id: tariff.id, name: tariff.name, basePrice: tariff.basePrice, urgentMultiplier: tariff.urgentMultiplier, emergencyMultiplier: tariff.emergencyMultiplier, categoryId: tariff.categoryId }))}
        categories={categories.map((category) => ({ id: category.id, name: category.name }))}
      />
      <div className="mt-6 max-w-xl rounded-3xl border border-line bg-card p-5">
        <SettingsForm {...settings} />
      </div>
    </>
  )
}
