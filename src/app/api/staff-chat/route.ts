import { staffChatInbox, staffChatOpen } from "@/server/staff-chat"

export async function GET() {
  const result = await staffChatInbox()
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status })
  return Response.json(result)
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { logistId?: string; masterId?: string } | null
  const result = await staffChatOpen(body?.logistId ?? "", body?.masterId ?? "")
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status })
  return Response.json(result)
}
