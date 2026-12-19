export const ROLES = ["CLIENT", "MASTER", "LOGIST", "ADMIN", "DIRECTOR"] as const
export type AppRole = (typeof ROLES)[number]

export const PERMISSIONS = [
  "orders.create",
  "orders.view.own",
  "orders.view.assigned",
  "orders.view.pool",
  "orders.view.all",
  "orders.process",
  "orders.assign",
  "orders.reassign",
  "orders.transition",
  "orders.cancel",
  "orders.intervene",
  "orders.close",
  "chat.use",
  "reviews.create",
  "reviews.moderate",
  "users.block",
  "masters.verify",
  "catalog.manage",
  "settings.manage",
  "finance.view",
  "finance.manage",
  "finance.own",
  "analytics.ops",
  "analytics.company",
  "staff.manage",
  "staff.view",
  "audit.view",
  "permissions.manage",
  "profile.own",
] as const

export type Permission = (typeof PERMISSIONS)[number]

export const PERMISSION_LABEL: Record<Permission, string> = {
  "orders.create": "Создание заказа",
  "orders.view.own": "Свои заказы",
  "orders.view.assigned": "Назначенные заказы",
  "orders.view.pool": "Свободный пул",
  "orders.view.all": "Все заказы",
  "orders.process": "Обработка логистом",
  "orders.assign": "Назначение мастера",
  "orders.reassign": "Переназначение",
  "orders.transition": "Смена статуса мастером",
  "orders.cancel": "Отмена заказа",
  "orders.intervene": "Вмешательство в заказ",
  "orders.close": "Закрытие и спор",
  "chat.use": "Чат по заказу",
  "reviews.create": "Отзыв",
  "reviews.moderate": "Модерация отзывов",
  "users.block": "Блокировка пользователей",
  "masters.verify": "Верификация мастеров",
  "catalog.manage": "Справочники",
  "settings.manage": "Тарифы и правила",
  "finance.view": "Финансы компании",
  "finance.manage": "Выплаты мастерам",
  "finance.own": "Свой заработок",
  "analytics.ops": "Операционная статистика",
  "analytics.company": "Стратегическая аналитика",
  "staff.manage": "Кадровые решения",
  "staff.view": "Карточки сотрудников",
  "audit.view": "Журнал действий",
  "permissions.manage": "Матрица прав",
  "profile.own": "Свой профиль",
}

/** Директор не может снять с себя управление людьми, стратегией и журналом. */
export const DIRECTOR_FLOOR: Permission[] = [
  "staff.manage",
  "permissions.manage",
  "analytics.company",
  "audit.view",
]

export const DEFAULT_MATRIX: Record<AppRole, Permission[]> = {
  CLIENT: [
    "orders.create",
    "orders.view.own",
    "orders.cancel",
    "orders.close",
    "chat.use",
    "reviews.create",
    "profile.own",
  ],
  MASTER: [
    "orders.view.assigned",
    "orders.view.pool",
    "orders.transition",
    "orders.cancel",
    "chat.use",
    "finance.own",
    "profile.own",
  ],
  LOGIST: [
    "orders.view.all",
    "orders.process",
    "orders.assign",
    "orders.reassign",
    "orders.cancel",
    "chat.use",
    "analytics.ops",
    "profile.own",
  ],
  ADMIN: [
    "orders.view.all",
    "orders.process",
    "orders.assign",
    "orders.reassign",
    "orders.cancel",
    "orders.intervene",
    "orders.close",
    "chat.use",
    "reviews.moderate",
    "users.block",
    "masters.verify",
    "catalog.manage",
    "settings.manage",
    "finance.view",
    "finance.manage",
    "analytics.ops",
    "audit.view",
    "profile.own",
  ],
  DIRECTOR: [
    "orders.view.all",
    "masters.verify",
    "catalog.manage",
    "settings.manage",
    "finance.view",
    "analytics.company",
    "staff.manage",
    "staff.view",
    "audit.view",
    "permissions.manage",
    "profile.own",
  ],
}

export function homeFor(role: AppRole) {
  switch (role) {
    case "CLIENT":
      return "/client"
    case "MASTER":
      return "/master"
    case "LOGIST":
      return "/logist"
    case "ADMIN":
      return "/admin"
    case "DIRECTOR":
      return "/director"
  }
}
