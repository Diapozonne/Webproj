import { AuditList } from "@/components/audit-list"
import { requirePageUser } from "@/server/guard"

export default async function Page() {
  await requirePageUser("DIRECTOR")
  return <AuditList critical title="Критические действия" />
}
