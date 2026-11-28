/**
 * Minimal Claude Messages API client that runs on the device with the user's key.
 * Docs: https://platform.claude.com/docs — Messages API, tool use, web search tool.
 */
import { type AiErrorKind, classifyApiError } from "../core/aiStatus";
import { getProfile } from "../data/db";
import type { ProviderId, TokenUsage } from "../core/types";
import { recordMonthly } from "./usage";
import { compatListModels, compatStructured, pause, retryPolicy } from "./compat";
import { getApiKey } from "./key";
import { activeProvider, PROVIDERS } from "./providers";
import { PRIVACY_RULE } from "./privacy";
import { retryBudget } from "../core/tokenBudget";

const API = "https://api.anthropic.com/v1";
const VERSION = "2023-06-01";

/** AI failure. `message` is for logs (English); the UI shows a localized text by `kind`. */
export class AiError extends Error {
  constructor(
    message: string,
    public kind: AiErrorKind,
    public status?: number,
    /** The provider's own error text, shown to the learner as a detail. */
    public detail?: string,
    public provider?: ProviderId,
  ) {
    super(message);
  }
  /** The answer was cut off at the output budget (finish_reason "length" / stop_reason "max_tokens"). */
  truncated = false;
}

/** Marks an error as "the answer was cut off" (worth one more try with a bigger budget). */
export function truncatedError(e: AiError): AiError {
  e.truncated = true;
  return e;
}

/** Counts a request's tokens for the lesson (callback) and the month (profile). */
export function noteUsage(u: TokenUsage, onUsage?: (u: TokenUsage) => void): void {
  onUsage?.(u);
  void recordMonthly(u);
}

export interface ToolDef {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}

type ContentBlock =
  | { type: "text"; text: string; citations?: { type: string; url?: string; title?: string }[] }
  | { type: "tool_use"; id: string; name: string; input: unknown }
  | { type: string; [k: string]: unknown };

export interface MessageResponse {
  id: string;
  model: string;
  stop_reason: string;
  content: ContentBlock[];
  usage?: { input_tokens: number; output_tokens: number };
}

function headers(key: string): Record<string, string> {
  return {
    "content-type": "application/json",
    "x-api-key": key,
    "anthropic-version": VERSION,
    // required for calls made from a browser/WebView context
    "anthropic-dangerous-direct-browser-access": "true",
  };
}

/** Claude answers worth re-sending: rate limit (not credits), server errors, "overloaded" (529). */
const retryable = (status: number) => status === 429 || status === 500 || status === 502 || status === 503 || status === 529;

/** Claude's `retry-after` header (seconds) as a pause, or null when absent or longer than we wait. */
export function retryAfterMs(value: string | null): number | null {
  const sec = Number(value);
  if (value === null || value.trim() === "" || !Number.isFinite(sec) || sec < 0) return null;
  const ms = Math.ceil(sec * 1000);
  return ms > retryPolicy.maxRateWaitMs ? null : Math.round(ms * retryPolicy.rateScale);
}

async function request<T>(path: string, init: RequestInit & { key?: string; timeoutMs?: number } = {}): Promise<T> {
  const key = init.key ?? (await getApiKey("anthropic"));
  if (!key) throw new AiError("Add your Claude API key in Settings first.", "no-key");
  const outer = init.signal;
  // retries with growing pauses (retryPolicy.delaysMs); a 429/529 waits as long as Claude asks
  for (let attempt = 0; ; attempt++) {
    const canRetry = attempt < retryPolicy.delaysMs.length;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), init.timeoutMs ?? 240_000);
    const onAbort = () => ctrl.abort();
    outer?.addEventListener("abort", onAbort);
    let res: Response;
    try {
      res = await fetch(`${API}${path}`, { ...init, headers: headers(key), signal: ctrl.signal });
    } catch {
      if (outer?.aborted) throw new AiError("Cancelled.", "aborted");
      if (ctrl.signal.aborted) throw new AiError("The AI took too long to answer. Try again.", "network");
      if (canRetry) {
        await pause(retryPolicy.delaysMs[attempt], outer ?? undefined);
        continue;
      }
      throw new AiError("No connection to the AI service. Check your internet.", "network");
    } finally {
      clearTimeout(timer);
      outer?.removeEventListener("abort", onAbort);
    }
    if (res.ok) return (await res.json()) as T;
    let msg = `${res.status}`;
    try {
      const j = await res.json();
      msg = j?.error?.message ?? msg;
    } catch {
      /* ignore */
    }
    const kind = classifyApiError(res.status, msg);
    if (canRetry && retryable(res.status) && kind !== "credits") {
      const wait = retryAfterMs(res.headers.get("retry-after")) ?? retryPolicy.delaysMs[attempt];
      await pause(wait, outer ?? undefined);
      continue;
    }
    throw new AiError(`AI request failed (${res.status}): ${msg}`, kind, res.status, msg, "anthropic");
  }
}

export interface CreateParams {
  model: string;
  system: string;
  messages: { role: "user" | "assistant"; content: unknown }[];
  max_tokens: number;
  tools?: unknown[];
  tool_choice?: unknown;
  temperature?: number;
}

export function createMessage(params: CreateParams, signal?: AbortSignal): Promise<MessageResponse> {
  return request<MessageResponse>("/messages", { method: "POST", body: JSON.stringify(params), signal });
}

type StructuredOpts = {
  model: string;
  system: string;
  prompt: string;
  tool: ToolDef;
  maxTokens: number;
  signal?: AbortSignal;
  onUsage?: (u: TokenUsage) => void;
  /** The first answer was cut off: ask for less thinking too (2.1.1). */
  afterCut?: boolean;
};

/**
 * Forces a single tool call and returns its input — our way of getting reliable JSON.
 * An answer cut off at the budget is asked once more with a bigger budget (1.0): long answers in
 * Russian, Hindi or Chinese, or a model that thinks first, used to fail with "finish_reason: length".
 */
export async function structured<T>(opts: StructuredOpts): Promise<T> {
  try {
    return await structuredOnce<T>(opts);
  } catch (e) {
    const more = retryBudget(opts.maxTokens);
    if (!(e instanceof AiError) || !e.truncated || more <= opts.maxTokens) throw e;
    return structuredOnce<T>({ ...opts, maxTokens: more, afterCut: true });
  }
}

async function structuredOnce<T>(opts: StructuredOpts): Promise<T> {
  const profile = await getProfile();
  const provider = activeProvider(profile);
  if (provider !== "anthropic") {
    const key = await getApiKey(provider);
    if (!key && !PROVIDERS[provider].keyOptional) throw new AiError("No API key for the selected provider.", "no-key");
    return compatStructured<T>(provider, key ?? "", profile, opts);
  }
  const res = await createMessage(
    {
      model: opts.model,
      system: opts.system,
      max_tokens: opts.maxTokens,
      messages: [{ role: "user", content: opts.prompt }],
      tools: [opts.tool],
      tool_choice: { type: "tool", name: opts.tool.name },
    },
    opts.signal,
  );
  noteUsage({ input: res.usage?.input_tokens ?? 0, output: res.usage?.output_tokens ?? 0, requests: 1 }, opts.onUsage);
  const block = res.content.find((b): b is { type: "tool_use"; id: string; name: string; input: unknown } => b.type === "tool_use" && (b as { name?: string }).name === opts.tool.name);
  if (!block || res.stop_reason === "max_tokens") {
    if (res.stop_reason === "max_tokens") throw truncatedError(new AiError("The lesson was too long for one answer. Try a shorter portion.", "bad-response", undefined, "stop_reason: max_tokens", "anthropic"));
    throw new AiError("The AI answered in an unexpected format. Try again.", "bad-response");
  }
  return block.input as T;
}

export interface ResearchNotes {
  text: string;
  links: { title: string; url: string }[];
}

/** Web research with the server-side web search tool. Returns plain notes plus cited links. */
export async function research(opts: { model: string; prompt: string; signal?: AbortSignal; maxSearches?: number; onUsage?: (u: TokenUsage) => void }): Promise<ResearchNotes> {
  const messages: CreateParams["messages"] = [{ role: "user", content: opts.prompt }];
  let text = "";
  const links = new Map<string, string>();
  for (let turn = 0; turn < 3; turn++) {
    const res = await createMessage(
      {
        model: opts.model,
        system: `You are a meticulous research assistant. Search the web, then write compact factual notes. Prefer authoritative and recent sources. Never search for or write down personal data of private people.\n${PRIVACY_RULE}`,
        max_tokens: 2500,
        messages,
        tools: [{ type: "web_search_20250305", name: "web_search", max_uses: opts.maxSearches ?? 3 }],
      },
      opts.signal,
    );
    noteUsage({ input: res.usage?.input_tokens ?? 0, output: res.usage?.output_tokens ?? 0, requests: 1 }, opts.onUsage);
    for (const b of res.content) {
      if (b.type === "text") {
        const tb = b as { text: string; citations?: { url?: string; title?: string }[] };
        text += tb.text;
        for (const c of tb.citations ?? []) if (c.url) links.set(c.url, c.title ?? c.url);
      }
    }
    if (res.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: res.content });
  }
  return { text: text.trim(), links: [...links].slice(0, 8).map(([url, title]) => ({ url, title })) };
}

export interface ModelInfo {
  id: string;
  display_name: string;
}

export async function listModels(key?: string, providerIn?: ProviderId): Promise<ModelInfo[]> {
  const profile = await getProfile();
  const provider = providerIn ?? activeProvider(profile);
  if (provider !== "anthropic") {
    const k = key ?? (await getApiKey(provider));
    if (!k && !PROVIDERS[provider].keyOptional) throw new AiError("No API key for the selected provider.", "no-key");
    return compatListModels(provider, k ?? "", profile);
  }
  const res = await request<{ data: ModelInfo[] }>("/models?limit=50", { method: "GET", key, timeoutMs: 20_000 });
  return res.data ?? [];
}

/** Cheap call used to validate a key (for Yandex the folder id must be saved first). */
export async function testKey(key: string, provider?: ProviderId): Promise<ModelInfo[]> {
  return listModels(key, provider);
}
