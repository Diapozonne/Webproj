import assert from "node:assert/strict"
import test from "node:test"
import { newEmailSchema, suggestedDomain } from "./new-email"

test("normalizes addresses without restricting providers or removing plus tags", () => {
  assert.equal(newEmailSchema.parse("  Ivan.P+home@Dept.Company.RU "), "ivan.p+home@dept.company.ru")
  for (const address of ["a@ya.ru", "test@mail.ru", "me@company.dev", "user@my-team.co.uk"]) {
    assert.equal(newEmailSchema.parse(address), address)
  }
})

test("rejects malformed or oversized addresses before storage", () => {
  for (const address of [null, "", "i..p@mail.ru", "@ya.ru", "a@b", "a @mail.ru", "a@ma_il.ru",
    "a@-mail.ru", "a@mail-.ru", "a@@mail.ru", "a@b..ru", "a@ru.", "a".repeat(65) + "@mail.ru",
    "a@" + "b".repeat(64) + ".ru", "a@" + ("b".repeat(62) + ".").repeat(4) + "ru"]) {
    assert.equal(newEmailSchema.safeParse(address).success, false, String(address))
  }
})

test("rejects unknown zones and addresses reserved for examples on new accounts", () => {
  for (const address of ["a@gmail.con", "a@mail.ruu", "a@test.invalid", "a@nado.local", "a@example.com", "b@sub.example.net"]) {
    assert.equal(newEmailSchema.safeParse(address).success, false, address)
  }
})

test("suspected provider typos give a hint without changing an otherwise valid address", () => {
  const email = newEmailSchema.parse("Anna@GMIAL.COM")
  assert.equal(suggestedDomain(email), "gmail.com")
  assert.equal(email, "anna@gmial.com")
  assert.equal(suggestedDomain("a@mycompany.ru"), undefined)
})
