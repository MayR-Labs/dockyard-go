import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import type { BaseWindow } from 'electron';
import { keyboardTo } from '../src/main/keyboard.ts';

/** Two windows as Linux has them: whoever gets the keyboard hears of it a little later, and so does the one that lost it */
function screen() {
  let taken = 0;
  let last: Window | undefined;
  const all: Window[] = [];
  class Window extends EventEmitter {
    has = false;
    isDestroyed() { return false; }
    isFocused() { return this.has; }
    take() {
      taken++;
      setTimeout(() => {
        // Who has it already hears nothing
        if (last === this) return;
        const lost = last;
        last = this;
        if (lost) setTimeout(() => { lost.has = false; lost.emit('blur'); if (last === lost) { lost.has = true; lost.emit('focus'); } }, 2);
        this.has = true;
        this.emit('focus');
      }, 1);
    }
  }
  for (let i = 0; i < 2; i++) { const w = new Window(); all.push(w); keyboardTo(w as unknown as BaseWindow, () => w.take()); }
  return { all, taken: () => taken };
}

test('two windows that open together don’t take the keyboard from each other for ever', async (t) => {
  const was = Object.getOwnPropertyDescriptor(process, 'platform')!;
  t.after(() => Object.defineProperty(process, 'platform', was));
  Object.defineProperty(process, 'platform', { value: 'linux' });
  const { all, taken } = screen();
  all[0].take(); all[1].take();
  await wait(400);
  const then = taken();
  assert.ok(then < 30, `it was taken ${then} times`);
  assert.equal(all.filter((w) => w.has).length, 1, 'one of them has it');
});
