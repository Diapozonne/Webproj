import Link from "next/link"
import { PageHeader } from "@/components/ui"
import { EMPLOYMENT_LABEL, ROLE_LABEL } from "@/lib/labels"
import { prisma } from "@/lib/prisma"
import { requirePageUser } from "@/server/guard"

export default async function StaffPage() {
  await requirePageUser("DIRECTOR")
  const people = await prisma.user.findMany({
    where: { role: { in: ["MASTER", "LOGIST", "ADMIN", "DIRECTOR"] } },
    include: { masterProfile: true, staffProfile: true },
    orderBy: { name: "asc" },
  })
  return (
    <>
      <PageHeader
        eyebrow="Команда"
        title="Сотрудники"
        action={<Link href="/director/staff/new" className="rounded-xl bg-copper px-4 py-3 text-sm font-semibold text-white">Добавить</Link>}
      />
      <div className="grid gap-3">
        {people.map((person) => (
          <Link key={person.id} href={`/director/staff/${person.id}`} className="rounded-3xl border border-line bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">{person.name}</p>
              <span className="text-sm text-muted">{ROLE_LABEL[person.role]} · {EMPLOYMENT_LABEL[person.employmentStatus]}</span>
            </div>
            <p className="text-sm text-muted">{person.email} · {person.masterProfile?.team ?? person.staffProfile?.team ?? "без команды"}</p>
          </Link>
        ))}
      </div>
    </>
  )
}
