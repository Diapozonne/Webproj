"use client"

import { NewEmailInput } from "@/components/new-email-input"
import { useState } from "react"
import { Eye, EyeOff } from "lucide-react"
import { login, register } from "@/server/auth-actions"
import s from "./landing.module.css"

type Intent = { order?: boolean; category?: string; device?: string }

export function LoginForm(props: Intent) {
  return <AuthForm {...props} creating={false} />
}

export function RegisterForm(props: Intent) {
  return <AuthForm {...props} creating />
}

function AuthForm({ order, category, device, creating }: Intent & { creating: boolean }) {
  const [visible, setVisible] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <form onSubmit={async event => {
      event.preventDefault()
      if (pending) return
      const data = new FormData(event.currentTarget)
      setPending(true)
      setError(null)
      try {
        // Сервер проверяет данные и сам перенаправляет пользователя после успеха.
        const result = await (creating ? register(data) : login(data))
        if (result && !result.ok) setError(result.error)
      } finally {
        setPending(false)
      }
    }}>
      {order && <input type="hidden" name="orderCategory" value={category ?? ""} />}
      {order && device && <input type="hidden" name="device" value={device} />}
      {creating && <label>Имя
        <input name="name" autoComplete="name" placeholder="Как к вам обращаться" minLength={2} required />
      </label>}
      <label>Почта
        {creating ? <NewEmailInput /> : (
          <input name="email" type="email" autoComplete="username" placeholder="name@example.com" required />
        )}
      </label>
      {creating && <label>Телефон
        <input name="phone" type="tel" autoComplete="tel" placeholder="+7 (___) ___-__-__" minLength={6} required />
      </label>}
      <div>
        <label htmlFor="auth-password">Пароль</label>
        <div className={s.password}>
          <input id="auth-password" name="password" type={visible ? "text" : "password"}
            minLength={creating ? 8 : undefined} autoComplete={creating ? "new-password" : "current-password"}
            placeholder={creating ? "Не менее 8 символов" : "Введите пароль"} required />
          <button type="button" aria-label={visible ? "Скрыть пароль" : "Показать пароль"}
            onClick={() => setVisible(!visible)}>
            {visible ? <EyeOff size={21} /> : <Eye size={21} />}
          </button>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <button className={s.button} type="submit" disabled={pending}>
        {creating ? (pending ? "Создаём аккаунт…" : "Создать аккаунт") : (pending ? "Входим…" : "Войти")}
      </button>
    </form>
  )
}
