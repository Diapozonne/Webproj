"use client"

import { useId, useState } from "react"
import { newEmailSchema, suggestedDomain } from "@/lib/new-email"
import { Input } from "@/components/ui"

export function NewEmailInput() {
  const hintId = useId()
  const [error, setError] = useState("")
  const [suggestion, setSuggestion] = useState("")

  function check(input: HTMLInputElement, show: boolean) {
    const result = newEmailSchema.safeParse(input.value)
    const message = result.success ? "" : result.error.issues[0].message
    input.setCustomValidity(message)
    setError(show ? message : "")
    setSuggestion(show && result.success ? suggestedDomain(result.data) ?? "" : "")
  }

  return (
    <>
      <Input
        name="email" type="email" autoComplete="email" placeholder="name@mail.ru" required
        aria-invalid={!!error} aria-describedby={error || suggestion ? hintId : undefined}
        onChange={event => check(event.currentTarget, false)}
        onBlur={event => check(event.currentTarget, !!event.currentTarget.value)}
        onInvalid={event => check(event.currentTarget, true)}
      />
      {error && <span id={hintId} role="alert" className="block text-sm font-normal text-danger">{error}</span>}
      {suggestion && <span id={hintId} role="status" className="block text-sm font-normal">Возможно, вы имели в виду {suggestion}?</span>}
    </>
  )
}
