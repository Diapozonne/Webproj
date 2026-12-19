import Link from "next/link"
import { StaffControls } from "@/components/staff-controls"
import { PageHeader } from "@/components/ui"
import { EMPLOYMENT_LABEL, LEVEL_LABEL, ROLE_LABEL, STATUS_LABEL, formatMoney } from "@/lib/labels"
import { orderNumber } from "@/lib/utils"
import { prisma } from "@/lib/prisma"
import { requirePageUser } from "@/server/guard"

export default async function StaffCard({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser("DIRECTOR")
  const { id } = await params
  const person = await prisma.user.findUnique({
    where: { id },
    include: {
      masterProfile: { include: { zone: true, specializations: true, documents: true, mentor: { include: { user: true } } } },
      staffProfile: true,
      notesGot: { include: { author: true }, orderBy: { createdAt: "desc" } },
      masterOrders: { include: { category: true }, orderBy: { createdAt: "desc" }, take: 12 },
      logistOrders: { include: { category: true }, orderBy: { createdAt: "desc" }, take: 12 },
      payouts: true,
    },
  })
  if (!person || person.role === "CLIENT") return <p>Сотрудник не найден.</p>
  const [zones, mentors, categories] = await Promise.all([
    prisma.zone.findMany(),
    prisma.masterProfile.findMany({ where: { user: { employmentStatus: "ACTIVE" } }, include: { user: true } }),
    prisma.serviceCategory.findMany({ where: { active: true } }),
  ])
  const orders = person.role === "MASTER" ? person.masterOrders : person.logistOrders
  const earned = person.payouts.reduce((sum, payout) => sum + payout.net, 0)
  return (
    <>
      <PageHeader
        eyebrow={ROLE_LABEL[person.role]}
        title={person.name}
        description={`${EMPLOYMENT_LABEL[person.employmentStatus]} · ${person.phone ?? "без телефона"} · ${person.email}`}
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <article className="rounded-3xl bg-card p-4"><p className="text-sm text-muted">Заработок</p><p className="font-display text-2xl">{formatMoney(earned)}</p></article>
        <article className="rounded-3xl bg-card p-4"><p className="text-sm text-muted">Рейтинг</p><p className="font-display text-2xl">{person.masterProfile?.rating.toFixed(1) ?? "—"}</p></article>
        <article className="rounded-3xl bg-card p-4"><p className="text-sm text-muted">Уровень</p><p className="font-display text-2xl">{person.masterProfile ? LEVEL_LABEL[person.masterProfile.level] : person.staffProfile?.title}</p></article>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="grid gap-3">
          {person.masterProfile?.mentor ? <p className="text-sm">Наставник: {person.masterProfile.mentor.user.name}</p> : null}
          <ul className="grid gap-2 text-sm">
            {person.masterProfile?.documents.map((document) => <li key={document.id}>{document.title} · {document.verified ? "проверен" : "не проверен"}</li>)}
          </ul>
          <h2 className="font-display text-xl">Заказы</h2>
          {orders.map((order) => (
            <Link key={order.id} href={`/director/orders/${order.id}`} className="rounded-2xl border border-line bg-white px-3 py-2 text-sm">
              {orderNumber(order.number)} · {STATUS_LABEL[order.status]} · {order.category.name}
            </Link>
          ))}
          <h2 className="font-display text-xl">Заметки</h2>
          {person.notesGot.map((note) => (
            <p key={note.id} className="rounded-2xl bg-amber-50 px-3 py-2 text-sm">{note.body}<span className="mt-1 block text-xs text-muted">{note.author.name}</span></p>
          ))}
        </div>
        <StaffControls
          userId={person.id}
          role={person.role}
          status={person.employmentStatus}
          level={person.masterProfile?.level}
          zoneId={person.masterProfile?.zoneId}
          team={person.masterProfile?.team ?? person.staffProfile?.team}
          hourlyRate={person.masterProfile?.hourlyRate}
          radius={person.masterProfile?.serviceRadiusKm}
          mentorId={person.masterProfile?.mentorId}
          title={person.staffProfile?.title}
          categoryIds={person.masterProfile?.specializations.map((item) => item.categoryId) ?? []}
          zones={zones.map((zone) => ({ id: zone.id, name: zone.name }))}
          mentors={mentors.filter((mentor) => mentor.userId !== person.id).map((mentor) => ({ id: mentor.id, name: mentor.user.name }))}
          categories={categories.map((category) => ({ id: category.id, name: category.name }))}
        />
      </div>
    </>
  )
}
