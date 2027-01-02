// The frame of a small window that stays over the apps. It fills a view of its own, and Dockyard moves that

import type { ComponentChildren } from 'preact';
import { createContext } from 'preact';
import { useContext, useLayoutEffect, useRef } from 'preact/hooks';
import { act, Icon } from './parts.tsx';

export const Staying = createContext(true);

/** It can be moved by its top. Escape closes it, unless what is in it had a use for the key */
export function Afloat({ name, width, height, grows = false, close, children }: { name: string; width: number; height: number; /** Its corner can be pulled */ grows?: boolean; close: () => void; children: ComponentChildren }) {
  const box = useRef<HTMLElement>(null);
  const stays = useContext(Staying);
  const shut = useRef(close);
  shut.current = close;
  useLayoutEffect(() => void act('floatSize', width, height), [width, height]);
  useLayoutEffect(() => {
    if (!box.current!.contains(document.activeElement)) box.current!.focus();
  }, []);
  // At once, so that not even a quick Escape is lost
  useLayoutEffect(() => {
    let gone = false;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setTimeout(() => { if (!e.defaultPrevented && !gone) shut.current(); }); };
    // Not when the button goes down: another place among the others could take the pointer away in the middle of it
    const up = () => void act('floatRaise');
    window.addEventListener('keydown', key);
    window.addEventListener('pointerup', up);
    return () => { gone = true; window.removeEventListener('keydown', key); window.removeEventListener('pointerup', up); };
  }, []);
  const hold = (e: PointerEvent) => {
    const on = e.target as HTMLElement;
    const pull = on.closest('.grow_');
    if (e.button !== 0 || (!pull && (!on.closest('.top') || on.closest('button, input, select, a, .choice')))) return;
    e.preventDefault();
    const el = box.current!;
    el.setPointerCapture(e.pointerId);
    void act('floatHold');
    // On the screen, because what it is measured in moves along
    const [x, y] = [e.screenX, e.screenY];
    const [w, h_] = [innerWidth, innerHeight];
    let [to, next] = [[0, 0], 0];
    const move = (m: PointerEvent) => { to = [m.screenX - x, m.screenY - y]; next ||= requestAnimationFrame(() => { next = 0; void (pull ? act('floatGrow', w + to[0]!, h_ + to[1]!) : act('floatMove', ...to)); }); };
    const end = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  };
  return (
    <section ref={box} role="dialog" aria-label={name} tabIndex={-1} class="float afloat_" onPointerDown={hold}>
      {children}
      <button class="icon pin_" aria-label="Keep it on top" aria-pressed={stays} title={stays ? 'It stays on top. Click, and it goes away when you go on elsewhere' : 'Keep it on top while you go on elsewhere'} onClick={() => void act('floatStay', !stays)}><Icon name="pin" /></button>
      {grows && <div class="grow_" aria-hidden="true" />}
      <button class="icon shut" aria-label={`Close ${name}`} title="Close" onClick={close}><Icon name="close" /></button>
    </section>
  );
}
