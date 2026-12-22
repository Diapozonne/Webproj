import Link from "next/link"
import { ServiceCatalog } from "@/components/service-catalog"
import { ServiceInfo } from "@/components/service-info"
import { orderLink } from "@/lib/service-items"
import { homeFor, type AppRole } from "@/lib/permissions"
import { currentUser } from "@/server/guard"
import { prisma } from "@/lib/prisma"
import { Header, Logo } from "@/components/header"
import { Hero } from "@/hero"
import s from "@/components/landing.module.css"

const questions = [
  ["Что указать в заявке?", "Выберите вид техники, укажите модель и опишите поломку. Если на дисплее есть код ошибки, приложите его фото."],
  ["Можно ли выбрать время выезда?", "Да. Укажите желаемую дату и время при оформлении заявки. Детали можно уточнить в чате заказа."],
  ["Как узнать точную стоимость?", "В таблице указаны базовые тарифы. После диагностики мастер предложит цену в карточке заказа. Вы сможете принять её или отказаться."],
  ["Где посмотреть, когда приедет мастер?", "Откройте заказ в личном кабинете. Когда мастер отправится к вам и включит передачу геопозиции, его положение появится на карте."],
  ["Как оставить отзыв?", "После передачи техники подтвердите завершение заказа в кабинете, поставьте оценку и напишите отзыв."],
]

export default async function HomePage() {
  const user = await currentUser()
  const account = user ? homeFor(user.role as AppRole) : "/login"

  // Читаем только действующие услуги и опубликованные отзывы.
  const [categories, tariffs, reviews, zones] = await Promise.all([
    prisma.serviceCategory.findMany({ where: { active: true }, select: { id: true, name: true, slug: true }, orderBy: { name: "asc" } }),
    prisma.tariff.findMany({
      where: { active: true, OR: [{ categoryId: null }, { category: { active: true } }] },
      orderBy: { basePrice: "asc" },
    }),
    prisma.review.findMany({
      where: { status: "PUBLISHED", text: { not: null } },
      select: { id: true, text: true, rating: true, order: { select: { category: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" }, take: 3,
    }),
    prisma.zone.findMany({ where: { city: "Новосибирск" }, select: { id: true, name: true, lat: true, lng: true }, orderBy: { name: "asc" } }),
  ])

  return <div className={s.site}>
    <Header account={account} />
    <main>
      <Hero />
      <ServiceCatalog categories={categories} />
      <ServiceInfo zones={zones} />

      <section id="prices" className={s.wrap + " " + s.extra}>
        <h2>Цены на <span>ремонт</span></h2>
        {tariffs.map(t => <Link key={t.id} className={s.row} href={orderLink(t.categoryId)}>
          {t.name}<strong>от {t.basePrice.toLocaleString("ru-RU")} ₽</strong>
        </Link>)}
        {!tariffs.length && <p>Мастер уточнит стоимость после диагностики.</p>}
      </section>

      <section id="faq" className={s.wrap + " " + s.extra}>
        <h2>Популярные <span>вопросы</span></h2>
        {questions.map(([question, answer]) => <details key={question}>
          <summary>{question}</summary><p>{answer}</p>
        </details>)}
      </section>

      {reviews.length > 0 && <section className={s.wrap + " " + s.extra}>
        <h2>Отзывы</h2>
        {reviews.map(review => <article key={review.id}>
          <b>{review.order.category.name} · {review.rating} из 5</b>
          <p>{review.text}</p>
        </article>)}
      </section>}
    </main>
    <footer><div className={s.wrap}>
      <Logo />
      <div><h3>Навигация</h3>
        <a href="#products">Услуги</a><a href="#prices">Цены</a>
        <a href="#map">Контакты</a><a href="#faq">Вопросы</a>
      </div>
      <div><h3>Клиентам</h3>
        <Link href={account}>Личный кабинет</Link>
        <Link href={orderLink()}>Оформить заявку</Link>
      </div>
    </div></footer>
  </div>
}
