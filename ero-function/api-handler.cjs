const crypto = require("node:crypto");
const { Pool } = require("pg");
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL && !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)
    ? { rejectUnauthorized: true }
    : undefined,
  max: 5,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 8000
});

const ALLOWED_ORIGINS = new Set(["https://www.nettlegroup.space", "https://merekwi.github.io"]);
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

function response(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(data === null ? "" : JSON.stringify(data));
}

function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    res.setHeader("Access-Control-Max-Age", "600");
    res.setHeader("Vary", "Origin");
  }
}
function originAllowed(req) {
  return !!req.headers.origin && ALLOWED_ORIGINS.has(req.headers.origin);
}
function readBody(req) {
  if (req.body && typeof req.body === "object") return Promise.resolve(req.body);
  if (!req.body) return Promise.resolve({});
  if (typeof req.body === "string") {
    try { return Promise.resolve(JSON.parse(req.body)); }
    catch (_) { return Promise.reject(new Error("bad_json")); }
  }
  return Promise.reject(new Error("bad_json"));
}
function safeEqualHex(a, b) {
  if (typeof a !== "string" || !/^[a-f0-9]{64}$/i.test(a)) return false;
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}
function verifyTelegramLogin(data) {
  const botToken = process.env.NETTLE_VERIFY_BOT_TOKEN;
  if (!botToken || !data || typeof data !== "object" || Array.isArray(data)) return null;
  const id = String(data.id ?? "");
  const authDate = Number(data.auth_date);
  const now = Math.floor(Date.now() / 1000);
  if (!/^\d{1,20}$/.test(id) || !Number.isSafeInteger(authDate) || authDate > now + 30 || now - authDate > 600) return null;

  const checkString = Object.keys(data)
    .filter(key => key !== "hash" && data[key] !== undefined && data[key] !== null)
    .sort()
    .map(key => key + "=" + String(data[key]))
    .join("\n");
  const secret = crypto.createHash("sha256").update(botToken).digest();
  const expected = crypto.createHmac("sha256", secret).update(checkString).digest("hex");
  if (!safeEqualHex(data.hash, expected)) return null;

  const first = typeof data.first_name === "string" ? data.first_name : "";
  const last = typeof data.last_name === "string" ? data.last_name : "";
  const displayName = (first + " " + last).trim().slice(0, 120) || "Пользователь";
  const username = typeof data.username === "string" ? data.username.slice(0, 64) : null;
  return { id, username, displayName };
}
function signSession(payload) {
  const secret = process.env.ERO_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("ERO_SESSION_SECRET is not configured correctly");
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return encoded + "." + signature;
}
function readSession(req) {
  const authorization = req.headers.authorization || "";
  const match = authorization.match(/^Bearer\s+([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/);
  if (!match) return null;
  const parts = match[1].split(".");
  const secret = process.env.ERO_SESSION_SECRET;
  if (!secret || secret.length < 32) return null;
  const expected = crypto.createHmac("sha256", secret).update(parts[0]).digest();
  let actual;
  try { actual = Buffer.from(parts[1], "base64url"); } catch (_) { return null; }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    const now = Math.floor(Date.now() / 1000);
    const nettleUserId = payload.uid == null ? null : String(payload.uid);
    const telegramId = payload.tg == null ? null : String(payload.tg);
    if (payload.aud !== "ero" || !Number.isInteger(payload.exp) || payload.exp <= now) return null;
    if (nettleUserId && !/^\d{1,20}$/.test(nettleUserId)) return null;
    if (telegramId && !/^\d{1,20}$/.test(telegramId)) return null;
    if (!nettleUserId && !telegramId) return null;
    return {
      nettleUserId,
      telegramId,
      displayName: typeof payload.name === "string" ? payload.name.slice(0, 120) : "Пользователь",
      username: typeof payload.username === "string" ? payload.username.slice(0, 64) : null
    };
  } catch (_) { return null; }
}
async function authenticatedUser(req) {
  const identity = readSession(req);
  if (!identity) return null;
  if (!identity.nettleUserId) {
    const result = await pool.query(
      "SELECT id, telegram_id::text, telegram_username, display_name FROM public.ero_users WHERE telegram_id=$1",
      [identity.telegramId]
    );
    return result.rows[0] || null;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const byNettle = await client.query(
      "SELECT id,telegram_id::text,telegram_username,display_name FROM public.ero_users WHERE nettle_user_id=$1 FOR UPDATE",
      [identity.nettleUserId]
    );
    const byTelegram = identity.telegramId ? await client.query(
      "SELECT id,telegram_id::text,telegram_username,display_name,nettle_user_id FROM public.ero_users WHERE telegram_id=$1 FOR UPDATE",
      [identity.telegramId]
    ) : { rowCount: 0, rows: [] };

    if (byNettle.rowCount) {
      let user = byNettle.rows[0];
      if (byTelegram.rowCount && String(byTelegram.rows[0].id) !== String(user.id)) {
        const duplicate = byTelegram.rows[0];
        if (duplicate.nettle_user_id && String(duplicate.nettle_user_id) !== identity.nettleUserId) {
          throw new Error("telegram_identity_conflict");
        }
        await client.query("UPDATE public.ero_chats SET owner_id=$1 WHERE owner_id=$2", [user.id, duplicate.id]);
        await client.query("DELETE FROM public.ero_users WHERE id=$1", [duplicate.id]);
      }
      const updated = await client.query(
        "UPDATE public.ero_users SET telegram_id=COALESCE(telegram_id,$2),telegram_username=COALESCE($3,telegram_username),display_name=COALESCE(NULLIF($4,''),display_name),updated_at=now() WHERE id=$1 RETURNING id,telegram_id::text,telegram_username,display_name",
        [user.id, identity.telegramId, identity.username, identity.displayName]
      );
      user = updated.rows[0];
      await client.query("COMMIT");
      return user;
    }

    if (byTelegram.rowCount) {
      const current = byTelegram.rows[0];
      if (current.nettle_user_id && String(current.nettle_user_id) !== identity.nettleUserId) {
        throw new Error("telegram_identity_conflict");
      }
      const updated = await client.query(
        "UPDATE public.ero_users SET nettle_user_id=$1,display_name=COALESCE(NULLIF($3,''),display_name),updated_at=now() WHERE id=$2 RETURNING id,telegram_id::text,telegram_username,display_name",
        [identity.nettleUserId, current.id, identity.displayName]
      );
      await client.query("COMMIT");
      return updated.rows[0];
    }

    const inserted = await client.query(
      "INSERT INTO public.ero_users(nettle_user_id,telegram_id,display_name) VALUES($1,$2,$3) RETURNING id,telegram_id::text,telegram_username,display_name",
      [identity.nettleUserId, identity.telegramId, identity.displayName || "Пользователь"]
    );
    await client.query("COMMIT");
    return inserted.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
function cleanText(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

const IMAGE_MESSAGE_PREFIX = "ERO_IMAGE_V1:";
const MAX_STORED_IMAGE_BYTES = 700 * 1024;
const MAX_IMAGE_MESSAGE_CHARS = 2050000;

function cleanMessageContent(value) {
  if (typeof value !== "string") return "";
  if (!value.startsWith(IMAGE_MESSAGE_PREFIX)) return value.trim().slice(0, 16000);
  if (value.length > MAX_IMAGE_MESSAGE_CHARS) return "";

  try {
    const payload = JSON.parse(value.slice(IMAGE_MESSAGE_PREFIX.length));
    if (!payload || typeof payload !== "object" || !Array.isArray(payload.images) || payload.images.length < 1 || payload.images.length > 2) return "";
    const text = typeof payload.text === "string" ? payload.text.slice(0, 5000) : "";
    const imageDescription = typeof payload.imageDescription === "string" ? payload.imageDescription.slice(0, 6000) : "";
    const images = [];
    for (const image of payload.images) {
      if (typeof image !== "string") return "";
      const match = image.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/);
      if (!match) return "";
      const decoded = Buffer.from(match[1], "base64");
      if (!decoded.length || decoded.length > MAX_STORED_IMAGE_BYTES || decoded.toString("base64") !== match[1]) return "";
      images.push(image);
    }
    return IMAGE_MESSAGE_PREFIX + JSON.stringify({ text, images, imageDescription });
  } catch (_) {
    return "";
  }
}

function messageTextForTitle(content) {
  if (typeof content !== "string" || !content.startsWith(IMAGE_MESSAGE_PREFIX)) return String(content || "");
  try {
    const payload = JSON.parse(content.slice(IMAGE_MESSAGE_PREFIX.length));
    return typeof payload.text === "string" && payload.text.trim() ? payload.text : "Фото";
  } catch (_) {
    return "Фото";
  }
}



const KEY_PROVIDER_CONFIG = {
  kyrune: {
    title: "Kyrune",
    models: {
      "kyrune-mini-1.0-free": {
        title: "Kyrune Mini 1.0",
        endpoint: "https://kyrune.com/api/v1/chat/completions",
        kind: "chat"
      },
      "euryale-70b-v2.3": {
        title: "Euryale 70B v2.3",
        endpoint: "https://kyrune.com/api/v1/chat/completions",
        kind: "chat"
      },
      "magnum-v4-70b-se": {
        title: "Magnum v4 70B SE",
        endpoint: "https://kyrune.com/api/v1/chat/completions",
        kind: "chat"
      },
      "glm-5.3": {
        title: "GLM-5.3",
        endpoint: "https://kyrune.com/api/v1/chat/completions",
        kind: "chat"
      },
      "glm-5.3-flash": {
        title: "GLM-5.3 Flash",
        endpoint: "https://kyrune.com/api/v1/chat/completions",
        kind: "chat"
      },
      "glm-5.3-flash-uncensored": {
        title: "GLM-5.3 Flash Uncensored",
        endpoint: "https://kyrune.red/api/v1/chat/completions",
        kind: "vision"
      }
    }
  }
};

const DEFAULT_TEXT_MODEL_ID = "kyrune-mini-1.0-free";

function resolveTextModel(modelId) {
  const selectedId = typeof modelId === "string" && modelId ? modelId : DEFAULT_TEXT_MODEL_ID;
  const config = KEY_PROVIDER_CONFIG.kyrune.models[selectedId];
  if (!config || config.kind !== "chat") return null;
  return { id: selectedId, endpoint: config.endpoint, title: config.title };
}

function quotaBucketModelId(modelId) {
  // Kyrune Mini has its own daily allowance. On Free, all other model
  // requests share the same daily allowance across the account's API keys.
  return modelId === "kyrune-mini-1.0-free" ? modelId : "kyrune-other-models";
}

function keyPoolEncryptionKey() {
  const secret = process.env.ERO_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("ERO_SESSION_SECRET is not configured");
  return crypto.createHmac("sha256", secret).update("ero:api-key-pool:v1").digest();
}
function encryptPoolKey(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", keyPoolEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".");
}
function decryptPoolKey(value) {
  const parts = String(value || "").split(".");
  if (parts.length !== 4 || parts[0] !== "v1") throw new Error("Unsupported encrypted API key format");
  const decipher = crypto.createDecipheriv("aes-256-gcm", keyPoolEncryptionKey(), Buffer.from(parts[1], "base64url"));
  decipher.setAuthTag(Buffer.from(parts[2], "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(parts[3], "base64url")), decipher.final()]).toString("utf8");
}
function poolFingerprint(value) {
  return crypto.createHmac("sha256", keyPoolEncryptionKey()).update("fingerprint:" + value).digest("hex").slice(0, 20);
}

function userApiKeyEncryptionKey() {
  const secret = process.env.ERO_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("ERO_SESSION_SECRET is not configured");
  return crypto.createHmac("sha256", secret).update("ero:user-api-key:v1").digest();
}
function encryptUserApiKey(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", userApiKeyEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".");
}
function decryptUserApiKey(value) {
  const parts = String(value || "").split(".");
  if (parts.length !== 4 || parts[0] !== "v1") throw new Error("Unsupported encrypted user API key format");
  const decipher = crypto.createDecipheriv("aes-256-gcm", userApiKeyEncryptionKey(), Buffer.from(parts[1], "base64url"));
  decipher.setAuthTag(Buffer.from(parts[2], "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(parts[3], "base64url")), decipher.final()]).toString("utf8");
}
function userApiKeyFingerprint(value) {
  return crypto.createHmac("sha256", userApiKeyEncryptionKey()).update("fingerprint:" + value).digest("hex").slice(0, 20);
}
function isValidUserApiKey(value) {
  return typeof value === "string" && value.length >= 12 && value.length <= 512 && !/[\r\n\s]/.test(value);
}
function donorTokenHash(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
function quotaExhausted(status, data) {
  const error = data && data.error;
  const code = String((error && (error.code || error.type)) || data?.code || "").toLowerCase();
  if (/insufficient[_ -]?quota|quota[_ -]?exceeded|resource[_ -]?exhausted|billing[_ -]?hard[_ -]?limit|credits?[_ -]?exhausted|tokens?[_ -]?exhausted/.test(code)) return true;
  const message = [
    typeof error === "string" ? error : error?.message,
    data?.message,
    data?.detail
  ].filter(Boolean).join(" ").toLowerCase();
  const explicitQuotaText =
    /(?:insufficient|not enough|out of|exhausted|depleted|no remaining).{0,60}(?:credits?|tokens?|balance|quota)|(?:credits?|tokens?|balance|quota).{0,60}(?:insufficient|not enough|exhausted|depleted|exceeded|reached)|daily.{0,30}(?:quota|limit)|quota.{0,30}(?:exceeded|exhausted|limit)|недостаточно.{0,35}(?:токен|кредит|баланс|квот)|(?:токен|кредит|баланс|квот).{0,35}(?:законч|исчерпан|недостаточ|превышен)/i.test(message);
  // Kyrune documents HTTP 403 as the daily request quota being exhausted.
  // HTTP 401 is reserved for invalid/unauthorized credentials.
  if (status === 403) return true;
  return [402, 429].includes(status) && explicitQuotaText;
}
function nextUtcReset() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 5, 0));
}
function classifyProviderFailure(status, data) {
  const rawDetail = data?.error?.message ||
    (typeof data?.error === "string" ? data.error : "") ||
    data?.message || "Провайдер отклонил запрос.";
  const safeDetail = String(rawDetail).replace(/\\s+/g, " ").slice(0, 900);

  if (status === 403) {
    return {
      code: "daily_limit_reached",
      message: "Дневной лимит запросов для этой модели исчерпан. Обычно он обновляется в 00:00 UTC. Попробуй снова после сброса или выбери модель с доступным лимитом."
    };
  }
  if (status === 429) {
    return {
      code: "rate_limit_reached",
      message: "Слишком много запросов за короткое время. Подожди немного и повтори попытку."
    };
  }
  if (status === 401) {
    return {
      code: "invalid_api_key",
      message: "Провайдер не принял API-ключ. Проверь его в настройках ERO и при необходимости добавь заново."
    };
  }
  if (status === 402 || quotaExhausted(status, data)) {
    return {
      code: "provider_quota_exhausted",
      message: "У API-ключа закончились доступные кредиты или запросы. Проверь лимиты аккаунта провайдера."
    };
  }
  return {
    code: cleanText(data?.error?.code || data?.code, 80) || "provider_error",
    message: safeDetail
  };
}
function quotaRetryAt(upstream) {
  const value = upstream.headers.get("retry-after");
  if (value) {
    const seconds = Number(value);
    if (Number.isFinite(seconds) && seconds > 0) return new Date(Date.now() + Math.min(seconds, 86400) * 1000);
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime()) && parsed.getTime() > Date.now()) return parsed;
  }
  return nextUtcReset();
}
function recencyFactor(timestamp, nowMs, halfLifeMs) {
  const value = timestamp instanceof Date ? timestamp.getTime() : Date.parse(timestamp || "");
  if (!Number.isFinite(value)) return 0;
  const age = Math.max(0, nowMs - value);
  return Math.pow(0.5, age / halfLifeMs);
}

// Reliability only nudges the lottery. It can never turn selection into a
// deterministic "best key wins" rule: every eligible key keeps a non-zero
// chance, and the maximum weight ratio is deliberately kept below 2:1.
function poolKeyRoutingWeight(metrics, nowMs = Date.now()) {
  const successes = Math.max(0, Number(metrics.recent_successes) || 0);
  const providerErrors = Math.max(0, Number(metrics.recent_provider_errors) || 0);
  const networkErrors = Math.max(0, Number(metrics.recent_network_errors) || 0);
  const successFreshness = recencyFactor(metrics.last_success_at, nowMs, 45 * 60 * 1000);
  const failureFreshness = recencyFactor(metrics.last_failure_at, nowMs, 15 * 60 * 1000);
  const latestStatus = Number(metrics.latest_status_code) || 0;
  const latestFailureBoost = latestStatus === 403 ? 1.5 : latestStatus === 429 ? 1.25 : 1;

  // A light Bayesian prior keeps new keys neutral until ERO has real evidence.
  // Recent success gives a small positive signal; recent failure cools a key
  // down temporarily. Network faults are down-weighted because they may be
  // caused by the provider rather than the individual account.
  const effectiveSuccesses = successes + successFreshness * 1.25;
  const effectiveFailures = providerErrors + networkErrors * 0.35 +
    failureFreshness * latestFailureBoost * 1.5;
  const estimatedAvailability = (2 + effectiveSuccesses) /
    (3 + effectiveSuccesses + effectiveFailures);

  return 0.7 + 0.6 * Math.min(1, Math.max(0, estimatedAvailability));
}

function weightedRandomPoolKey(candidates, random = Math.random, nowMs = Date.now()) {
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const weights = candidates.map(candidate => poolKeyRoutingWeight(candidate, nowMs));
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const roll = Math.min(1 - Number.EPSILON, Math.max(0, Number(random()) || 0)) * totalWeight;
  let cursor = roll;
  for (let index = 0; index < candidates.length; index += 1) {
    cursor -= weights[index];
    if (cursor < 0) return candidates[index];
  }
  return candidates[candidates.length - 1];
}

async function acquirePoolKey(modelId, excludedKeyIds = []) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const selected = await client.query(
      "WITH recent_stats AS (" +
      " SELECT key_id, " +
      " COUNT(*) FILTER (WHERE outcome='success')::int AS recent_successes, " +
      " COUNT(*) FILTER (WHERE outcome='provider_error')::int AS recent_provider_errors, " +
      " COUNT(*) FILTER (WHERE outcome='network_error')::int AS recent_network_errors, " +
      " MAX(attempted_at) FILTER (WHERE outcome='success') AS last_success_at, " +
      " MAX(attempted_at) FILTER (WHERE outcome IN ('provider_error','network_error')) AS last_failure_at " +
      " FROM public.ero_api_key_attempts " +
      " WHERE model_id=$1 AND attempted_at > now()-interval '6 hours' GROUP BY key_id" +
      "), latest_attempt AS (" +
      " SELECT DISTINCT ON (key_id) key_id,outcome,status_code,attempted_at " +
      " FROM public.ero_api_key_attempts WHERE model_id=$1 " +
      " ORDER BY key_id,attempted_at DESC,id DESC" +
      ") " +
      "SELECT k.id,k.encrypted_key, " +
      "COALESCE(s.recent_successes,0)::int AS recent_successes, " +
      "COALESCE(s.recent_provider_errors,0)::int AS recent_provider_errors, " +
      "COALESCE(s.recent_network_errors,0)::int AS recent_network_errors, " +
      "s.last_success_at,s.last_failure_at,l.outcome AS latest_outcome, " +
      "l.status_code AS latest_status_code,l.attempted_at AS latest_attempt_at " +
      "FROM public.ero_api_keys k " +
      "LEFT JOIN recent_stats s ON s.key_id=k.id " +
      "LEFT JOIN latest_attempt l ON l.key_id=k.id " +
      "WHERE k.provider='kyrune' AND k.status='active' AND $1 = ANY(k.model_ids) " +
      "AND NOT (k.id = ANY($2::uuid[])) " +
      "AND NOT EXISTS (SELECT 1 FROM public.ero_api_key_model_state q WHERE q.key_id=k.id AND q.model_id=$3 AND q.exhausted_until > now()) " +
      "ORDER BY k.last_used_at ASC NULLS FIRST,k.created_at ASC " +
      "FOR UPDATE OF k",
      [modelId, excludedKeyIds, quotaBucketModelId(modelId)]
    );
    if (!selected.rowCount) {
      await client.query("COMMIT");
      return null;
    }
    const candidate = weightedRandomPoolKey(selected.rows);
    await client.query(
      "UPDATE public.ero_api_keys SET last_used_at=now(),use_count=use_count+1,updated_at=now() WHERE id=$1",
      [candidate.id]
    );
    await client.query("COMMIT");
    return { id: candidate.id, apiKey: decryptPoolKey(candidate.encrypted_key) };
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch (_) {}
    throw error;
  } finally {
    client.release();
  }
}

async function recordPoolKeyAttempt(keyId, modelId, outcome, statusCode, errorCode, latencyMs) {
  try {
    const safeCode = String(errorCode || "").replace(/[^a-zA-Z0-9_.:-]/g, "_").slice(0, 96) || null;
    await pool.query(
      "INSERT INTO public.ero_api_key_attempts(key_id,model_id,outcome,status_code,error_code,latency_ms) " +
      "VALUES($1,$2,$3,$4,$5,$6)",
      [keyId, modelId, outcome, Number.isInteger(statusCode) ? statusCode : null, safeCode,
        Number.isFinite(latencyMs) ? Math.max(0, Math.round(latencyMs)) : null]
    );
    // Opportunistic retention cleanup keeps the telemetry table bounded without
    // putting a DELETE on every request's critical path.
    if (Math.random() < 0.03) {
      await pool.query("DELETE FROM public.ero_api_key_attempts WHERE attempted_at < now()-interval '30 days'");
    }
  } catch (error) {
    // Routing telemetry is advisory. Never let a metrics write break a chat.
    console.error("ERO key routing telemetry write failed:", error?.message || "database_error");
  }
}
async function markPoolKeyExhausted(keyId, modelId, until, message) {
  await pool.query(
    "INSERT INTO public.ero_api_key_model_state(key_id,model_id,exhausted_until,last_error,updated_at) " +
    "VALUES($1,$2,$3,$4,now()) ON CONFLICT(key_id,model_id) DO UPDATE " +
    "SET exhausted_until=GREATEST(public.ero_api_key_model_state.exhausted_until,EXCLUDED.exhausted_until),last_error=EXCLUDED.last_error,updated_at=now()",
    [keyId, modelId, until, String(message || "quota_exhausted").slice(0, 300)]
  );
  await pool.query("UPDATE public.ero_api_keys SET last_error=$2,updated_at=now() WHERE id=$1", [keyId, String(message || "quota_exhausted").slice(0, 300)]);
}
async function markPoolKeyInvalid(keyId, message) {
  await pool.query(
    "UPDATE public.ero_api_keys SET status='invalid',last_error=$2,updated_at=now() WHERE id=$1",
    [keyId, String(message || "invalid_api_key").slice(0, 300)]
  );
}
async function recordPoolKeyError(keyId, status, code, message) {
  const safeDetail = String(message || "provider_error").replace(/\s+/g, " ").slice(0, 220);
  const summary = ("provider_http_" + status + (code ? ":" + String(code).slice(0, 48) : "") + ": " + safeDetail).slice(0, 300);
  await pool.query(
    "UPDATE public.ero_api_keys SET last_error=$2,updated_at=now() WHERE id=$1 AND status='active'",
    [keyId, summary]
  );
}
function shouldFailoverProviderStatus(status) {
  return !Number.isInteger(status) || status < 200 || status >= 300;
}
async function submitKeyDonation(req, res) {
  const body = await readBody(req);
  if (cleanText(body.website, 200)) return response(res, 202, { ok: true });
  const provider = cleanText(body.provider, 30).toLowerCase();
  const providerConfig = KEY_PROVIDER_CONFIG[provider];
  if (!providerConfig) return response(res, 400, { error: { message: "Пока поддерживается только Kyrune." } });
  const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
  if (apiKey.length < 12 || apiKey.length > 512 || /[\r\n\s]/.test(apiKey))
    return response(res, 400, { error: { message: "Проверь API-ключ: он должен быть одной строкой." } });
  const modelIds = Array.isArray(body.modelIds)
    ? [...new Set(body.modelIds.map(value => cleanText(value, 80)).filter(value => Object.prototype.hasOwnProperty.call(providerConfig.models, value)))]
    : [];
  if (!modelIds.length) return response(res, 400, { error: { message: "Выбери хотя бы одну модель, для которой подходит ключ." } });

  const forwarded = cleanText(req.headers["x-forwarded-for"] || req.headers["x-real-ip"] || "", 200).split(",")[0].trim();
  const ipHash = forwarded
    ? crypto.createHmac("sha256", keyPoolEncryptionKey()).update("donation-ip:" + forwarded).digest("hex")
    : null;
  if (ipHash) {
    const recent = await pool.query(
      "SELECT COUNT(*)::int AS count FROM public.ero_api_keys WHERE submission_ip_hash=$1 AND created_at > now()-interval '1 hour'",
      [ipHash]
    );
    if (Number(recent.rows[0]?.count || 0) >= 5)
      return response(res, 429, { error: { message: "С этого подключения уже отправлено несколько ключей. Попробуй позже." } });
  }

  const fingerprint = poolFingerprint(apiKey);
  const manageToken = crypto.randomBytes(24).toString("base64url");
  const encrypted = encryptPoolKey(apiKey);
  const label = cleanText(body.label, 48) || null;
  try {
    await pool.query(
      "INSERT INTO public.ero_api_keys(provider,encrypted_key,fingerprint,donor_token_hash,model_ids,label,submission_ip_hash) " +
      "VALUES($1,$2,$3,$4,$5,$6,$7)",
      [provider, encrypted, fingerprint, donorTokenHash(manageToken), modelIds, label, ipHash]
    );
  } catch (error) {
    if (error && error.code === "23505")
      return response(res, 409, { error: { message: "Этот ключ уже передавали в пул. Повторно добавлять его не нужно." } });
    throw error;
  }
  return response(res, 201, {
    ok: true,
    fingerprint,
    manageToken,
    models: modelIds,
    message: "Ключ добавлен в пул. Он хранится в зашифрованном виде и будет выбираться автоматически."
  });
}
async function revokeKeyDonation(req, res, token) {
  if (!/^[A-Za-z0-9_-]{24,100}$/.test(token))
    return response(res, 400, { error: { message: "Некорректный токен удаления." } });
  const result = await pool.query(
    "UPDATE public.ero_api_keys SET status='revoked',encrypted_key='',last_error='donor_revoked',updated_at=now() " +
    "WHERE donor_token_hash=$1 AND status <> 'revoked' RETURNING fingerprint",
    [donorTokenHash(token)]
  );
  if (!result.rowCount) return response(res, 404, { error: { message: "Активный ключ с таким токеном не найден." } });
  return response(res, 200, { ok: true, fingerprint: result.rows[0].fingerprint });
}

async function userApiKeySettings(req, res, user) {
  if (req.method === "GET") {
    const result = await pool.query(
      "SELECT provider,key_last4,last_used_at,last_error,updated_at " +
      "FROM public.ero_user_api_keys WHERE user_id=$1 LIMIT 1",
      [user.id]
    );
    const row = result.rows[0];
    return response(res, 200, row ? {
      configured: true,
      provider: row.provider,
      keyLast4: row.key_last4,
      lastUsedAt: row.last_used_at,
      lastError: row.last_error,
      updatedAt: row.updated_at
    } : { configured: false });
  }

  if (req.method === "POST") {
    const body = await readBody(req);
    const provider = cleanText(body.provider || "kyrune", 32).toLowerCase();
    if (provider !== "kyrune")
      return response(res, 400, { error: { code: "unsupported_provider", message: "Пока поддерживается только Kyrune." } });
    const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
    if (!isValidUserApiKey(apiKey))
      return response(res, 400, { error: { code: "invalid_api_key", message: "Проверь API-ключ: нужна одна строка длиной от 12 до 512 символов без пробелов." } });

    const encrypted = encryptUserApiKey(apiKey);
    const fingerprint = userApiKeyFingerprint(apiKey);
    const keyLast4 = apiKey.slice(-4);
    await pool.query(
      "INSERT INTO public.ero_user_api_keys(user_id,provider,encrypted_key,key_fingerprint,key_last4) " +
      "VALUES($1,$2,$3,$4,$5) " +
      "ON CONFLICT (user_id,provider) DO UPDATE SET encrypted_key=EXCLUDED.encrypted_key," +
      "key_fingerprint=EXCLUDED.key_fingerprint,key_last4=EXCLUDED.key_last4,last_used_at=NULL," +
      "last_error=NULL,updated_at=now()",
      [user.id, provider, encrypted, fingerprint, keyLast4]
    );
    return response(res, 200, {
      ok: true,
      configured: true,
      provider,
      keyLast4,
      message: "Личный API-ключ сохранён в зашифрованном виде. Первый запрос проверит доступ к выбранной модели."
    });
  }

  if (req.method === "DELETE") {
    await pool.query("DELETE FROM public.ero_user_api_keys WHERE user_id=$1", [user.id]);
    return response(res, 200, { ok: true, configured: false });
  }

  return response(res, 405, { error: { message: "Метод не поддерживается." } });
}
const MAX_PUBLIC_PAYLOAD_BYTES = 480000;

// There is deliberately no message-count limit. Only the serialized request
// size and model context budget are bounded by the transport/provider.
function isPublicPayloadTooLarge(payload) {
  return Buffer.byteLength(JSON.stringify(payload), "utf8") > MAX_PUBLIC_PAYLOAD_BYTES ||
    payload.messages.length < 1;
}

async function publicChat(req, res) {
  const body = await readBody(req);
  const kind = body.kind;
  const payload = body.payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload) || !Array.isArray(payload.messages))
    return response(res, 400, { error: { message: "Некорректный запрос к общему режиму ERO." } });
  if (isPublicPayloadTooLarge(payload))
    return response(res, 413, { error: { message: "Запрос слишком большой. Сократи историю или выбери фото меньшего размера." } });

  let modelId, endpoint, upstreamPayload;
  if (kind === "chat") {
    const roles = new Set(["system", "user", "assistant"]);
    let totalChars = 0;
    for (const message of payload.messages) {
      if (!message || !roles.has(message.role) || typeof message.content !== "string")
        return response(res, 400, { error: { message: "Некорректный формат сообщений для общего режима." } });
      totalChars += message.content.length;
      if (totalChars > 36000) return response(res, 413, { error: { message: "История переписки слишком длинная для одного запроса." } });
    }
    const selectedModel = resolveTextModel(payload.model);
    if (!selectedModel) {
      return response(res, 400, { error: { code: "unsupported_model", message: "Выбранная текстовая модель не поддерживается ERO." } });
    }
    modelId = selectedModel.id;
    endpoint = selectedModel.endpoint;
    upstreamPayload = { model: modelId, messages: payload.messages, stream: false };
  } else if (kind === "vision") {
    if (payload.messages.length !== 2 || payload.messages[0]?.role !== "system" || payload.messages[1]?.role !== "user" || !Array.isArray(payload.messages[1].content))
      return response(res, 400, { error: { message: "Некорректный запрос на анализ фотографии." } });
    const parts = payload.messages[1].content;
    const images = parts.filter(part => part && part.type === "image_url");
    if (images.length < 1 || images.length > 2 || parts.some(part =>
      !part || (part.type !== "text" && part.type !== "image_url") ||
      (part.type === "text" && typeof part.text !== "string") ||
      (part.type === "image_url" && (!part.image_url || typeof part.image_url.url !== "string" ||
        !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(part.image_url.url) || part.image_url.url.length > 160000))
    )) return response(res, 400, { error: { message: "Не удалось проверить прикреплённое фото." } });
    modelId = "glm-5.3-flash-uncensored";
    endpoint = KEY_PROVIDER_CONFIG.kyrune.models[modelId].endpoint;
    upstreamPayload = { model: modelId, messages: payload.messages, max_tokens: 512, stream: false };
  } else {
    return response(res, 400, { error: { message: "Неизвестный режим общего доступа." } });
  }


  // A saved personal key remains an optional per-account route. When it exists,
  // it is used only for that authenticated account; everyone else uses the pool.
  const user = await authenticatedUser(req).catch(() => null);
  if (user) {
    const personalResult = await pool.query(
      "SELECT provider,encrypted_key FROM public.ero_user_api_keys WHERE user_id=$1 ORDER BY updated_at DESC LIMIT 1",
      [user.id]
    );
    const personal = personalResult.rows[0];
    if (personal) {
      let personalKey;
      try {
        if (personal.provider !== "kyrune") throw new Error("unsupported_provider");
        personalKey = decryptUserApiKey(personal.encrypted_key);
      } catch (_) {
        return response(res, 500, { error: { code: "api_key_storage_error", message: "Не удалось прочитать личный ключ. Удали его и добавь заново или продолжи без него после удаления." } });
      }
      const started = Date.now();
      let upstream;
      let data;
      try {
        upstream = await fetch(endpoint, {
          method: "POST",
          headers: { "Authorization": "Bearer " + personalKey, "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(upstreamPayload),
          signal: AbortSignal.timeout(90000)
        });
        data = await upstream.json().catch(() => ({}));
      } catch (error) {
        const message = "Не удалось связаться с провайдером: " + (error?.name || "network_error");
        await pool.query(
          "UPDATE public.ero_user_api_keys SET last_used_at=now(),last_error=$2,updated_at=now() WHERE user_id=$1 AND provider=$3",
          [user.id, message, personal.provider]
        ).catch(() => {});
        return response(res, 502, { error: { code: "provider_connection_error", message } });
      }
      if (upstream.ok) {
        await pool.query(
          "UPDATE public.ero_user_api_keys SET last_used_at=now(),last_error=NULL,updated_at=now() WHERE user_id=$1 AND provider=$2",
          [user.id, personal.provider]
        ).catch(() => {});
        return response(res, upstream.status, data);
      }
      const failure = classifyProviderFailure(upstream.status, data);
      const detail = data?.error?.message || (typeof data?.error === "string" ? data.error : "") || data?.message || failure.message;
      await pool.query(
        "UPDATE public.ero_user_api_keys SET last_used_at=now(),last_error=$2,updated_at=now() WHERE user_id=$1 AND provider=$3",
        [user.id, upstream.status + ": " + String(detail).replace(/\\s+/g, " ").slice(0, 900), personal.provider]
      ).catch(() => {});
      return response(res, upstream.status >= 400 && upstream.status <= 599 ? upstream.status : 502, {
        error: { code: failure.code, message: failure.message }
      });
    }
  }

  let hadQuotaExhaustion = false;
  let lastProviderFailure = null;
  const attemptedKeyIds = new Set();
  while (true) {
    const selected = await acquirePoolKey(modelId, [...attemptedKeyIds]);
    if (!selected) {
      if (lastProviderFailure) {
        const providerCode = String(lastProviderFailure.code || "").toUpperCase();
        if (lastProviderFailure.status === 429 && providerCode === "KYRUNE_BUSY_WRITING") {
          return response(res, 429, {
            error: {
              code: "provider_busy_writing",
              message: "Kyrune ещё формирует предыдущий ответ. Подожди около 10 секунд и отправь сообщение снова. Не отправляй несколько запросов подряд."
            }
          });
        }
        if (lastProviderFailure.status === 502 && providerCode === "PROVIDER_TIMEOUT") {
          return response(res, 502, {
            error: {
              code: "provider_timeout",
              message: "Kyrune не успел подготовить ответ за 90 секунд. Это временный тайм-аут, а не ошибка API-ключа. Подожди немного и повтори запрос."
            }
          });
        }
        const message = "Провайдер не принял запрос (" + lastProviderFailure.status + "). " +
          String(lastProviderFailure.message).slice(0, 700);
        return response(res, lastProviderFailure.status >= 400 && lastProviderFailure.status <= 599 ? lastProviderFailure.status : 502, {
          error: { code: lastProviderFailure.code || "provider_error", message }
        });
      }
      const active = await pool.query(
        "SELECT COUNT(*)::int AS count FROM public.ero_api_keys WHERE provider='kyrune' AND status='active' AND $1=ANY(model_ids)",
        [modelId]
      );
      const count = Number(active.rows[0]?.count || 0);
      if (hadQuotaExhaustion || count > 0) {
        return response(res, 503, { error: { code: "pool_quota_exhausted", message: "Все доступные ключи для этой модели сейчас исчерпали квоту. Пул автоматически попробует их снова после обновления лимитов." } });
      }
      return response(res, 503, { error: { code: "pool_empty", message: "Пул ключей для этой модели пока пуст. Добавить ключ можно здесь: https://merekwi.github.io/ero/keys.html" } });
    }
    attemptedKeyIds.add(selected.id);

    let upstream;
    let data;
    const attemptStartedAt = Date.now();
    try {
      upstream = await fetch(endpoint, {
        method: "POST",
        headers: { "Authorization": "Bearer " + selected.apiKey, "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(upstreamPayload),
        signal: AbortSignal.timeout(90000)
      });
      data = await upstream.json().catch(() => ({}));
    } catch (error) {
      const isTimeout = error?.name === "TimeoutError" || error?.name === "AbortError";
      const failureCode = isTimeout ? "provider_timeout" : "provider_connection_error";
      const networkMessage = isTimeout
        ? "Kyrune did not answer within the 90-second request timeout."
        : "Не удалось связаться с Kyrune: " + (error?.name || "network_error");
      console.error("ERO key pool upstream request failed:", error?.name || "Error");
      await recordPoolKeyError(selected.id, 502, failureCode, networkMessage);
      await recordPoolKeyAttempt(selected.id, modelId, "network_error", 502, failureCode, Date.now() - attemptStartedAt);
      lastProviderFailure = { status: 502, code: failureCode.toUpperCase(), message: networkMessage };
      continue;
    }

    if (upstream.ok) {
      await pool.query("UPDATE public.ero_api_keys SET last_error=NULL,updated_at=now() WHERE id=$1", [selected.id]);
      await recordPoolKeyAttempt(selected.id, modelId, "success", upstream.status, null, Date.now() - attemptStartedAt);
      return response(res, upstream.status, data);
    }

    const detail = data?.error?.message || (typeof data?.error === "string" ? data.error : "") || data?.message || "Провайдер отклонил запрос.";
    const providerCode = data?.error?.code || data?.code || "provider_error";
    if (quotaExhausted(upstream.status, data)) {
      hadQuotaExhaustion = true;
      await markPoolKeyExhausted(selected.id, quotaBucketModelId(modelId), quotaRetryAt(upstream), detail);
      await recordPoolKeyAttempt(selected.id, modelId, "quota_exhausted", upstream.status, providerCode, Date.now() - attemptStartedAt);
    } else {
      if (upstream.status === 401) {
        await markPoolKeyInvalid(selected.id, detail);
        await recordPoolKeyAttempt(selected.id, modelId, "invalid_key", upstream.status, providerCode, Date.now() - attemptStartedAt);
      } else {
        await recordPoolKeyError(selected.id, upstream.status, providerCode, detail);
        await recordPoolKeyAttempt(selected.id, modelId, "provider_error", upstream.status, providerCode, Date.now() - attemptStartedAt);
      }
      lastProviderFailure = { status: upstream.status, code: providerCode, message: detail };
    }

    // Every non-2xx provider response gets one retry with a different pool key.
    if (shouldFailoverProviderStatus(upstream.status)) continue;
  }
}

async function main(req, res, forcedPath) {
  const path = forcedPath || new URL(req.url, "https://localhost").pathname.replace(/\/+$/, "") || "/";
  cors(req, res);

  if (req.method === "OPTIONS") {
    if (!originAllowed(req)) return response(res, 403, { error: "origin_not_allowed" });
    res.statusCode = 204;
    return res.end();
  }
  if (path === "/health" && req.method === "GET") {
    await pool.query("SELECT 1");
    return response(res, 200, { ok: true, service: "eroapi" });
  }

  if (path === "/api/ero/public-chat" && req.method === "POST") {
    if (!originAllowed(req)) return response(res,403,{error:{message:"origin_not_allowed"}});
    return publicChat(req,res);
  }
  if (path === "/api/ero/key-donations" && req.method === "GET") {
    if (!originAllowed(req)) return response(res,403,{error:{message:"origin_not_allowed"}});
    const result = await pool.query(
      "SELECT fingerprint,model_ids,label,status,last_used_at,use_count,last_error,created_at " +
      "FROM public.ero_api_keys WHERE status <> 'revoked' ORDER BY created_at ASC"
    );
    return response(res, 200, { keys: result.rows.map(row => ({
      fingerprint: row.fingerprint,
      modelIds: row.model_ids,
      label: row.label,
      status: row.status,
      lastUsedAt: row.last_used_at,
      useCount: Number(row.use_count || 0),
      lastError: row.last_error,
      createdAt: row.created_at
    })) });
  }
  if (path === "/api/ero/key-donations" && req.method === "POST") {
    if (!originAllowed(req)) return response(res,403,{error:{message:"origin_not_allowed"}});
    return submitKeyDonation(req,res);
  }
  const keyDonationMatch = path.match(/^\/api\/ero\/key-donations\/([A-Za-z0-9_-]{24,100})$/);
  if (keyDonationMatch && req.method === "DELETE") {
    if (!originAllowed(req)) return response(res,403,{error:{message:"origin_not_allowed"}});
    return revokeKeyDonation(req,res,keyDonationMatch[1]);
  }

  if (path === "/api/ero/auth/telegram" && req.method === "POST") {
    if (!originAllowed(req)) return response(res, 403, { error: "origin_not_allowed" });
    const body = await readBody(req);
    const state = cleanText(body.state, 128);
    const identity = verifyTelegramLogin(body.user);
    if (!/^[A-Za-z0-9_-]{24,128}$/.test(state)) return response(res, 400, { error: "invalid_login_state" });
    if (!identity) return response(res, 401, { error: "telegram_signature_invalid_or_expired" });

    const result = await pool.query(
      "INSERT INTO public.ero_users (telegram_id, telegram_username, display_name) " +
      "VALUES ($1, $2, $3) ON CONFLICT (telegram_id) DO UPDATE " +
      "SET telegram_username=EXCLUDED.telegram_username, display_name=EXCLUDED.display_name, updated_at=now() " +
      "RETURNING id, telegram_id::text, telegram_username, display_name",
      [identity.id, identity.username, identity.displayName]
    );
    const user = result.rows[0];
    const now = Math.floor(Date.now() / 1000);
    const token = signSession({
      tg: user.telegram_id, aud: "ero", iat: now,
      exp: now + SESSION_TTL_SECONDS, nonce: crypto.randomBytes(12).toString("hex")
    });
    return response(res, 200, {
      token,
      state,
      user: { telegramId: user.telegram_id, username: user.telegram_username, displayName: user.display_name }
    });
  }

  const user = await authenticatedUser(req);
  if (!user) return response(res, 401, { error: "authentication_required" });

  if (path === "/api/ero/me" && req.method === "GET") {
    return response(res, 200, {
      user: { telegramId: user.telegram_id, username: user.telegram_username, displayName: user.display_name }
    });
  }

  if (path === "/api/ero/settings/api-key") {
    if (!originAllowed(req)) return response(res, 403, { error: "origin_not_allowed" });
    return userApiKeySettings(req, res, user);
  }

  if (path === "/api/ero/chats" && req.method === "GET") {
    const result = await pool.query(
      "SELECT c.id, c.title, c.created_at, c.updated_at, COUNT(m.id)::int AS message_count " +
      "FROM public.ero_chats c LEFT JOIN public.ero_messages m ON m.chat_id=c.id " +
      "WHERE c.owner_id=$1 GROUP BY c.id ORDER BY c.updated_at DESC LIMIT 100",
      [user.id]
    );
    return response(res, 200, { chats: result.rows });
  }

  if (path === "/api/ero/chats" && req.method === "POST") {
    if (!originAllowed(req)) return response(res, 403, { error: "origin_not_allowed" });
    const body = await readBody(req);
    const title = cleanText(body.title, 100) || "Новый диалог";
    const result = await pool.query(
      "INSERT INTO public.ero_chats(owner_id,title) VALUES($1,$2) RETURNING id,title,created_at,updated_at",
      [user.id, title]
    );
    return response(res, 201, { chat: result.rows[0] });
  }

  const messagesMatch = path.match(/^\/api\/ero\/chats\/([0-9a-f-]{36})\/messages$/i);
  if (messagesMatch) {
    const chatId = messagesMatch[1];
    const owned = await pool.query("SELECT id,title FROM public.ero_chats WHERE id=$1 AND owner_id=$2", [chatId, user.id]);
    if (!owned.rowCount) return response(res, 404, { error: "chat_not_found" });

    if (req.method === "GET") {
      const result = await pool.query(
        "SELECT id, role, content, created_at FROM (" +
        "SELECT id, role, content, created_at FROM public.ero_messages " +
        "WHERE chat_id=$1 ORDER BY created_at DESC, id DESC LIMIT 500" +
        ") recent ORDER BY created_at ASC, id ASC",
        [chatId]
      );
      return response(res, 200, { chat: owned.rows[0], messages: result.rows });
    }
    if (req.method === "POST") {
      if (!originAllowed(req)) return response(res, 403, { error: "origin_not_allowed" });
      const body = await readBody(req);
      const role = body.role;
      const content = cleanMessageContent(body.content);
      if (!["user", "assistant"].includes(role) || !content) return response(res, 400, { error: "invalid_message_or_attachment" });

      const inserted = await pool.query(
        "INSERT INTO public.ero_messages(chat_id,role,content) VALUES($1,$2,$3) RETURNING id,role,content,created_at",
        [chatId, role, content]
      );
      const title = role === "user" ? messageTextForTitle(content).replace(/\s+/g, " ").slice(0, 58) : null;
      if (title) {
        await pool.query(
          "UPDATE public.ero_chats SET title=CASE WHEN title='Новый диалог' THEN $2 ELSE title END, updated_at=now() WHERE id=$1",
          [chatId, title]
        );
      } else {
        await pool.query("UPDATE public.ero_chats SET updated_at=now() WHERE id=$1", [chatId]);
      }
      return response(res, 201, { message: inserted.rows[0] });
    }
    return response(res, 405, { error: "method_not_allowed" });
  }

  const chatMatch = path.match(/^\/api\/ero\/chats\/([0-9a-f-]{36})$/i);
  if (chatMatch && req.method === "DELETE") {
    if (!originAllowed(req)) return response(res, 403, { error: "origin_not_allowed" });
    const result = await pool.query(
      "DELETE FROM public.ero_chats WHERE id=$1 AND owner_id=$2 RETURNING id",
      [chatMatch[1], user.id]
    );
    if (!result.rowCount) return response(res, 404, { error: "chat_not_found" });
    return response(res, 200, { ok: true });
  }

  return response(res, 404, { error: "route_not_found" });
}

module.exports = main;
module.exports.isPublicPayloadTooLarge = isPublicPayloadTooLarge;
module.exports.resolveTextModel = resolveTextModel;
module.exports.quotaBucketModelId = quotaBucketModelId;
module.exports.shouldFailoverProviderStatus = shouldFailoverProviderStatus;
module.exports.poolKeyRoutingWeight = poolKeyRoutingWeight;
module.exports.weightedRandomPoolKey = weightedRandomPoolKey;
module.exports.readSession = readSession;
module.exports.encryptUserApiKey = encryptUserApiKey;
module.exports.decryptUserApiKey = decryptUserApiKey;
module.exports.isValidUserApiKey = isValidUserApiKey;
module.exports.classifyProviderFailure = classifyProviderFailure;
module.exports.quotaExhausted = quotaExhausted;
