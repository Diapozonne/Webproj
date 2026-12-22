import Link from "next/link"
import Image from "next/image"
import { Smartphone, Wrench } from "lucide-react"
import { devices, orderLink } from "@/lib/service-items"
import s from "./landing.module.css"

type Category = { id: string; slug: string; name: string }

export function ServiceCatalog({ categories }: { categories: Category[] }) {
  const cards = devices.flatMap(([key, slug, name]) => {
    const category = categories.find(c => c.slug === slug)
    return category ? [{ key, slug, name: "Ремонт " + name, id: category.id }] : []
  })
  const groups = [
    { title: "Ремонт бытовой техники", items: cards.filter(c => c.slug === "appliances") },
    { title: "Ремонт электроники", items: cards.filter(c => c.slug !== "appliances") },
    { title: "Другие услуги", items: categories.filter(c => !cards.some(card => card.id === c.id)).map(c => ({ ...c, key: "" })) },
  ]
  return <div id="products" className={s.wrap + " " + s.products}>
    <h2>Основные <span>услуги</span> сервиса</h2>
    {!categories.length && <p>Сейчас нет доступных категорий.</p>}
    {groups.filter(group => group.items.length).map(group =>
      <section key={group.title}>
        <h3>{group.title}</h3>
        <ul className={s.cards}>
          {group.items.map(({ id, key, name }) => <li key={key || id}>
            <Link href={orderLink(id, key)}>
              <div>{key === "mobile" ? <Smartphone /> : !key ? <Wrench /> :
                <Image src={`/service/ii-${key}.png`} alt="" width={200} height={190} unoptimized />}</div>
              <span>{name}</span>
            </Link>
          </li>)}
        </ul>
      </section>
    )}
  </div>
}
