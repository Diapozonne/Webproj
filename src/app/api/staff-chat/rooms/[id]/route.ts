import { staffChatMessages, staffChatSend } from "@/server/staff-chat"

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params
  const result = await staffChatMessages(id)
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status })
  return Response.json(result)
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params
  const body = (await request.json().catch(() => null)) as { body?: string; replyToId?: string } | null
  const result = await staffChatSend(id, body?.body ?? "", body?.replyToId)
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status })
  return Response.json(result)
}
