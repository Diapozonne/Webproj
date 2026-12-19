import Link from "next/link"
import { RegisterForm } from "@/components/auth-forms"
import { ClientDoor } from "@/components/client-door"

export default function RegisterPage() {
  return (
    <ClientDoor title="Регистрация">
      <RegisterForm />
      <p className="mt-6 text-sm text-muted">
        Уже есть аккаунт?{" "}
        <Link href="/" className="font-medium text-copper">
          Войти
        </Link>
      </p>
    </ClientDoor>
  )
}
