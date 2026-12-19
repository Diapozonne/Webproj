import { staffChatDelete, staffChatEdit } from "@/server/staff-chat"

export async function PATCH(request: Request, context: { params: Promise<{ id: string; messageId: string }> }) {
  const { id, messageId } = await context.params
  const body = (await request.json().catch(() => null)) as { body?: string } | null
  const result = await staffChatEdit(id, messageId, body?.body ?? "")
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status })
  return Response.json(result)
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; messageId: string }> }) {
  const { id, messageId } = await context.params
  const result = await staffChatDelete(id, messageId)
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status })
  return Response.json(result)
}
