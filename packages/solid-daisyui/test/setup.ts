// jsdom implements neither the popover API nor modal dialogs; the components only need open/close state + events.
const proto = HTMLElement.prototype as HTMLElement & Record<string, unknown>;
if (!('showPopover' in proto)) {
  const set = (el: HTMLElement, open: boolean) => {
    if (el.hasAttribute('data-popover-open') === open) return;
    el.toggleAttribute('data-popover-open', open);
    const event = new Event('toggle') as Event & { newState: string; oldState: string };
    Object.assign(event, { newState: open ? 'open' : 'closed', oldState: open ? 'closed' : 'open' });
    el.dispatchEvent(event);
  };
  Object.assign(proto, {
    showPopover(this: HTMLElement) {
      set(this, true);
    },
    hidePopover(this: HTMLElement) {
      set(this, false);
    },
    togglePopover(this: HTMLElement) {
      set(this, !this.hasAttribute('data-popover-open'));
    },
  });
}
const dialog = HTMLDialogElement.prototype;
dialog.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
dialog.close ??= function (this: HTMLDialogElement) {
  if (!this.open) return;
  this.open = false;
  this.dispatchEvent(new Event('close'));
};
Element.prototype.scrollIntoView ??= () => undefined;

import { cleanup } from '@solidjs/testing-library';
import * as matchers from '@testing-library/jest-dom/matchers';
import { afterEach, beforeEach, expect, vi, type MockInstance } from 'vitest';

// Registered on this package's own Vitest: `jest-dom/vitest` would extend the one hoisted to the repo root.
expect.extend(matchers);

// Solid's dev diagnostics (`[STRICT_READ_UNTRACKED] …`) are bugs: any of them fails the test that raised it.
let spies: MockInstance[] = [];
beforeEach(() => {
  spies = [vi.spyOn(console, 'warn'), vi.spyOn(console, 'error')];
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  const diagnostics = spies
    .flatMap((spy) => spy.mock.calls.map((args) => args.map(String).join(' ')))
    .filter((text) => /^\s*(%c)?\[[A-Z_]+\]/.test(text));
  spies.forEach((spy) => spy.mockRestore());
  expect(diagnostics).toEqual([]);
});
