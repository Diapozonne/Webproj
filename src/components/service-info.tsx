import { CalendarClock, House, ReceiptText, MapPinned, MessagesSquare, History, ClipboardPenLine, Truck, Wrench, CircleCheckBig } from "lucide-react"
import Link from "next/link"
import { OrderMap } from "./order-map"
import { orderLink } from "@/lib/service-items"
import s from "./landing.module.css"

const reasons = [
  [CalendarClock, "Удобное время", "Укажите желаемую дату и время приезда. Если техника нужна срочно, выберите срочный выезд при оформлении заявки."],
  [House, "Ремонт на дому", "Опишите поломку и приложите фотографии. Мастер увидит их до выезда и сможет подготовиться к диагностике."],
  [ReceiptText, "Согласование цены", "После диагностики мастер предложит цену в карточке заказа. Вы сможете подтвердить её или отказаться от ремонта."],
  [MapPinned, "Мастер в вашем районе", "Логист учитывает зону обслуживания и загрузку мастеров. Когда специалист поедет к вам, его маршрут можно будет увидеть на карте."],
  [MessagesSquare, "Связь с мастером", "Уточните модель устройства, отправьте фото или задайте вопрос в чате. Сообщения сохраняются в карточке заказа."],
  [History, "История обслуживания", "Откройте завершённый заказ, чтобы проверить дату ремонта и стоимость работ, оставить отзыв или оформить повторный вызов."],
] as const
const steps = [
  [ClipboardPenLine, "Вы оставляете заявку", "Выберите технику, укажите адрес и опишите поломку"],
  [Truck, "Приезжает мастер", "Проводит диагностику и предлагает цену"],
  [Wrench, "Оказание услуги", "После согласования мастер ремонтирует технику"],
  [CircleCheckBig, "Приёмка работы", "Проверьте результат и оцените работу мастера"],
] as const

export function ServiceInfo({ zones }: { zones: {id:string; name:string; lat:number; lng:number}[] }) {
  return <>
    <section className={s.contact} id="map">
      <OrderMap className={s.map} center={{lat:55.0303,lng:82.9204}}
        markers={zones.map((zone, i) => ({...zone, color:"var(--walnut)", label:String(i+1), title:zone.name}))} />
      <div className={s.contactBox}>
        <h2>Контактные данные</h2>
        <p><b>Город</b> Новосибирск</p>
        {zones.length > 0 && <p><b>Зоны выезда</b> {zones.map(z => z.name).join(", ")}</p>}
        <p><b>Связь с мастером</b> <Link href="/login">Чат в личном кабинете</Link></p>
        <Link href={orderLink()} className={s.button}>Вызвать мастера</Link>
      </div>
    </section>
    <section className={s.wrap + " " + s.reasons}>
      <h2>Ключевые <span>преимущества</span> нашего сервиса</h2>
      <div>{reasons.map(([Icon, title, text]) => <article key={title}>
        <Icon size={37} strokeWidth={1.6} aria-hidden="true" />
        <div><h3>{title}</h3><p>{text}</p></div>
      </article>)}</div>
    </section>
    <section className={s.wrap + " " + s.steps}>
      <h2><span>Порядок</span> оказания услуг</h2>
      <ol>{steps.map(([Icon, title, text]) => <li key={title}>
        <Icon size={84} strokeWidth={1.5} aria-hidden="true" />
        <h3>{title}</h3><p>{text}</p>
      </li>)}</ol>
    </section>
  </>
}
