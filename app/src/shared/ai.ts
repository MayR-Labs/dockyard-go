// What an AI is asked, and how each provider is spoken to. Nothing here sends anything: that is in main/ai.ts

import { num, oneOf, rec, str } from './read.ts';

/** Three ways to speak are enough for all of them */
export type Speaks = 'claude' | 'gemini' | 'openai';
interface Maker { name: string; speaks: Speaks; at: string; /** Where somebody makes a key */ keys: string; /** What is paid for there, and where its prices are */ prices: string; about: string }
export const MAKERS = {
  claude: { name: 'Claude', speaks: 'claude', at: 'https://api.anthropic.com/v1', keys: 'https://platform.claude.com/settings/keys', prices: 'https://claude.com/pricing', about: 'From Anthropic.' },
  openai: { name: 'OpenAI', speaks: 'openai', at: 'https://api.openai.com/v1', keys: 'https://platform.openai.com/api-keys', prices: 'https://openai.com/api/pricing', about: 'The models behind ChatGPT.' },
  gemini: { name: 'Gemini', speaks: 'gemini', at: 'https://generativelanguage.googleapis.com/v1beta', keys: 'https://aistudio.google.com/apikey', prices: 'https://ai.google.dev/pricing', about: 'From Google.' },
  openrouter: { name: 'OpenRouter', speaks: 'openai', at: 'https://openrouter.ai/api/v1', keys: 'https://openrouter.ai/settings/keys', prices: 'https://openrouter.ai/models', about: 'Models of many companies with one key. It tells what each answer cost.' },
  grok: { name: 'Grok', speaks: 'openai', at: 'https://api.x.ai/v1', keys: 'https://console.x.ai', prices: 'https://docs.x.ai/docs/models', about: 'From xAI.' },
  cloudflare: { name: 'Cloudflare', speaks: 'openai', at: '', keys: 'https://dash.cloudflare.com/profile/api-tokens', prices: 'https://developers.cloudflare.com/workers-ai/platform/pricing/', about: 'Open models that run at Cloudflare.' },
  ollama: { name: 'Ollama', speaks: 'openai', at: 'http://localhost:11434/v1', keys: '', prices: '', about: 'On this computer. Free, and nothing leaves it.' },
  lmstudio: { name: 'LM Studio', speaks: 'openai', at: 'http://localhost:1234/v1', keys: '', prices: '', about: 'On this computer. Free, and nothing leaves it.' },
} as const satisfies Record<string, Maker>;
export type MakerId = keyof typeof MAKERS;
export const MAKER_IDS = Object.keys(MAKERS) as MakerId[];
/** Those that run on a computer of the person, at an address that they can change */
export const isOwnMaker = (m: MakerId): boolean => m === 'ollama' || m === 'lmstudio';

/** What can be had there without paying, as their own pages said on 2 January 2027. Where nothing is known, nothing is called free */
const FREE: Partial<Record<MakerId, { text: string; is: (m: Model) => boolean; /** A good one to begin with */ first?: string }>> = {
  gemini: { text: 'Free for the models marked free, each up to a limit for the day. Google may use what you send there to improve its products.', first: 'gemini-4-hydrogen', is: (m) => /^gemini-(helium|4-hydrogen|3\.8-flash|3\.6-flash|3\.5-flash-lite|3\.1-flash-lite|3-flash-preview|2\.5-flash-lite)$/.test(m.id) },
  openrouter: { text: 'Free for the models marked free, up to 50 questions a day.', first: 'openrouter/free', is: (m) => m.id.endsWith(':free') || m.id === 'openrouter/free' || (m.price?.in === 0 && m.price.out === 0) },
  cloudflare: { text: 'Free up to an allowance for the day, for the models marked free.', first: '@cf/openai/gpt-oss-120b', is: (m) => !/\/(kimi-k2\.[67]|glm-5|deepseek-v4|inkling-2)/.test(m.id) },
};
export const freeText = (m: MakerId): string | null => FREE[m]?.text ?? null;
export const isFree = (maker: MakerId, m: Model): boolean => isOwnMaker(maker) || (FREE[maker]?.is(m) ?? false);
/** The one that is chosen for somebody who has none yet: only where it costs nothing */
export const firstOf = (maker: MakerId, all: readonly Model[]): Model | null => all.find((m) => m.id === FREE[maker]?.first) ?? (isOwnMaker(maker) && all.length === 1 ? all[0]! : null);
/** How to get there, one step after the other */
export const STEPS: Record<MakerId, readonly (readonly [text: string, link?: string])[]> = {
  gemini: [['Open Google AI Studio, and sign in with a Google account.', 'https://aistudio.google.com/apikey'], ['Create a key. If it asks for a project, let it make one.'], ['Leave billing off, and it stays free.'], ['Paste it below.']],
  openrouter: [['Sign up at OpenRouter.', 'https://openrouter.ai'], ['Create a key, and copy it at once: it is shown only one time.', 'https://openrouter.ai/settings/keys'], ['Paste it below, and choose a model marked free.'], ['If a free model refuses to answer, allow training in the privacy settings there. Its maker may then learn from what you send.', 'https://openrouter.ai/settings/privacy']],
  cloudflare: [['Sign up at Cloudflare. The free plan is enough, and you need no website.', 'https://dash.cloudflare.com'], ['Open Workers AI there, and choose “Use REST API”.'], ['Create a token for Workers AI and copy it, and the Account ID from the same page.'], ['Paste both below.']],
  claude: [['Sign up at the Claude Platform and add credit. Claude Pro or Max is something else.', 'https://platform.claude.com'], ['Create a key and copy it.', 'https://platform.claude.com/settings/keys'], ['Paste it below.']],
  openai: [['Sign up at the OpenAI Platform and add credit. ChatGPT Plus is something else.', 'https://platform.openai.com'], ['Create a key and copy it.', 'https://platform.openai.com/api-keys'], ['Paste it below.']],
  grok: [['Sign up at the console of xAI and add credit.', 'https://console.x.ai'], ['Create a key there and copy it.'], ['Paste it below.']],
  ollama: [['Install Ollama and open it.', 'https://ollama.com/download'], ['Get a model that your computer has the memory for. With 8 GB that is a small one.', 'https://ollama.com/library'], ['Come back here, and look for its models.']],
  lmstudio: [['Install LM Studio and open it.', 'https://lmstudio.ai'], ['Get a model in it, and turn on its server under Developer.'], ['Come back here, and look for its models.']],
};

/** In which fields of pages there is a small mark to write with the AI */
export const MARKS = ['all', 'large', 'off'] as const;
export type Mark = (typeof MARKS)[number];

/** One of the models that the provider says it has. What it doesn't tell isn't here, and nothing is guessed */
export interface Model { id: string; name: string; /** How much it reads at once, in tokens */ room?: number; /** How much it writes at most */ most?: number; sees?: boolean; /** It can be told to think less */ calm?: boolean; /** In dollars, for a million tokens */ price?: { in: number; out: number } }
/** How one provider is reached. The key stays in the main process */
export interface Line { maker: MakerId; key: string; /** Of Cloudflare */ account: string; /** Of a model on a computer of the person */ at: string; model: Model | null }
export interface LineView { maker: MakerId; /** There is a key */ kept: boolean; account: string; at: string; model: Model | null }

const DIGITS = 2_000_000_000;
export function readModel(raw: unknown): Model | null {
  const x = rec(raw);
  const id = str(x.id, '').slice(0, 200);
  if (!id) return null;
  const n = (v: unknown) => { const k = num(v, 0); return k > 0 && k < DIGITS ? Math.round(k) : 0; };
  const p = rec(x.price);
  const price = [num(p.in, -1), num(p.out, -1)] as const;
  return { id, name: str(x.name, '').slice(0, 200) || id, ...(n(x.room) ? { room: n(x.room) } : {}), ...(n(x.most) ? { most: n(x.most) } : {}), ...(typeof x.sees === 'boolean' ? { sees: x.sees } : {}), ...(x.calm === true ? { calm: true } : {}), ...(price[0] >= 0 && price[1] >= 0 ? { price: { in: price[0], out: price[1] } } : {}) };
}
export function readLine(raw: unknown): Line {
  const x = rec(raw);
  const maker = oneOf(x.maker, MAKER_IDS, 'claude');
  return { maker, key: str(x.key, '').replace(/\s+/g, '').slice(0, 500), account: maker === 'cloudflare' ? str(x.account, '').trim().slice(0, 64) : '', at: isOwnMaker(maker) ? (str(x.at, '').trim().replace(/\/+$/, '').slice(0, 300) || MAKERS[maker].at) : '', model: readModel(x.model) };
}
export const viewOfLine = (l: Line): LineView => ({ maker: l.maker, kept: l.key !== '', account: l.account, at: l.at, model: l.model });

/** A computer at home, or this one. Only there may the address be without the lock */
export const isNear = (host: string): boolean => /^(localhost|127(\.\d+){3}|\[::1\]|10(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2}|[\w-]+\.local)$/i.test(host);
/** What keeps it from being used, in words */
export function lineLacks(l: Line): string {
  if (isOwnMaker(l.maker)) {
    const u = URL.parse(l.at);
    if (!u || !/^https?:$/.test(u.protocol) || u.username || u.search || u.hash) return 'That isn’t an address. It looks like http://localhost:11434/v1.';
    if (u.protocol === 'http:' && !isNear(u.hostname)) return 'An address that isn’t at home needs https, or others could read along.';
    return '';
  }
  if (!l.key) return 'Paste the key.';
  if (!/^[\x21-\x7e]+$/.test(l.key)) return 'That isn’t a key. Copy it again, without anything around it.';
  if (l.maker === 'cloudflare' && !/^[a-f\d]{32}$/i.test(l.account)) return 'The account ID has 32 letters and digits. It is on the page of Workers AI.';
  return '';
}
const cloud = (l: Line) => `https://api.cloudflare.com/client/v4/accounts/${l.account}/ai`;
export const baseOf = (l: Line): string => (isOwnMaker(l.maker) ? l.at : l.maker === 'cloudflare' ? `${cloud(l)}/v1` : MAKERS[l.maker].at);
/** Who gets what is sent, as somebody would say it */
export const whereTo = (l: Pick<Line, 'maker' | 'at'>): string => (isOwnMaker(l.maker) ? `${MAKERS[l.maker].name} at ${URL.parse(l.at)?.host ?? l.at}` : MAKERS[l.maker].name);

/** The date of the API of Claude that this is written for */
const CLAUDE_API = '2026-10-21';
export function headersOf(l: Line): Record<string, string> {
  const { speaks } = MAKERS[l.maker];
  return speaks === 'claude' ? { 'x-api-key': l.key, 'anthropic-version': CLAUDE_API } : speaks === 'gemini' ? { 'x-goog-api-key': l.key } : l.key ? { authorization: `Bearer ${l.key}` } : {};
}

// ---------- the models ----------

/** Where it says what it has. OpenRouter tells that to everybody, so there the key is asked about too */
export function modelsAt(l: Line): { list: string; check?: string } {
  const at = baseOf(l);
  return l.maker === 'claude' ? { list: `${at}/models?limit=1000` } : l.maker === 'gemini' ? { list: `${at}/models?pageSize=1000` } : l.maker === 'cloudflare' ? { list: `${cloud(l)}/models/search?task=Text%20Generation&per_page=100` } : { list: `${at}/models`, ...(l.maker === 'openrouter' ? { check: `${at}/key` } : {}) };
}
const arr = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? x.map(rec) : []);
/** Of OpenAI they are all in one list: those that hear, draw and speak too */
const NO_WORDS = /embed|tts|whisper|dall-e|image|audio|realtime|moderation|transcribe|sora|davinci|babbage|imagine|video/i;
export function modelsFrom(maker: MakerId, raw: unknown): Model[] {
  const x = rec(raw);
  const all: unknown[] =
    maker === 'claude' ? arr(x.data).filter((m) => m.lifecycle !== 'retired').map((m) => { const c = rec(m.capabilities); return { id: m.id, name: m.display_name, room: m.max_input_tokens, most: m.max_tokens, ...(c.image_input ? { sees: rec(c.image_input).supported === true } : {}), calm: rec(c.effort).supported === true && rec(rec(c.effort).low).supported === true }; })
    : maker === 'gemini' ? arr(x.models).filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent') && !NO_WORDS.test(str(m.name, ''))).map((m) => ({ id: str(m.name, '').replace(/^models\//, ''), name: m.displayName, room: m.inputTokenLimit, most: m.outputTokenLimit }))
    : maker === 'openrouter' ? arr(x.data).map((m) => { const [p, a] = [rec(m.pricing), rec(m.architecture)]; const [i, o] = [Number(p.prompt), Number(p.completion)]; return { id: m.id, name: m.name, room: m.context_length, most: rec(m.top_provider).max_completion_tokens, ...(Array.isArray(a.input_modalities) ? { sees: a.input_modalities.includes('image') } : {}), ...(p.prompt !== undefined && i >= 0 && o >= 0 ? { price: { in: i * 1e6, out: o * 1e6 } } : {}) }; })
    : maker === 'cloudflare' ? arr(x.result).map((m) => {
      const has = Object.fromEntries(arr(m.properties).map((p) => [str(p.property_id, ''), p.value]));
      const cost = (what: RegExp) => { const p = arr(has.price).find((y) => what.test(str(y.unit, '')) && /\bM\b/.test(str(y.unit, '')) && (y.currency === undefined || y.currency === 'USD')); return p ? num(p.price, -1) : -1; };
      return { id: m.name, name: str(m.name, '').split('/').at(-1), room: Number(has.context_window) || 0, price: { in: cost(/input tokens/i), out: cost(/output tokens/i) } };
    })
    : arr(x.data).filter((m) => isOwnMaker(maker) ? !/embed/i.test(str(m.id, '')) : !NO_WORDS.test(str(m.id, ''))).map((m) => ({ id: m.id, name: m.id }));
  const seen = new Set<string>();
  return all.map(readModel).filter((m): m is Model => m !== null && !seen.has(m.id) && Boolean(seen.add(m.id))).slice(0, 2000);
}

// ---------- a question ----------

export interface Pic { type: 'image/jpeg' | 'image/png' | 'image/webp'; /** Base64 */ data: string }
export interface Turn { who: 'person' | 'ai'; text: string; pic?: Pic }
/** All that goes to the provider, besides the name of the model and how long the answer may be */
export interface Letter { rules: string; turns: Turn[]; /** It is small, and needs no long thought */ small: boolean }

/** With what it thinks. Too little, and it stops in the middle of it */
const MOST_OUT = 16_000;
export const mostOut = (m: Model): number => Math.min(MOST_OUT, m.most ?? MOST_OUT);
export function requestOf(l: Line, x: Letter): { url: string; headers: Record<string, string>; body: string } {
  const m = l.model!;
  const at = baseOf(l);
  const most = mostOut(m);
  const headers = { ...headersOf(l), 'content-type': 'application/json' };
  const { speaks } = MAKERS[l.maker];
  if (speaks === 'claude') return { url: `${at}/messages`, headers, body: JSON.stringify({
    model: m.id, max_tokens: most, stream: true, system: x.rules, ...(m.calm ? { output_config: { effort: x.small ? 'low' : 'medium' } } : {}),
    messages: x.turns.map((t) => ({ role: t.who === 'ai' ? 'assistant' : 'user', content: [...(t.pic ? [{ type: 'image', source: { type: 'base64', media_type: t.pic.type, data: t.pic.data } }] : []), { type: 'text', text: t.text }] })),
  }) };
  if (speaks === 'gemini') return { url: `${at}/models/${encodeURIComponent(m.id)}:streamGenerateContent?alt=sse`, headers, body: JSON.stringify({
    systemInstruction: { parts: [{ text: x.rules }] }, generationConfig: { maxOutputTokens: most },
    contents: x.turns.map((t) => ({ role: t.who === 'ai' ? 'model' : 'user', parts: [...(t.pic ? [{ inlineData: { mimeType: t.pic.type, data: t.pic.data } }] : []), { text: t.text }] })),
  }) };
  return { url: `${at}/chat/completions`, headers, body: JSON.stringify({
    model: m.id, stream: true, stream_options: { include_usage: true }, [l.maker === 'openai' || l.maker === 'grok' ? 'max_completion_tokens' : 'max_tokens']: most,
    // OpenAI would keep the answer for its own list otherwise, where somebody has set that up
    ...(l.maker === 'openai' ? { store: false } : {}),
    messages: [{ role: 'system', content: x.rules }, ...x.turns.map((t) => ({ role: t.who === 'ai' ? 'assistant' : 'user', content: t.pic ? [{ type: 'text', text: t.text }, { type: 'image_url', image_url: { url: `data:${t.pic.type};base64,${t.pic.data}` } }] : t.text }))],
  }) };
}

// ---------- the answer, as it is written ----------

/** Takes the pieces as they come, and gives the events that are whole */
export function eventsOf(): (piece: string) => unknown[] {
  let rest = '';
  return (piece) => {
    rest += piece;
    const lines = rest.split(/\r\n|\n|\r(?!$)/);
    rest = lines.pop()!;
    const out: unknown[] = [];
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      try { out.push(JSON.parse(line.slice(5))); } catch { /* [DONE], or nothing for us */ }
    }
    return out;
  };
}
/** Why it ended: all said, no more room, it doesn't want to, or something broke */
export type End = 'whole' | 'long' | 'no' | 'broken';
export interface Step { text?: string; in?: number; out?: number; /** In dollars */ cost?: number; end?: End; trouble?: { code: string; text: string } }
const ENDS: Record<string, End> = { end_turn: 'whole', stop_sequence: 'whole', stop: 'whole', max_tokens: 'long', model_context_window_exceeded: 'long', length: 'long', refusal: 'no', content_filter: 'no', error: 'broken' };
export function stepOf(speaks: Speaks, raw: unknown): Step {
  const x = rec(raw);
  if (x.error) { const e = typeof x.error === 'string' ? { message: x.error } : rec(x.error); return { end: 'broken', trouble: { code: String(e.code ?? e.type ?? ''), text: str(e.message, '') } }; }
  if (speaks === 'claude') {
    const [u, d] = [rec(rec(x.message).usage), rec(x.delta)];
    if (x.type === 'message_start') return { in: num(u.input_tokens, 0) + num(u.cache_read_input_tokens, 0) + num(u.cache_creation_input_tokens, 0), out: num(u.output_tokens, 0) };
    if (x.type === 'content_block_delta') return d.type === 'text_delta' ? { text: str(d.text, '') } : {};
    if (x.type === 'message_delta') return { ...(rec(x.usage).output_tokens !== undefined ? { out: num(rec(x.usage).output_tokens, 0) } : {}), ...(typeof d.stop_reason === 'string' ? { end: ENDS[d.stop_reason] ?? 'whole' } : {}) };
    return {};
  }
  if (speaks === 'gemini') {
    const c = rec(arr(x.candidates)[0]);
    const u = rec(x.usageMetadata);
    const why = str(c.finishReason, '') || (str(rec(x.promptFeedback).blockReason, '') && 'SAFETY');
    const text = arr(rec(c.content).parts).filter((p) => p.thought !== true).map((p) => str(p.text, '')).join('');
    return { ...(text ? { text } : {}), ...(x.usageMetadata ? { in: num(u.promptTokenCount, 0), out: num(u.candidatesTokenCount, 0) + num(u.thoughtsTokenCount, 0) } : {}), ...(why ? { end: why === 'STOP' ? 'whole' : why === 'MAX_TOKENS' ? 'long' : /^(SAFETY|RECITATION|BLOCKLIST|PROHIBITED_CONTENT|SPII|LANGUAGE)$/.test(why) ? 'no' : 'broken' } : {}) };
  }
  const c = rec(arr(x.choices)[0]);
  const u = rec(x.usage);
  const d = rec(c.delta);
  const text = str(d.content, '') || str(d.refusal, '');
  const ticks = num(u.cost_in_usd_ticks, -1);
  const cost = ticks >= 0 ? ticks / 1e10 : num(u.cost, -1);
  return { ...(text ? { text } : {}), ...(x.usage ? { in: num(u.prompt_tokens, 0), out: num(u.completion_tokens, 0), ...(cost >= 0 ? { cost } : {}) } : {}), ...(typeof c.finish_reason === 'string' ? { end: d.refusal ? 'no' : (ENDS[c.finish_reason] ?? 'whole') } : {}) };
}

// ---------- when it doesn't work ----------

/** What the provider said, without what looks like a key */
const clean = (text: string) => text.replace(/\s+/g, ' ').replace(/\b(sk|xai|gsk|AIza|key)[-_]?[\w*.-]{8,}/gi, 'the key').trim().slice(0, 220);
/** In words that somebody can do something with. `said` is the answer of the server */
export function troubleOf(l: Line, status: number, said: string): string {
  const { name, keys } = MAKERS[l.maker];
  let x: Record<string, unknown> = {};
  try { const all = JSON.parse(said); x = rec(Array.isArray(all) ? all[0] : all); } catch { /* not every server answers in JSON */ }
  const e = typeof x.error === 'string' ? { message: x.error, code: x.code } : Array.isArray(x.errors) ? rec(x.errors[0]) : rec(x.error);
  const text = str(e.message, '');
  const code = [e.code, e.type, e.status, ...arr(e.details).map((d) => d.reason)].filter(Boolean).join(' ');
  const all = `${code} ${text}`;
  const own = isOwnMaker(l.maker);
  if (/credit balance|insufficient_quota|insufficient credits|billing_error|exceeded your current quota|out of credits/i.test(all) || status === 402) return `There is no credit left at ${name}, or a limit there is reached. It sells use by the amount: look at the billing page of your account.`;
  if (status === 401 || /API_KEY_INVALID|invalid_api_key|incorrect api key|api key not valid|authentication[_ ](error|failed)|authentication error/i.test(all)) return own ? `${name} asks for a key. Put in the one that it shows in its settings.` : `${name} doesn’t accept this key. It may be mistyped, or it was deleted. Make another one at ${URL.parse(keys)!.host}.`;
  if (status === 403 || /permission/i.test(code)) return `${name} doesn’t let this key do that. Look at what the key may do, or choose another model.`;
  if (/context.{0,20}(length|window)|too (long|large|many tokens)|maximum.{0,20}tokens|request_too_large/i.test(all) || status === 413) return 'That is more text than this model can read at once. Select a part of it, or choose a model with more room.';
  if (status === 404 || /model_not_found|not_found_error|no such model/i.test(all)) return `${name} has no model called ${l.model?.id ?? 'that'} any more, or your account can’t use it. Choose another one.`;
  if (status === 429) return `${name} wants a pause: that was too much in a short time, or a limit of your account. Try again in a minute.`;
  if (status >= 500) return `${name} has trouble at the moment${status === 529 || status === 503 ? ': too many are using it' : ''}. Try again in a minute.`;
  return text ? `${name} said: ${clean(text)}` : `${name} answered with ${status}, and nothing more.`;
}
export const noAnswer = (l: Line): string => (isOwnMaker(l.maker) ? `Nothing answers at ${URL.parse(l.at)?.host ?? l.at}. Is ${MAKERS[l.maker].name} open${l.maker === 'lmstudio' ? ', with its server turned on' : ''}?` : `${MAKERS[l.maker].name} can’t be reached. Is there internet?`);

// ---------- what was used ----------

/** One month of one model. `cost` is in dollars. `blind` counts the answers that the provider told no price for */
export interface Used { maker: MakerId; model: string; n: number; in: number; out: number; cost: number; blind: number }
export type Uses = Record<string, Used[]>;
export interface Cap { of: 'dollars' | 'tokens'; much: number }
export const monthOf = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const readCap = (raw: unknown): Cap | null => { const x = rec(raw); const much = num(x.much, 0); return much > 0 && much <= 1e12 ? { of: oneOf(x.of, ['dollars', 'tokens'] as const, 'tokens'), much } : null; };
export function readUses(raw: unknown): Uses {
  const out: Uses = {};
  for (const [month, all] of Object.entries(rec(raw)).sort().slice(-13)) {
    if (!/^\d{4}-\d\d$/.test(month)) continue;
    const n = (v: unknown) => Math.max(0, num(v, 0));
    out[month] = arr(all).slice(0, 200).map((u) => ({ maker: oneOf(u.maker, MAKER_IDS, 'claude'), model: str(u.model, '').slice(0, 200), n: n(u.n), in: n(u.in), out: n(u.out), cost: n(u.cost), blind: n(u.blind) }));
  }
  return out;
}
export function addUse(all: Uses, month: string, maker: MakerId, model: string, x: { in: number; out: number; cost: number | null }): Uses {
  const now = all[month] ?? [];
  const was = now.find((u) => u.maker === maker && u.model === model) ?? { maker, model, n: 0, in: 0, out: 0, cost: 0, blind: 0 };
  const next: Used = { ...was, n: was.n + 1, in: was.in + x.in, out: was.out + x.out, cost: was.cost + (x.cost ?? 0), blind: was.blind + (x.cost === null ? 1 : 0) };
  return Object.fromEntries(Object.entries({ ...all, [month]: [...now.filter((u) => u !== was), next] }).sort().slice(-13));
}
export const sumOf = (all: readonly Used[]): { n: number; in: number; out: number; cost: number; blind: number } => all.reduce((s, u) => ({ n: s.n + u.n, in: s.in + u.in, out: s.out + u.out, cost: s.cost + u.cost, blind: s.blind + u.blind }), { n: 0, in: 0, out: 0, cost: 0, blind: 0 });
/** What an answer cost: as the provider said it, or by its own prices. On a computer of the person it is nothing */
export const costOf = (l: Pick<Line, 'maker' | 'model'>, x: { in: number; out: number; cost?: number }): number | null => (isOwnMaker(l.maker) ? 0 : x.cost ?? (l.model?.price ? (x.in * l.model.price.in + x.out * l.model.price.out) / 1e6 : null));
/** About how many tokens a text is. It is only used where nobody has counted */
export const tokensIn = (text: string): number => Math.ceil(text.length / 3.6);
/** Whether a limit in dollars can hold: only where the provider tells what something costs */
export const tellsPrice = (l: Pick<Line, 'maker' | 'model'>): boolean => isOwnMaker(l.maker) || l.maker === 'openrouter' || l.maker === 'grok' || Boolean(l.model?.price);
/** Why there is no more this month, or nothing. What runs at home costs nothing, so it isn't held back */
export function overCap(cap: Cap | null, used: readonly Used[], l: Line, next: number): string {
  if (!cap || isOwnMaker(l.maker)) return '';
  if (cap.of === 'dollars' && !tellsPrice(l)) return `Your limit is in dollars, and ${MAKERS[l.maker].name} doesn’t tell Dockyard its prices, so it couldn’t hold. Set it in tokens, in Settings under AI.`;
  const paid = used.filter((u) => !isOwnMaker(u.maker));
  const s = sumOf(paid);
  const now = cap.of === 'tokens' ? s.in + s.out : s.cost;
  const more = cap.of === 'tokens' ? next : (costOf(l, { in: next, out: 0 }) ?? 0);
  return now + more > cap.much ? `This would be over the limit that you set for the month (${capText(cap)}). You can change it in Settings, under AI.` : '';
}
export const dollars = (n: number): string => (n === 0 ? '$0' : n < 0.01 ? 'less than $0.01' : `$${n.toFixed(2)}`);
export const capText = (c: Cap): string => (c.of === 'dollars' ? dollars(c.much) : `${c.much.toLocaleString('en')} tokens`);

// ---------- what the windows see ----------

export interface AiView { /** The one that is asked */ on: MakerId | null; lines: LineView[]; cap: Cap | null; used: Uses; month: string; /** They have seen what is sent, and to whom */ told: boolean; mark: Mark; /** Sites without it */ quiet: string[] }
/** What a window hears while an answer is written */
export interface Said { id: string; text?: string; end?: End; trouble?: string; used?: { in: number; out: number; cost: number | null } }
export const lineOn = (v: AiView): LineView | null => v.lines.find((l) => l.maker === v.on && l.model) ?? null;
