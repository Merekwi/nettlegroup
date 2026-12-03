const test = require("node:test");
const assert = require("node:assert/strict");
const { isPublicPayloadTooLarge, shouldFailoverProviderStatus, resolveTextModel, quotaBucketModelId } = require("./api-handler.cjs");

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

test("defaults old clients to Kyrune Mini", () => {
  const model = resolveTextModel(undefined);
  assert.equal(model.id, "kyrune-mini-1.0-free");
  assert.equal(model.endpoint, "https://kyrune.com/api/v1/chat/completions");
});

test("resolves every supported text model to the Kyrune chat endpoint", () => {
  const ids = [
    "kyrune-mini-1.0-free",
    "euryale-70b-v2.3",
    "magnum-v4-70b-se",
    "glm-5.3",
    "glm-5.3-flash"
  ];
  for (const id of ids) {
    const model = resolveTextModel(id);
    assert.ok(model, "model " + id + " should be selectable");
    assert.equal(model.id, id);
    assert.equal(model.endpoint, "https://kyrune.com/api/v1/chat/completions");
  }
});

test("does not allow vision-only or unknown models in text chat", () => {
  assert.equal(resolveTextModel("glm-5.3-flash-uncensored"), null);
  assert.equal(resolveTextModel("some-unlisted-model"), null);
});

test("keeps Kyrune Mini quota separate and shares advanced-model quota", () => {
  assert.equal(quotaBucketModelId("kyrune-mini-1.0-free"), "kyrune-mini-1.0-free");
  for (const id of ["euryale-70b-v2.3", "magnum-v4-70b-se", "glm-5.3", "glm-5.3-flash"]) {
    assert.equal(quotaBucketModelId(id), "kyrune-other-models", id);
  }
});
