const test = require("node:test");
const assert = require("node:assert/strict");
const { isPublicPayloadTooLarge, shouldFailoverProviderStatus } = require("./api-handler.cjs");

const system = { role: "system", content: "system" };
const turn = (index) => ({ role: index % 2 ? "user" : "assistant", content: "message " + index });

test("accepts far more than 33 messages when the request fits the byte limit", () => {
  const payload = {
    messages: [system, ...Array.from({ length: 10000 }, () => ({ role: "user", content: "" }))]
  };
  assert.equal(payload.messages.length, 10001);
  assert.equal(isPublicPayloadTooLarge(payload), false);
});

test("does not reject a long history merely because it has many turns", () => {
  const payload = { messages: [system, ...Array.from({ length: 100 }, (_, i) => turn(i))] };
  assert.equal(isPublicPayloadTooLarge(payload), false);
});

test("rejects a payload above the UTF-8 byte limit", () => {
  const payload = { messages: [system, { role: "user", content: "я".repeat(240001) }] };
  assert.equal(isPublicPayloadTooLarge(payload), true);
});

test("rejects an empty message array", () => {
  assert.equal(isPublicPayloadTooLarge({ messages: [] }), true);
});

test("failover is enabled for every non-2xx provider response", () => {
  for (const status of [400, 401, 403, 404, 408, 422, 429, 500, 502, 503]) {
    assert.equal(shouldFailoverProviderStatus(status), true, "status " + status);
  }
  assert.equal(shouldFailoverProviderStatus(200), false);
  assert.equal(shouldFailoverProviderStatus(201), false);
});
