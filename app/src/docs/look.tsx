// How a document looks: its fonts, colours, pages, cover and contents
import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { CODE_FONTS, type DocStyle, FONTS, PAGES, THEMES, USUAL_STYLE } from '../shared/docs.ts';
import { Colour } from '../ui/colour.tsx';
import { pictureAt } from './md.ts';

const Part = ({ name, open = false, children }: { name: string; open?: boolean; children: ComponentChildren }) => <details open={open}><summary>{name}</summary><div>{children}</div></details>;
function Row({ name, children }: { name: string; children: (id: string) => ComponentChildren }) { const id = useId(); return <div class="row_"><label for={id}>{name}</label>{children(id)}</div>; }
const Check = ({ name, on, set }: { name: string; on: boolean; set: (on: boolean) => void }) => <label class="check_"><input type="checkbox" checked={on} onChange={(e) => set(e.currentTarget.checked)} />{name}</label>;

export function LookPanel({ style, change, picture, close }: { style: DocStyle; change: (s: Partial<DocStyle>) => void; picture: (f: File) => Promise<string | null>; close: () => void }) {
  const set = change;
  const choose = (name: string, key: 'font' | 'headingFont' | 'codeFont' | 'page' | 'pageNumbers', all: [string, string][]) => <Row name={name}>{(id) => <select id={id} value={style[key]} onChange={(e) => set({ [key]: e.currentTarget.value })}>{all.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>}</Row>;
  const range = (name: string, key: 'size' | 'leading' | 'margin', [min, max, step]: [number, number, number], unit: string) => <Row name={name}>{(id) => <span class="range_"><input id={id} type="range" min={min} max={max} step={step} value={style[key]} onInput={(e) => set({ [key]: Number(e.currentTarget.value) })} /><b>{style[key]}{unit}</b></span>}</Row>;
  const colour = (name: string, key: 'text' | 'heading' | 'accent') => <div class="row_"><span>{name}</span><span class="range_"><Colour name={name} value={style[key]} set={(c) => set({ [key]: c })} /><code>{style[key]}</code></span></div>;
  const line = (name: string, key: 'header' | 'footer' | 'subtitle' | 'author' | 'date' | 'watermark', hint = '') => <Row name={name}>{(id) => <input id={id} value={style[key]} maxLength={key === 'watermark' ? 40 : 200} placeholder={hint} onInput={(e) => set({ [key]: e.currentTarget.value })} />}</Row>;
  const fonts = Object.entries(FONTS).map(([id, f]): [string, string] => [id, f.label]);
  return (
    <aside class="look" aria-label="How it looks">
      <div class="top_"><h2>Look</h2><button class="icon" aria-label="Close the look" onClick={close}>×</button></div>
      <div class="all_">
        <Part name="Themes" open><div class="themes_">{THEMES.map((t) => { const l = { ...USUAL_STYLE, ...t.style }; return <button key={t.name} class={Object.entries(t.style).every(([k, v]) => style[k as keyof DocStyle] === v) ? 'on' : ''} onClick={() => set(t.style)}><b style={{ fontFamily: FONTS[l.headingFont].css, color: l.heading }}>Aa</b><i style={{ background: l.accent }} />{t.name}</button>; })}</div></Part>
        <Part name="Text" open>
          {choose('Font', 'font', fonts)}{choose('Headings', 'headingFont', fonts)}{choose('Code', 'codeFont', Object.entries(CODE_FONTS).map(([id, f]) => [id, f.label]))}
          {range('Size', 'size', [7, 20, 0.5], ' pt')}{range('Line height', 'leading', [1, 2.5, 0.05], '')}
          <Check name="Straight right edge" on={style.justify} set={(justify) => set({ justify })} /><Check name="Number the headings" on={style.numbered} set={(numbered) => set({ numbered })} />
        </Part>
        <Part name="Colours">{colour('Text', 'text')}{colour('Headings', 'heading')}{colour('Links and lines', 'accent')}</Part>
        <Part name="Page">
          {choose('Paper', 'page', Object.entries(PAGES).map(([id, p]) => [id, p.label]))}<Check name="Landscape" on={style.landscape} set={(landscape) => set({ landscape })} />{range('Margins', 'margin', [5, 50, 1], ' mm')}
          {choose('Page numbers', 'pageNumbers', [['none', 'None'], ['left', 'Left'], ['center', 'Centre'], ['right', 'Right']])}{line('Header', 'header', '{title}')}{line('Footer', 'footer', 'Page {page} of {pages}')}
          <p>In a header or a footer, {'{title}'}, {'{page}'}, {'{pages}'} and {'{date}'} are filled in for you.</p>
        </Part>
        <Part name="Cover and contents">
          <Check name="A cover page" on={style.cover} set={(cover) => set({ cover })} />
          {style.cover && <>{line('Subtitle', 'subtitle')}{line('Author', 'author')}{line('Date', 'date', 'Today’s date')}
            <Row name="Logo">{(id) => (style.logo ? <span class="range_"><img src={pictureAt(style.logo)} alt="" /><button id={id} class="calm" onClick={() => set({ logo: '' })}>Remove</button></span> : <input id={id} type="file" accept="image/*" onChange={async (e) => { const f = e.currentTarget.files?.[0]; const logo = f && (await picture(f)); if (logo) set({ logo }); }} />)}</Row></>}
          <Check name="A table of contents" on={style.toc} set={(toc) => set({ toc })} />{line('Watermark', 'watermark', 'DRAFT')}
        </Part>
        <Part name="Your own CSS"><textarea aria-label="Your own CSS" rows={7} maxLength={10_000} spellcheck={false} value={style.css} placeholder={'h2 {\n  border-bottom: 1px solid;\n}'} onInput={(e) => set({ css: e.currentTarget.value })} /><p>For this document only. It can’t load anything from other sites.</p></Part>
        <button class="calm reset_" onClick={() => change(USUAL_STYLE)}>Back to the usual look</button>
      </div>
    </aside>
  );
}
