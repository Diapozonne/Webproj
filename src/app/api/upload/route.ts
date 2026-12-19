import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { randomUUID } from "node:crypto"
import { currentUser } from "@/server/guard"

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf", "video/mp4", "video/webm"])

export async function POST(request: Request) {
  const user = await currentUser()
  if (!user) return Response.json({ error: "Нужно войти" }, { status: 401 })
  const form = await request.formData()
  const file = form.get("file")
  if (!(file instanceof File)) return Response.json({ error: "Файл не передан" }, { status: 400 })
  if (!ALLOWED.has(file.type)) return Response.json({ error: "Можно загрузить фото, PDF или короткое видео" }, { status: 400 })
  if (file.size > 8 * 1024 * 1024) return Response.json({ error: "Файл больше 8 МБ" }, { status: 400 })
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : file.type === "image/gif" ? "gif" : file.type === "application/pdf" ? "pdf" : file.type === "video/mp4" ? "mp4" : file.type === "video/webm" ? "webm" : "jpg"
  const filename = `${randomUUID()}.${extension}`
  const directory = path.join(process.cwd(), "public", "uploads")
  await mkdir(directory, { recursive: true })
  await writeFile(path.join(directory, filename), Buffer.from(await file.arrayBuffer()))
  return Response.json({ url: `/uploads/${filename}` })
}
