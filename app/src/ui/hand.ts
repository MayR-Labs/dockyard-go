// Whether a hand moved the pointer, for a list that opens or changes under it

import { useRef } from 'preact/hooks';

/**
 * The browser tells of a move also when something else comes under a pointer that rests, and how far it is from where it
 * was heard of last, which may be on a page before the list was there. So the first word of it only says where it is.
 */
export function useHand(): (e: MouseEvent) => boolean {
  const was = useRef('');
  return (e) => {
    const now = `${e.screenX} ${e.screenY}`;
    const moved = was.current !== '' && was.current !== now && Boolean(e.movementX || e.movementY);
    was.current = now;
    return moved;
  };
}
