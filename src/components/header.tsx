import Link from "next/link"
import { MapPin } from "lucide-react"
import { BRAND } from "@/lib/brand"
import s from "./landing.module.css"

export function Logo() {
  return <Link className={s.logo} href="/" aria-label={BRAND + " — главная"}>
    {BRAND.slice(0, 3)}<span>{BRAND.slice(3)}</span>
  </Link>
}

export function Header({ account }: { account: string }) {
  return <header className={s.header}>
    <div className={s.wrap}>
      <Logo />
      <nav aria-label="Основная навигация">
        <a href="#products">Услуги</a>
        <a href="#prices">Цены</a>
        <a href="#map">Контакты</a>
        <Link href={account}>{account === "/login" ? "Вход" : "Кабинет"}</Link>
      </nav>
      <a className={s.city} href="#map"><MapPin size={20} />Новосибирск</a>
    </div>
  </header>
}
