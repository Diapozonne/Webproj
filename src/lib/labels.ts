const MONTHS = ["янв.", "февр.", "мар.", "апр.", "мая", "июн.", "июл.", "авг.", "сент.", "окт.", "нояб.", "дек."]

function novosibirskParts(value: string | Date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Novosibirsk",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value))
}

export function formatDate(value: string | Date) {
  const parts = novosibirskParts(value)
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? ""
  const month = MONTHS[Number(read("month")) - 1] ?? read("month")
  return `${read("day")} ${month}, ${read("hour")}:${read("minute")}`
}

export function formatMoney(value: number) {
  const rounded = Math.round(value)
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0")
  return `${rounded < 0 ? "−" : ""}${digits}\u00a0₽`
}

export const ROLE_LABEL: Record<string, string> = {
  CLIENT: "Клиент",
  MASTER: "Мастер",
  LOGIST: "Логист",
  ADMIN: "Администратор",
  DIRECTOR: "Директор",
}

export const EMPLOYMENT_LABEL: Record<string, string> = {
  PENDING: "Ожидает верификации",
  ACTIVE: "Активен",
  ON_LEAVE: "В отпуске",
  TERMINATED: "Уволен",
}

export const ONLINE_LABEL: Record<string, string> = {
  ONLINE: "Онлайн",
  OFFLINE: "Оффлайн",
  BUSY: "Занят",
}

export const LEVEL_LABEL: Record<string, string> = {
  JUNIOR: "Стажёр",
  MIDDLE: "Специалист",
  SENIOR: "Старший мастер",
  EXPERT: "Эксперт",
}

export const URGENCY_LABEL: Record<string, string> = {
  NORMAL: "Обычная",
  URGENT: "Срочно",
  EMERGENCY: "Авария",
}

export const STATUS_LABEL: Record<string, string> = {
  NEW: "Новый",
  PROCESSING: "В обработке",
  ASSIGNED: "Назначен мастеру",
  POOL: "В свободном пуле",
  ACCEPTED: "Принят",
  ON_THE_WAY: "Мастер в пути",
  ARRIVED: "Мастер на месте",
  DIAGNOSING: "Диагностика",
  DIAGNOSIS_DONE: "Диагностика завершена",
  AWAITING_PARTS: "Ожидание запчастей",
  IN_PROGRESS: "Ремонт",
  COMPLETED: "Ремонт завершён",
  HANDED_OVER: "Передано клиенту",
  CLOSED: "Закрыт",
  CANCELLED: "Отменён",
  DISPUTED: "Спор",
}

export const PRICE_LABEL: Record<string, string> = {
  NONE: "Не названа",
  PROPOSED: "Ожидает согласования",
  APPROVED: "Согласована",
  REJECTED: "Отклонена",
}

export const REVIEW_LABEL: Record<string, string> = {
  PENDING: "На модерации",
  PUBLISHED: "Опубликован",
  HIDDEN: "Скрыт",
}

export const PAYOUT_LABEL: Record<string, string> = {
  PENDING: "К выплате",
  PAID: "Выплачено",
}

export const MEDIA_LABEL: Record<string, string> = {
  PROBLEM: "Проблема",
  BEFORE: "До ремонта",
  AFTER: "После ремонта",
  DOCUMENT: "Документ",
  RECEIPT: "Чек",
}
