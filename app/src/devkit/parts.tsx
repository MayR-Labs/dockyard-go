import type { ComponentChildren } from 'preact';
import { Field } from '../pdf/room.tsx';

export type Copy = (text: string) => void;
export const Area = ({ label, value, set, rows = 6, hint = '', bad }: { label: string; value: string; set: (x: string) => void; rows?: number; hint?: string; bad?: boolean }) => <Field label={label}><textarea class="in_ code_" rows={rows} spellcheck={false} autocapitalize="off" placeholder={hint} aria-invalid={bad} value={value} onInput={(e) => set(e.currentTarget.value)} /></Field>;
export const Out = ({ label, text, copy, rows }: { label: string; text: string; copy: Copy; rows?: boolean }) => <div class="out_"><div><span>{label}</span><button class="calm" disabled={!text} onClick={() => copy(text)}>Copy</button></div><pre class={rows ? 'tall' : ''} tabIndex={0}>{text || ' '}</pre></div>;
export const Row = ({ name, value, copy }: { name: string; value: string; copy: Copy }) => <li><button title="Copy it" onClick={() => copy(value)}><span>{name}</span><code>{value}</code></button></li>;
export const Bad = ({ children }: { children: ComponentChildren }) => <p class="bad_" role="status">{children}</p>;
export interface P { copy: Copy }
