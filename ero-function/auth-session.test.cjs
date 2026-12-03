const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { readSession } = require("./api-handler.cjs");

const secret = "ero-auth-session-test-secret-0123456789-abcdefghijkl";
process.env.ERO_SESSION_SECRET = secret;

function sign(payload) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return encoded + "." + signature;
}

test("accepts a Google/Nettle ERO bearer session", () => {
  const token = sign({
    uid: "987654321",
    aud: "ero",
    name: "Google Test",
    username: null,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 60,
    nonce: "test"
  });
  const result = readSession({ headers: { authorization: "Bearer " + token } });
  assert.deepEqual(result, {
    nettleUserId: "987654321",
    telegramId: null,
    displayName: "Google Test",
    username: null
  });
});

test("accepts a Telegram-only ERO bearer session", () => {
  const token = sign({
    tg: "123456789",
    aud: "ero",
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 60
  });
  const result = readSession({ headers: { authorization: "Bearer " + token } });
  assert.equal(result.telegramId, "123456789");
  assert.equal(result.nettleUserId, null);
});

test("rejects expired, wrong-audience and malformed bearer sessions", () => {
  const now = Math.floor(Date.now() / 1000);
  assert.equal(readSession({ headers: { authorization: "Bearer " + sign({ uid: "123", aud: "ero", exp: now - 1 }) } }), null);
  assert.equal(readSession({ headers: { authorization: "Bearer " + sign({ uid: "123", aud: "other", exp: now + 60 }) } }), null);
  assert.equal(readSession({ headers: { authorization: "Bearer not-a-token" } }), null);
});
