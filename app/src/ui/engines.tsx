// The search engines that somebody added, each with a word that picks it in ⌘L and ⌘K

import { useState } from 'preact/hooks';
import { KNOWN, ENGINES, lacksEngine, type OwnEngine, readEngines } from '../shared/engines.ts';
import { newId } from '../shared/read.ts';
import type { View } from '../shared/view.ts';
import { Icon, keysFor } from './parts.tsx';
import { Row } from './prefs.tsx';
import { changeMe } from './saved.ts';

/** What people add most. They still choose the word */
const IDEAS: [string, string, string][] = [['YouTube', 'yt', 'https://www.youtube.com/results?search_query=%s'], ['Wikipedia', 'wiki', 'https://en.wikipedia.org/w/index.php?search=%s'], ['Google Maps', 'maps', 'https://www.google.com/maps/search/%s'], ['GitHub', 'gh', 'https://github.com/search?q=%s']];

export function Engines({ v }: { v: View }) {
  const all = v.engines;
  const [d, edit] = useState<OwnEngine | null>(null);
  const [bad, setBad] = useState('');
  const open = (x: Partial<OwnEngine> = {}) => { setBad(''); edit({ id: `own-${newId()}`, name: '', word: '', url: '', ...x }); };
  const save = (next: OwnEngine[]) => void changeMe({ engines: next });
  const keep = () => {
    if (!d) return;
    const rest = all.filter((x) => x.id !== d.id);
    const no = lacksEngine(d, rest);
    if (no) return setBad(no);
    const at = all.findIndex((x) => x.id === d.id);
    save(readEngines(at < 0 ? [...all, d] : all.map((x) => (x.id === d.id ? d : x))));
    edit(null);
  };
  const field = (id: string, label: string, key: 'name' | 'word' | 'url', hint: string, most: number, first = false) => (
    <div><label for={id}>{label}</label><input id={id} class="field" autocomplete="off" spellcheck={false} autocapitalize="off" maxLength={most} placeholder={hint} value={d![key]} onInput={(e) => { setBad(''); edit({ ...d!, [key]: e.currentTarget.value }); }} ref={(el) => { if (first && el && !el.dataset.was) { el.dataset.was = '1'; el.focus(); } }} /></div>
  );
  const ideas = IDEAS.filter(([, word]) => !all.some((x) => x.word === word));
  return (
    <Row id="engines" tall text={<>Type @ and a word in {keysFor('address')} or {keysFor('palette')}, such as <code>@bing red shoes</code>. {KNOWN.map((x) => ENGINES[x][0]).join(', ').replace(/, ([^,]+)$/, ' and $1')} are there already.</>}>
      <div class="engines_">
        {all.length > 0 && <ul>{all.map((x) => <li key={x.id}><code>@{x.word}</code><span class="grow cut"><b>{x.name}</b><small class="cut">{x.url}</small></span><button type="button" class="calm" aria-label={`Change ${x.name}`} onClick={() => open(x)}>Change</button><button type="button" class="calm" aria-label={`Remove ${x.name}`} title="Remove" onClick={() => { save(all.filter((y) => y.id !== x.id)); if (d?.id === x.id) edit(null); }}><Icon name="close" /></button></li>)}</ul>}
        {d ? (
          <form onSubmit={(e) => { e.preventDefault(); keep(); }}>
            <div class="two_">{field('e-name', 'Name', 'name', 'YouTube', 40, !d.name)}{field('e-word', 'Word after @', 'word', 'yt', 20, Boolean(d.name))}</div>
            {field('e-url', 'Address, with %s where the words go', 'url', 'https://www.youtube.com/results?search_query=%s', 500)}
            <p class="hint">Search for something on that site, copy the address of the results, and put %s in place of what you searched for.</p>
            {bad && <p class="hint" role="alert" style={{ color: 'var(--danger)' }}>{bad}</p>}
            <div class="row end"><button type="button" class="calm" onClick={() => edit(null)}>Cancel</button><button class="main">{all.some((x) => x.id === d.id) ? 'Save' : 'Add it'}</button></div>
          </form>
        ) : <div class="row wrap"><button type="button" class="calm soft_" onClick={() => open()}>Add one</button>{ideas.map(([name, word, url]) => <button key={word} type="button" class="calm" onClick={() => open({ name, word, url })}>{name}</button>)}</div>}
      </div>
    </Row>
  );
}
