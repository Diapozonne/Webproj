import assert from "node:assert/strict"
import test from "node:test"
import { canRoleTransition, getTransition } from "./order-machine"

test("logist takes a new order into processing", () => {
  assert.equal(canRoleTransition("NEW", "PROCESSING", "LOGIST"), true)
  assert.equal(canRoleTransition("NEW", "PROCESSING", "CLIENT"), false)
  assert.equal(canRoleTransition("NEW", "PROCESSING", "DIRECTOR"), false)
})

test("master cannot skip from accepted to completed", () => {
  assert.equal(canRoleTransition("ACCEPTED", "COMPLETED", "MASTER"), false)
  assert.equal(canRoleTransition("ACCEPTED", "ON_THE_WAY", "MASTER"), true)
})

test("client confirms handover and can open a dispute", () => {
  assert.equal(canRoleTransition("HANDED_OVER", "CLOSED", "CLIENT"), true)
  assert.equal(canRoleTransition("HANDED_OVER", "DISPUTED", "CLIENT"), true)
  assert.equal(canRoleTransition("HANDED_OVER", "CLOSED", "MASTER"), false)
})

test("closed and cancelled orders have no exits", () => {
  assert.equal(getTransition("CLOSED", "CANCELLED"), null)
  assert.equal(getTransition("CANCELLED", "NEW"), null)
})

test("diagnosis completion asks for a price", () => {
  const transition = getTransition("DIAGNOSING", "DIAGNOSIS_DONE")
  assert.equal(transition?.needsPrice, true)
  assert.equal(getTransition("DIAGNOSIS_DONE", "IN_PROGRESS")?.requiresApprovedPrice, true)
})

test("finishing the repair asks for the parts cost", () => {
  assert.equal(getTransition("IN_PROGRESS", "COMPLETED")?.needsCost, true)
})

test("cancel from a new order requires a reason", () => {
  assert.equal(getTransition("NEW", "CANCELLED")?.needsReason, true)
})
