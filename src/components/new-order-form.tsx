"use client"

import Image from "next/image"
import { Smartphone, Wrench } from "lucide-react"
import { devices } from "@/lib/service-items"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { createOrder } from "@/server/actions"
import { OrderMap } from "@/components/order-map"
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui"

type Fault = { id: string; name: string }
type Category = { slug: string; id: string; name: string; faults: Fault[] }
type Address = { id: string; label: string; city: string; street: string; lat: number; lng: number }

const CENTER = { lat: 55.0303, lng: 82.9204 }

export function NewOrderForm({
  categories,
  addresses,
  initial,
}: {
  categories: Category[]
  addresses: Address[]
  initial?: { device?: string; categoryId?: string; description?: string; addressId?: string }
}) {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? categories[0]?.id ?? "")
  const [device, setDevice] = useState(initial?.device ?? "")
  const category = categories.find(item => item.id === categoryId)
  const availableDevices = devices.filter(([, slug]) => slug === category?.slug)
  const service = availableDevices.find(([key]) => key === device)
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
  const faults = category?.faults ?? []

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
      description: service ? "Ремонт " + service[2] + ". " + description : description,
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
      <ol className="order-steps" aria-label="Шаги оформления">
        {["Техника", "Проблема", "Адрес"].map((label, index) => (
          <li key={label} aria-current={index === step ? "step" : undefined}>{index + 1}. {label}</li>
        ))}
      </ol>
      {step === 0 ? (
        <div className="grid gap-5">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {categories.map(category => {
              const image = devices.find(([, slug]) => slug === category.slug)?.[0]
              return (
                <button key={category.id} type="button" className="device-choice"
                  aria-pressed={categoryId === category.id}
                  onClick={() => {
                    if (categoryId !== category.id) {
                      setCategoryId(category.id)
                      setDevice("")
                      setFaultTypeId("")
                    }
                  }}>
                  <div>{image === "mobile" ? <Smartphone size={68} /> :
                    image ? <Image alt="" width={100} height={100} unoptimized src={`/service/ii-${image}.png`} /> : <Wrench size={52} />}</div>
                  <span>{category.name}</span>
                </button>
              )
            })}
          </div>
          {availableDevices.length > 0 && <Field label="Услуга">
            <Select value={device} onChange={event => setDevice(event.target.value)}>
              <option value="">Другая или не знаю точно</option>
              {availableDevices.map(([key, , title]) => <option key={key} value={key}>Ремонт {title}</option>)}
            </Select>
          </Field>}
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
          {service && <p className="font-semibold text-copper">Ремонт {service[2]}</p>}
          <Field label="Что случилось" hint="Напишите хотя бы 10 символов.">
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
                markers={[{ id: "pin", lat: point.lat, lng: point.lng, label: "А", color: "var(--walnut)" }]}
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
          <Button type="button" disabled={!categoryId || (step === 1 && description.trim().length < 10)} onClick={() => setStep((value) => value + 1)}>Дальше</Button>
        ) : (
          <Button type="button" onClick={() => void submit()} disabled={pending}>{pending ? "Отправляем…" : "Создать заказ"}</Button>
        )}
      </div>
    </Card>
  )
}
