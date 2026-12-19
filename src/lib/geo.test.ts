import assert from "node:assert/strict"
import test from "node:test"
import { haversineKm } from "./geo"

test("haversine: about 1.1 km per 0.01 degree of latitude", () => {
  const distance = haversineKm({ lat: 55.03, lng: 82.92 }, { lat: 55.04, lng: 82.92 })
  assert.ok(distance > 1.05 && distance < 1.2, `got ${distance}`)
})

test("haversine: zero distance for the same point", () => {
  assert.equal(haversineKm({ lat: 55.03, lng: 82.92 }, { lat: 55.03, lng: 82.92 }), 0)
})
