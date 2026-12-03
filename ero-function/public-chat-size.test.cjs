const test = require("node:test");
const assert = require("node:assert/strict");
const { isPublicPayloadTooLarge } = require("./api-handler.cjs");

const system = { role: "system", content: "system" };
const turn = (index) => ({ role: index % 2 ? "user" : "assistant", content: "message " + index });

test("allows 32 dialogue messages plus the system instruction", () => {
  const payload = { messages: [system, ...Array.from({ length: 32 }, (_, i) => turn(i))] };
  assert.equal(payload.messages.length, 33);
  assert.equal(isPublicPayloadTooLarge(payload), false);
});

test("rejects 34 messages", () => {
  const payload = { messages: [system, ...Array.from({ length: 33 }, (_, i) => turn(i))] };
  assert.equal(isPublicPayloadTooLarge(payload), true);
});

test("rejects a payload above the UTF-8 byte limit", () => {
  const payload = { messages: [system, { role: "user", content: "я".repeat(240001) }] };
  assert.equal(isPublicPayloadTooLarge(payload), true);
});
