"use client"

import { useEffect, useState } from "react"

type Bridge = { openServerSettings: () => void }

export function ServerSettingsButton() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    setVisible(navigator.userAgent.includes("FOVoritApp"))
  }, [])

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
