const test = require("node:test");
const assert = require("node:assert/strict");

process.env.ERO_SESSION_SECRET = "ero-test-secret-that-is-at-least-32-characters-long";

const {
  encryptUserApiKey,
  decryptUserApiKey,
  isValidUserApiKey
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
