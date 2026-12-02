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
  const match = authorization.match(/^Bearer\\s+([A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+)$/);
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
    if (nettleUserId && !/^\\d{1,20}$/.test(nettleUserId)) return null;
    if (telegramId && !/^\\d{1,20}$/.test(telegramId)) return null;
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


const PUBLIC_LIMITS = Object.freeze({
  device: { chat: 15, vision: 2 },
  global: { chat: 90, vision: 8 }
});
function nextUtcResetSeconds() {
  const now = new Date();
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(1, Math.ceil((next - now.getTime()) / 1000));
}
async function reservePublicQuota(deviceId, kind) {
  const deviceHash = crypto.createHash("sha256").update("ero-public:" + deviceId).digest("hex");
  const client = await pool.connect();
  let open = false;
  try {
    await client.query("BEGIN"); open = true;
    const dayExpression = "(now() AT TIME ZONE 'UTC')::date";
    const device = await client.query(
      "INSERT INTO public.ero_public_usage (usage_day,device_hash,model_type,request_count) " +
      "VALUES (" + dayExpression + ",$1,$2,1) " +
      "ON CONFLICT (usage_day,device_hash,model_type) DO UPDATE " +
      "SET request_count=public.ero_public_usage.request_count+1,updated_at=now() " +
      "WHERE public.ero_public_usage.request_count < $3 RETURNING request_count",
      [deviceHash, kind, PUBLIC_LIMITS.device[kind]]
    );
    if (!device.rowCount) { await client.query("ROLLBACK"); open=false; return {allowed:false,scope:"device"}; }
    const global = await client.query(
      "INSERT INTO public.ero_public_usage (usage_day,device_hash,model_type,request_count) " +
      "VALUES (" + dayExpression + ",'__global__',$1,1) " +
      "ON CONFLICT (usage_day,device_hash,model_type) DO UPDATE " +
      "SET request_count=public.ero_public_usage.request_count+1,updated_at=now() " +
      "WHERE public.ero_public_usage.request_count < $2 RETURNING request_count",
      [kind, PUBLIC_LIMITS.global[kind]]
    );
    if (!global.rowCount) { await client.query("ROLLBACK"); open=false; return {allowed:false,scope:"global"}; }
    await client.query("COMMIT"); open=false;
    return {allowed:true};
  } catch (error) {
    if (open) await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally { client.release(); }
}
async function publicChat(req, res) {
  const apiKey = process.env.KYRUNE_PUBLIC_API_KEY;
  if (!apiKey) return response(res, 503, {error:{message:"Общий ключ ERO пока не подключён. Попробуй позже или добавь личный ключ Kyrune."}});
  const body = await readBody(req);
  const deviceId = cleanText(body.deviceId, 64);
  const kind = body.kind;
  const payload = body.payload;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(deviceId))
    return response(res, 400, {error:{message:"Не удалось определить устройство. Обнови страницу и попробуй снова."}});
  if (!payload || typeof payload !== "object" || Array.isArray(payload) || !Array.isArray(payload.messages))
    return response(res, 400, {error:{message:"Некорректный запрос к общему режиму ERO."}});
  if (JSON.stringify(payload).length > 480000 || payload.messages.length < 1 || payload.messages.length > 32)
    return response(res, 413, {error:{message:"Запрос слишком большой. Сократи историю или выбери фото меньшего размера."}});
  let endpoint, upstreamPayload;
  if (kind === "chat") {
    const roles = new Set(["system","user","assistant"]);
    let totalChars = 0;
    for (const message of payload.messages) {
      if (!message || !roles.has(message.role) || typeof message.content !== "string")
        return response(res, 400, {error:{message:"Некорректный формат сообщений для общего режима."}});
      totalChars += message.content.length;
      if (totalChars > 36000) return response(res, 413, {error:{message:"История переписки слишком длинная для общего режима."}});
    }
    endpoint = "https://kyrune.com/api/v1/chat/completions";
    upstreamPayload = {model:"kyrune-mini-1.0-free",messages:payload.messages,stream:false};
  } else if (kind === "vision") {
    if (payload.messages.length !== 2 || payload.messages[0]?.role !== "system" || payload.messages[1]?.role !== "user" || !Array.isArray(payload.messages[1].content))
      return response(res, 400, {error:{message:"Некорректный запрос на анализ фотографии."}});
    const parts = payload.messages[1].content;
    const images = parts.filter(part => part && part.type === "image_url");
    if (images.length < 1 || images.length > 2 || parts.some(part =>
      !part || (part.type !== "text" && part.type !== "image_url") ||
      (part.type === "text" && typeof part.text !== "string") ||
      (part.type === "image_url" && (!part.image_url || typeof part.image_url.url !== "string" ||
        !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(part.image_url.url) || part.image_url.url.length > 160000))
    )) return response(res, 400, {error:{message:"Не удалось проверить прикреплённое фото."}});
    endpoint = "https://kyrune.red/api/v1/chat/completions";
    upstreamPayload = {model:"qwen-3.5-27b",messages:payload.messages,max_tokens:384,stream:false};
  } else {
    return response(res, 400, {error:{message:"Неизвестный режим общего доступа."}});
  }
  const quota = await reservePublicQuota(deviceId, kind);
  if (!quota.allowed) {
    const message = quota.scope === "device"
      ? (kind === "vision" ? "На этом устройстве закончился дневной лимит общих запросов с фото (2 в день)." : "На этом устройстве закончился дневной лимит общего общения (15 запросов в день).")
      : (kind === "vision" ? "Общая дневная квота ERO на анализ фотографий уже исчерпана." : "Общая дневная квота ERO на текстовые сообщения уже исчерпана.");
    return response(res, 429, {error:{message,code:"public_quota_exceeded"},retry_after:nextUtcResetSeconds()});
  }
  try {
    const upstream = await fetch(endpoint,{
      method:"POST",
      headers:{"Authorization":"Bearer "+apiKey,"Content-Type":"application/json","Accept":"application/json"},
      body:JSON.stringify(upstreamPayload),
      signal:AbortSignal.timeout(90000)
    });
    const data = await upstream.json().catch(()=>({}));
    if (!upstream.ok) {
      const detail = data?.error?.message || data?.error || data?.message;
      return response(res,upstream.status,{error:{message:typeof detail==="string"?detail:"Сервис Kyrune временно недоступен."}});
    }
    return response(res,200,data);
  } catch (error) {
    console.error("ERO public Kyrune request failed:",error?.name||"Error");
    return response(res,502,{error:{message:"Не удалось связаться с Kyrune. Попробуй ещё раз позже."}});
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
