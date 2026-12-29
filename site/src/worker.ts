/**
 * chompbook.online is closed since 29.12.2026 (ADR-045): every page redirects to the app's page and
 * documents on garageclubgames.ru. The report endpoint is off (`handleReport` stays for reference and
 * tests); the daily cron keeps deleting stored reports older than 12 months.
 */
import { allowedOrigin, lessonNotice, logsFile, logsNotice, parseBody } from "./report";

interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  run(): Promise<{ meta?: { last_row_id?: number } }>;
}
interface D1 {
  prepare(sql: string): D1Statement;
}
export interface Env {
  DB?: D1;
  LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  TG_BOT_TOKEN?: string;
  TG_CHAT_ID?: string;
}
export interface Ctx {
  waitUntil(p: Promise<unknown>): void;
}

const SCHEMA = `CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  received_at TEXT NOT NULL,
  type TEXT NOT NULL,
  version TEXT,
  platform TEXT,
  lang TEXT,
  country TEXT,
  auto INTEGER NOT NULL DEFAULT 0,
  summary TEXT,
  body TEXT NOT NULL
)`;
let schemaReady = false;

function json(data: unknown, status: number, origin?: string): Response {
  const headers: Record<string, string> = { "content-type": "application/json", "cache-control": "no-store" };
  if (origin) Object.assign(headers, { "access-control-allow-origin": origin, vary: "Origin" });
  return new Response(JSON.stringify(data), { status, headers });
}

async function store(db: D1 | undefined, row: { type: string; version?: string; platform?: string; lang?: string; country?: string; auto: boolean; summary: string; body: unknown }): Promise<number | undefined> {
  if (!db) return undefined;
  if (!schemaReady) {
    await db.prepare(SCHEMA).run();
    schemaReady = true;
  }
  const res = await db
    .prepare("INSERT INTO reports (received_at, type, version, platform, lang, country, auto, summary, body) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(new Date().toISOString(), row.type, row.version ?? null, row.platform ?? null, row.lang ?? null, row.country ?? null, row.auto ? 1 : 0, row.summary.slice(0, 300), JSON.stringify(row.body))
    .run();
  return res.meta?.last_row_id;
}

async function telegram(env: Env, text: string, fetcher: typeof fetch): Promise<void> {
  if (!env.TG_BOT_TOKEN || !env.TG_CHAT_ID) return;
  try {
    await fetcher(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: env.TG_CHAT_ID, text, disable_web_page_preview: true }),
    });
  } catch {
    /* the report is stored anyway */
  }
}

/** The full error log as a file (the message itself lists only the first entries). */
async function telegramFile(env: Env, file: { name: string; text: string }, fetcher: typeof fetch): Promise<void> {
  if (!env.TG_BOT_TOKEN || !env.TG_CHAT_ID) return;
  try {
    const form = new FormData();
    form.append("chat_id", env.TG_CHAT_ID);
    form.append("document", new Blob([file.text], { type: "text/plain" }), file.name);
    await fetcher(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/sendDocument`, { method: "POST", body: form });
  } catch {
    /* the report is stored anyway */
  }
}

export async function handleReport(request: Request, env: Env, ctx: Ctx, fetcher: typeof fetch = fetch): Promise<Response> {
  const origin = allowedOrigin(request.headers.get("origin"));
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: origin ? { "access-control-allow-origin": origin, "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "86400", vary: "Origin" } : {},
    });
  }
  if (request.method !== "POST") return json({ ok: false, error: "method" }, 405, origin);
  if (!env.DB && !env.TG_BOT_TOKEN) return json({ ok: false, error: "not_configured" }, 503, origin);

  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  if (env.LIMIT && !(await env.LIMIT.limit({ key: ip })).success) return json({ ok: false, error: "rate_limited" }, 429, origin);

  const parsed = parseBody(await request.text());
  if ("error" in parsed) return json({ ok: false, error: parsed.error }, parsed.error === "too_large" ? 413 : 400, origin);

  const country = (request as Request & { cf?: { country?: string } }).cf?.country;
  const notices: string[] = [];
  let file: { name: string; text: string } | undefined;
  const ids: (number | undefined)[] = [];
  try {
    for (const r of parsed.reports) {
      const id = await store(env.DB, { type: "lesson", version: r.version, country, auto: true, summary: `${r.reason} · ${r.lessonTitle ?? r.where ?? ""}`, body: r });
      ids.push(id);
      notices.push(lessonNotice(r, id, country));
    }
    if (parsed.logs) {
      const l = parsed.logs;
      const id = await store(env.DB, { type: "log", version: l.version, platform: l.platform, lang: l.lang, country, auto: l.auto, summary: `${l.entries.length} entries · ${l.entries[0]?.message ?? ""}`, body: l });
      ids.push(id);
      notices.push(logsNotice(l, id, country));
      if (l.entries.length > 5) file = logsFile(l, id, country);
    }
  } catch {
    return json({ ok: false, error: "storage" }, 500, origin);
  }
  // the file goes after its message, so it lands right under it in the chat
  ctx.waitUntil(Promise.all(notices.map((t) => telegram(env, t, fetcher))).then(() => (file ? telegramFile(env, file, fetcher) : undefined)));
  return json({ ok: true, ids }, 200, origin);
}

/** Reports are kept for up to 12 months (privacy policy §3): the daily cron deletes older rows. */
export const KEEP_DAYS = 365;

export async function purgeOld(db: D1 | undefined, now = new Date()): Promise<void> {
  if (!db) return;
  if (!schemaReady) {
    await db.prepare(SCHEMA).run();
    schemaReady = true;
  }
  const cutoff = new Date(now.getTime() - KEEP_DAYS * 86_400_000).toISOString();
  await db.prepare("DELETE FROM reports WHERE received_at < ?").bind(cutoff).run();
}

export const NEW_SITE = "https://garageclubgames.ru/chompbook";

/** Where an old chompbook.online address lives now. */
export function movedTo(url: URL): string {
  const p = url.pathname.replace(/\/index\.html$/, "/");
  // app versions before 2.2.0 have this return page built in: the one-time code must survive the redirect
  if (p.startsWith("/oauth/openrouter")) return `${NEW_SITE}/oauth/openrouter/${url.search}`;
  const ru = /^\/(ru|cis)\//.test(p) || /\/ru\/?$/.test(p) ? "ru/" : "";
  if (/\/(privacy|consent)(\/|$)/.test(p)) return `${NEW_SITE}/${ru}privacy/`;
  if (/\/(terms|offer)(\/|$)/.test(p)) return `${NEW_SITE}/${ru}terms/`;
  if (/\/delete-data(\/|$)/.test(p)) return `${NEW_SITE}/${ru}delete-data/`;
  return `${NEW_SITE}/`;
}

export default {
  async scheduled(_event: unknown, env: Env, ctx: Ctx): Promise<void> {
    ctx.waitUntil(purgeOld(env.DB));
  },
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return json({ ok: false, error: "gone" }, 410, allowedOrigin(request.headers.get("origin")));
    return new Response(null, { status: 302, headers: { location: movedTo(url), "cache-control": "no-store", "referrer-policy": "no-referrer" } });
  },
};
