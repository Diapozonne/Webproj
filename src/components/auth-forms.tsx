"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { login, register } from "@/server/auth-actions"
import { Button, Field, Input } from "@/components/ui"

export function LoginForm() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  return (
    <form
      className="grid gap-5"
      onSubmit={async (event) => {
        event.preventDefault()
        setPending(true)
        const body = new FormData()
        body.set("email", email)
        body.set("password", password)
        const result = await login(body)
        setPending(false)
        if (result && !result.ok) setError(result.error)
      }}
    >
      <Field label="Почта">
        <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" required />
      </Field>
      <Field label="Пароль">
        <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
      </Field>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit" size="lg" disabled={pending}>{pending ? "Входим…" : "Войти"}</Button>
    </form>
  )
}

export function RegisterForm() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault()
        const result = await register(new FormData(event.currentTarget))
        if (result && !result.ok) setError(result.error)
        else router.refresh()
      }}
    >
      <Field label="Имя"><Input name="name" required /></Field>
      <Field label="Почта"><Input name="email" type="email" required /></Field>
      <Field label="Телефон"><Input name="phone" required /></Field>
      <Field label="Пароль"><Input name="password" type="password" minLength={8} required /></Field>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit" size="lg">Создать аккаунт</Button>
    </form>
  )
}
