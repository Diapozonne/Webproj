import { FleetMap } from "@/components/fleet-map"
import { PageHeader } from "@/components/ui"
import { ONLINE_LABEL, STATUS_LABEL } from "@/lib/labels"
import { prisma } from "@/lib/prisma"
import { orderNumber } from "@/lib/utils"
import { requirePageUser } from "@/server/guard"

function brief(text: string) {
  const clean = text.replace(/\s+/g, " ").trim()
  return clean.length > 90 ? `${clean.slice(0, 89)}…` : clean
}

export default async function LogistMapPage() {
  await requirePageUser("LOGIST")
  const [masters, orders] = await Promise.all([
    prisma.masterProfile.findMany({ where: { lat: { not: null }, lng: { not: null } }, include: { user: true } }),
    prisma.order.findMany({
      where: { status: { notIn: ["CLOSED", "CANCELLED"] } },
      include: { category: true },
      orderBy: { updatedAt: "desc" },
    }),
  ])
  const orderOf = (masterId: string) => orders.find((order) => order.masterId === masterId)
  const markers = [
    ...masters.map((master) => {
      const job = orderOf(master.userId)
      return {
        id: `master-${master.userId}`,
        lat: master.lat!,
        lng: master.lng!,
        label: "М",
        color: master.onlineStatus === "BUSY" ? "#9f2d2d" : "var(--walnut)",
        title: master.user.name,
        href: job ? `/logist/orders/${job.id}` : undefined,
        lines: [
          ONLINE_LABEL[master.onlineStatus] ?? master.onlineStatus,
          job ? `${orderNumber(job.number)} · ${STATUS_LABEL[job.status]}` : "Без активного заказа",
          job ? brief(job.description) : "",
        ].filter(Boolean),
      }
    }),
    ...orders.map((order) => ({
      id: `order-${order.id}`,
      lat: order.lat,
      lng: order.lng,
      label: "З",
      color: "#1e4a38",
      title: orderNumber(order.number),
      href: `/logist/orders/${order.id}`,
      lines: [STATUS_LABEL[order.status] ?? order.status, order.category.name, brief(order.description), brief(order.addressLine)],
    })),
  ]
  return (
    <>
      <PageHeader eyebrow="Мониторинг" title="Мастера и активные заказы" description="Коричневым отмечены мастера, красным — занятые мастера, зелёным — адреса заказов. Позиция обновляется, когда мастер в пути." />
      <FleetMap markers={markers} />
    </>
  )
}
