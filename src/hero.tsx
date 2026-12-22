import Image from "next/image"
import { BadgeCheck, Wallet, ClipboardList, UserRoundCheck } from "lucide-react"
import s from "@/components/landing.module.css"
const benefits = [
  [BadgeCheck, "Качество", <>Вы проверяете технику и <strong>подтверждаете ремонт</strong> в личном кабинете</>],
  [Wallet, "Доступные цены", <>Мастер согласует с вами <strong>стоимость работ</strong> до начала ремонта</>],
  [ClipboardList, "Ваш заказ", <>Вся история ремонта и <strong>переписка с мастером</strong> в одном месте</>],
  [UserRoundCheck, "Подбор мастера", <>Логист подберёт специалиста <strong>по виду техники</strong> и вашему адресу</>],
] as const

export function Hero() {
  return <>
    <section className={s.hero}>
      <div className={s.wrap}>
        <Image src="/service/master.png" alt="" width={270} height={404} unoptimized preload />
        <h1>Ремонт бытовой техники и электроники <span>в Новосибирске</span></h1>
        <p>Обслуживание и ремонт техники <strong>на дому</strong> или <strong>в мастерской</strong>. Выберите услугу и следите за заказом <strong>онлайн</strong>!</p>
      </div>
    </section>
    <ul className={s.benefits + " " + s.wrap}>
      {benefits.map(([Icon, title, text]) => <li key={title}>
        <Icon size={84} strokeWidth={1.5} aria-hidden="true" />
        <b>{title}</b>
        <p>{text}</p>
      </li>)}
    </ul>
  </>
}
