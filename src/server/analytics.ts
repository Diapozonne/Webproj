import "server-only"
import { ORDER_STATUSES } from "@/lib/order-machine"
import { settlement } from "@/lib/settlement"
import { orderNumber } from "@/lib/utils"
import { prisma } from "@/lib/prisma"

const EARNED = new Set(["COMPLETED", "HANDED_OVER", "CLOSED"])

function dayKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Novosibirsk",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

function shiftDay(now: Date, delta: number) {
  const [year, month, day] = dayKey(now).split("-").map(Number)
  return dayKey(new Date(Date.UTC(year, month - 1, day + delta, 6)))
}

export async function companyAnalytics() {
  const [orders, masters, payouts, settings] = await Promise.all([
    prisma.order.findMany({ include: { category: true, master: true, logist: true } }),
    prisma.user.findMany({
      where: { role: "MASTER" },
      include: { masterProfile: true, payouts: true, reviewsGot: true, masterOrders: true },
    }),
    prisma.payout.findMany({ include: { master: true, order: true }, orderBy: { createdAt: "desc" } }),
    prisma.platformSetting.findUnique({ where: { id: "default" } }),
  ])
  const closed = orders.filter((order) => order.status === "CLOSED")
  const cancelled = orders.filter((order) => order.status === "CANCELLED")
  const rate = (settings?.commissionPercent ?? 20) / 100
  const earned = orders.filter((order) => EARNED.has(order.status) && (order.agreedPrice ?? 0) > 0)
  const money = (order: (typeof orders)[number]) => {
    const gross = order.agreedPrice ?? 0
    if (order.status === "CLOSED") return { gross, commission: order.commission, pay: order.masterPayout }
    const cut = settlement(gross, order.partsCost, rate * 100)
    return { gross, commission: cut.commission, pay: cut.pay }
  }
  const revenue = earned.reduce((sum, order) => sum + money(order).gross, 0)
  const commission = earned.reduce((sum, order) => sum + money(order).commission, 0)
  const masterPay = earned.reduce((sum, order) => sum + money(order).pay, 0)
  const finished = closed.length + cancelled.length
  const now = new Date()
  const slaBase = orders.filter((order) => order.status !== "CANCELLED")
  const slaMet = slaBase.filter((order) => {
    if (!order.slaDeadline) return false
    if (order.assignedAt) return order.assignedAt <= order.slaDeadline
    return now <= order.slaDeadline
  }).length
  const days = Array.from({ length: 14 }, (_, index) => shiftDay(now, index - 13))
  const byDay = new Map(days.map((day) => [day, 0]))
  for (const order of earned) {
    const when = order.closedAt ?? order.completedAt ?? order.updatedAt
    const key = dayKey(when)
    if (byDay.has(key)) byDay.set(key, (byDay.get(key) ?? 0) + money(order).gross)
  }
  const doneOrders = [...earned]
    .sort((a, b) => {
      const left = (a.closedAt ?? a.completedAt ?? a.updatedAt).getTime()
      const right = (b.closedAt ?? b.completedAt ?? b.updatedAt).getTime()
      return right - left
    })
    .slice(0, 6)
    .map((order) => ({
      id: order.id,
      number: orderNumber(order.number),
      status: order.status,
      price: order.agreedPrice ?? 0,
      title: order.description,
      at: (order.closedAt ?? order.completedAt ?? order.updatedAt).toISOString(),
    }))
  const masterRows = masters.map((master) => {
    const done = master.masterOrders.filter((order) => EARNED.has(order.status))
    const open = master.masterOrders.filter((order) => !EARNED.has(order.status) && order.status !== "CANCELLED")
    const earned = master.payouts.reduce((sum, payout) => sum + payout.net, 0)
    const checks = done.map((order) => order.agreedPrice ?? 0).filter((value) => value > 0)
    return {
      id: master.id,
      name: master.name,
      status: master.employmentStatus,
      online: master.masterProfile?.onlineStatus ?? "OFFLINE",
      level: master.masterProfile?.level ?? "JUNIOR",
      rating: master.masterProfile?.rating ?? 0,
      load: open.length,
      done: done.length,
      earned,
      avgCheck: checks.length ? Math.round(checks.reduce((a, b) => a + b, 0) / checks.length) : 0,
    }
  })
  const logistGroups = new Map<string, { name: string; assigned: number; minutes: number[] }>()
  for (const order of orders) {
    if (!order.logist) continue
    const bucket = logistGroups.get(order.logistId!) ?? { name: order.logist.name, assigned: 0, minutes: [] }
    if (order.assignedAt) {
      bucket.assigned += 1
      bucket.minutes.push((order.assignedAt.getTime() - order.createdAt.getTime()) / 60000)
    }
    logistGroups.set(order.logistId!, bucket)
  }
  return {
    revenue,
    commission,
    margin: revenue ? commission / revenue : 0,
    masterPay,
    orders: orders.length,
    closed: closed.length,
    cancelled: cancelled.length,
    conversion: finished ? closed.length / finished : 0,
    sla: slaBase.length ? slaMet / slaBase.length : 0,
    onlineMasters: masters.filter((master) => master.masterProfile?.onlineStatus === "ONLINE").length,
    activeMasters: masters.filter((master) => master.employmentStatus === "ACTIVE").length,
    funnel: ORDER_STATUSES.map((status) => ({ status, count: orders.filter((order) => order.status === status).length })),
    days: [...byDay.entries()].map(([day, value]) => ({ day: day.slice(5), value })),
    doneOrders,
    masters: masterRows.sort((a, b) => b.earned - a.earned),
    logists: [...logistGroups.entries()].map(([id, row]) => ({
      id,
      name: row.name,
      assigned: row.assigned,
      avgMinutes: row.minutes.length ? Math.round(row.minutes.reduce((a, b) => a + b, 0) / row.minutes.length) : 0,
    })),
    payouts,
    pendingPayout: payouts.filter((item) => item.status === "PENDING").reduce((sum, item) => sum + item.net, 0),
    settings,
    recent: orders.slice(0, 6).map((order) => ({
      id: order.id,
      number: orderNumber(order.number),
      status: order.status,
      title: order.description,
    })),
  }
}

export async function opsSnapshot() {
  const analytics = await companyAnalytics()
  const overdue = await prisma.order.count({
    where: { status: { in: ["NEW", "PROCESSING"] }, slaDeadline: { lt: new Date() } },
  })
  return { ...analytics, overdue }
}
