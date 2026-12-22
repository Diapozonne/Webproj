"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ArrowDown, ChevronDown, ChevronLeft, ChevronUp, Copy, CornerUpLeft, MessageCircle, Pencil, Search, Send, Trash2, X } from "lucide-react"
import { formatDate } from "@/lib/labels"
import type { StaffChatMessage, StaffChatRoom } from "@/lib/staff-chat"
import { cn } from "@/lib/utils"

type Inbox = {
  me: { id: string; name: string; role: string }
  rooms: StaffChatRoom[]
}

type Thread = { id: string; title: string; subtitle: string; kind: string }

const TINTS = ["var(--walnut)", "var(--olive)", "#655e50", "#53402d", "#55563d", "#786649"]

function tint(name: string) {
  let hash = 0
  for (const char of name) hash = (hash + char.charCodeAt(0)) % TINTS.length
  return TINTS[hash]
}

function initial(name: string) {
  return name.trim().slice(0, 1).toUpperCase()
}

async function readJson<T>(response: Response): Promise<T & { error?: string }> {
  return (await response.json()) as T & { error?: string }
}

async function fetchChat<T>(url: string, signal?: AbortSignal) {
  const response = await fetch(url, { cache: "no-store", signal })
  const data = await readJson<T>(response)
  if (!response.ok) throw new Error(data.error)
  return data
}

export function StaffMessenger() {
  const roomId = useSearchParams().get("room")
  const [inbox, setInbox] = useState<Inbox | null>(null)
  const [inboxError, setInboxError] = useState<string | null>(null)
  const inboxTicket = useRef(0)

  const loadInbox = useCallback((signal?: AbortSignal) => {
    const ticket = ++inboxTicket.current
    return fetchChat<Inbox>("/api/staff-chat", signal).then(data => {
      if (ticket !== inboxTicket.current || signal?.aborted) return
      setInboxError(null)
      setInbox(data)
      const total = data.rooms.reduce((sum, room) => sum + room.unread, 0)
      window.dispatchEvent(new CustomEvent("fov-chat-unread", { detail: total }))
    }).catch(() => {
      if (ticket === inboxTicket.current && !signal?.aborted) setInboxError("Не удалось открыть чаты")
    })
  }, [])

  useEffect(() => {
    const request = new AbortController()
    void loadInbox(request.signal)
    return () => request.abort()
  }, [loadInbox])

  // Список сохраняется, а сообщения и черновик относятся только к выбранному диалогу.
  return <Conversation key={roomId} roomId={roomId} inbox={inbox} loadInbox={loadInbox} inboxError={inboxError} />
}

function Conversation({ roomId, inbox, loadInbox, inboxError }: {
  roomId: string | null
  inbox: Inbox | null
  loadInbox: () => Promise<void>
  inboxError: string | null
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [thread, setThread] = useState<Thread | null>(null)
  const [messages, setMessages] = useState<StaffChatMessage[]>([])
  const [query, setQuery] = useState("")
  const [draft, setDraft] = useState("")
  const [reply, setReply] = useState<StaffChatMessage | null>(null)
  const [editing, setEditing] = useState<StaffChatMessage | null>(null)
  const [menu, setMenu] = useState<StaffChatMessage | null>(null)
  const [finder, setFinder] = useState("")
  const [findOpen, setFindOpen] = useState(false)
  const [hit, setHit] = useState(0)
  const [readBefore, setReadBefore] = useState<string | null>(null)
  const [away, setAway] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const stick = useRef(true)
  const readStamp = useRef<string | null | undefined>(undefined)
  const landed = useRef(false)
  const loadMessages = useCallback((id: string, signal: AbortSignal) => {
    type RoomData = { room: Thread; messages: StaffChatMessage[]; readBefore: string | null }
    return fetchChat<RoomData>(`/api/staff-chat/rooms/${id}`, signal).then(data => {
      if (signal.aborted) return
      setError(null)
      setThread(data.room)
      setMessages(data.messages)
      if (readStamp.current === undefined) {
        readStamp.current = data.readBefore
        setReadBefore(data.readBefore)
      }
      void loadInbox()
    }).catch(() => {
      if (!signal.aborted) setError("Чат недоступен")
    })
  }, [loadInbox])

  useEffect(() => {
    const request = new AbortController()
    if (roomId) void loadMessages(roomId, request.signal)
    const source = new EventSource("/api/realtime")
    source.onmessage = (event) => {
      const data = JSON.parse(event.data) as { type?: string; roomId?: string }
      if (data.type !== "staff-chat") return
      if (data.roomId && data.roomId === roomId) void loadMessages(data.roomId, request.signal)
      else void loadInbox()
    }
    return () => {
      request.abort()
      source.close()
    }
  }, [roomId, loadInbox, loadMessages])

  useEffect(() => {
    const node = scroller.current
    if (!node || !thread) return
    if (!landed.current) {
      landed.current = true
      const mark = node.querySelector("[data-unread]")
      if (mark) {
        mark.scrollIntoView({ block: "center" })
        stick.current = false
        setAway(true)
        return
      }
    }
    if (stick.current) node.scrollTop = node.scrollHeight
  }, [messages, roomId, thread])

  useEffect(() => {
    if (reply || editing) field.current?.focus()
  }, [reply, editing])

  const findNeedle = finder.trim().toLowerCase()
  const hits = findNeedle ? messages.filter((item) => item.body.toLowerCase().includes(findNeedle)) : []

  useEffect(() => {
    const queryText = finder.trim().toLowerCase()
    if (!queryText) return
    const found = messages.filter((item) => item.body.toLowerCase().includes(queryText))
    const item = found[Math.min(hit, Math.max(found.length - 1, 0))]
    if (!item) return
    document.getElementById(`m-${item.id}`)?.scrollIntoView({ block: "center", behavior: "smooth" })
  }, [hit, finder, messages])

  const needle = query.trim().toLowerCase()
  const rooms = (inbox?.rooms ?? []).filter((item) => {
    if (!needle) return true
    return item.title.toLowerCase().includes(needle) || item.subtitle.toLowerCase().includes(needle)
  })
  const selected = inbox?.rooms.find((item) => item.id === roomId) ?? null
  const title = thread?.title ?? selected?.title ?? "Диалог"
  const subtitle = thread?.subtitle ?? selected?.subtitle ?? ""

  function openRoom(id: string) {
    router.replace(`${pathname}?room=${id}`, { scroll: false })
  }

  async function choose(item: StaffChatRoom) {
    if (item.id) {
      openRoom(item.id)
      return
    }
    const response = await fetch("/api/staff-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ logistId: item.logistId, masterId: item.masterId }),
    })
    const data = await readJson<{ id: string }>(response)
    if (!response.ok || !data.id) {
      setError(data.error ?? "Не удалось открыть чат")
      return
    }
    await loadInbox()
    openRoom(data.id)
  }

  async function copyMessage(item: StaffChatMessage) {
    setMenu(null)
    try {
      await navigator.clipboard.writeText(item.body)
    } catch {
      const area = document.createElement("textarea")
      area.value = item.body
      document.body.appendChild(area)
      area.select()
      document.execCommand("copy")
      area.remove()
    }
  }

  function beginEdit(item: StaffChatMessage) {
    setMenu(null)
    setReply(null)
    setEditing(item)
    setDraft(item.body)
  }

  async function removeMessage(item: StaffChatMessage) {
    if (!roomId) return
    setMenu(null)
    const response = await fetch(`/api/staff-chat/rooms/${roomId}/messages/${item.id}`, { method: "DELETE" })
    const data = await readJson<{ error?: string }>(response)
    if (!response.ok) {
      setError(data.error ?? "Не удалось удалить")
      return
    }
    setMessages((current) => current.filter((message) => message.id !== item.id))
    if (reply?.id === item.id) setReply(null)
    if (editing?.id === item.id) setEditing(null)
    void loadInbox()
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const text = draft.trim()
    if (!roomId || !text || sending) return
    setSending(true)
    setDraft("")
    const replyId = reply?.id
    const editingId = editing?.id
    setReply(null)
    setEditing(null)
    const response = await fetch(editingId ? `/api/staff-chat/rooms/${roomId}/messages/${editingId}` : `/api/staff-chat/rooms/${roomId}`, {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingId ? { body: text } : { body: text, replyToId: replyId }),
    })
    const data = await readJson<{ message: StaffChatMessage }>(response)
    setSending(false)
    if (!response.ok || !data.message) {
      setDraft(text)
      setReply(reply)
      setEditing(editing)
      setError(data.error ?? "Не удалось отправить")
      return
    }
    stick.current = true
    setAway(false)
    setMessages((current) => {
      const next = current.map((item) => (item.id === data.message.id ? data.message : item))
      return next.some((item) => item.id === data.message.id) ? next : [...current, data.message]
    })
    void loadInbox()
  }

  function jumpDown() {
    const node = scroller.current
    if (!node) return
    stick.current = true
    setAway(false)
    node.scrollTo({ top: node.scrollHeight, behavior: "smooth" })
  }

  const problem = error ?? inboxError
  if (problem && !inbox) {
    return <div className="grid h-full place-items-center px-6 text-center text-sm text-muted">{problem}</div>
  }

  return (
    <div className="relative flex h-full min-h-0 bg-paper">
      {problem && <p role="alert" className="absolute inset-x-2 top-2 z-10 rounded bg-card p-3 text-center text-danger shadow">{problem}</p>}
      <aside className={cn("flex min-h-0 w-full flex-col bg-foam md:w-[22rem] md:border-r md:border-line", roomId ? "hidden md:flex" : "flex")}>
        <div className="shrink-0 px-4 pb-3 pt-4">
          <h1 className="font-display text-2xl">Сообщения</h1>
          <label className="relative mt-3 block">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Поиск"
              className="h-11 w-full rounded-full border border-line bg-white pl-9 pr-3 text-base outline-none focus:ring-4 focus:ring-copper/20"
            />
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          {!inbox ? <p className="px-3 py-6 text-sm text-muted">Загрузка…</p> : null}
          {inbox && rooms.length === 0 ? <p className="px-3 py-6 text-sm text-muted">Никого не нашлось</p> : null}
          {rooms.map((item) => {
            const active = item.id != null && item.id === roomId
            return (
              <button
                key={item.id ?? `${item.logistId}:${item.masterId}`}
                type="button"
                onClick={() => void choose(item)}
                className={cn(
                  "mb-1 flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left",
                  active ? "bg-white shadow-[0_8px_24px_rgba(60,40,20,0.06)]" : "hover:bg-white/70",
                )}
              >
                <Avatar name={item.title} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{item.title}</span>
                    {item.lastAt ? <span className="shrink-0 text-[11px] text-muted">{formatDate(item.lastAt)}</span> : null}
                  </span>
                  <span className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="truncate text-xs text-muted">{item.lastBody ?? item.subtitle}</span>
                    {item.unread > 0 ? (
                      <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-copper px-1 text-[11px] font-semibold text-white">
                        {item.unread > 99 ? "99+" : item.unread}
                      </span>
                    ) : null}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </aside>
      <section className={cn("relative min-h-0 min-w-0 flex-1 flex-col bg-paper", roomId ? "flex" : "hidden md:flex")}>
        {roomId ? (
          <>
            <header className="flex shrink-0 items-center gap-2 border-b border-line bg-white/80 px-3 py-2 backdrop-blur">
              <button type="button" aria-label="К списку чатов" onClick={() => router.replace(pathname, { scroll: false })} className="grid h-10 w-10 place-items-center rounded-full text-ink md:hidden">
                <ChevronLeft size={22} />
              </button>
              <Avatar name={title} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{title}</p>
                <p className="truncate text-xs text-muted">{subtitle}</p>
              </div>
              <button type="button" aria-label="Поиск по чату" onClick={() => setFindOpen((open) => !open)} className={cn("grid h-10 w-10 place-items-center rounded-full", findOpen ? "bg-copper text-white" : "text-ink")}>
                <Search size={18} />
              </button>
            </header>
            {findOpen ? (
              <div className="flex shrink-0 items-center gap-2 border-b border-line bg-white px-3 py-2">
                <input
                  value={finder}
                  onChange={(event) => { setFinder(event.target.value); setHit(0) }}
                  placeholder="Найти в чате"
                  className="h-10 min-w-0 flex-1 rounded-full border border-line bg-foam px-3 text-base outline-none focus:ring-4 focus:ring-copper/20"
                />
                <span className="w-12 shrink-0 text-center text-xs text-muted">{hits.length ? `${Math.min(hit, hits.length - 1) + 1}/${hits.length}` : "0"}</span>
                <button type="button" aria-label="Предыдущее" onClick={() => setHit((index) => (hits.length ? (index - 1 + hits.length) % hits.length : 0))} className="grid h-9 w-9 place-items-center rounded-full text-ink"><ChevronUp size={18} /></button>
                <button type="button" aria-label="Следующее" onClick={() => setHit((index) => (hits.length ? (index + 1) % hits.length : 0))} className="grid h-9 w-9 place-items-center rounded-full text-ink"><ChevronDown size={18} /></button>
              </div>
            ) : null}
            <div
              ref={scroller}
              onScroll={() => {
                const node = scroller.current
                if (!node) return
                const near = node.scrollHeight - node.scrollTop - node.clientHeight < 80
                stick.current = near
                setAway(!near)
              }}
              className="min-h-0 flex-1 overflow-y-auto px-3 py-3"
            >
              {messages.length === 0 ? <p className="py-10 text-center text-sm text-muted">Пока нет сообщений</p> : null}
              {messages.map((item, index) => {
                const prev = messages[index - 1]
                const showDay = !prev || dayKey(prev.at) !== dayKey(item.at)
                const unread = readBefore != null && item.at > readBefore && !item.mine
                const showUnread = unread && (!prev || prev.mine || prev.at <= readBefore)
                const stacked = !showDay && !showUnread && prev != null && prev.author === item.author && new Date(item.at).getTime() - new Date(prev.at).getTime() < 5 * 60 * 1000
                return (
                  <div key={item.id} className={stacked ? "mt-0.5" : "mt-3"}>
                    {showDay ? <p className="mb-3 text-center text-[11px] font-semibold text-muted">{dayLabel(item.at)}</p> : null}
                    {showUnread ? <p data-unread="" className="mb-3 text-center text-[11px] font-semibold text-copper">Непрочитанные</p> : null}
                    <MessageRow
                      item={item}
                      stacked={stacked}
                      highlighted={hits[hit]?.id === item.id && findNeedle.length > 0}
                      onReply={(message) => { setEditing(null); setReply(message) }}
                      onMenu={setMenu}
                      onJump={(id) => document.getElementById(`m-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" })}
                    />
                  </div>
                )
              })}
            </div>
            {away ? (
              <button type="button" aria-label="Вниз" onClick={jumpDown} className="absolute bottom-24 right-4 grid h-10 w-10 place-items-center rounded-full border border-line bg-card text-ink shadow-lg">
                <ArrowDown size={18} />
              </button>
            ) : null}
            {menu ? (
              <div className="absolute inset-0 z-10 bg-ink/20" onClick={() => setMenu(null)}>
                <div className="absolute inset-x-3 bottom-3 overflow-hidden rounded-2xl border border-line bg-card shadow-xl" onClick={(event) => event.stopPropagation()}>
                  <button type="button" onClick={() => { setEditing(null); setReply(menu); setMenu(null) }} className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm"><CornerUpLeft size={16} /> Ответить</button>
                  <button type="button" onClick={() => void copyMessage(menu)} className="flex w-full items-center gap-3 border-t border-line px-4 py-3 text-left text-sm"><Copy size={16} /> Копировать</button>
                  {menu.mine ? <button type="button" onClick={() => beginEdit(menu)} className="flex w-full items-center gap-3 border-t border-line px-4 py-3 text-left text-sm"><Pencil size={16} /> Изменить</button> : null}
                  {menu.mine ? <button type="button" onClick={() => void removeMessage(menu)} className="flex w-full items-center gap-3 border-t border-line px-4 py-3 text-left text-sm text-danger"><Trash2 size={16} /> Удалить</button> : null}
                </div>
              </div>
            ) : null}
            <form onSubmit={(event) => void submit(event)} className="shrink-0 border-t border-line bg-card px-2 py-2">
              {editing ? (
                <QuoteBar label="Редактирование" body={editing.body} onClose={() => { setEditing(null); setDraft("") }} />
              ) : null}
              {reply ? <QuoteBar label={reply.author} body={reply.body} onClose={() => setReply(null)} /> : null}
              <div className="flex items-end gap-2">
                <textarea
                  ref={field}
                  value={draft}
                  rows={1}
                  onChange={(event) => {
                    setDraft(event.target.value)
                    event.target.style.height = "0px"
                    event.target.style.height = `${Math.min(event.target.scrollHeight, 128)}px`
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault()
                      event.currentTarget.form?.requestSubmit()
                    }
                  }}
                  placeholder="Написать сообщение"
                  className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-line bg-foam px-3 py-2.5 text-base outline-none focus:ring-4 focus:ring-copper/20"
                />
                <button type="submit" aria-label={editing ? "Сохранить" : "Отправить"} disabled={sending || draft.trim().length === 0} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-copper text-white disabled:opacity-40">
                  <Send size={18} />
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="grid h-full place-items-center px-6 text-center text-muted">
            <div>
              <MessageCircle className="mx-auto mb-3 text-copper" />
              <p>Выберите диалог</p>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

function MessageRow({ item, stacked, highlighted, onReply, onMenu, onJump }: { item: StaffChatMessage; stacked: boolean; highlighted: boolean; onReply: (message: StaffChatMessage) => void; onMenu: (message: StaffChatMessage) => void; onJump: (id: string) => void }) {
  const start = useRef<{ x: number; y: number } | null>(null)
  const timer = useRef<number | null>(null)
  const shiftRef = useRef(0)
  const [shift, setShift] = useState(0)

  function clearTimer() {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
  }

  function down(event: React.PointerEvent) {
    start.current = { x: event.clientX, y: event.clientY }
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* pointer already gone */ }
    clearTimer()
    timer.current = window.setTimeout(() => {
      onMenu(item)
      shiftRef.current = 0
      setShift(0)
      start.current = null
    }, 420)
  }

  function move(event: React.PointerEvent) {
    if (!start.current) return
    const dx = event.clientX - start.current.x
    const dy = event.clientY - start.current.y
    if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) {
      clearTimer()
      start.current = null
      shiftRef.current = 0
      setShift(0)
      return
    }
    if (Math.abs(dx) > 8) clearTimer()
    const next = dx < 0 ? Math.max(dx, -76) : 0
    shiftRef.current = next
    setShift(next)
  }

  function up() {
    if (shiftRef.current <= -48) onReply(item)
    shiftRef.current = 0
    setShift(0)
    clearTimer()
    start.current = null
  }

  return (
    <article id={`m-${item.id}`} className={cn("flex", item.mine ? "justify-end" : "justify-start", highlighted && "rounded-2xl ring-2 ring-copper")} onContextMenu={(event) => event.preventDefault()}>
      <div className="relative max-w-[85%] md:max-w-[70%]">
        <CornerUpLeft size={16} className={cn("absolute right-1 top-1/2 -translate-y-1/2 text-copper transition-opacity", shift < -20 ? "opacity-100" : "opacity-0")} />
        <div className="transition-transform" style={{ transform: `translateX(${shift}px)` }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          {stacked ? null : <p className="mb-1 px-1 text-[11px] font-semibold text-ink">{item.author}</p>}
          <div className={cn("chat-bubble touch-pan-y rounded-2xl px-3 py-2 text-sm leading-relaxed", item.mine ? "rounded-br-md bg-copper text-white" : "rounded-bl-md border border-line bg-white text-ink")}>
            {item.reply ? (
              <button type="button" onClick={() => onJump(item.reply!.id)} className={cn("mb-1.5 block w-full border-l-2 pl-2 text-left text-xs", item.mine ? "border-white/70" : "border-copper")}>
                <p className={cn("font-semibold", item.mine ? "text-white" : "text-copper")}>{item.reply.author}</p>
                <p className={cn("truncate", item.mine ? "text-white/80" : "text-muted")}>{item.reply.body}</p>
              </button>
            ) : null}
            <p className="whitespace-pre-wrap break-words">{item.body}</p>
            <p className={cn("mt-1 text-right text-[11px]", item.mine ? "text-white/75" : "text-muted")}>{clock(item.at)}{item.editedAt ? " · изменено" : ""}</p>
          </div>
        </div>
      </div>
    </article>
  )
}

function QuoteBar({ label, body, onClose }: { label: string; body: string; onClose: () => void }) {
  return (
    <div className="mb-2 flex items-start gap-2 border-l-2 border-copper pl-2">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-copper">{label}</p>
        <p className="truncate text-xs text-muted">{body}</p>
      </div>
      <button type="button" aria-label="Отменить" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full text-muted">
        <X size={16} />
      </button>
    </div>
  )
}

function dayKey(iso: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Novosibirsk", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso))
  return parts
}

function dayLabel(iso: string) {
  const key = dayKey(iso)
  const today = dayKey(new Date().toISOString())
  const yesterday = dayKey(new Date(Date.now() - 86400000).toISOString())
  if (key === today) return "Сегодня"
  if (key === yesterday) return "Вчера"
  return formatDate(iso).replace(/, \d{2}:\d{2}$/, "")
}

function clock(iso: string) {
  const match = formatDate(iso).match(/(\d{2}:\d{2})$/)
  return match?.[1] ?? formatDate(iso)
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: tint(name) }}>
      {initial(name)}
    </span>
  )
}
