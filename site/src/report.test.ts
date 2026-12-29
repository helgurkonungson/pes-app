import { describe, expect, it, vi } from "vitest";
import { allowedOrigin, logsFile, logsNotice, parseBody } from "./report";
import worker, { handleReport, KEEP_DAYS, purgeOld, type Env } from "./worker";

const lesson = { at: "2026-10-29T10:00:00Z", reason: "wrong", where: "lesson · theory 2/3", excerpt: "Text", lessonTitle: "Data quality", version: "0.18.0", sessionId: "s1", skillsetId: "k1" };
const logs = { version: "0.18.0", platform: "android", lang: "ru", auto: true, entries: [{ at: "2026-10-29T10:00:00Z", kind: "error", message: "boom with sk-ant-api03-secretsecret", detail: "stack", version: "0.18.0" }] };

function fakeDb() {
  const rows: unknown[][] = [];
  const db = {
    prepare: (sql: string) => {
      let args: unknown[] = [];
      const st = {
        bind: (...a: unknown[]) => ((args = a), st),
        run: async () => {
          if (sql.startsWith("INSERT")) rows.push(args);
          return { meta: { last_row_id: rows.length } };
        },
      };
      return st;
    },
  };
  return { db, rows };
}

function post(body: unknown, origin = "https://localhost") {
  return new Request("https://chompbook.online/api/report", { method: "POST", headers: { origin, "content-type": "application/json", "cf-connecting-ip": "1.2.3.4" }, body: typeof body === "string" ? body : JSON.stringify(body) });
}

describe("report endpoint: parsing", () => {
  it("accepts lesson reports and error journals, drops unknown fields, redacts keys", () => {
    const p = parseBody(JSON.stringify({ app: "chompbook", reports: [lesson, { reason: "nope" }], logs }));
    if ("error" in p) throw new Error(p.error);
    expect(p.reports).toHaveLength(1);
    expect(p.reports[0]).not.toHaveProperty("sessionId");
    expect(p.logs?.entries[0].message).toBe("boom with [hidden]");
    expect(p.logs?.auto).toBe(true);
  });
  it("refuses junk", () => {
    expect(parseBody("{")).toEqual({ error: "bad_json" });
    expect(parseBody(JSON.stringify({ app: "other", reports: [lesson] }))).toEqual({ error: "unknown_app" });
    expect(parseBody(JSON.stringify({ app: "chompbook" }))).toEqual({ error: "empty" });
    expect(parseBody(JSON.stringify({ app: "chompbook", logs: { entries: Array(201).fill(logs.entries[0]) } }))).toEqual({ error: "too_many" });
    expect(parseBody("x".repeat(300 * 1024))).toEqual({ error: "too_large" });
  });
  it("only the app's own origins get CORS", () => {
    expect(allowedOrigin("https://localhost")).toBe("https://localhost");
    expect(allowedOrigin("capacitor://localhost")).toBe("capacitor://localhost");
    expect(allowedOrigin("http://localhost:5173")).toBe("http://localhost:5173");
    expect(allowedOrigin("https://evil.example")).toBeUndefined();
  });
  it("the Telegram notice is short and says what happened", () => {
    const text = logsNotice({ ...logs, entries: Array(8).fill(logs.entries[0]) }, 7, "DE");
    expect(text).toContain("#7");
    expect(text).toContain("auto");
    expect(text).toContain("…and 3 more");
    expect(text.length).toBeLessThan(3800);
  });
  it("the whole journal goes along as a file, with every entry and its details (1.0)", () => {
    const entries = Array.from({ length: 18 }, (_, i) => ({ at: `t${i}`, kind: i === 0 ? "pro" : "ai", message: `m${i}`, detail: i === 17 ? "line1\nline2" : undefined, version: "1.0.0" }));
    const f = logsFile({ ...logs, entries }, 3, "AM");
    expect(f.name).toBe("chompbook-log-3.txt");
    expect(f.text).toContain("m0");
    expect(f.text).toContain("m17");
    expect(f.text).toContain("    line2");
    expect(f.text).toContain("AM");
    const p = parseBody(JSON.stringify({ app: "chompbook", logs: { entries } }));
    if ("error" in p) throw new Error(p.error);
    expect(p.logs?.entries[0].kind).toBe("pro"); // Pro problems keep their kind
  });
});

describe("report endpoint: worker", () => {
  const ctx = () => {
    const waits: Promise<unknown>[] = [];
    return { waitUntil: (p: Promise<unknown>) => void waits.push(p), waits };
  };

  it("stores each lesson report and the journal, then tells Telegram", async () => {
    const { db, rows } = fakeDb();
    const tg = vi.fn(async () => new Response("{}"));
    const c = ctx();
    const env: Env = { DB: db, TG_BOT_TOKEN: "t", TG_CHAT_ID: "42" };
    const res = await handleReport(post({ app: "chompbook", reports: [lesson], logs }), env, c, tg as unknown as typeof fetch);
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe("https://localhost");
    expect(await res.json()).toEqual({ ok: true, ids: [1, 2] });
    expect(rows.map((r) => r[1])).toEqual(["lesson", "log"]);
    expect(JSON.stringify(rows)).not.toContain("secretsecret");
    expect(JSON.stringify(rows)).not.toContain("1.2.3.4");
    await Promise.all(c.waits);
    expect(tg).toHaveBeenCalledTimes(2);
    expect(String((tg.mock.calls[0] as unknown[])[0])).toBe("https://api.telegram.org/bott/sendMessage");
  });

  it("answers the CORS preflight, rate limits and refuses when not configured", async () => {
    const env: Env = { DB: fakeDb().db, LIMIT: { limit: async () => ({ success: false }) } };
    const pre = await handleReport(new Request("https://chompbook.online/api/report", { method: "OPTIONS", headers: { origin: "https://localhost" } }), env, ctx());
    expect(pre.status).toBe(204);
    expect(pre.headers.get("access-control-allow-headers")).toBe("content-type");
    expect((await handleReport(post({ app: "chompbook", logs }), env, ctx())).status).toBe(429);
    expect((await handleReport(post({ app: "chompbook", logs }), {}, ctx())).status).toBe(503);
    expect((await handleReport(post("{"), { ...env, LIMIT: undefined }, ctx())).status).toBe(400);
  });

  it("the site is closed: pages redirect to garageclubgames.ru, the endpoint is gone", async () => {
    const to = async (path: string) => {
      const r = await worker.fetch(new Request(`https://chompbook.online${path}`));
      expect(r.status).toBe(302);
      return r.headers.get("location");
    };
    const base = "https://garageclubgames.ru/chompbook/";
    expect(await to("/")).toBe(base);
    expect(await to("/de/courses/")).toBe(base);
    expect(await to("/privacy/")).toBe(`${base}privacy/`);
    expect(await to("/privacy/ru/")).toBe(`${base}ru/privacy/`);
    expect(await to("/ru/terms/")).toBe(`${base}ru/terms/`);
    expect(await to("/cis/privacy/")).toBe(`${base}ru/privacy/`);
    expect(await to("/cis/offer/")).toBe(`${base}ru/terms/`);
    expect(await to("/delete-data/")).toBe(`${base}delete-data/`);
    // the sign-in of app versions before 2.2.0 keeps its code
    expect(await to("/oauth/openrouter/?state=S&code=C")).toBe(`${base}oauth/openrouter/?state=S&code=C`);
    expect((await worker.fetch(post({ app: "chompbook", logs }))).status).toBe(410);
  });
});

describe("report retention", () => {
  it("the daily job deletes reports older than 12 months", async () => {
    const calls: { sql: string; args: unknown[] }[] = [];
    const db = {
      prepare: (sql: string) => {
        const st = { args: [] as unknown[], bind: (...a: unknown[]) => ((st.args = a), st), run: async () => (calls.push({ sql, args: st.args }), {}) };
        return st;
      },
    };
    await purgeOld(db, new Date("2027-10-29T00:00:00Z"));
    const del = calls.find((c) => c.sql.startsWith("DELETE"));
    expect(KEEP_DAYS).toBe(365);
    expect(del?.args).toEqual(["2026-10-29T00:00:00.000Z"]);
  });
});
