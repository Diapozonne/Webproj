"use client"

import dynamic from "next/dynamic"
import type { MapMarker } from "@/components/map-view"

const MapView = dynamic(() => import("@/components/map-view").then((mod) => mod.MapView), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted">Карта загружается…</div>,
})

export function OrderMap({
  markers,
  center,
  onPick,
  className = "h-72",
}: {
  markers: MapMarker[]
  center: { lat: number; lng: number }
  onPick?: (lat: number, lng: number) => void
  className?: string
}) {
  return (
    <div className={`${className} relative z-0 min-w-0 max-w-full overflow-hidden rounded-3xl border border-line`}>
      <MapView markers={markers} center={center} onPick={onPick} />
    </div>
  )
}
