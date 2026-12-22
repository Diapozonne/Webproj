import Image from "next/image"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { LoginForm, RegisterForm } from "./auth-forms"
import { ServerSettingsButton } from "./server-settings"
import { Logo } from "./header"
import s from "./landing.module.css"

export type AuthQuery = { order?: string; category?: string; device?: string }

export function ClientDoor({ register, query }: { register: boolean; query: AuthQuery }) {
  // При переключении между формами сохраняем услугу, выбранную на главной.
  const order = query.order === "1"
  const category = typeof query.category === "string" ? query.category : ""
  const device = typeof query.device === "string" ? query.device : ""
  const suffix = order ? "?" + new URLSearchParams({ order: "1", category, device }) : ""
  const Form = register ? RegisterForm : LoginForm

  return (
    <div className={s.site}>
      <header className={s.header}>
        <nav className={s.wrap}>
          <Logo />
          <Link className={s.back} href="/"><ArrowLeft size={18} />На главную</Link>
        </nav>
      </header>
      <main className={s.door}>
        <div className={s.wrap}>
          <Image className={s.person} src="/service/master.png" alt="" width={321} height={480} unoptimized />
          <section className={s.auth}>
            <h1>{register ? "Регистрация" : "Личный кабинет"}</h1>
            <p>
              {order
                ? "После " + (register ? "регистрации" : "входа") + " откроется форма заявки."
                : register
                  ? "Создайте аккаунт, чтобы вызвать мастера и следить за ремонтом."
                  : "Введите почту и пароль для входа."}
            </p>
            <Form order={order} category={category} device={device} />
            <p className={s.switchForm}>
              {register ? "Уже есть аккаунт?" : "Нет аккаунта?"}{" "}
              <Link href={(register ? "/login" : "/register") + suffix}>
                {register ? "Войти" : "Зарегистрироваться"}
              </Link>
            </p>
            <ServerSettingsButton />
          </section>
        </div>
      </main>
    </div>
  )
}
