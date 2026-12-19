import assert from "node:assert/strict"
import test from "node:test"
import { DEFAULT_MATRIX, DIRECTOR_FLOOR, PERMISSIONS } from "./permissions"

test("every granted permission is declared", () => {
  for (const grants of Object.values(DEFAULT_MATRIX)) {
    for (const permission of grants) {
      assert.ok(PERMISSIONS.includes(permission), permission)
    }
  }
})

test("director keeps the personnel floor inside the default matrix", () => {
  for (const permission of DIRECTOR_FLOOR) {
    assert.ok(DEFAULT_MATRIX.DIRECTOR.includes(permission))
  }
})

test("operational assignment stays with logist and admin", () => {
  assert.equal(DEFAULT_MATRIX.DIRECTOR.includes("orders.assign"), false)
  assert.equal(DEFAULT_MATRIX.DIRECTOR.includes("orders.intervene"), false)
  assert.equal(DEFAULT_MATRIX.ADMIN.includes("staff.manage"), false)
  assert.equal(DEFAULT_MATRIX.CLIENT.includes("orders.view.all"), false)
  assert.equal(DEFAULT_MATRIX.MASTER.includes("orders.view.all"), false)
})
