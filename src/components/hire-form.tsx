"use client"

import { NewEmailInput } from "@/components/new-email-input"
import { useState } from "react"
import Link from "next/link"
import { createStaff } from "@/server/actions"
import { Button, Card, Field, Input, Select } from "@/components/ui"

type Option = { id: string; name: string }

export function HireForm({
  categories,
  zones,
  mentors,
}: {
  categories: Option[]
  zones: Option[]
  mentors: Option[]
}) {
  const [role, setRole] = useState<"MASTER" | "LOGIST" | "ADMIN">("MASTER")
  const [categoriesPicked, setCategoriesPicked] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [created, setCreated] = useState<{ userId: string; email: string; password: string } | null>(null)

  if (created) {
    return (
      <Card>
        <h2 className="font-display text-2xl">Доступ выдан</h2>
        <p className="mt-2 text-sm">Пароль показывается один раз. Для мастера статус — «ожидает верификации», пока вы не подтвердите карточку.</p>
        <dl className="mt-4 grid gap-2 text-sm">
          <div><dt className="text-muted">Почта</dt><dd className="font-medium">{created.email}</dd></div>
          <div><dt className="text-muted">Временный пароль</dt><dd className="font-display text-xl">{created.password}</dd></div>
        </dl>
        <Link href={`/director/staff/${created.userId}`} className="mt-4 inline-flex text-copper">Открыть карточку</Link>
      </Card>
    )
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        setPending(true)
        const result = await createStaff({
          role,
          name: String(form.get("name") ?? ""),
          email: String(form.get("email") ?? ""),
          phone: String(form.get("phone") ?? ""),
          hiredAt: String(form.get("hiredAt") ?? ""),
          title: String(form.get("title") ?? ""),
          team: String(form.get("team") ?? ""),
          zoneId: String(form.get("zoneId") ?? ""),
          level: String(form.get("level") ?? "JUNIOR") as "JUNIOR",
          hourlyRate: Number(form.get("hourlyRate") ?? 1500),
          serviceRadiusKm: Number(form.get("radius") ?? 12),
          mentorId: String(form.get("mentorId") ?? ""),
          documentTitle: String(form.get("document") ?? ""),
          categoryIds: categoriesPicked,
          confirm: form.get("confirm") === "on",
        })
        setPending(false)
        if (!result.ok) setError(result.error)
        else setCreated({ userId: result.userId, email: result.email, password: result.password })
      }}
    >
      <Card className="grid gap-4">
        <Field label="Роль">
          <Select value={role} onChange={(event) => setRole(event.target.value as typeof role)}>
            <option value="MASTER">Мастер</option>
            <option value="LOGIST">Логист</option>
            <option value="ADMIN">Администратор</option>
          </Select>
        </Field>
        <Field label="ФИО"><Input name="name" required /></Field>
        <Field label="Почта"><NewEmailInput /></Field>
        <Field label="Телефон"><Input name="phone" required /></Field>
        <Field label="Дата выхода"><Input name="hiredAt" type="date" required /></Field>
        <Field label="Команда / бригада"><Input name="team" /></Field>
        {role === "MASTER" ? (
          <>
            <Field label="Уровень">
              <Select name="level" defaultValue="JUNIOR">
                <option value="JUNIOR">Стажёр</option>
                <option value="MIDDLE">Специалист</option>
                <option value="SENIOR">Старший мастер</option>
                <option value="EXPERT">Эксперт</option>
              </Select>
            </Field>
            <Field label="Зона">
              <Select name="zoneId">
                {zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.name}</option>)}
              </Select>
            </Field>
            <Field label="Ставка, ₽/час"><Input name="hourlyRate" type="number" defaultValue={1500} /></Field>
            <Field label="Радиус, км"><Input name="radius" type="number" defaultValue={12} /></Field>
            <Field label="Наставник">
              <Select name="mentorId">
                <option value="">Без наставника</option>
                {mentors.map((mentor) => <option key={mentor.id} value={mentor.id}>{mentor.name}</option>)}
              </Select>
            </Field>
            <fieldset>
              <legend className="text-sm font-medium">Специализации</legend>
              <div className="mt-2 grid gap-2">
                {categories.map((category) => (
                  <label key={category.id} className="flex gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={categoriesPicked.includes(category.id)}
                      onChange={(event) => {
                        setCategoriesPicked((current) =>
                          event.target.checked ? [...current, category.id] : current.filter((id) => id !== category.id),
                        )
                      }}
                    />
                    {category.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <Field label="Документ"><Input name="document" placeholder="Паспорт, сертификат" /></Field>
          </>
        ) : (
          <Field label="Должность"><Input name="title" placeholder={role === "LOGIST" ? "Логист" : "Администратор"} /></Field>
        )}
        <label className="flex items-start gap-2 text-sm">
          <input name="confirm" type="checkbox" required className="mt-1" />
          Подтверждаю кадровое действие. Оно будет записано в журнал критических операций.
        </label>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button type="submit" disabled={pending}>{pending ? "Создаём…" : "Добавить сотрудника"}</Button>
      </Card>
    </form>
  )
}
