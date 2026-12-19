import Link from "next/link"
import { redirect } from "next/navigation"
import { LoginForm } from "@/components/auth-forms"
import { ClientDoor } from "@/components/client-door"
import { ServerSettingsButton } from "@/components/server-settings"
import { homeFor, type AppRole } from "@/lib/permissions"
import { currentUser } from "@/server/guard"

export default async function HomePage() {
  const user = await currentUser()
  if (user) redirect(homeFor(user.role as AppRole))

  return (
    <ClientDoor title="Вход">
      <LoginForm />
      <p className="mt-6 text-sm text-muted">
        Нет аккаунта?{" "}
        <Link href="/register" className="font-medium text-copper">
          Регистрация
        </Link>
      </p>
      <div className="mt-3">
        <ServerSettingsButton />
      </div>
    </ClientDoor>
  )
}
