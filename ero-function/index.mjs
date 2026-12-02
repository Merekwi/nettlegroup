import handler from "./api-handler.cjs";

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const headers = Object.fromEntries(request.headers.entries());
    let body;

    if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      const declaredLength = Number(request.headers.get("content-length") || 0);
      if (Number.isFinite(declaredLength) && declaredLength > 500000) {
        const origin = request.headers.get("origin");
        const sizeHeaders = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
        if (origin && ["https://www.nettlegroup.space", "https://merekwi.github.io"].includes(origin)) {
          sizeHeaders.set("access-control-allow-origin", origin);
          sizeHeaders.set("access-control-allow-headers", "Authorization, Content-Type");
          sizeHeaders.set("access-control-allow-methods", "GET, POST, DELETE, OPTIONS");
          sizeHeaders.set("vary", "Origin");
        }
        return new Response(JSON.stringify({ error: "request_too_large" }), { status: 413, headers: sizeHeaders });
      }
      const raw = await request.text();
      if (raw.length > 500000) {
        const origin = request.headers.get("origin");
        const sizeHeaders = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
        if (origin && ["https://www.nettlegroup.space", "https://merekwi.github.io"].includes(origin)) {
          sizeHeaders.set("access-control-allow-origin", origin);
          sizeHeaders.set("access-control-allow-headers", "Authorization, Content-Type");
          sizeHeaders.set("access-control-allow-methods", "GET, POST, DELETE, OPTIONS");
          sizeHeaders.set("vary", "Origin");
        }
        return new Response(JSON.stringify({ error: "request_too_large" }), { status: 413, headers: sizeHeaders });
      }
      if (raw) {
        try { body = JSON.parse(raw); }
        catch (_) {
          const origin = request.headers.get("origin");
          const corsHeaders = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
          if (origin && ["https://www.nettlegroup.space", "https://merekwi.github.io"].includes(origin)) {
            corsHeaders.set("access-control-allow-origin", origin);
            corsHeaders.set("access-control-allow-headers", "Authorization, Content-Type");
            corsHeaders.set("access-control-allow-methods", "GET, POST, DELETE, OPTIONS");
            corsHeaders.set("vary", "Origin");
          }
          return new Response(JSON.stringify({ error: "bad_json" }), { status: 400, headers: corsHeaders });
        }
      }
    }

    const req = { method: request.method, url: request.url, headers, body };
    const responseHeaders = new Headers();
    let status = 200;
    let output = "";
    const res = {
      setHeader(name, value) { responseHeaders.set(name, Array.isArray(value) ? value.join(", ") : String(value)); },
      getHeader(name) { return responseHeaders.get(name); },
      end(value = "") { output = value == null ? "" : String(value); }
    };
    Object.defineProperty(res, "statusCode", {
      get() { return status; },
      set(value) { status = value; }
    });

    try {
      await handler(req, res, url.pathname);
      if (!responseHeaders.has("content-type")) responseHeaders.set("content-type", "application/json; charset=utf-8");
      const responseBody = status === 204 || status === 304 || request.method === "HEAD" ? null : output;
      return new Response(responseBody, { status, headers: responseHeaders });
    } catch (error) {
      console.error("ERO API error", error);
      const origin = request.headers.get("origin");
      const errorHeaders = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      if (origin && ["https://www.nettlegroup.space", "https://merekwi.github.io"].includes(origin)) {
        errorHeaders.set("access-control-allow-origin", origin);
        errorHeaders.set("access-control-allow-headers", "Authorization, Content-Type");
        errorHeaders.set("access-control-allow-methods", "GET, POST, DELETE, OPTIONS");
        errorHeaders.set("vary", "Origin");
      }
      return new Response(JSON.stringify({ error: "internal_error" }), { status: 500, headers: errorHeaders });
    }
  }
};
