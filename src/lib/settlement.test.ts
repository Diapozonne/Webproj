import assert from "node:assert/strict"
import test from "node:test"
import { settlement } from "./settlement"

test("parts cost is returned in full and commission applies to the rest", () => {
  const money = settlement(10000, 3000, 20)
  assert.equal(money.parts, 3000)
  assert.equal(money.labor, 7000)
  assert.equal(money.commission, 1400)
  assert.equal(money.pay, 8600)
})

test("no parts keeps the full commission", () => {
  const money = settlement(4500, 0, 20)
  assert.equal(money.commission, 900)
  assert.equal(money.pay, 3600)
})
