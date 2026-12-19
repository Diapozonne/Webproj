"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { addNote, resetAccess, setEmployment, updateEmployee, verifyMaster } from "@/server/actions"
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui"

export function StaffControls({
  userId,
  role,
  status,
  level,
  zoneId,
  team,
  hourlyRate,
  radius,
  mentorId,
  title,
  categoryIds,
  zones,
  mentors,
  categories,
}: {
  userId: string
  role: string
  status: string
  level?: string
  zoneId?: string | null
  team?: string | null
  hourlyRate?: number
  radius?: number
  mentorId?: string | null
  title?: string | null
  categoryIds: string[]
  zones: { id: string; name: string }[]
  mentors: { id: string; name: string }[]
  categories: { id: string; name: string }[]
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [orders, setOrders] = useState<{ id: string; number: string; title: string }[] | null>(null)
  const [password, setPassword] = useState<string | null>(null)
  const [reason, setReason] = useState("")
  const [phrase, setPhrase] = useState("")
  const [picked, setPicked] = useState(categoryIds)

  async function run(action: () => Promise<{ ok: boolean; error?: string; code?: string; orders?: { id: string; number: string; title: string }[]; password?: string }>) {
    setError(null)
    const result = await action()
    if (!result.ok) {
      setError(result.error ?? "Ошибка")
      setOrders(result.orders ?? null)
      return
    }
    setOrders(null)
    if (result.password) setPassword(result.password)
    router.refresh()
  }

  return (
    <div className="grid gap-4">
      {role === "MASTER" && status === "PENDING" ? (
        <Card>
          <h2 className="font-display text-xl">Верификация</h2>
          <Button className="mt-3" onClick={() => run(() => verifyMaster(userId, true))}>Подтвердить и активировать</Button>
        </Card>
      ) : null}
      <Card className="grid gap-3">
        <h2 className="font-display text-xl">Карточка</h2>
        {role === "MASTER" ? (
          <>
            <Field label="Уровень">
              <Select id="level" defaultValue={level}>
                <option value="JUNIOR">Стажёр</option>
                <option value="MIDDLE">Специалист</option>
                <option value="SENIOR">Старший мастер</option>
                <option value="EXPERT">Эксперт</option>
              </Select>
            </Field>
            <Field label="Зона">
              <Select id="zone" defaultValue={zoneId ?? ""}>
                {zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.name}</option>)}
              </Select>
            </Field>
            <Field label="Наставник">
              <Select id="mentor" defaultValue={mentorId ?? ""}>
                <option value="">Без наставника</option>
                {mentors.map((mentor) => <option key={mentor.id} value={mentor.id}>{mentor.name}</option>)}
              </Select>
            </Field>
            <Field label="Ставка"><Input id="rate" type="number" defaultValue={hourlyRate} /></Field>
            <Field label="Радиус"><Input id="radius" type="number" defaultValue={radius} /></Field>
            <div className="grid gap-1 text-sm">
              {categories.map((category) => (
                <label key={category.id} className="flex gap-2">
                  <input
                    type="checkbox"
                    checked={picked.includes(category.id)}
                    onChange={(event) => setPicked((current) => event.target.checked ? [...current, category.id] : current.filter((id) => id !== category.id))}
                  />
                  {category.name}
                </label>
              ))}
            </div>
          </>
        ) : (
          <Field label="Должность"><Input id="title" defaultValue={title ?? ""} /></Field>
        )}
        <Field label="Команда"><Input id="team" defaultValue={team ?? ""} /></Field>
        <Button
          onClick={() => {
            const read = (id: string) => (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null)?.value ?? ""
            return run(() => updateEmployee({
              userId,
              confirm: true,
              level: read("level") as "JUNIOR",
              zoneId: read("zone"),
              mentorId: read("mentor"),
              hourlyRate: Number(read("rate") || hourlyRate || 0),
              serviceRadiusKm: Number(read("radius") || radius || 12),
              team: read("team"),
              title: read("title"),
              categoryIds: role === "MASTER" ? picked : undefined,
            }))
          }}
        >
          Сохранить карточку
        </Button>
      </Card>
      <Card className="grid gap-3">
        <h2 className="font-display text-xl">Статус</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => run(() => setEmployment({ userId, status: "ACTIVE", confirm: true }))}>Активен</Button>
          <Button variant="ghost" onClick={() => run(() => setEmployment({ userId, status: "ON_LEAVE", confirm: true, reason }))}>В отпуск</Button>
        </div>
        <Field label="Причина увольнения"><Textarea value={reason} onChange={(event) => setReason(event.target.value)} /></Field>
        <Field label="Подтверждение" hint="Введите УВОЛИТЬ"><Input value={phrase} onChange={(event) => setPhrase(event.target.value)} /></Field>
        <Button variant="danger" onClick={() => run(() => setEmployment({ userId, status: "TERMINATED", confirm: true, reason, phrase }))}>Уволить</Button>
        {orders ? (
          <div className="rounded-2xl bg-amber-50 p-3 text-sm">
            <p>Незакрытые заказы:</p>
            <ul className="mt-2 list-disc pl-4">
              {orders.map((order) => <li key={order.id}>{order.number}: {order.title}</li>)}
            </ul>
            <Button className="mt-3" variant="danger" onClick={() => run(() => setEmployment({ userId, status: "TERMINATED", confirm: true, reason, phrase, transfer: true }))}>
              Передать логистам и уволить
            </Button>
          </div>
        ) : null}
      </Card>
      <Card className="grid gap-3">
        <h2 className="font-display text-xl">Заметка и доступ</h2>
        <NoteBox onSave={(body) => run(() => addNote(userId, body))} />
        <Button variant="ghost" onClick={() => run(() => resetAccess(userId, true))}>Новый временный пароль</Button>
        {password ? <p className="font-display text-xl">{password}</p> : null}
      </Card>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  )
}

function NoteBox({ onSave }: { onSave: (body: string) => void }) {
  const [body, setBody] = useState("")
  return (
    <div className="grid gap-2">
      <Textarea value={body} onChange={(event) => setBody(event.target.value)} placeholder="Дисциплинарная заметка" />
      <Button variant="ghost" onClick={() => onSave(body)}>Добавить заметку</Button>
    </div>
  )
}
