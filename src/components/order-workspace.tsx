"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ORDER_STATUSES, type OrderStatus } from "@/lib/order-machine"
import { MEDIA_LABEL, PRICE_LABEL, ROLE_LABEL, STATUS_LABEL, formatDate, formatMoney } from "@/lib/labels"
import { formatKm } from "@/lib/geo"
import type { CandidateView, OrderView } from "@/lib/types"
import {
  addMedia,
  approvePrice,
  declineOrder,
  forceStatus,
  proposePrice,
  rejectPrice,
  runAutoAssign,
  runManualAssign,
  runPublishPool,
  runRelease,
  sendMessage,
  transitionOrder,
} from "@/server/actions"
import { OrderMap } from "@/components/order-map"
import { StatusBadge } from "@/components/status-badge"
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui"

export function OrderWorkspace({ order, candidates }: { order: OrderView; candidates: CandidateView[] }) {
  const router = useRouter()
  const [comment, setComment] = useState("")
  const [price, setPrice] = useState(order.agreedPrice?.toString() ?? "")
  const [partsCost, setPartsCost] = useState("")
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null)
  const [receiptName, setReceiptName] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [rating, setRating] = useState(5)
  const [review, setReview] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [live, setLive] = useState<{ lat: number; lng: number } | null>(null)
  const [message, setMessage] = useState("")
  const [forceTo, setForceTo] = useState<OrderStatus>(order.status)

  useEffect(() => {
    const source = new EventSource(`/api/realtime?orderId=${order.id}`)
    source.onmessage = (event) => {
      const data = JSON.parse(event.data) as { type: string; lat?: number; lng?: number }
      if (data.type === "location" && data.lat != null && data.lng != null) {
        setLive({ lat: data.lat, lng: data.lng })
      } else if (data.type === "order" || data.type === "message") {
        router.refresh()
      }
    }
    return () => source.close()
  }, [order.id, router])

  async function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    setPending(true)
    setError(null)
    const result = await action()
    setPending(false)
    if (!result.ok) setError(result.error ?? "Не получилось")
    else {
      setComment("")
      router.refresh()
    }
  }

  const masterPoint = live ?? (order.masterLat != null && order.masterLng != null ? { lat: order.masterLat, lng: order.masterLng } : null)
  const markers = [
    { id: "client", lat: order.lat, lng: order.lng, label: "А", color: "var(--olive)", title: order.addressLine },
    ...(masterPoint ? [{ id: "master", lat: masterPoint.lat, lng: masterPoint.lng, label: "М", color: "var(--walnut)", title: order.masterName ?? "Мастер" }] : []),
  ]

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.8fr)]">
      <div className="grid gap-5">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-display text-2xl">{order.number}</p>
              <p className="text-sm text-muted">{order.category}{order.fault ? ` · ${order.fault}` : ""}</p>
            </div>
            <div className="flex gap-2">
              <StatusBadge value={order.urgency} kind="urgency" />
              <StatusBadge value={order.status} />
            </div>
          </div>
          <p className="mt-4 text-lg">{order.description}</p>
          <p className="mt-3 text-sm text-muted">{order.addressLine}</p>
          {order.desiredAt ? <p className="text-sm text-muted">Желаемое время: {formatDate(order.desiredAt)}</p> : null}
          {order.budget ? <p className="text-sm">Бюджет клиента: {formatMoney(order.budget)}</p> : null}
          {order.cancelReason ? <p className="mt-2 text-sm text-danger">Причина отмены: {order.cancelReason}</p> : null}
        </Card>

        {order.agreedPrice ? (
          <Card>
            <p className="text-sm text-muted">Стоимость ремонта</p>
            <p className="font-display text-3xl">{formatMoney(order.agreedPrice)}</p>
            <p className="text-sm">{PRICE_LABEL[order.priceStatus]}</p>
            {order.partsCost > 0 ? <p className="mt-2 text-sm">Себестоимость запчастей: {formatMoney(order.partsCost)}. Эта сумма возвращается мастеру полностью.</p> : null}
            {order.viewerIsClient && order.priceStatus === "PROPOSED" ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <Button onClick={() => run(() => approvePrice(order.id))} disabled={pending}>Согласовать</Button>
                <Button variant="danger" onClick={() => run(() => rejectPrice(order.id, comment || "Дорого"))} disabled={pending}>Отклонить</Button>
              </div>
            ) : null}
            {order.viewerIsMaster && order.status === "DIAGNOSIS_DONE" ? (
              <div className="mt-4 flex gap-2">
                <Input value={price} onChange={(event) => setPrice(event.target.value)} inputMode="numeric" />
                <Button variant="ghost" onClick={() => run(() => proposePrice(order.id, Number(price)))} disabled={pending}>Обновить цену</Button>
              </div>
            ) : null}
          </Card>
        ) : null}

        <Card>
          <h2 className="font-display text-xl">Действия</h2>
          <Field label="Комментарий к переходу">
            <Textarea value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Что сделано, причина, договорённость" />
          </Field>
          {order.viewerIsMaster && order.status === "ASSIGNED" ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Button size="lg" disabled={pending} onClick={() => run(() => transitionOrder({ orderId: order.id, to: "ACCEPTED", comment }))}>Принял заказ</Button>
              <Button size="lg" variant="danger" disabled={pending} onClick={() => run(() => declineOrder(order.id, comment || "Не могу взять"))}>Отказаться</Button>
            </div>
          ) : null}
          {order.viewerRole === "MASTER" && order.status === "POOL" && !order.masterId ? (
            <Button className="mt-3" size="lg" disabled={pending} onClick={() => run(() => transitionOrder({ orderId: order.id, to: "ACCEPTED", comment }))}>Взять заказ</Button>
          ) : null}
          <div className="mt-3 grid gap-2">
            {order.actions.map((action) => (
              <div key={action.to} className="grid gap-2">
                {action.needsPrice ? (
                  <Field label="Согласуемая стоимость, ₽">
                    <Input value={price} onChange={(event) => setPrice(event.target.value)} inputMode="numeric" />
                  </Field>
                ) : null}
                {action.needsCost ? (
                  <div className="grid gap-2">
                    <Field label="Себестоимость запчастей, ₽">
                      <Input value={partsCost} onChange={(event) => setPartsCost(event.target.value)} inputMode="numeric" placeholder="0, если ничего не покупали" />
                    </Field>
                    <label className="text-sm">
                      Чек
                      <input
                        className="mt-1 block w-full text-sm"
                        type="file"
                        accept="image/*,application/pdf"
                        onChange={async (event) => {
                          const file = event.target.files?.[0]
                          if (!file) return
                          setUploading(true)
                          setError(null)
                          const body = new FormData()
                          body.set("file", file)
                          const response = await fetch("/api/upload", { method: "POST", body })
                          const json = (await response.json()) as { url?: string; error?: string }
                          setUploading(false)
                          if (!response.ok || !json.url) {
                            setReceiptUrl(null)
                            setReceiptName(null)
                            setError(json.error ?? "Не удалось загрузить чек")
                            return
                          }
                          setReceiptUrl(json.url)
                          setReceiptName(file.name)
                        }}
                      />
                    </label>
                    {receiptName ? <p className="text-sm text-muted">Чек прикреплён: {receiptName}</p> : null}
                    <p className="text-sm text-muted">Потраченное на ремонт вернётся вам целиком. Комиссия считается только с остатка.</p>
                  </div>
                ) : null}
                {action.needsReview && order.viewerIsClient ? (
                  <div className="grid gap-2">
                    <div className="flex gap-1 text-2xl">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button key={star} type="button" className={star <= rating ? "text-copper" : "text-line"} onClick={() => setRating(star)}>★</button>
                      ))}
                    </div>
                    <Textarea value={review} onChange={(event) => setReview(event.target.value)} placeholder="Отзыв о работе" />
                  </div>
                ) : null}
                {action.requiresApprovedPrice && order.priceStatus !== "APPROVED" ? (
                  <p className="text-sm text-muted">Кнопка станет рабочей после согласования стоимости клиентом.</p>
                ) : null}
                <Button
                  size="lg"
                  variant={action.intent === "danger" ? "danger" : action.intent === "ghost" ? "ghost" : "primary"}
                  disabled={pending || uploading || (action.requiresApprovedPrice && order.priceStatus !== "APPROVED")}
                  onClick={() =>
                    run(() =>
                      transitionOrder({
                        orderId: order.id,
                        to: action.to,
                        comment,
                        price: action.needsPrice ? Number(price) : null,
                        partsCost: action.needsCost ? (partsCost.trim() === "" ? null : Number(partsCost.replace(/\s/g, ""))) : null,
                        receiptUrl: action.needsCost ? receiptUrl : null,
                        rating: action.needsReview ? rating : null,
                        review: action.needsReview ? review : null,
                        lat: masterPoint?.lat,
                        lng: masterPoint?.lng,
                      }),
                    )
                  }
                >
                  {action.label}
                </Button>
              </div>
            ))}
          </div>
          {order.viewerIsMaster && order.status === "ON_THE_WAY" ? <TripSimulator orderId={order.id} target={{ lat: order.lat, lng: order.lng }} /> : null}
          {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
        </Card>

        {order.canAssign ? (
          <Card>
            <h2 className="font-display text-xl">Распределение</h2>
            <p className="mt-1 text-sm text-muted">Автоподбор фильтрует специализацию и зону, затем сортирует по расстоянию, рейтингу и загрузке. Ручной выбор может выйти за фильтр.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button disabled={pending} onClick={() => run(() => runAutoAssign(order.id))}>Ближайший мастер</Button>
              <Button variant="ghost" disabled={pending} onClick={() => run(() => runPublishPool(order.id))}>В свободный пул</Button>
              {order.masterId ? (
                <Button variant="danger" disabled={pending} onClick={() => run(() => runRelease(order.id, comment || "Переназначение"))}>Снять мастера</Button>
              ) : null}
            </div>
            <div className="mt-4 grid gap-2">
              {candidates.map((candidate) => (
                <div key={candidate.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line px-3 py-2">
                  <div>
                    <p className="font-medium">{candidate.name}</p>
                    <p className="text-xs text-muted">
                      {candidate.zoneName ?? "без зоны"} · {formatKm(candidate.distanceKm)} · рейтинг {candidate.rating.toFixed(1)} · загрузка {candidate.load}/{candidate.maxLoad}
                      {candidate.eligible ? "" : ` · ${candidate.reasons.join(", ")}`}
                    </p>
                  </div>
                  <Button variant={candidate.eligible ? "pine" : "ghost"} disabled={pending} onClick={() => run(() => runManualAssign(order.id, candidate.id))}>
                    Назначить
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        ) : null}

        <Card>
          <h2 className="font-display text-xl">Таймлайн</h2>
          <ol className="mt-4 grid gap-4 border-l border-line pl-4">
            {order.history.map((item) => (
              <li key={item.id} className="relative">
                <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-copper" />
                <p className="text-sm font-semibold">{STATUS_LABEL[item.toStatus] ?? item.toStatus}</p>
                <p className="text-xs text-muted">{item.actorName} · {formatDate(item.at)}</p>
                {item.comment ? <p className="mt-1 text-sm">{item.comment}</p> : null}
                {item.lat != null && item.lng != null ? <p className="text-xs text-muted">гео {item.lat.toFixed(5)}, {item.lng.toFixed(5)}</p> : null}
              </li>
            ))}
          </ol>
        </Card>

        <Card>
          <h2 className="font-display text-xl">Фотоотчёт</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {order.media.map((item) => (
              <a key={item.id} href={item.url} className="overflow-hidden rounded-2xl border border-line">
                {item.url.endsWith(".pdf") ? (
                  <span className="grid h-40 place-items-center bg-foam text-sm">PDF</span>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.url} alt={MEDIA_LABEL[item.kind] ?? item.kind} className="h-40 w-full object-cover" />
                )}
                <p className="px-3 py-2 text-xs">{MEDIA_LABEL[item.kind]}</p>
              </a>
            ))}
          </div>
          {order.viewerIsMaster ? <Uploader orderId={order.id} kind="BEFORE" label="Фото до" /> : null}
          {order.viewerIsMaster ? <Uploader orderId={order.id} kind="AFTER" label="Фото после" /> : null}
        </Card>
      </div>

      <div className="grid content-start gap-5">
        <OrderMap markers={markers} center={masterPoint ?? { lat: order.lat, lng: order.lng }} />
        <Card>
          <h2 className="font-display text-xl">Участники</h2>
          <p className="mt-3 text-sm">Клиент: {order.clientName}</p>
          {order.clientPhone ? <p className="text-sm">Телефон: {order.clientPhone}</p> : <p className="text-sm text-muted">Телефон откроется после принятия</p>}
          <p className="mt-2 text-sm">Мастер: {order.masterName ?? "не назначен"}</p>
          <p className="text-sm">Логист: {order.logistName ?? "не взят"}</p>
          {order.slaDeadline ? <p className="mt-2 text-xs text-muted">SLA реакции до {formatDate(order.slaDeadline)}</p> : null}
          {order.review ? <p className="mt-3 text-sm">Отзыв: {"★".repeat(order.review.rating)} {order.review.text}</p> : null}
        </Card>
        {order.canChat ? (
          <Card>
            <h2 className="font-display text-xl">Чат</h2>
            <div className="mt-3 grid max-h-80 gap-2 overflow-auto">
              {order.messages.map((item) => (
                <div key={item.id} className={item.own ? "justify-self-end rounded-2xl bg-copper px-3 py-2 text-sm text-white" : "rounded-2xl bg-foam px-3 py-2 text-sm"}>
                  <p className="text-xs opacity-70">{item.senderName} · {ROLE_LABEL[item.senderRole]}</p>
                  <p>{item.body}</p>
                </div>
              ))}
            </div>
            <form
              className="mt-3 flex gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                const text = message
                setMessage("")
                void run(() => sendMessage(order.id, text))
              }}
            >
              <Input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Написать" />
              <Button type="submit" disabled={pending}>ОК</Button>
            </form>
          </Card>
        ) : null}
        {order.canForce ? (
          <Card>
            <h2 className="font-display text-xl">Вмешательство</h2>
            <p className="mt-1 text-sm text-muted">Администратор может принудительно сменить статус. Запись попадёт в журнал как критическая.</p>
            <div className="mt-3 grid gap-2">
              <Select value={forceTo} onChange={(event) => setForceTo(event.target.value as OrderStatus)}>
                {ORDER_STATUSES.map((status) => (
                  <option key={status} value={status}>{STATUS_LABEL[status]}</option>
                ))}
              </Select>
              <Button variant="danger" disabled={pending} onClick={() => run(() => forceStatus({ orderId: order.id, to: forceTo, comment }))}>
                Применить статус
              </Button>
            </div>
          </Card>
        ) : null}
      </div>
    </div>
  )
}

function TripSimulator({ orderId, target }: { orderId: string; target: { lat: number; lng: number } }) {
  const [running, setRunning] = useState(false)
  useEffect(() => {
    if (!running) return
    const start = { lat: target.lat + 0.03, lng: target.lng - 0.025 }
    const begun = Date.now()
    const timer = setInterval(() => {
      const progress = Math.min(1, (Date.now() - begun) / 20000)
      const lat = start.lat + (target.lat - start.lat) * progress
      const lng = start.lng + (target.lng - start.lng) * progress
      void fetch("/api/master/location", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lat, lng, orderId }),
      })
      if (progress >= 1) setRunning(false)
    }, 2000)
    return () => clearInterval(timer)
  }, [running, orderId, target])

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <Button variant="ghost" type="button" onClick={() => setRunning(true)} disabled={running}>Симулировать движение</Button>
      <Button
        variant="ghost"
        type="button"
        onClick={() => {
          navigator.geolocation.getCurrentPosition((position) => {
            void fetch("/api/master/location", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ lat: position.coords.latitude, lng: position.coords.longitude, orderId }),
            })
          })
        }}
      >
        Моя геолокация
      </Button>
    </div>
  )
}

function Uploader({ orderId, kind, label }: { orderId: string; kind: "BEFORE" | "AFTER"; label: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  return (
    <label className="mt-3 block text-sm">
      {label}
      <input
        className="mt-1 block w-full text-sm"
        type="file"
        accept="image/*,video/mp4,video/webm"
        onChange={async (event) => {
          const file = event.target.files?.[0]
          if (!file) return
          const body = new FormData()
          body.set("file", file)
          const response = await fetch("/api/upload", { method: "POST", body })
          const json = (await response.json()) as { url?: string; error?: string }
          if (!response.ok || !json.url) {
            setError(json.error ?? "Не удалось загрузить")
            return
          }
          const saved = await addMedia(orderId, json.url, kind)
          if (!saved.ok) setError(saved.error)
          else router.refresh()
        }}
      />
      {error ? <span className="text-danger">{error}</span> : null}
    </label>
  )
}
