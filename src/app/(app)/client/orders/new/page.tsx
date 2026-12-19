import { NewOrderForm } from "@/components/new-order-form"
import { PageHeader } from "@/components/ui"
import { requirePageUser } from "@/server/guard"
import { catalog, orderSource } from "@/server/queries"
import { prisma } from "@/lib/prisma"

export default async function NewOrderPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const user = await requirePageUser("CLIENT")
  const { from } = await searchParams
  const { categories } = await catalog()
  const addresses = await prisma.address.findMany({ where: { userId: user.id }, orderBy: { isDefault: "desc" } })
  const source = from ? await orderSource(from, user.id) : null
  return (
    <>
      <PageHeader eyebrow="Новый заказ" title="Что сломалось?" description="Категория, описание и точка на карте. Логист увидит заказ сразу." />
      <NewOrderForm
        categories={categories.map((category) => ({ id: category.id, name: category.name, faults: category.faults.map((fault) => ({ id: fault.id, name: fault.name })) }))}
        addresses={addresses.map((address) => ({ id: address.id, label: address.label, city: address.city, street: address.street, lat: address.lat, lng: address.lng }))}
        initial={source ? { categoryId: source.categoryId, description: source.description, addressId: source.addressId ?? undefined } : undefined}
      />
    </>
  )
}
