// The report as Markdown and as a table for a spreadsheet
import { type Keyword, keywords, type Place, PLACES, siteKeywords } from '../shared/seo/keywords.ts';
import { type Finding, PARTS, placesOf, RANK, type Report, type Row, score, urgent } from '../shared/seo/judge.ts';

const line = (t: string) => t.replace(/\s+/g, ' ').replace(/([\\`*_{}[\]<>|])/g, '\\$1');
export function asMarkdown(r: Report, all: Finding[], rows: Row[] | null, site: Finding[]): string {
  const s = score(all);
  const one = (f: Finding) => [`### ${{ bad: '❌', warn: '⚠️', good: '✅', info: 'ℹ️' }[f.level]} ${line(f.title)}`, [f.why, f.fix].filter(Boolean).map((x) => x.replace(/</g, '\\<')).join(' '), f.items.slice(0, 30).map((i) => `- ${line(i.text)}${i.more ? `: ${line(i.more)}` : ''}${i.url && i.url !== i.text ? ` <${i.url.replace(/[<>\s]/g, '')}>` : ''}`).join('\n'), f.items.length > 30 ? `- and ${f.items.length - 30} more` : ''].filter(Boolean).join('\n\n');
  return [
    `# SEO audit of ${line(r.page.titles[0] || r.page.url)}`, `${r.raw.url || r.page.url}, ${new Date(r.at).toLocaleString()}. **${s.all} of 100.**${r.phrase ? ` To be found for “${line(r.phrase)}”.` : ''}`,
    `| Part | Points |\n| --- | ---: |\n${Object.entries(s.parts).map(([k, n]) => `| ${PARTS[k as keyof typeof PARTS]} | ${n} |`).join('\n')}`,
    `## Do this first\n\n${urgent(all).slice(0, 8).map((f, i) => `${i + 1}. **${line(f.title)}.** ${f.fix.replace(/</g, '\\<')}`).join('\n') || 'Nothing. Well done!'}`,
    ...((k: Keyword[]) => (k.length ? [`## Keywords\n\n| Keyword | Times | Of all words | Where |\n| --- | ---: | ---: | --- |\n${k.map((x) => `| ${line(x.text)} | ${x.n} | ${x.share}% | ${placesOf(x)} |`).join('\n')}`] : []))(keywords(r.page, 25)),
    ...(Object.keys(PARTS) as (keyof typeof PARTS)[]).map((k) => `## ${PARTS[k]}\n\n${all.filter((f) => f.part === k).sort((a, b) => RANK[a.level] - RANK[b.level]).map(one).join('\n\n')}`),
    ...(rows ? [`## The whole site\n\n${rows.length} pages were read.\n\n${site.map(one).join('\n\n') || 'Nothing is wrong with them.'}`, ...(siteKeywords(rows).length ? [`### Its keywords\n\n| Keyword | Pages | Times | Said most on |\n| --- | ---: | ---: | --- |\n${siteKeywords(rows, 30).map((k) => `| ${line(k.text)} | ${k.pages} | ${k.n} | <${k.best.replace(/[<>\s|]/g, '')}> |`).join('\n')}`] : [])] : []),
  ].join('\n\n') + '\n';
}
/** A cell that begins like a sum would be worked out by a spreadsheet, so it gets a mark before it */
const cell = (v: unknown) => { const t = typeof v === 'number' ? String(v) : String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&"); return /[",\n\r]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t; };
const table = (rows: unknown[][]) => `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
export const pagesCsv = (rows: Row[]) => table([['Address', 'Status', 'Sent on to', 'Title', 'Description', 'Main heading', 'Words', 'Clicks from the start', 'Links to it', 'Noindex', 'Canonical', 'Server (ms)', 'In the sitemap', 'Pictures without alt', 'Keywords'], ...rows.map((r) => [r.url, r.status || r.error, r.to, r.title, r.description, r.h1, r.words, r.depth === 99 ? '' : r.depth, r.into, r.noindex ? 'yes' : '', r.canonical, r.ms, r.mapped ? 'yes' : '', r.mute, r.keys.map((k) => k.text).join(', ')])]);
export const keywordsCsv = (all: Keyword[]) => table([['Keyword', 'Times', 'Of all words (%)', 'Strength', ...Object.values(PLACES).map(([n]) => n)], ...all.map((k) => [k.text, k.n, k.share, k.weight, ...(Object.keys(PLACES) as Place[]).map((x) => (k.in.includes(x) ? 'yes' : ''))])]);
export const findingsCsv = (all: Finding[]) => table([['Part', 'Level', 'Finding', 'Why', 'What to do', 'Where'], ...all.map((f) => [PARTS[f.part], f.level, f.title, f.why, f.fix, f.items.map((i) => [i.text, i.more, i.url === i.text ? '' : i.url].filter(Boolean).join(' ')).join('\n')])]);
