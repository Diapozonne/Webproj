"use server"

import { newEmailSchema } from "@/lib/new-email"
import { hash } from "bcryptjs"
import { AuthError } from "next-auth"
import { z } from "zod"
import { signIn, signOut } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { fail, type Result } from "@/lib/types"

// Формируем только внутренний путь, адрес перенаправления клиент не задаёт.
function afterAuth(data: FormData) {
  const category = data.get("orderCategory")
  if (typeof category !== "string") return "/enter"
  const params = new URLSearchParams({ order: "1", category })
  const device = data.get("device")
  if (typeof device === "string" && device) params.set("device", device)
  return "/enter?" + params.toString()
}

const registerSchema = z.object({
  name: z.string().trim().min(2, "Укажите имя"),
  email: newEmailSchema,
  phone: z.string().trim().min(6, "Укажите телефон"),
  password: z.string().min(8, "Пароль от 8 символов"),
})

export async function login(formData: FormData): Promise<Result> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  const password = String(formData.get("password") ?? "")
  try {
    await signIn("credentials", { email, password, redirectTo: afterAuth(formData) })
  } catch (error) {
    if (error instanceof AuthError) return fail("Неверная почта или пароль, либо доступ закрыт")
    throw error
  }
  return { ok: true }
}

export async function logout() {
  await signOut({ redirectTo: "/" })
}

export async function register(formData: FormData): Promise<Result> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    password: formData.get("password"),
  })
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Проверьте поля")
  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } })
  if (existing) return fail("Такая почта уже зарегистрирована")
  const { password, ...profile } = parsed.data
  await prisma.user.create({
    data: {
      ...profile,
      passwordHash: await hash(password, 10),
      role: "CLIENT",
      employmentStatus: "ACTIVE",
      clientProfile: { create: {} },
    },
  })
  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: afterAuth(formData),
    })
  } catch (error) {
    if (error instanceof AuthError) return fail("Аккаунт создан, но войти не удалось")
    throw error
  }
  return { ok: true }
}
