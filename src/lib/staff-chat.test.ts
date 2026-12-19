import assert from "node:assert/strict"
import test from "node:test"
import { canJoinGroup, canUseStaffChat, groupKey, groupTitle, parseGroupKey } from "./staff-chat"

test("only master, logist and director use staff chat", () => {
  assert.equal(canUseStaffChat("MASTER"), true)
  assert.equal(canUseStaffChat("LOGIST"), true)
  assert.equal(canUseStaffChat("DIRECTOR"), true)
  assert.equal(canUseStaffChat("ADMIN"), false)
  assert.equal(canUseStaffChat("CLIENT"), false)
})

test("a mini-group is the master, the logist and every director", () => {
  assert.equal(canJoinGroup("MASTER", "m1", "l1", "m1"), true)
  assert.equal(canJoinGroup("MASTER", "m2", "l1", "m1"), false)
  assert.equal(canJoinGroup("LOGIST", "l1", "l1", "m1"), true)
  assert.equal(canJoinGroup("LOGIST", "l2", "l1", "m1"), false)
  assert.equal(canJoinGroup("DIRECTOR", "d1", "l1", "m1"), true)
  assert.equal(canJoinGroup("ADMIN", "a1", "l1", "m1"), false)
})

test("group key round-trips", () => {
  assert.equal(groupKey("logist", "master"), "g:logist:master")
  assert.deepEqual(parseGroupKey("g:logist:master"), { logistId: "logist", masterId: "master" })
  assert.equal(parseGroupKey("a:b"), null)
})

test("titles stay short for each role", () => {
  assert.deepEqual(groupTitle("MASTER", "Иван", "Ольга"), { title: "Ольга", subtitle: "Логист и директор" })
  assert.deepEqual(groupTitle("LOGIST", "Иван", "Ольга"), { title: "Иван", subtitle: "Мастер и директор" })
  assert.deepEqual(groupTitle("DIRECTOR", "Иван", "Ольга"), { title: "Иван", subtitle: "логист Ольга" })
})
