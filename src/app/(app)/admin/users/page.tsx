import { BlockButton } from "@/components/admin-panels"
import { PageHeader } from "@/components/ui"
import { EMPLOYMENT_LABEL, ROLE_LABEL } from "@/lib/labels"
import { prisma } from "@/lib/prisma"
import { requirePageUser } from "@/server/guard"

export default async function UsersPage() {
  await requirePageUser("ADMIN")
  const users = await prisma.user.findMany({ orderBy: { createdAt: "desc" } })
  return (
    <>
      <PageHeader eyebrow="Пользователи" title="Блокировка и верификация" description="Увольнение и найм остаются у директора. Администратор может закрыть доступ и подтвердить мастера." />
      <div className="grid gap-3">
        {users.map((user) => (
          <article key={user.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-card p-4">
            <div>
              <p className="font-medium">{user.name}</p>
              <p className="text-sm text-muted">{ROLE_LABEL[user.role]} · {EMPLOYMENT_LABEL[user.employmentStatus]} · {user.email}{user.blocked ? " · заблокирован" : ""}</p>
            </div>
            {user.role === "DIRECTOR" ? null : <BlockButton userId={user.id} blocked={user.blocked} canVerify={user.role === "MASTER" && user.employmentStatus === "PENDING"} />}
          </article>
        ))}
      </div>
    </>
  )
}
