"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { createOrder } from "@/server/actions"
import { OrderMap } from "@/components/order-map"
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui"

type Fault = { id: string; name: string }
type Category = { id: string; name: string; faults: Fault[] }
type Address = { id: string; label: string; city: string; street: string; lat: number; lng: number }

const CENTER = { lat: 55.0303, lng: 82.9204 }

export function NewOrderForm({
  categories,
  addresses,
  initial,
}: {
  categories: Category[]
  addresses: Address[]
  initial?: { categoryId?: string; description?: string; addressId?: string }
}) {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? categories[0]?.id ?? "")
  const [faultTypeId, setFaultTypeId] = useState("")
  const [description, setDescription] = useState(initial?.description ?? "")
  const [urgency, setUrgency] = useState<"NORMAL" | "URGENT" | "EMERGENCY">("NORMAL")
  const [budget, setBudget] = useState("")
  const [desiredAt, setDesiredAt] = useState("")
  const [addressId, setAddressId] = useState(initial?.addressId ?? "")
  const [city, setCity] = useState("Новосибирск")
  const [street, setStreet] = useState("")
  const [point, setPoint] = useState(CENTER)
  const [query, setQuery] = useState("")
  const [hits, setHits] = useState<{ label: string; lat: number; lng: number }[]>([])
  const [files, setFiles] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const faults = useMemo(() => categories.find((item) => item.id === categoryId)?.faults ?? [], [categories, categoryId])

  async function search() {
    const response = await fetch(`/api/geocode?q=${encodeURIComponent(`${city} ${query}`)}`)
    setHits((await response.json()) as { label: string; lat: number; lng: number }[])
  }

  async function submit() {
    setPending(true)
    setError(null)
    const result = await createOrder({
      categoryId,
      faultTypeId: faultTypeId || undefined,
      description,
      urgency,
      budget: budget ? Number(budget) : undefined,
      desiredAt: desiredAt || undefined,
      addressId: addressId || undefined,
      address: addressId
        ? undefined
        : { label: "Заказ", city, street, lat: point.lat, lng: point.lng, save: true },
      mediaUrls: files,
    })
    setPending(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    router.push(`/client/orders/${result.id}`)
    router.refresh()
  }

  return (
    <Card>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-copper">Шаг {step + 1} из 3</p>
      {step === 0 ? (
        <div className="mt-4 grid gap-4">
          <div className="grid gap-2 sm:grid-cols-2">
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => setCategoryId(category.id)}
                className={`rounded-2xl border px-4 py-4 text-left ${categoryId === category.id ? "border-copper bg-orange-50" : "border-line bg-white"}`}
              >
                {category.name}
              </button>
            ))}
          </div>
          <Field label="Неисправность">
            <Select value={faultTypeId} onChange={(event) => setFaultTypeId(event.target.value)}>
              <option value="">Не знаю точно</option>
              {faults.map((fault) => (
                <option key={fault.id} value={fault.id}>{fault.name}</option>
              ))}
            </Select>
          </Field>
        </div>
      ) : null}
      {step === 1 ? (
        <div className="mt-4 grid gap-4">
          <Field label="Что случилось">
            <Textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Когда началось, что уже пробовали" />
          </Field>
          <Field label="Срочность">
            <Select value={urgency} onChange={(event) => setUrgency(event.target.value as typeof urgency)}>
              <option value="NORMAL">Обычная</option>
              <option value="URGENT">Срочно</option>
              <option value="EMERGENCY">Авария</option>
            </Select>
          </Field>
          <Field label="Бюджет, ₽" hint="Необязательно">
            <Input value={budget} onChange={(event) => setBudget(event.target.value)} inputMode="numeric" />
          </Field>
          <label className="text-sm">
            Фото или видео
            <input
              className="mt-1 block"
              type="file"
              accept="image/*,video/mp4,video/webm"
              multiple
              onChange={async (event) => {
                const urls: string[] = []
                for (const file of Array.from(event.target.files ?? []).slice(0, 4)) {
                  const body = new FormData()
                  body.set("file", file)
                  const response = await fetch("/api/upload", { method: "POST", body })
                  const json = (await response.json()) as { url?: string }
                  if (json.url) urls.push(json.url)
                }
                setFiles(urls)
              }}
            />
          </label>
        </div>
      ) : null}
      {step === 2 ? (
        <div className="mt-4 grid gap-4">
          <Field label="Сохранённый адрес">
            <Select value={addressId} onChange={(event) => setAddressId(event.target.value)}>
              <option value="">Новый адрес</option>
              {addresses.map((address) => (
                <option key={address.id} value={address.id}>{address.label}: {address.street}</option>
              ))}
            </Select>
          </Field>
          {!addressId ? (
            <>
              <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Улица и дом" />
                <Button type="button" variant="ghost" onClick={() => void search()}>Найти</Button>
              </div>
              {hits.map((hit) => (
                <button
                  key={`${hit.lat}-${hit.lng}`}
                  type="button"
                  className="rounded-xl border border-line px-3 py-2 text-left text-sm"
                  onClick={() => {
                    setPoint({ lat: hit.lat, lng: hit.lng })
                    setStreet(hit.label)
                  }}
                >
                  {hit.label}
                </button>
              ))}
              <Field label="Город">
                <Input value={city} onChange={(event) => setCity(event.target.value)} />
              </Field>
              <Field label="Улица, дом">
                <Input value={street} onChange={(event) => setStreet(event.target.value)} />
              </Field>
              <OrderMap
                center={point}
                markers={[{ id: "pin", lat: point.lat, lng: point.lng, label: "А", color: "#c4622d" }]}
                onPick={(lat, lng) => setPoint({ lat, lng })}
              />
              <p className="text-xs text-muted">Точка на карте: {point.lat.toFixed(5)}, {point.lng.toFixed(5)}. Можно поставить её нажатием.</p>
            </>
          ) : null}
          <Field label="Желаемое время">
            <Input type="datetime-local" value={desiredAt} onChange={(event) => setDesiredAt(event.target.value)} />
          </Field>
        </div>
      ) : null}
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      <div className="mt-5 flex gap-2">
        {step > 0 ? <Button type="button" variant="ghost" onClick={() => setStep((value) => value - 1)}>Назад</Button> : null}
        {step < 2 ? (
          <Button type="button" onClick={() => setStep((value) => value + 1)}>Дальше</Button>
        ) : (
          <Button type="button" onClick={() => void submit()} disabled={pending}>{pending ? "Отправляем…" : "Создать заказ"}</Button>
        )}
      </div>
    </Card>
  )
}
