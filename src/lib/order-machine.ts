import type { Permission } from "@/lib/permissions"

export const ORDER_STATUSES = [
  "NEW",
  "PROCESSING",
  "ASSIGNED",
  "POOL",
  "ACCEPTED",
  "ON_THE_WAY",
  "ARRIVED",
  "DIAGNOSING",
  "DIAGNOSIS_DONE",
  "AWAITING_PARTS",
  "IN_PROGRESS",
  "COMPLETED",
  "HANDED_OVER",
  "CLOSED",
  "CANCELLED",
  "DISPUTED",
] as const

export type OrderStatus = (typeof ORDER_STATUSES)[number]
export type OrderRole = "CLIENT" | "MASTER" | "LOGIST" | "ADMIN" | "DIRECTOR"

export type Transition = {
  to: OrderStatus
  roles: OrderRole[]
  label: string
  intent: "primary" | "danger" | "ghost"
  needsReason?: boolean
  needsPrice?: boolean
  needsReview?: boolean
  needsCost?: boolean
  requiresApprovedPrice?: boolean
}

export const TERMINAL_STATUSES: OrderStatus[] = ["CLOSED", "CANCELLED"]

export const FIELD_STATUSES: OrderStatus[] = [
  "ACCEPTED",
  "ON_THE_WAY",
  "ARRIVED",
  "DIAGNOSING",
  "DIAGNOSIS_DONE",
  "AWAITING_PARTS",
  "IN_PROGRESS",
  "COMPLETED",
]

/** Строгая машина: из статуса можно уйти только по перечисленным рёбрам. */
export const TRANSITIONS: Record<OrderStatus, Transition[]> = {
  NEW: [
    { to: "PROCESSING", roles: ["LOGIST", "ADMIN"], label: "Взять в обработку", intent: "primary" },
    { to: "CANCELLED", roles: ["CLIENT", "ADMIN"], label: "Отменить заказ", intent: "danger", needsReason: true },
  ],
  PROCESSING: [
    { to: "CANCELLED", roles: ["CLIENT", "LOGIST", "ADMIN"], label: "Отменить заказ", intent: "danger", needsReason: true },
  ],
  ASSIGNED: [
    { to: "ACCEPTED", roles: ["MASTER"], label: "Принял заказ", intent: "primary" },
    { to: "CANCELLED", roles: ["CLIENT", "LOGIST", "ADMIN"], label: "Отменить заказ", intent: "danger", needsReason: true },
  ],
  POOL: [
    { to: "ACCEPTED", roles: ["MASTER"], label: "Взять заказ", intent: "primary" },
    { to: "CANCELLED", roles: ["CLIENT", "LOGIST", "ADMIN"], label: "Отменить заказ", intent: "danger", needsReason: true },
  ],
  ACCEPTED: [
    { to: "ON_THE_WAY", roles: ["MASTER"], label: "В дороге", intent: "primary" },
    { to: "CANCELLED", roles: ["MASTER", "CLIENT", "LOGIST", "ADMIN"], label: "Отменить", intent: "danger", needsReason: true },
  ],
  ON_THE_WAY: [
    { to: "ARRIVED", roles: ["MASTER"], label: "Прибыл на место", intent: "primary" },
    { to: "CANCELLED", roles: ["MASTER", "LOGIST", "ADMIN"], label: "Отменить", intent: "danger", needsReason: true },
  ],
  ARRIVED: [{ to: "DIAGNOSING", roles: ["MASTER"], label: "Приступил к диагностике", intent: "primary" }],
  DIAGNOSING: [
    { to: "DIAGNOSIS_DONE", roles: ["MASTER"], label: "Диагностика завершена", intent: "primary", needsPrice: true },
  ],
  DIAGNOSIS_DONE: [
    {
      to: "IN_PROGRESS",
      roles: ["MASTER"],
      label: "Выполняю ремонт",
      intent: "primary",
      requiresApprovedPrice: true,
    },
    {
      to: "AWAITING_PARTS",
      roles: ["MASTER"],
      label: "Ожидание запчастей",
      intent: "ghost",
      requiresApprovedPrice: true,
    },
    { to: "CANCELLED", roles: ["CLIENT", "MASTER", "ADMIN"], label: "Отменить", intent: "danger", needsReason: true },
  ],
  AWAITING_PARTS: [
    { to: "IN_PROGRESS", roles: ["MASTER"], label: "Запчасти получены, продолжаю", intent: "primary" },
    { to: "CANCELLED", roles: ["CLIENT", "LOGIST", "ADMIN"], label: "Отменить", intent: "danger", needsReason: true },
  ],
  IN_PROGRESS: [
    { to: "COMPLETED", roles: ["MASTER"], label: "Ремонт завершён", intent: "primary", needsCost: true },
    { to: "AWAITING_PARTS", roles: ["MASTER"], label: "Нужны запчасти", intent: "ghost" },
  ],
  COMPLETED: [{ to: "HANDED_OVER", roles: ["MASTER"], label: "Передано клиенту", intent: "primary" }],
  HANDED_OVER: [
    { to: "CLOSED", roles: ["CLIENT", "ADMIN"], label: "Подтвердить завершение", intent: "primary", needsReview: true },
    { to: "DISPUTED", roles: ["CLIENT", "ADMIN"], label: "Открыть спор", intent: "danger", needsReason: true },
  ],
  DISPUTED: [
    { to: "IN_PROGRESS", roles: ["ADMIN"], label: "Вернуть в работу", intent: "primary", needsReason: true },
    { to: "CLOSED", roles: ["ADMIN"], label: "Закрыть спор", intent: "primary", needsReason: true },
    { to: "CANCELLED", roles: ["ADMIN"], label: "Отменить заказ", intent: "danger", needsReason: true },
  ],
  CLOSED: [],
  CANCELLED: [],
}

export function getTransition(from: OrderStatus, to: OrderStatus) {
  return TRANSITIONS[from].find((item) => item.to === to) ?? null
}

export function canRoleTransition(from: OrderStatus, to: OrderStatus, role: OrderRole) {
  const transition = getTransition(from, to)
  return Boolean(transition && transition.roles.includes(role))
}

export function permissionFor(transition: Transition): Permission {
  if (transition.to === "CANCELLED") return "orders.cancel"
  if (transition.to === "CLOSED" || transition.to === "DISPUTED") return "orders.close"
  if (transition.to === "PROCESSING") return "orders.process"
  return "orders.transition"
}

export function isTerminal(status: OrderStatus) {
  return TERMINAL_STATUSES.includes(status)
}
