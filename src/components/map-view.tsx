"use client"

import { useEffect } from "react"
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet"
import L from "leaflet"
import "leaflet/dist/leaflet.css"

export type MapMarker = {
  id: string
  lat: number
  lng: number
  label: string
  color: string
  title?: string
  href?: string
  lines?: string[]
}

function pin(color: string, label: string) {
  return L.divIcon({
    className: "",
    html: `<div style="background:${color};color:white;width:28px;height:28px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;border:2px solid white;box-shadow:0 4px 10px rgba(0,0,0,.25);cursor:pointer">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
}

function Recenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap()
  useEffect(() => {
    map.setView([lat, lng])
  }, [lat, lng, map])
  return null
}

function Picker({ onPick }: { onPick?: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(event) {
      onPick?.(event.latlng.lat, event.latlng.lng)
    },
  })
  return null
}

export function MapView({
  markers,
  center,
  onPick,
}: {
  markers: MapMarker[]
  center: { lat: number; lng: number }
  onPick?: (lat: number, lng: number) => void
}) {
  return (
    <MapContainer center={[center.lat, center.lng]} zoom={12} scrollWheelZoom className="h-full w-full">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Recenter lat={center.lat} lng={center.lng} />
      <Picker onPick={onPick} />
      {markers.map((marker) => (
        <Marker key={marker.id} position={[marker.lat, marker.lng]} icon={pin(marker.color, marker.label)} title={marker.title}>
          {marker.lines?.length || marker.href ? (
            <Popup maxWidth={240} autoPan>
              <div className="grid max-h-48 gap-1 overflow-auto pr-3 text-[13px] text-[#1c1712]">
                {marker.title ? <p className="font-semibold">{marker.title}</p> : null}
                {marker.href ? <a href={marker.href}>Открыть заказ</a> : null}
                {marker.lines?.map((line, index) => <p key={`${marker.id}-${index}`} className="text-[#6f655c]">{line}</p>)}
              </div>
            </Popup>
          ) : null}
        </Marker>
      ))}
    </MapContainer>
  )
}
