// Карточка задаёт вид устройства. Доступность категории проверяем по каталогу Prisma.
export const devices = [
  ["hol", "appliances", "холодильников"],
  ["stir", "appliances", "стиральных машин"],
  ["posud", "appliances", "посудомоечных машин"],
  ["plita", "appliances", "электроплит"],
  ["var", "appliances", "варочных панелей"],
  ["duh", "appliances", "духовых шкафов"],
  ["cof", "appliances", "кофемашин"],
  ["sush", "appliances", "сушильных машин"],
  ["vod", "appliances", "водонагревателей"],
  ["kond", "appliances", "кондиционеров"],
  ["tv", "tv", "телевизоров"],
  ["comp", "laptops", "компьютеров"],
  ["nout", "laptops", "ноутбуков"],
  ["mobile", "phones", "смартфонов и планшетов"],
] as const

export function orderLink(category?: string | null, device?: string) {
  const params = new URLSearchParams({ order: "1" })
  if (category) params.set("category", category)
  if (device) params.set("device", device)
  return "/register?" + params.toString()
}
