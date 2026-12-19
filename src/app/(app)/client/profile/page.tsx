import { ProfileEditor } from "@/components/profile-editor"
import { prisma } from "@/lib/prisma"
import { requirePageUser } from "@/server/guard"

export default async function ProfilePage() {
  const user = await requirePageUser("CLIENT")
  const addresses = await prisma.address.findMany({ where: { userId: user.id } })
  return (
    <ProfileEditor
      name={user.name}
      phone={user.phone ?? ""}
      addresses={addresses.map((address) => ({ id: address.id, label: address.label, city: address.city, street: address.street, lat: address.lat, lng: address.lng }))}
    />
  )
}
