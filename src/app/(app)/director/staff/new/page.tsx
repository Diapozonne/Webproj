import { HireForm } from "@/components/hire-form"
import { PageHeader } from "@/components/ui"
import { prisma } from "@/lib/prisma"
import { requirePageUser } from "@/server/guard"

export default async function NewStaffPage() {
  await requirePageUser("DIRECTOR")
  const [categories, zones, mentors] = await Promise.all([
    prisma.serviceCategory.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.zone.findMany({ orderBy: { name: "asc" } }),
    prisma.masterProfile.findMany({
      where: { user: { employmentStatus: "ACTIVE" } },
      include: { user: true },
      orderBy: { user: { name: "asc" } },
    }),
  ])
  return (
    <>
      <PageHeader eyebrow="Найм" title="Новый сотрудник" description="Мастер создаётся в статусе «ожидает верификации». Логист и администратор получают доступ сразу. Пароль показывается один раз." />
      <HireForm
        categories={categories.map((item) => ({ id: item.id, name: item.name }))}
        zones={zones.map((item) => ({ id: item.id, name: `${item.city}, ${item.name}` }))}
        mentors={mentors.map((item) => ({ id: item.id, name: item.user.name }))}
      />
    </>
  )
}
