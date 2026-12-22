"use client"

import { useEffect, useState } from "react"
import { OrderMap } from "@/components/order-map"
import type { MapMarker } from "@/components/map-view"

export function FleetMap({ markers }: { markers: MapMarker[] }) {
  const [items, setItems] = useState(markers)
  const [previous, setPrevious] = useState(markers)
  if (previous !== markers) {
    setPrevious(markers)
    setItems(markers)
  }
  useEffect(() => {
    const source = new EventSource("/api/realtime")
    source.onmessage = (event) => {
      const data = JSON.parse(event.data) as { type: string; masterId?: string; lat?: number; lng?: number }
      if (data.type === "location" && data.masterId && data.lat != null && data.lng != null) {
        setItems((current) => current.map((item) => item.id === `master-${data.masterId}` ? { ...item, lat: data.lat!, lng: data.lng! } : item))
      }
    }
    return () => source.close()
  }, [])
  const center = items[0] ?? { lat: 55.03, lng: 82.92 }
  return <OrderMap markers={items} center={center} className="h-[min(70vh,calc(100dvh-17rem))] min-h-72 md:h-[70vh]" />
}
