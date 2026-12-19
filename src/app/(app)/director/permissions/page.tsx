import { PermissionMatrix } from "@/components/admin-panels"
import { PageHeader } from "@/components/ui"
import { DEFAULT_MATRIX, ROLES, type AppRole, type Permission } from "@/lib/permissions"
import { prisma } from "@/lib/prisma"
import { requirePageUser } from "@/server/guard"

export default async function PermissionsPage() {
  await requirePageUser("DIRECTOR")
  const rows = await prisma.rolePermission.findMany()
  const grants = Object.fromEntries(
    ROLES.map((role) => [role, rows.filter((row) => row.role === role).map((row) => row.permission as Permission)]),
  ) as Record<AppRole, Permission[]>
  for (const role of ROLES) if (!grants[role]?.length) grants[role] = [...DEFAULT_MATRIX[role]]
  return (
    <>
      <PageHeader eyebrow="Доступ" title="Матрица прав" description="Директор видит заказы, но не назначает мастеров. Администратор ведёт операционку и не увольняет людей." />
      <PermissionMatrix grants={grants} />
    </>
  )
}
