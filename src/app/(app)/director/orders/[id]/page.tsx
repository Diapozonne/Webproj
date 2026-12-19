import { RoleOrderPage } from "@/components/role-order-page"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <RoleOrderPage id={id} role="DIRECTOR" />
}
