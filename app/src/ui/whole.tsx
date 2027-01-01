// A screen of Dockyard's own that lies in place of the apps, for what one stays with for a while

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { type Art, Drawing } from './art.tsx';
import { Icon } from './parts.tsx';

export function Whole({ name, title = name, text, art, place = '', close, children }: { name: string; title?: string; text?: string; art?: Art; place?: string; /** Without it there is no button: the frame around it has one */ close?: (() => void) | undefined; children: ComponentChildren }) {
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => { const el = box.current!; (el.querySelector<HTMLElement>('[data-first]') ?? el).focus({ preventScroll: true }); }, []);
  return (
    <section class="screen whole_" aria-label={name} tabIndex={-1} ref={box}>
      <header>{art && <Drawing of={art} size={46} />}<div class="grow"><h1>{title}</h1>{text && <p>{text}</p>}</div>{close && <button class="icon_" aria-label={`Close ${name}`} title={`Close ${name}`} onClick={close}><Icon name="close" /></button>}</header>
      {/* It looks as the same things do in a panel */}
      <div class={`panel flat_ ${place}`}>{children}</div>
    </section>
  );
}
