import Link from "next/link"
import { notFound } from "next/navigation"
import { OrderWorkspace } from "@/components/order-workspace"
import { PageHeader } from "@/components/ui"
import type { AppRole } from "@/lib/permissions"
import { expireStaleAssignments } from "@/server/assignment"
import { requirePageUser } from "@/server/guard"
import { getOrderView } from "@/server/queries"

export async function RoleOrderPage({ id, role }: { id: string; role: AppRole }) {
  const user = await requirePageUser(role)
  if (role === "LOGIST" || role === "MASTER" || role === "ADMIN") await expireStaleAssignments()
  const data = await getOrderView(id, user)
  if (!data) notFound()
  return (
    <>
      <PageHeader
        eyebrow={data.order.category}
        title={data.order.number}
        description={data.order.addressLine}
        action={role === "CLIENT" && data.order.status === "CLOSED" ? <Link href={`/client/orders/new?from=${id}`} className="text-sm text-copper">Повторить заказ</Link> : null}
      />
      <OrderWorkspace order={data.order} candidates={data.candidates} />
    </>
  )
}
