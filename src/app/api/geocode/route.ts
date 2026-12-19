import { currentUser } from "@/server/guard"

export async function GET(request: Request) {
  const user = await currentUser()
  if (!user) return Response.json([], { status: 401 })
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? ""
  if (query.length < 3) return Response.json([])
  const url = new URL("https://nominatim.openstreetmap.org/search")
  url.searchParams.set("format", "jsonv2")
  url.searchParams.set("limit", "5")
  url.searchParams.set("countrycodes", "ru")
  url.searchParams.set("q", query)
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "fovorit-repair-demo/1.0", "Accept-Language": "ru" },
      signal: AbortSignal.timeout(4000),
    })
    if (!response.ok) return Response.json([])
    const rows = (await response.json()) as { display_name: string; lat: string; lon: string }[]
    return Response.json(rows.map((row) => ({ label: row.display_name, lat: Number(row.lat), lng: Number(row.lon) })))
  } catch {
    return Response.json([])
  }
}
