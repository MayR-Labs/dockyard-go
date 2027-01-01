// What the pages of the settings are made of. Every setting is a row: what it is on the left, and the way to change it on the right

import type { ComponentChildren } from 'preact';
import { PREFS, type Prefs, SETTINGS, type Setting } from '../shared/prefs.ts';
import { type Art, Drawing } from './art.tsx';
import { Icon } from './parts.tsx';
import { Whole } from './whole.tsx';

export const Page = ({ of, title, text, close, children }: { of: Prefs; title?: string; text: string; close: () => void; children: ComponentChildren }) => <Whole name={PREFS[of]} title={title ?? PREFS[of]} text={text} close={close}>{children}</Whole>;

/** Rows that belong together */
export const Group = ({ name, text, children }: { name: string; text?: string; children: ComponentChildren }) => <section class="p-group" aria-label={name}><h2>{name}</h2>{text && <p class="lead">{text}</p>}<div class="p-slab">{children}</div></section>;

const Words = ({ id, text, label }: { id: Setting; text?: ComponentChildren; /** The field that it names */ label?: string | undefined }) => <span class="p-says">{label ? <label for={label}>{SETTINGS[id].name}</label> : <b id={`set-${id}`}>{SETTINGS[id].name}</b>}{text && <small>{text}</small>}</span>;

/** `tall` puts what is large below the words, over the whole width */
export const Row = ({ id, text, art, label, tall = false, children }: { id: Setting; text?: ComponentChildren; art?: Art; label?: string; tall?: boolean; children?: ComponentChildren }) => (
  <div class={`p-row ${tall ? 'tall' : ''}`} data-set={id}>{art && <Drawing of={art} size={34} />}<Words id={id} text={text} label={label} />{children}</div>
);

/** One of a few */
export const OneOf = <T,>({ id, value, options, pick }: { id: Setting; value: T; options: readonly (readonly [string, T])[]; pick: (v: T) => void }) => (
  <div class="choice" role="group" aria-labelledby={`set-${id}`}>{options.map(([label, v]) => <button key={label} type="button" class={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => pick(v)}>{label}</button>)}</div>
);

/** On or off. The whole row can be clicked */
export const Flip = ({ id, text, on, off = false, set }: { id: Setting; text: string; on: boolean; /** It does nothing now */ off?: boolean; set: (on: boolean) => void }) => (
  <button type="button" class={`p-row p-flip ${on ? 'on' : ''}`} data-set={id} disabled={off} role="switch" aria-checked={on} aria-label={SETTINGS[id].name} aria-describedby={`why-${id}`} onClick={() => set(!on)}><span class="p-says"><b>{SETTINGS[id].name}</b><small id={`why-${id}`}>{text}</small></span><span class="knob" /></button>
);

/** Opens what needs more room than a row */
export const Door = ({ id, name = SETTINGS[id].name, text, art, is, go }: { id: Setting; name?: string; text: string; art?: Art; /** How it is now, in a word */ is?: string | undefined; go: () => void }) => (
  <button type="button" class="p-row door_" data-set={id} aria-label={name} onClick={go}>{art && <Drawing of={art} size={34} />}<span class="p-says"><b>{name}</b><small>{text}</small></span>{is && <span class="p-is">{is}</span>}<Icon name="forward" /></button>
);
/** The same with a button that says what comes, for what somebody sets up once */
export const Tie = ({ id, art, text, on, word, go }: { id: Setting; art: Art; text: string; /** It is set up */ on: boolean; word: string; go: () => void }) => (
  <Row id={id} art={art} text={text}><button type="button" class={on ? 'calm' : 'main'} aria-label={`${word}: ${SETTINGS[id].name}`} onClick={go}>{word}</button></Row>
);
