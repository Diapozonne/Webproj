import tlds from "tlds"
import { z } from "zod"

const zones = new Set(tlds)
const formatError = "Проверьте адрес почты. Пример: name@mail.ru"

// Только для создания аккаунта. У существующих демопользователей адреса .local.
export const newEmailSchema = z.string({ error: formatError })
  .trim()
  .toLowerCase()
  .max(254, "Адрес почты слишком длинный")
  .pipe(z.email(formatError))
  .pipe(z.string().superRefine((email, ctx) => {
    const [name, domain] = email.split("@")
    const labels = domain.split(".")
    const zone = labels[labels.length - 1]
    if (name.length > 64 || labels.some(label => label.length > 63 || label.endsWith("-"))) {
      ctx.addIssue({ code: "custom", message: formatError })
    } else if (!zones.has(zone)) {
      ctx.addIssue({ code: "custom", message: `Проверьте окончание адреса. Доменная зона .${zone} не найдена.` })
    } else if (/(^|\.)example\.(com|org|net)$/.test(domain)) {
      ctx.addIssue({ code: "custom", message: "Это адрес для примеров. Укажите свою почту." })
    }
  }))

// Сходство с известным доменом само по себе не делает адрес ошибочным.
const typos = new Map([
  ["gmial.com", "gmail.com"], ["gamil.com", "gmail.com"], ["gmai.com", "gmail.com"],
  ["yadnex.ru", "yandex.ru"], ["yandxe.ru", "yandex.ru"],
  ["mial.ru", "mail.ru"], ["mai.ru", "mail.ru"],
  ["outlok.com", "outlook.com"], ["iclod.com", "icloud.com"],
])

export function suggestedDomain(email: string) {
  return typos.get(email.split("@")[1])
}
