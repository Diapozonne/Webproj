import { devices } from "@/lib/service-items"
import { NewOrderForm } from "@/components/new-order-form"
import { PageHeader } from "@/components/ui"
import { requirePageUser } from "@/server/guard"
import { catalog, orderSource } from "@/server/queries"
import { prisma } from "@/lib/prisma"

export default async function NewOrderPage({ searchParams }: { searchParams: Promise<{ from?: string; category?: string; device?: string }> }) {
  const user = await requirePageUser("CLIENT")
  const { from, category, device } = await searchParams
  const { categories } = await catalog()
  const addresses = await prisma.address.findMany({ where: { userId: user.id }, orderBy: { isDefault: "desc" } })
  const source = from ? await orderSource(from, user.id) : null
  const selected = categories.find(item => item.id === category)
  const service = devices.find(([key, slug]) => key === device && slug === selected?.slug)
  const initial = source
    ? { categoryId: source.categoryId, description: source.description, addressId: source.addressId ?? undefined }
    : { categoryId: selected?.id, device: service?.[0] }
  return (
    <>
      <PageHeader eyebrow="Новый заказ" title="Что сломалось?" description="Выберите технику, опишите поломку и укажите адрес выезда." />
      <NewOrderForm
        categories={categories.map((category) => ({ id: category.id, name: category.name, slug: category.slug, faults: category.faults.map((fault) => ({ id: fault.id, name: fault.name })) }))}
        addresses={addresses.map((address) => ({ id: address.id, label: address.label, city: address.city, street: address.street, lat: address.lat, lng: address.lng }))}
        initial={initial}
      />
    </>
  )
}
