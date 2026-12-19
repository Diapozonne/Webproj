import { prisma } from "@/lib/prisma"
import { subscribe, type LiveEvent } from "@/lib/realtime"
import { currentUser } from "@/server/guard"
import { canViewOrder } from "@/server/queries"

export async function GET(request: Request) {
  const user = await currentUser()
  if (!user) return new Response("Нужно войти", { status: 401 })
  const orderId = new URL(request.url).searchParams.get("orderId")
  const channels = [`user:${user.id}`, `feed:${user.role}`]
  if (orderId) {
    const order = await prisma.order.findUnique({ where: { id: orderId } })
    if (!order || !(await canViewOrder(user, order))) return new Response("Нет доступа", { status: 403 })
    channels.push(`order:${orderId}`)
  }

  const encoder = new TextEncoder()
  let close = () => {}
  const stream = new ReadableStream({
    start(controller) {
      const send = (event: LiveEvent) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`))
        } catch {
          close()
        }
      }
      const unsubs = channels.map((channel) => subscribe(channel, send))
      const timer = setInterval(() => send({ type: "ping" }), 15000)
      close = () => {
        clearInterval(timer)
        for (const unsubscribe of unsubs) unsubscribe()
      }
      request.signal.addEventListener("abort", () => {
        close()
        try {
          controller.close()
        } catch {
          /* already closed */
        }
      })
    },
    cancel() {
      close()
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  })
}
