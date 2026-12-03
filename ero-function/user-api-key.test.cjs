const test = require("node:test");
const assert = require("node:assert/strict");

process.env.ERO_SESSION_SECRET = "ero-test-secret-that-is-at-least-32-characters-long";

const {
  encryptUserApiKey,
  decryptUserApiKey,
  isValidUserApiKey,
  classifyProviderFailure,
  quotaExhausted
} = require("./api-handler.cjs");

test("accepts a plausible single-line API key", () => {
  assert.equal(isValidUserApiKey("kyrune-test-key-123456"), true);
});

test("rejects blank, short, whitespace, multiline and overlong keys", () => {
  for (const key of ["", "short", "key with space 123", "line1\nline2", "x".repeat(513)]) {
    assert.equal(isValidUserApiKey(key), false, JSON.stringify(key));
  }
});

test("encrypts and decrypts API keys without storing plaintext", () => {
  const value = "kyrune-test-key-123456";
  const encrypted = encryptUserApiKey(value);
  assert.notEqual(encrypted, value);
  assert.equal(encrypted.includes(value), false);
  assert.equal(decryptUserApiKey(encrypted), value);
});

test("AES-GCM rejects a tampered encrypted key", () => {
  const encrypted = encryptUserApiKey("kyrune-test-key-123456");
  const parts = encrypted.split(".");
  parts[3] = (parts[3][0] === "A" ? "B" : "A") + parts[3].slice(1);
  assert.throws(() => decryptUserApiKey(parts.join(".")));
});


test("maps Kyrune HTTP 403 to a daily quota error", () => {
  const failure = classifyProviderFailure(403, { error: { message: "Daily limit reached" } });
  assert.equal(failure.code, "daily_limit_reached");
  assert.match(failure.message, /Дневной лимит/);
  assert.equal(quotaExhausted(403, {}), true);
});

test("maps HTTP 429 to a temporary rate limit, not a daily quota", () => {
  const failure = classifyProviderFailure(429, { error: { message: "Too many requests" } });
  assert.equal(failure.code, "rate_limit_reached");
  assert.match(failure.message, /Подожди/);
  assert.equal(quotaExhausted(429, {}), false);
});

test("maps HTTP 401 to an invalid key and preserves generic provider errors", () => {
  assert.equal(classifyProviderFailure(401, {}).code, "invalid_api_key");
  const generic = classifyProviderFailure(500, { error: { message: "Unexpected error" } });
  assert.equal(generic.code, "provider_error");
  assert.equal(generic.message, "Unexpected error");
});
