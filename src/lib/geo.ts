export type GeoPoint = { lat: number; lng: number }

const EARTH_KM = 6371

function toRad(value: number) {
  return (value * Math.PI) / 180
}

/** Расстояние по дуге большого круга, километры. */
export function haversineKm(from: GeoPoint, to: GeoPoint) {
  const dLat = toRad(to.lat - from.lat)
  const dLng = toRad(to.lng - from.lng)
  const lat1 = toRad(from.lat)
  const lat2 = toRad(to.lat)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(a)))
}

export function formatKm(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return "—"
  if (value < 1) return `${Math.round(value * 1000)} м`
  return `${value.toFixed(1)} км`
}
