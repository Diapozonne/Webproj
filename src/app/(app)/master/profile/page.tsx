import { setOnline, updateMasterSelf } from "@/server/account"
import { Button, Card, Field, Input, PageHeader, Textarea } from "@/components/ui"
import { LEVEL_LABEL, ONLINE_LABEL } from "@/lib/labels"
import { prisma } from "@/lib/prisma"
import { requirePageUser } from "@/server/guard"

export default async function MasterProfilePage() {
  const user = await requirePageUser("MASTER")
  const profile = await prisma.masterProfile.findUnique({
    where: { userId: user.id },
    include: { zone: true, specializations: { include: { category: true } }, documents: true },
  })
  if (!profile) return <p>Профиль мастера не создан.</p>
  return (
    <>
      <PageHeader
        eyebrow="Профиль мастера"
        title={user.name}
        description={`${LEVEL_LABEL[profile.level]} · ${profile.zone?.name ?? "без зоны"} · рейтинг ${profile.rating.toFixed(1)} · ${ONLINE_LABEL[profile.onlineStatus]}`}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <form className="grid gap-3" action={async (formData) => {
            "use server"
            await updateMasterSelf({
              bio: String(formData.get("bio") ?? ""),
              serviceRadiusKm: Number(formData.get("radius") ?? profile.serviceRadiusKm),
            })
          }}>
            <Field label="О себе"><Textarea name="bio" defaultValue={profile.bio ?? ""} /></Field>
            <Field label="Радиус, км"><Input name="radius" type="number" defaultValue={profile.serviceRadiusKm} /></Field>
            <Button type="submit">Сохранить</Button>
          </form>
          <form className="mt-3" action={async () => {
            "use server"
            await setOnline(profile.onlineStatus === "OFFLINE" ? "ONLINE" : "OFFLINE")
          }}>
            <Button type="submit" className={profile.onlineStatus === "OFFLINE" ? "" : "bg-[#8d3b32] text-white hover:bg-[#6e2d26]"}>{profile.onlineStatus === "OFFLINE" ? "Выйти на линию" : "Уйти оффлайн"}</Button>
          </form>
        </Card>
        <Card>
          <p className="text-sm">Специализации: {profile.specializations.map((item) => item.category.name).join(", ") || "не указаны"}</p>
          <ul className="mt-3 grid gap-2 text-sm">
            {profile.documents.map((document) => (
              <li key={document.id}>{document.title} · {document.verified ? "проверен" : "на проверке"}</li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  )
}
