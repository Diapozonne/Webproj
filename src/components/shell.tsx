"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import {
  BadgePercent,
  Bell,
  BookOpen,
  ChartColumn,
  ClipboardList,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Map,
  MessageCircle,
  Moon,
  Plus,
  ScrollText,
  Sun,
  UserRound,
  Users,
  Wallet,
  Wrench,
} from "lucide-react"
import { logout } from "@/server/auth-actions"
import { markNotificationsRead } from "@/server/actions"
import { EMPLOYMENT_LABEL, ROLE_LABEL, formatDate } from "@/lib/labels"
import { homeFor, type AppRole } from "@/lib/permissions"
import { cn } from "@/lib/utils"

const ICONS = {
  clipboard: ClipboardList,
  plus: Plus,
  user: UserRound,
  wrench: Wrench,
  wallet: Wallet,
  map: Map,
  dashboard: LayoutDashboard,
  users: Users,
  chart: ChartColumn,
  tariff: BadgePercent,
  key: KeyRound,
  catalog: BookOpen,
  scroll: ScrollText,
  chat: MessageCircle,
}

type IconName = keyof typeof ICONS

function NavBadge({ count, light }: { count: number; light?: boolean }) {
  if (count <= 0) return null
  return (
    <span className={cn("grid min-w-5 place-items-center rounded-full px-1 text-[10px] font-semibold leading-4", light ? "bg-copper text-white" : "bg-white text-copper")}>
      {count > 99 ? "99+" : count}
    </span>
  )
}

const NAV: Record<AppRole, { href: string; label: string; icon: IconName }[]> = {
  CLIENT: [
    { href: "/client", label: "Заказы", icon: "clipboard" },
    { href: "/client/orders/new", label: "Новый", icon: "plus" },
    { href: "/client/profile", label: "Профиль", icon: "user" },
  ],
  MASTER: [
    { href: "/master", label: "Лента", icon: "wrench" },
    { href: "/master/chat", label: "Чат", icon: "chat" },
    { href: "/master/earnings", label: "Доход", icon: "wallet" },
    { href: "/master/profile", label: "Профиль", icon: "user" },
  ],
  LOGIST: [
    { href: "/logist", label: "Очередь", icon: "clipboard" },
    { href: "/logist/chat", label: "Чат", icon: "chat" },
    { href: "/logist/map", label: "Карта", icon: "map" },
    { href: "/logist/stats", label: "Сроки", icon: "chart" },
  ],
  ADMIN: [
    { href: "/admin", label: "Обзор", icon: "dashboard" },
    { href: "/admin/orders", label: "Заказы", icon: "clipboard" },
    { href: "/admin/users", label: "Люди", icon: "users" },
    { href: "/admin/catalog", label: "Каталог", icon: "catalog" },
    { href: "/admin/finance", label: "Деньги", icon: "wallet" },
    { href: "/admin/audit", label: "Журнал", icon: "scroll" },
  ],
  DIRECTOR: [
    { href: "/director", label: "Обзор", icon: "dashboard" },
    { href: "/director/chat", label: "Чат", icon: "chat" },
    { href: "/director/orders", label: "Заказы", icon: "clipboard" },
    { href: "/director/staff", label: "Команда", icon: "users" },
    { href: "/director/analytics", label: "Отчёты", icon: "chart" },
    { href: "/director/tariffs", label: "Тарифы", icon: "tariff" },
    { href: "/director/permissions", label: "Права", icon: "key" },
    { href: "/director/audit", label: "Журнал", icon: "scroll" },
  ],
}

function paintPhoneChrome(dark: boolean) {
  const bridge = (window as Window & { Fovorit?: { setChrome?: (theme: string) => void } }).Fovorit
  bridge?.setChrome?.(dark ? "dark" : "light")
}

function ThemeButton() {
  const [dark, setDark] = useState(false)
  useEffect(() => {
    const dark = document.documentElement.dataset.theme === "dark"
    setDark(dark)
    paintPhoneChrome(dark)
  }, [])
  function toggle() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark"
    if (next === "dark") document.documentElement.dataset.theme = "dark"
    else delete document.documentElement.dataset.theme
    localStorage.setItem("fov-theme", next)
    setDark(next === "dark")
    paintPhoneChrome(next === "dark")
  }
  return (
    <button type="button" aria-label={dark ? "Светлая тема" : "Тёмная тема"} onClick={toggle} className="grid h-11 w-11 place-items-center rounded-full border border-line bg-card text-ink">
      {dark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  )
}

export function Shell({
  role,
  name,
  email,
  employmentStatus,
  unread,
  chatUnread = 0,
  notes,
  children,
}: {
  role: AppRole
  name: string
  email: string
  employmentStatus: string
  unread: number
  chatUnread?: number
  notes: { id: string; title: string; body: string; href: string | null; read: boolean; at: string }[]
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const home = homeFor(role)
  const items = NAV[role]
  const messenger = pathname.endsWith("/chat")
  const [more, setMore] = useState(false)
  const [chatCount, setChatCount] = useState(chatUnread)
  useEffect(() => setChatCount(chatUnread), [chatUnread])
  useEffect(() => {
    const onCount = (event: Event) => {
      const detail = (event as CustomEvent<number>).detail
      if (typeof detail === "number") setChatCount(detail)
    }
    window.addEventListener("fov-chat-unread", onCount)
    return () => window.removeEventListener("fov-chat-unread", onCount)
  }, [])
  const phoneItems = items.length > 5 ? items.slice(0, 4) : items
  const extraItems = items.length > 5 ? items.slice(4) : []
  useEffect(() => setMore(false), [pathname])

  function active(href: string) {
    if (href === home) {
      if (role === "DIRECTOR") return pathname === href
      return pathname === href || (pathname.startsWith(`${href}/orders/`) && !pathname.endsWith("/new"))
    }
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[248px_1fr]">
      <aside className="hidden bg-sidebar text-[#f6efe6] md:flex md:min-h-screen md:flex-col md:justify-between md:p-4">
        <div>
          <Link href={home} className="flex items-center gap-3 px-2 py-3">
            <img src="/brand.png" alt="" className="brand-mark h-10 w-10 rounded-2xl" />
            <span>
              <span className="block font-display text-2xl">FOVорит</span>
              <span className="mt-1 block text-xs text-[#d9cbbd]">{ROLE_LABEL[role]}</span>
            </span>
          </Link>
          <nav className="mt-4 grid gap-1">
            {items.map((item) => {
              const Icon = ICONS[item.icon]
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm",
                    active(item.href) ? "bg-copper text-white" : "text-[#f3e7da] hover:bg-white/5",
                  )}
                >
                  <Icon size={18} />
                  <span className="flex-1">{item.label}</span>
                  {item.href.endsWith("/chat") ? <NavBadge count={chatCount} /> : null}
                </Link>
              )
            })}
          </nav>
        </div>
        <form action={logout}>
          <button className="flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-sm text-[#d9cbbd] hover:bg-white/5">
            <LogOut size={16} /> Выйти
          </button>
        </form>
      </aside>
      <div className={cn("min-w-0", messenger && "flex h-dvh flex-col")}>
        <header className="sticky top-0 z-40 flex shrink-0 items-center justify-between gap-2 border-b border-line/80 bg-paper/90 px-4 py-3 backdrop-blur md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <img src="/brand.png" alt="" className="brand-mark h-9 w-9 shrink-0 rounded-2xl md:hidden" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium leading-tight">{name}</p>
              <p className="truncate text-xs text-muted">{email}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeButton />
            <form action={logout} className="md:hidden">
              <button aria-label="Выйти" className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white text-ink">
                <LogOut size={16} />
              </button>
            </form>
          <details className="relative">
            <summary className="flex h-11 cursor-pointer list-none items-center gap-2 rounded-full border border-line bg-white px-3">
              <Bell size={16} />
              {unread > 0 ? <span className="rounded-full bg-copper px-2 py-0.5 text-xs text-white">{unread}</span> : null}
            </summary>
            <div className="fixed right-3 top-[4.5rem] z-[800] max-h-[min(24rem,calc(100dvh-6.5rem))] w-[min(20rem,calc(100vw-1.5rem))] overflow-auto rounded-2xl border border-line bg-white p-3 shadow-xl">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-semibold">Уведомления</p>
                <form action={async () => { await markNotificationsRead() }}>
                  <button className="text-xs text-copper">Прочитать</button>
                </form>
              </div>
              <div className="grid max-h-80 gap-2 overflow-auto">
                {notes.length === 0 ? <p className="text-sm text-muted">Пока пусто</p> : null}
                {notes.map((note) => (
                  <Link key={note.id} href={note.href ?? home} className={cn("rounded-xl p-2 text-sm", note.read ? "bg-foam" : "bg-orange-50")}>
                    <p className="font-medium">{note.title}</p>
                    <p className="text-muted">{note.body}</p>
                    <p className="mt-1 text-xs text-muted">{formatDate(note.at)}</p>
                  </Link>
                ))}
              </div>
            </div>
          </details>
          </div>
        </header>
        {role !== "CLIENT" && employmentStatus !== "ACTIVE" ? (
          <p className="mx-4 mt-4 shrink-0 rounded-2xl bg-amber-100 px-4 py-3 text-sm text-amber-950 md:mx-8">
            Статус сотрудника: {EMPLOYMENT_LABEL[employmentStatus]}. Новые назначения недоступны, пока статус не «Активен».
          </p>
        ) : null}
        <main className={messenger ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "px-4 py-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:px-8 md:pb-10"}>{children}</main>
        {more && extraItems.length > 0 ? (
          <div className="fixed inset-x-3 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 grid gap-1 rounded-3xl border border-line bg-card p-2 shadow-xl md:hidden">
            {extraItems.map((item) => {
              const Icon = ICONS[item.icon]
              return (
                <Link key={item.href} href={item.href} className={cn("flex items-center gap-3 rounded-2xl px-3 py-3 text-sm", active(item.href) ? "bg-copper text-white" : "text-ink")}>
                  <Icon size={18} />
                  {item.label}
                </Link>
              )
            })}
          </div>
        ) : null}
        <nav
          className={cn("z-20 grid border-t border-line bg-card px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:hidden", messenger ? "shrink-0" : "fixed inset-x-0 bottom-0 bg-card/95 backdrop-blur")}
          style={{ gridTemplateColumns: `repeat(${phoneItems.length + (extraItems.length ? 1 : 0)}, minmax(0, 1fr))` }}
        >
          {phoneItems.map((item) => {
            const Icon = ICONS[item.icon]
            return (
              <Link key={item.href} href={item.href} className={cn("flex min-w-0 flex-col items-center gap-0.5 rounded-2xl px-0.5 py-1.5 text-center text-[11px] leading-tight", active(item.href) ? "text-copper" : "text-muted")}>
                <span className="relative">
                  <Icon size={20} />
                  {item.href.endsWith("/chat") && chatCount > 0 ? <span className="absolute -right-2 -top-1 h-2 w-2 rounded-full bg-copper" /> : null}
                </span>
                <span className="w-full truncate">{item.label}</span>
              </Link>
            )
          })}
          {extraItems.length > 0 ? (
            <button type="button" onClick={() => setMore((open) => !open)} className={cn("flex min-w-0 flex-col items-center gap-0.5 rounded-2xl px-0.5 py-1.5 text-center text-[11px] leading-tight", extraItems.some((item) => active(item.href)) || more ? "text-copper" : "text-muted")}>
              <Plus size={20} className={more ? "rotate-45" : ""} />
              <span>Ещё</span>
            </button>
          ) : null}
        </nav>
      </div>
    </div>
  )
}
