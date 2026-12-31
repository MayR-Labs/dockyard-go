// A pattern runs in here, apart from the window: some would run for years, and then this is ended

export interface Asked { pattern: string; flags: string; text: string; to: string }
export interface Found { at: number; text: string; groups: [string, string | null][] }
export type Said = { found: Found[]; more: boolean; replaced: string } | { error: string };

onmessage = (e: MessageEvent<Asked>) => {
  const { pattern, flags, text, to } = e.data;
  let said: Said;
  try {
    const found: Found[] = [];
    let more = false;
    const all = flags.includes('g');
    for (const m of text.matchAll(new RegExp(pattern, all ? flags : `${flags}g`))) {
      if (found.length >= 1000) { more = true; break; }
      const names = Object.entries(m.groups ?? {});
      found.push({ at: m.index, text: m[0], groups: m.slice(1).map((g, i) => [names.find(([, v]) => v === g && v !== undefined)?.[0] ?? String(i + 1), g ?? null]) });
      if (!all) break;
    }
    said = { found, more, replaced: text.replace(new RegExp(pattern, flags), to) };
  } catch (x) { said = { error: (x as Error).message.replace(/^Invalid regular expression: /, '') }; }
  postMessage(said);
};
