import { untrack } from 'solid-js';

/** `el.focus()` once the element is attached and the current update has been painted. */
export function focusSoon(el: () => HTMLElement | null | undefined): void {
  requestAnimationFrame(() => el()?.focus());
}

/** Trailing-edge debounce with `cancel()` (call it from a cleanup) and `flush()`. */
export function debounce<A extends unknown[]>(fn: (...args: A) => void, wait: number | (() => number)) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: A | undefined;
  const run = () => {
    timer = undefined;
    const args = pending;
    pending = undefined;
    if (args) fn(...args);
  };
  const debounced = (...args: A) => {
    pending = args;
    clearTimeout(timer);
    timer = setTimeout(run, typeof wait === 'function' ? wait() : wait);
  };
  return Object.assign(debounced, {
    cancel: () => {
      clearTimeout(timer);
      timer = undefined;
      pending = undefined;
    },
    flush: () => {
      if (timer === undefined) return;
      clearTimeout(timer);
      run();
    },
  });
}

/**
 * Creates the content of a tab or a step once, the way a component body runs once: what the factory reads while it
 * creates elements is not tracked (its JSX still is). Without this, rebuilding the `tabs` array — a label that follows
 * the language — would throw the panel away and create it again, losing what the user typed in it.
 */
export const createOnce = <T>(factory: (() => T) | undefined): T | undefined => untrack(() => factory?.());

/** Lower-cased, accent-free text: "configuracion" matches "Configuración". */
export const normalizeText = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
