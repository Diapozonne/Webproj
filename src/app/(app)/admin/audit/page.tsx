import { AuditList } from "@/components/audit-list"
import { requirePageUser } from "@/server/guard"

export default async function Page() {
  await requirePageUser("ADMIN")
  return <AuditList title="Журнал действий" />
}
