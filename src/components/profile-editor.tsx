"use client"

import { useState } from "react"
import { saveAddress, updateProfile } from "@/server/actions"
import { OrderMap } from "@/components/order-map"
import { Button, Card, Field, Input, PageHeader } from "@/components/ui"

export function ProfileEditor({
  name,
  phone,
  addresses,
}: {
  name: string
  phone: string
  addresses: { id: string; label: string; city: string; street: string; lat: number; lng: number }[]
}) {
  const [point, setPoint] = useState({ lat: addresses[0]?.lat ?? 55.0303, lng: addresses[0]?.lng ?? 82.9204 })
  const [message, setMessage] = useState<string | null>(null)
  return (
    <>
      <PageHeader eyebrow="Профиль" title="Контакты и адреса" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <form
            className="grid gap-3"
            onSubmit={async (event) => {
              event.preventDefault()
              const form = new FormData(event.currentTarget)
              const result = await updateProfile({ name: String(form.get("name")), phone: String(form.get("phone")) })
              setMessage(result.ok ? "Сохранено" : result.error)
            }}
          >
            <Field label="Имя"><Input name="name" defaultValue={name} /></Field>
            <Field label="Телефон"><Input name="phone" defaultValue={phone} /></Field>
            <Button type="submit">Сохранить</Button>
          </form>
          <ul className="mt-4 grid gap-2 text-sm">
            {addresses.map((address) => <li key={address.id}>{address.label}: {address.city}, {address.street}</li>)}
          </ul>
        </Card>
        <Card>
          <form
            className="grid gap-3"
            onSubmit={async (event) => {
              event.preventDefault()
              const form = new FormData(event.currentTarget)
              const result = await saveAddress({
                label: String(form.get("label") ?? "Дом"),
                city: String(form.get("city") ?? "Новосибирск"),
                street: String(form.get("street") ?? ""),
                lat: point.lat,
                lng: point.lng,
              })
              setMessage(result.ok ? "Адрес добавлен" : result.error)
            }}
          >
            <Field label="Название"><Input name="label" placeholder="Дом" /></Field>
            <Field label="Город"><Input name="city" defaultValue="Новосибирск" /></Field>
            <Field label="Улица"><Input name="street" /></Field>
            <OrderMap center={point} markers={[{ id: "a", lat: point.lat, lng: point.lng, label: "А", color: "var(--walnut)" }]} onPick={(lat, lng) => setPoint({ lat, lng })} />
            <Button type="submit">Добавить адрес</Button>
          </form>
        </Card>
      </div>
      {message ? <p className="mt-3 text-sm">{message}</p> : null}
    </>
  )
}
