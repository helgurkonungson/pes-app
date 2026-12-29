/**
 * OpenAI-compatible Chat Completions client for every provider except Claude
 * (ChatGPT, Gemini, Alice AI, Qwen, Groq, NVIDIA, custom servers). On the phone
 * requests go through Capacitor's native HTTP, so provider CORS rules don't matter.
 */
import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { classifyApiError } from "../core/aiStatus";
import type { Profile, ProviderId, TokenUsage } from "../core/types";
import { AiError, type ModelInfo, noteUsage, type ToolDef, truncatedError } from "./client";
import { baseUrl, chatModels, fallbackModels, openRouterModels, PROVIDERS, wireModel } from "./providers";

type Cfg = Pick<Profile, "yandexFolder" | "qwenRegion" | "customBaseUrl"> & Partial<Pick<Profile, "ageGroup">>;

interface HttpResult {
  status: number;
  data: unknown;
}

export async function http(url: string, opts: { method: "GET" | "POST"; headers: Record<string, string>; body?: unknown; signal?: AbortSignal; timeoutMs?: number }): Promise<HttpResult> {
  const timeoutMs = opts.timeoutMs ?? 240_000;
  if (opts.signal?.aborted) throw new AiError("Cancelled.", "aborted");
  if (Capacitor.isNativePlatform()) {
    const req = CapacitorHttp.request({ url, method: opts.method, headers: opts.headers, data: opts.body, connectTimeout: 30_000, readTimeout: timeoutMs, responseType: "json" });
    const aborted = new Promise<never>((_, rej) => opts.signal?.addEventListener("abort", () => rej(new AiError("Cancelled.", "aborted"))));
    try {
      const r = await Promise.race([req, aborted]);
      return { status: r.status, data: r.data };
    } catch (e) {
      if (e instanceof AiError) throw e;
      throw new AiError(`No connection: ${String(e)}`, "network");
    }
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const onAbort = () => ctrl.abort();
  opts.signal?.addEventListener("abort", onAbort);
  try {
    const res = await fetch(url, { method: opts.method, headers: opts.headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body), signal: ctrl.signal });
    let data: unknown = null;
    try {
      data = await res.json();
    } catch {
      /* empty body */
    }
    return { status: res.status, data };
  } catch {
    if (opts.signal?.aborted) throw new AiError("Cancelled.", "aborted");
    if (ctrl.signal.aborted) throw new AiError("The AI took too long to answer.", "network");
    throw new AiError("No connection to the AI service.", "network");
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", onAbort);
  }
}

function headers(id: ProviderId, key: string, cfg: Cfg): Record<string, string> {
  const h: Record<string, string> = { "content-type": "application/json" };
  if (key) h.authorization = `Bearer ${key}`; // local servers usually need no key
  if (id === "yandex" && cfg.yandexFolder) h["OpenAI-Project"] = cfg.yandexFolder.trim();
  if (id === "openrouter") {
    // optional attribution headers OpenRouter asks apps to send
    h["HTTP-Referer"] = "https://garageclubgames.ru/chompbook/";
    h["X-Title"] = "Chompbook";
  }
  // Chompbook AI adds safety rules unless the learner said they are an adult (ADR-037)
  if (id === "chompbook") h["x-chompbook-audience"] = cfg.ageGroup === "adult" ? "adult" : "teen";
  return h;
}

type ErrBody = { error?: { message?: string; code?: string | number; status?: string } | string; message?: string; code?: string | number } | null;

function errorMessage(data: unknown, status: number): string {
  // Gemini's OpenAI-compatible endpoint wraps errors in an array: [{ error: { code: 503, message, status: "UNAVAILABLE" } }]
  const d = (Array.isArray(data) ? data[0] : data) as ErrBody;
  if (typeof d?.error === "string") return d.error;
  const e = d?.error;
  const code = typeof e?.code === "string" ? e.code : (e?.status ?? (typeof d?.code === "string" ? d.code : undefined));
  return [e?.message ?? d?.message, code].filter(Boolean).join(" ") || String(status);
}

/** Server-side failures worth re-sending as is (Gemini "model is overloaded" 503, transient 500s). */
const transient = (status: number) => status === 500 || status === 502 || status === 503 || status === 529;

/** Final failures after which another free model of the same provider may still answer (busy, limited, retired). */
const canFallback = (status: number) => status === 429 || status === 404 || status === 504 || transient(status);

/** A dropped connection is worth re-sending; a timeout is not (the learner already waited minutes). */
export function retryableNetwork(e: unknown): boolean {
  return e instanceof AiError && e.kind === "network" && !/too long/i.test(e.message);
}

/** Pauses before each re-send of a transient failure. Tests set it to [0, 0]. */
export const retryPolicy = { delaysMs: [2_000, 5_000], rateWaits: 2, maxRateWaitMs: 65_000, rateScale: 1, busyWaitsMs: [8_000, 20_000] };

/** A daily quota ("free-models-per-day", Google's "…PerDay…"): waiting a minute won't help. */
export function isDailyLimit(data: unknown): boolean {
  return /per[ _-]?day|PerDay|daily/i.test(JSON.stringify(data ?? ""));
}

/**
 * How long a 429 asks us to wait ("retry in 41.2s", Google's RetryInfo "retryDelay": "41s"),
 * or null when it is not a short per-minute limit (a daily quota, no hint, or too long).
 */
export function rateLimitWaitMs(data: unknown): number | null {
  const text = JSON.stringify(data ?? "");
  if (isDailyLimit(data)) return null;
  const m = text.match(/retry (?:in|after) ([\d.]+) ?s/i) ?? text.match(/retryDelay\\?":\s*\\?"([\d.]+)s/i);
  if (!m) return null;
  const ms = Math.ceil(parseFloat(m[1]) * 1000) + 1000;
  if (!Number.isFinite(ms) || ms > retryPolicy.maxRateWaitMs) return null;
  return Math.round(ms * retryPolicy.rateScale);
}

export function pause(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(new AiError("Cancelled.", "aborted"));
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new AiError("Cancelled.", "aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Gemini 2.5+ "think" before answering; thinking tokens count against max_tokens and slow the answer. */
export function isGeminiThinking(model: string): boolean {
  return /gemini/i.test(model) && !/gemini-(1\.|2\.0)/i.test(model);
}

/** Extra output budget for Gemini's (reduced) thinking. */
export const GEMINI_THINKING_TOKENS = 4096;

function check(id: ProviderId, r: HttpResult): void {
  if (r.status >= 200 && r.status < 300) return;
  const msg = errorMessage(r.data, r.status);
  throw new AiError(`${PROVIDERS[id].name} request failed (${r.status}): ${msg}`, classifyApiError(r.status, msg), r.status, msg, id);
}

/** Pulls a JSON object out of a model's text answer (fallback when it doesn't call the tool). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const src = fenced ? fenced[1] : text;
  const start = src.indexOf("{");
  const end = src.lastIndexOf("}");
  if (start < 0 || end <= start) throw new AiError("No JSON in the answer.", "bad-response");
  try {
    return JSON.parse(src.slice(start, end + 1));
  } catch {
    throw new AiError("The AI answered with broken JSON.", "bad-response");
  }
}

/**
 * Gemini over its native API (2.0.1). Google AI Studio now issues only "auth keys" ("AQ.…"), which the
 * OpenAI-compatible endpoint rejects; the native one takes both key kinds in the x-goog-api-key header.
 * The request is built from the same Chat Completions body (so the step-downs below keep working) and
 * the answer is turned back into the Chat Completions shape.
 */
export const GEMINI_NATIVE = "https://generativelanguage.googleapis.com/v1beta";

type ChatBody = {
  model?: string;
  messages?: { role: string; content: string }[];
  tools?: { function: { name: string; description?: string; parameters?: unknown } }[];
  tool_choice?: "auto" | { function?: { name?: string } };
  max_tokens?: number;
  reasoning_effort?: string;
};

export function geminiNativeRequest(body: Record<string, unknown>): { model: string; payload: Record<string, unknown> } {
  const b = body as ChatBody;
  const model = (b.model ?? "").replace(/^models\//, "");
  const system = (b.messages ?? []).filter((m) => m.role === "system").map((m) => m.content).join("\n");
  const contents = (b.messages ?? []).filter((m) => m.role !== "system").map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  const payload: Record<string, unknown> = { contents };
  if (system) payload.systemInstruction = { parts: [{ text: system }] };
  if (b.tools?.length) {
    payload.tools = [{ functionDeclarations: b.tools.map((t) => ({ name: t.function.name, description: t.function.description, parametersJsonSchema: t.function.parameters })) }];
    const forced = typeof b.tool_choice === "object" ? b.tool_choice.function?.name : undefined;
    payload.toolConfig = { functionCallingConfig: forced ? { mode: "ANY", allowedFunctionNames: [forced] } : { mode: "AUTO" } };
  }
  const gen: Record<string, unknown> = {};
  if (b.max_tokens) gen.maxOutputTokens = b.max_tokens;
  // "low" thinking: Gemini 3+ takes a level, 2.5 a token budget
  if (b.reasoning_effort) gen.thinkingConfig = /gemini-2\./i.test(model) ? { thinkingBudget: 1024 } : { thinkingLevel: "low" };
  if (Object.keys(gen).length) payload.generationConfig = gen;
  return { model, payload };
}

type GeminiAnswer = {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean; functionCall?: { name?: string; args?: unknown } }[] }; finishReason?: string }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
};

const FINISH: Record<string, string> = { STOP: "stop", MAX_TOKENS: "length", SAFETY: "content_filter", PROHIBITED_CONTENT: "content_filter", BLOCKLIST: "content_filter", RECITATION: "content_filter" };

export function geminiNativeAnswer(data: unknown): unknown {
  const d = data as GeminiAnswer | null;
  const c = d?.candidates?.[0];
  const parts = c?.content?.parts ?? [];
  const calls = parts.filter((p) => p.functionCall).map((p) => ({ type: "function", function: { name: p.functionCall!.name ?? "", arguments: JSON.stringify(p.functionCall!.args ?? {}) } }));
  const text = parts.filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join("");
  const u = d?.usageMetadata;
  return {
    choices: [{ message: { content: text || null, ...(calls.length ? { tool_calls: calls } : {}) }, finish_reason: c?.finishReason ? (FINISH[c.finishReason] ?? c.finishReason.toLowerCase()) : undefined }],
    usage: { prompt_tokens: u?.promptTokenCount ?? 0, completion_tokens: (u?.candidatesTokenCount ?? 0) + (u?.thoughtsTokenCount ?? 0) },
  };
}

async function geminiPost(key: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<HttpResult> {
  const { model, payload } = geminiNativeRequest(body);
  const r = await http(`${GEMINI_NATIVE}/models/${encodeURIComponent(model)}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: payload, signal });
  return r.status >= 200 && r.status < 300 ? { status: r.status, data: geminiNativeAnswer(r.data) } : r;
}

export async function compatStructured<T>(
  id: ProviderId,
  key: string,
  cfg: Cfg,
  opts: { model: string; system: string; prompt: string; tool: ToolDef; maxTokens: number; signal?: AbortSignal; onUsage?: (u: TokenUsage) => void; afterCut?: boolean },
): Promise<T> {
  if (id === "yandex" && !cfg.yandexFolder?.trim()) throw new AiError("Yandex folder id is missing.", "auth");
  if (id === "custom" && !baseUrl(id, cfg)) throw new AiError("Custom server address is missing.", "no-key");
  if (id === "openrouter") {
    // OpenRouter lists models without a key, so check the key itself first
    const k = await http(`${baseUrl(id, cfg)}/key`, { method: "GET", headers: headers(id, key, cfg), timeoutMs: 20_000 });
    check(id, k);
  }
  if (!opts.model) throw new AiError("No model selected.", "no-key");
  // providers that can't force a function (Yandex: only auto/none; many NVIDIA, Gemini and local
  // models) are asked in words, and JSON in the text answer is accepted as a fallback
  const body: Record<string, unknown> = {
    model: wireModel(id, opts.model, cfg),
    // free OpenRouter models are shared and often busy: let OpenRouter fall back by itself (ADR-032)
    ...(id === "openrouter" && openRouterModels(opts.model).length > 1 ? { models: openRouterModels(opts.model) } : {}),
    messages: [
      { role: "system", content: `${opts.system}\nAlways return the result by calling the function ${opts.tool.name}. If you cannot call functions, reply with only a JSON object matching its parameters.` },
      { role: "user", content: opts.prompt },
    ],
    tools: [{ type: "function", function: { name: opts.tool.name, description: opts.tool.description, parameters: opts.tool.input_schema } }],
    tool_choice: PROVIDERS[id].forceTool ? { type: "function", function: { name: opts.tool.name } } : "auto",
  };
  // newer OpenAI models reject max_tokens; compatible APIs expect it
  if (id === "openai") body.max_completion_tokens = opts.maxTokens;
  else if (id === "gemini") body.max_tokens = Math.min(opts.maxTokens + GEMINI_THINKING_TOKENS, 32_000);
  else body.max_tokens = Math.min(opts.maxTokens, 16000);
  // Gemini thinks at full depth by default: slow, token-hungry, and long requests end in 5xx/timeouts
  if (id === "gemini" && isGeminiThinking(opts.model)) body.reasoning_effort = "low";
  // 2.1.1: free thinking models on OpenRouter spend the whole budget thinking ("finish_reason: length");
  // the second try asks them to think briefly (models that don't think ignore it)
  // (not Claude: there it would switch thinking on)
  if (id === "openrouter" && opts.afterCut && !/^anthropic\//i.test(opts.model)) body.reasoning = { effort: "low", exclude: true };
  const url = `${baseUrl(id, cfg)}/chat/completions`;
  const postOnce = () =>
    id === "gemini" ? geminiPost(key, body, opts.signal) : http(url, { method: "POST", headers: headers(id, key, cfg), body, signal: opts.signal, timeoutMs: id === "custom" ? 600_000 : undefined });
  // a dropped connection (mobile network switch, Wi-Fi hiccup) is re-sent after the same pauses
  const post = async () => {
    for (let i = 0; ; i++) {
      try {
        return await postOnce();
      } catch (e) {
        if (i >= retryPolicy.delaysMs.length || !retryableNetwork(e)) throw e;
        await pause(retryPolicy.delaysMs[i], opts.signal);
      }
    }
  };
  const send = async (rateWaits = retryPolicy.rateWaits) => {
    let res = await post();
    for (const ms of retryPolicy.delaysMs) {
      if (!transient(res.status)) break;
      await pause(ms, opts.signal);
      res = await post();
    }
    // per-minute limits (Gemini free tier: "Please retry in 41s"): wait it out, a lesson takes several requests
    for (let i = 0; i < rateWaits && res.status === 429; i++) {
      // a busy free OpenRouter model says no "retry in": back off a little anyway (not for a daily quota)
      const busy = id === "openrouter" && !isDailyLimit(res.data) ? Math.round((retryPolicy.busyWaitsMs[i] ?? 0) * retryPolicy.rateScale) : null;
      const wait = rateLimitWaitMs(res.data) ?? busy;
      if (wait === null) break;
      await pause(wait, opts.signal);
      res = await post();
    }
    return res;
  };
  let r = await send();
  // when the request itself is the problem, step down to plainer requests (each step at most once):
  // drop reasoning_effort if refused → stop forcing the function → no tools at all, JSON in the text
  for (let step = 0; step < 3 && (r.status < 200 || r.status >= 300); step++) {
    const msg = errorMessage(r.data, r.status);
    if (r.status === 400 && "reasoning_effort" in body && /reasoning|thinking/i.test(msg)) delete body.reasoning_effort;
    else if (r.status === 400 && /tool|function/i.test(msg) && typeof body.tool_choice === "object") body.tool_choice = "auto";
    else if (body.tools && ((r.status === 400 && /tool|function/i.test(msg)) || r.status >= 500)) asPlainJson(body, opts.system, opts.tool);
    else break;
    r = await send();
  }
  // still busy, limited or retired on a free tier: try another free model of the same provider
  // (each has its own quota); short retries only, no minute-long waits
  for (const fb of fallbackModels(id, opts.model)) {
    if (!canFallback(r.status)) break;
    body.model = wireModel(id, fb, cfg);
    delete body.models;
    if (id === "gemini" && !isGeminiThinking(fb)) delete body.reasoning_effort;
    r = await send(0);
  }
  check(id, r);
  const usage = (r.data as { usage?: { prompt_tokens?: number; completion_tokens?: number } } | null)?.usage;
  noteUsage({ input: usage?.prompt_tokens ?? 0, output: usage?.completion_tokens ?? 0, requests: 1 }, opts.onUsage);
  const choice = (r.data as { choices?: { message?: { content?: string | null; tool_calls?: { function?: { name?: string; arguments?: string } }[] }; finish_reason?: string }[] })?.choices?.[0];
  const call = choice?.message?.tool_calls?.find((c) => c.function?.name === opts.tool.name) ?? choice?.message?.tool_calls?.[0];
  // finish_reason ("length" = ran out of tokens, "stop", "content_filter"…) explains most format failures
  const why = choice?.finish_reason ? `finish_reason: ${choice.finish_reason}` : undefined;
  const cut = choice?.finish_reason === "length";
  const bad = (message: string) => {
    const e = new AiError(message, "bad-response", r.status, why, id);
    return cut ? truncatedError(e) : e;
  };
  if (call?.function?.arguments) {
    let args: T;
    try {
      args = JSON.parse(call.function.arguments) as T;
    } catch {
      throw bad(cut ? "The lesson was too long for one answer." : "The AI returned broken JSON.");
    }
    return args;
  }
  if (choice?.message?.content) {
    try {
      return extractJson(choice.message.content) as T;
    } catch (e) {
      throw bad((e as Error).message);
    }
  }
  throw bad("The AI answered in an unexpected format.");
}

/** Turns a function-calling request into "answer with JSON matching this schema" (the model still needs the schema). */
function asPlainJson(body: Record<string, unknown>, system: string, tool: ToolDef): void {
  delete body.tools;
  delete body.tool_choice;
  const messages = body.messages as { role: string; content: string }[];
  messages[0] = {
    role: "system",
    content: `${system}\nReply with only one JSON object (no other text) that matches this JSON Schema — it is the result of "${tool.name}" (${tool.description}):\n${JSON.stringify(tool.input_schema)}`,
  };
}

export async function compatListModels(id: ProviderId, key: string, cfg: Cfg): Promise<ModelInfo[]> {
  const fixed = PROVIDERS[id].models;
  if (fixed) {
    // Yandex has no reliable model list: verify the key with a tiny request instead
    const r = await http(`${baseUrl(id, cfg)}/chat/completions`, {
      method: "POST",
      headers: headers(id, key, cfg),
      body: { model: wireModel(id, PROVIDERS[id].defaultModel, cfg), messages: [{ role: "user", content: "ping" }], max_tokens: 1 },
      timeoutMs: 30_000,
    });
    check(id, r);
    return fixed.map((m) => ({ id: m.id, display_name: m.name }));
  }
  if (id === "custom" && !baseUrl(id, cfg)) throw new AiError("Custom server address is missing.", "no-key");
  if (id === "openrouter") {
    // OpenRouter lists models without a key, so check the key itself first
    const k = await http(`${baseUrl(id, cfg)}/key`, { method: "GET", headers: headers(id, key, cfg), timeoutMs: 20_000 });
    check(id, k);
  }
  const r =
    id === "gemini"
      ? await http(`${GEMINI_NATIVE}/models?pageSize=1000`, { method: "GET", headers: { "x-goog-api-key": key }, timeoutMs: 20_000 })
      : await http(`${baseUrl(id, cfg)}/models`, { method: "GET", headers: headers(id, key, cfg), timeoutMs: 20_000 });
  check(id, r);
  const d = r.data as { data?: { id: string }[]; models?: { name?: string; supportedGenerationMethods?: string[] }[] } | null;
  const list = id === "gemini" ? (d?.models ?? []).filter((m) => !m.supportedGenerationMethods || m.supportedGenerationMethods.includes("generateContent")).map((m) => m.name ?? "") : (d?.data ?? []).map((m) => m.id);
  return chatModels(id, list).map((m) => ({ id: m, display_name: m }));
}
