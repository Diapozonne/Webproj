"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  createCategory,
  createFault,
  createZone,
  markPayoutPaid,
  moderateReview,
  savePermissions,
  saveSettings,
  saveTariff,
  setBlocked,
  verifyMaster,
} from "@/server/actions"
import { PERMISSION_LABEL, PERMISSIONS, ROLES, type AppRole, type Permission } from "@/lib/permissions"
import { ROLE_LABEL } from "@/lib/labels"
import { Button, Card, Field, Input } from "@/components/ui"

export function BlockButton({ userId, blocked, canVerify }: { userId: string; blocked: boolean; canVerify?: boolean }) {
  const router = useRouter()
  return (
    <div className="flex gap-2">
      <Button variant={blocked ? "ghost" : "danger"} onClick={async () => { await setBlocked(userId, !blocked, true); router.refresh() }}>
        {blocked ? "Разблокировать" : "Блокировать"}
      </Button>
      {canVerify ? <Button variant="pine" onClick={async () => { await verifyMaster(userId, true); router.refresh() }}>Верифицировать</Button> : null}
    </div>
  )
}

export function ReviewButtons({ id }: { id: string }) {
  const router = useRouter()
  return (
    <div className="flex gap-2">
      <Button onClick={async () => { await moderateReview(id, "PUBLISHED"); router.refresh() }}>Опубликовать</Button>
      <Button variant="ghost" onClick={async () => { await moderateReview(id, "HIDDEN"); router.refresh() }}>Скрыть</Button>
    </div>
  )
}

export function PayButton({ id }: { id: string }) {
  const router = useRouter()
  return <Button onClick={async () => { await markPayoutPaid(id); router.refresh() }}>Выплатить</Button>
}

export function SettingsForm({
  commissionPercent,
  assignmentTimeoutMinutes,
  slaResponseMinutes,
  slaCompleteHours,
  autoAssignEnabled,
  maxMasterLoad,
}: {
  commissionPercent: number
  assignmentTimeoutMinutes: number
  slaResponseMinutes: number
  slaCompleteHours: number
  autoAssignEnabled: boolean
  maxMasterLoad: number
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      className="grid gap-3"
      onSubmit={async (event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const result = await saveSettings({
          confirm: form.get("confirm") === "on",
          commissionPercent: Number(form.get("commission")),
          assignmentTimeoutMinutes: Number(form.get("timeout")),
          slaResponseMinutes: Number(form.get("sla")),
          slaCompleteHours: Number(form.get("complete")),
          autoAssignEnabled: form.get("auto") === "on",
          maxMasterLoad: Number(form.get("load")),
        })
        setError(result.ok ? null : result.error)
        if (result.ok) router.refresh()
      }}
    >
      <Field label="Комиссия, %"><Input name="commission" type="number" defaultValue={commissionPercent} /></Field>
      <Field label="Таймаут принятия, мин"><Input name="timeout" type="number" defaultValue={assignmentTimeoutMinutes} /></Field>
      <Field label="SLA реакции, мин"><Input name="sla" type="number" defaultValue={slaResponseMinutes} /></Field>
      <Field label="SLA выполнения, часы"><Input name="complete" type="number" defaultValue={slaCompleteHours} /></Field>
      <Field label="Лимит заказов мастера"><Input name="load" type="number" defaultValue={maxMasterLoad} /></Field>
      <label className="flex gap-2 text-sm"><input name="auto" type="checkbox" defaultChecked={autoAssignEnabled} /> Автоподбор включён</label>
      <label className="flex gap-2 text-sm"><input name="confirm" type="checkbox" required /> Подтверждаю изменение правил</label>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit">Сохранить</Button>
    </form>
  )
}

export function CatalogForms({ categories }: { categories: { id: string; name: string }[] }) {
  const router = useRouter()
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card>
        <form className="grid gap-2" onSubmit={async (event) => { event.preventDefault(); const form = new FormData(event.currentTarget); await createCategory(String(form.get("name")), String(form.get("description") ?? "")); router.refresh() }}>
          <Field label="Категория"><Input name="name" /></Field>
          <Field label="Описание"><Input name="description" /></Field>
          <Button type="submit">Добавить</Button>
        </form>
      </Card>
      <Card>
        <form className="grid gap-2" onSubmit={async (event) => { event.preventDefault(); const form = new FormData(event.currentTarget); await createFault(String(form.get("categoryId")), String(form.get("name"))); router.refresh() }}>
          <Field label="Неисправность"><Input name="name" /></Field>
          <Field label="Категория">
            <select name="categoryId" className="h-11 rounded-xl border border-line px-3">
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </Field>
          <Button type="submit">Добавить</Button>
        </form>
      </Card>
      <Card>
        <form className="grid gap-2" onSubmit={async (event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          await createZone({ city: "Новосибирск", name: String(form.get("name")), lat: Number(form.get("lat")), lng: Number(form.get("lng")), radiusKm: Number(form.get("radius")) })
          router.refresh()
        }}>
          <Field label="Зона"><Input name="name" /></Field>
          <Field label="Широта"><Input name="lat" defaultValue="55.03" /></Field>
          <Field label="Долгота"><Input name="lng" defaultValue="82.92" /></Field>
          <Field label="Радиус, км"><Input name="radius" defaultValue="8" /></Field>
          <Button type="submit">Добавить</Button>
        </form>
      </Card>
    </div>
  )
}

export function TariffEditor({
  tariffs,
  categories,
}: {
  tariffs: { id: string; name: string; basePrice: number; urgentMultiplier: number; emergencyMultiplier: number; categoryId: string | null }[]
  categories: { id: string; name: string }[]
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  return (
    <div className="grid gap-3">
      {tariffs.map((tariff) => (
        <form key={tariff.id} className="grid gap-2 rounded-2xl border border-line bg-white p-3 md:grid-cols-5" onSubmit={async (event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          const result = await saveTariff({
            id: tariff.id,
            name: String(form.get("name")),
            categoryId: String(form.get("categoryId") ?? ""),
            basePrice: Number(form.get("basePrice")),
            urgentMultiplier: Number(form.get("urgent")),
            emergencyMultiplier: Number(form.get("emergency")),
            confirm: true,
          })
          setError(result.ok ? null : result.error)
          if (result.ok) router.refresh()
        }}>
          <Input name="name" defaultValue={tariff.name} />
          <select name="categoryId" defaultValue={tariff.categoryId ?? ""} className="h-11 rounded-xl border border-line px-2">
            <option value="">Все категории</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
          <Input name="basePrice" type="number" defaultValue={tariff.basePrice} />
          <Input name="urgent" type="number" step="0.1" defaultValue={tariff.urgentMultiplier} />
          <Button type="submit">Сохранить</Button>
          <input type="hidden" name="emergency" value={tariff.emergencyMultiplier} />
        </form>
      ))}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  )
}

export function PermissionMatrix({ grants }: { grants: Record<AppRole, Permission[]> }) {
  const [matrix, setMatrix] = useState(grants)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  function toggle(role: AppRole, permission: Permission) {
    setMatrix((current) => {
      const list = new Set(current[role])
      if (list.has(permission)) list.delete(permission)
      else list.add(permission)
      return { ...current, [role]: [...list] }
    })
  }
  return (
    <form onSubmit={async (event) => {
      event.preventDefault()
      const form = new FormData(event.currentTarget)
      const result = await savePermissions({ grants: matrix, confirm: form.get("confirm") === "on" })
      setError(result.ok ? "Матрица сохранена" : result.error)
      if (result.ok) router.refresh()
    }}>
      <div className="overflow-auto rounded-3xl border border-line bg-white">
        <table className="min-w-[760px] text-left text-sm">
          <thead>
            <tr>
              <th className="p-3">Право</th>
              {ROLES.map((role) => <th key={role} className="p-3">{ROLE_LABEL[role]}</th>)}
            </tr>
          </thead>
          <tbody>
            {PERMISSIONS.map((permission) => (
              <tr key={permission} className="border-t border-line">
                <td className="p-3">{PERMISSION_LABEL[permission]}</td>
                {ROLES.map((role) => (
                  <td key={role} className="p-3">
                    <input type="checkbox" checked={matrix[role].includes(permission)} onChange={() => toggle(role, permission)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <label className="mt-4 flex gap-2 text-sm"><input name="confirm" type="checkbox" required /> Подтверждаю изменение матрицы. Директор не может снять с себя кадровые права.</label>
      {error ? <p className="mt-2 text-sm">{error}</p> : null}
      <Button className="mt-3" type="submit">Сохранить права</Button>
    </form>
  )
}
