import { CatalogForms, SettingsForm } from "@/components/admin-panels"
import { PageHeader } from "@/components/ui"
import { prisma } from "@/lib/prisma"
import { getSettings } from "@/server/settings"
import { requirePageUser } from "@/server/guard"

export default async function CatalogPage() {
  await requirePageUser("ADMIN")
  const [categories, faults, zones, settings] = await Promise.all([
    prisma.serviceCategory.findMany({ orderBy: { name: "asc" } }),
    prisma.faultType.findMany({ include: { category: true }, orderBy: { name: "asc" } }),
    prisma.zone.findMany({ orderBy: { name: "asc" } }),
    getSettings(),
  ])
  return (
    <>
      <PageHeader eyebrow="Справочники" title="Категории, зоны и правила" />
      <CatalogForms categories={categories.map((category) => ({ id: category.id, name: category.name }))} />
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-line bg-card p-4 text-sm">
          <h2 className="font-display text-xl">Зоны</h2>
          <ul className="mt-3 grid gap-1">{zones.map((zone) => <li key={zone.id}>{zone.city}, {zone.name} · {zone.radiusKm} км</li>)}</ul>
          <h2 className="mt-4 font-display text-xl">Неисправности</h2>
          <ul className="mt-3 grid gap-1">{faults.map((fault) => <li key={fault.id}>{fault.category.name}: {fault.name}</li>)}</ul>
        </section>
        <section className="rounded-3xl border border-line bg-card p-4">
          <h2 className="font-display text-xl">Правила платформы</h2>
          <div className="mt-3"><SettingsForm {...settings} /></div>
        </section>
      </div>
    </>
  )
}
