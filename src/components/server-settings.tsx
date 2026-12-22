"use client"

import { useSyncExternalStore } from "react"

type Bridge = { openServerSettings: () => void }

const subscribe = () => () => {}

export function ServerSettingsButton() {
  const visible = useSyncExternalStore(subscribe, () => navigator.userAgent.includes("FOVoritApp"), () => false)
  if (!visible) return null

  return (
    <button
      type="button"
      className="text-sm text-muted"
      onClick={() => {
        const bridge = (window as Window & { Fovorit?: Bridge }).Fovorit
        bridge?.openServerSettings()
      }}
    >
      Адрес сервера
    </button>
  )
}
