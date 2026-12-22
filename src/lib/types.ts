import type { OrderStatus } from "@/lib/order-machine"
import type { Transition } from "@/lib/order-machine"

export type Fail = {
  ok: false
  error: string
  code?: "ACTIVE_ORDERS" | "FORBIDDEN" | "VALIDATION"
  orders?: { id: string; number: string; title: string }[]
}

export type Result<T extends object = object> = ({ ok: true } & T) | Fail

export function fail(error: string, extra?: Omit<Fail, "ok" | "error">): Fail {
  return { ok: false, error, ...extra }
}

export type HistoryItem = {
  id: string
  fromStatus: string | null
  toStatus: string
  actorName: string
  comment: string | null
  lat: number | null
  lng: number | null
  at: string
}

export type MessageItem = {
  id: string
  body: string
  senderName: string
  senderRole: string
  own: boolean
  at: string
}

export type MediaItem = { id: string; url: string; kind: string; at: string }

export type OrderView = {
  id: string
  number: string
  status: OrderStatus
  urgency: string
  description: string
  category: string
  categoryId: string
  fault: string | null
  addressLine: string
  lat: number
  lng: number
  budget: number | null
  agreedPrice: number | null
  partsCost: number
  priceStatus: string
  desiredAt: string | null
  createdAt: string
  slaDeadline: string | null
  cancelReason: string | null
  clientName: string
  clientPhone: string | null
  masterId: string | null
  masterName: string | null
  masterLat: number | null
  masterLng: number | null
  logistName: string | null
  viewerRole: string
  viewerIsClient: boolean
  viewerIsMaster: boolean
  actions: Transition[]
  canAssign: boolean
  canForce: boolean
  canChat: boolean
  history: HistoryItem[]
  messages: MessageItem[]
  media: MediaItem[]
  review: { rating: number; text: string | null; status: string } | null
}

export type CandidateView = {
  id: string
  name: string
  level: string
  rating: number
  distanceKm: number | null
  load: number
  maxLoad: number
  onlineStatus: string
  zoneName: string | null
  eligible: boolean
  reasons: string[]
}

export type OrderListItem = {
  id: string
  number: string
  status: string
  urgency: string
  title: string
  category: string
  addressLine: string
  when: string
  counterpart: string
  price: string | null
}
