"use client"

import "./workspace.css"
import Link from "next/link"
import { useEffect, useState, useSyncExternalStore } from "react"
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
import { Logo } from "./header"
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
    { href: "/admin/reviews", label: "Отзывы", icon: "clipboard" },
    { href: "/admin/settings", label: "Настройки", icon: "key" },
    { href: "/admin/chat", label: "Чат", icon: "chat" },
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

function subscribeTheme(notify: () => void) {
  window.addEventListener("fov-theme", notify)
  return () => window.removeEventListener("fov-theme", notify)
}

function ThemeButton() {
  const dark = useSyncExternalStore(subscribeTheme, () => document.documentElement.dataset.theme === "dark", () => false)
  function toggle() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark"
    if (next === "dark") document.documentElement.dataset.theme = "dark"
    else delete document.documentElement.dataset.theme
    localStorage.setItem("fov-theme", next)
    window.dispatchEvent(new Event("fov-theme"))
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
  const [menuPath, setMenuPath] = useState("")
  const more = menuPath === pathname
  const [chatCount, setChatCount] = useState(chatUnread)
  const [previousUnread, setPreviousUnread] = useState(chatUnread)
  if (previousUnread !== chatUnread) {
    setPreviousUnread(chatUnread)
    setChatCount(chatUnread)
  }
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

  function active(href: string) {
    if (href === home) {
      if (role === "DIRECTOR" || role === "ADMIN") return pathname === href
      return pathname === href || (pathname.startsWith(`${href}/orders/`) && !pathname.endsWith("/new"))
    }
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  return (
    <div className="workspace">
      <div className={cn("min-w-0", messenger && "flex h-dvh flex-col")}>
        <header className="workspace-header">
          <div className="workspace-bar">
            <Logo />
            <div className="hidden min-w-0 sm:block">
              <p className="truncate font-semibold leading-tight">{name} · {ROLE_LABEL[role]}</p>
              <p className="truncate text-sm text-muted">{email}</p>
            </div>
            <div className="workspace-tools">
              <ThemeButton />
              <form action={logout}>
                <button aria-label="Выйти"><LogOut size={18} /><span className="hidden lg:inline">Выйти</span></button>
              </form>
              <details className="relative">
                <summary aria-label="Уведомления" className="cursor-pointer list-none">
                  <Bell size={16} />
                  {unread > 0 ? <span className="rounded-full bg-copper px-2 py-0.5 text-xs text-white">{unread}</span> : null}
                </summary>
                <div className="absolute right-0 top-[3.25rem] z-[800] max-h-[min(24rem,calc(100dvh-6.5rem))] w-[min(20rem,calc(100vw-1.5rem))] overflow-auto rounded-2xl border border-line bg-white p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-semibold">Уведомления</p>
                    <form action={async () => { await markNotificationsRead() }}>
                      <button className="text-xs text-copper">Прочитать</button>
                    </form>
                  </div>
                  <div className="grid max-h-80 gap-2 overflow-auto">
                    {notes.length === 0 ? <p className="text-sm text-muted">Пока пусто</p> : null}
                    {notes.map((note) => (
                      <Link key={note.id} href={note.href ?? home} className={cn("rounded-xl p-2 text-sm", note.read ? "bg-foam" : "bg-copper/10")}>
                        <p className="font-medium">{note.title}</p>
                        <p className="text-muted">{note.body}</p>
                        <p className="mt-1 text-xs text-muted">{formatDate(note.at)}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              </details>
            </div>
          </div>
          <nav className="workspace-links" aria-label="Разделы кабинета">
            {items.map(item => {
              const Icon = ICONS[item.icon]
              return <Link key={item.href} href={item.href} aria-current={active(item.href) ? "page" : undefined}>
                <Icon size={17} />{item.label}
                {item.href.endsWith("/chat") && <NavBadge count={chatCount} light />}
              </Link>
            })}
          </nav>
        </header>
        {role !== "CLIENT" && employmentStatus !== "ACTIVE" ? (
          <p className="mx-4 mt-4 shrink-0 rounded-2xl bg-amber-100 px-4 py-3 text-sm text-amber-950 md:mx-8">
            Статус сотрудника: {EMPLOYMENT_LABEL[employmentStatus]}. Новые назначения недоступны, пока статус не «Активен».
          </p>
        ) : null}
        <main className={messenger ? "workspace-chat flex min-h-0 flex-1 flex-col overflow-hidden" : "workspace-main"}>{children}</main>
        {more && extraItems.length > 0 ? (
          <div className="fixed inset-x-3 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 grid gap-1 rounded-3xl border border-line bg-card p-2 shadow-xl md:hidden">
            {extraItems.map((item) => {
              const Icon = ICONS[item.icon]
              return (
                <Link key={item.href} href={item.href} onClick={() => setMenuPath("")} className={cn("flex items-center gap-3 rounded-2xl px-3 py-3 text-sm", active(item.href) ? "bg-copper text-white" : "text-ink")}>
                  <Icon size={18} />
                  {item.label}
                </Link>
              )
            })}
          </div>
        ) : null}
        <nav
          className={cn("workspace-mobile z-20 grid border-t border-line bg-card px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:hidden", messenger ? "shrink-0" : "fixed inset-x-0 bottom-0 bg-card/95 backdrop-blur")}
          style={{ gridTemplateColumns: `repeat(${phoneItems.length + (extraItems.length ? 1 : 0)}, minmax(0, 1fr))` }}
        >
          {phoneItems.map((item) => {
            const Icon = ICONS[item.icon]
            return (
              <Link key={item.href} href={item.href} className={cn("flex min-w-0 flex-col items-center gap-0.5 rounded-2xl px-0.5 py-1.5 text-center text-[11px] leading-tight", active(item.href) ? "bg-selected text-on-selected" : "text-muted")}>
                <span className="relative">
                  <Icon size={20} />
                  {item.href.endsWith("/chat") && chatCount > 0 ? <span className="absolute -right-2 -top-1 h-2 w-2 rounded-full bg-copper" /> : null}
                </span>
                <span className="w-full truncate">{item.label}</span>
              </Link>
            )
          })}
          {extraItems.length > 0 ? (
            <button type="button" onClick={() => setMenuPath(more ? "" : pathname)} className={cn("flex min-w-0 flex-col items-center gap-0.5 rounded-2xl px-0.5 py-1.5 text-center text-[11px] leading-tight", extraItems.some((item) => active(item.href)) || more ? "text-copper" : "text-muted")}>
              <Plus size={20} className={more ? "rotate-45" : ""} />
              <span>Ещё</span>
            </button>
          ) : null}
        </nav>
      </div>
    </div>
  )
}
