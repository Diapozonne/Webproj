import "server-only"

export type LiveEvent =
  | { type: "ping" }
  | { type: "order"; orderId: string; status: string }
  | { type: "message"; orderId: string }
  | { type: "location"; orderId: string | null; masterId: string; lat: number; lng: number }
  | { type: "notification"; userId: string }
  | { type: "staff-chat"; roomId: string }

type Listener = (event: LiveEvent) => void

const globalBus = globalThis as unknown as { __nadoBus?: Map<string, Set<Listener>> }

function bus() {
  if (!globalBus.__nadoBus) globalBus.__nadoBus = new Map()
  return globalBus.__nadoBus
}

export function publish(channel: string, event: LiveEvent) {
  const listeners = bus().get(channel)
  if (!listeners) return
  for (const listener of listeners) listener(event)
}

export function subscribe(channel: string, listener: Listener) {
  const channels = bus()
  let listeners = channels.get(channel)
  if (!listeners) {
    listeners = new Set()
    channels.set(channel, listeners)
  }
  listeners.add(listener)
  return () => {
    listeners?.delete(listener)
  }
}
