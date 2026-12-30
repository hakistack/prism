import axe from 'axe-core';
import { flush } from 'solid-js';

/** Lets pending frames, microtasks and reactive work land. */
export async function settle(ms = 0) {
  flush();
  await new Promise((resolve) => setTimeout(resolve, ms + 20));
  flush();
}

/** axe violations as readable strings. Colour and geometry rules need a real browser (the apps' Playwright suites). */
export async function a11y(root: Element = document.body): Promise<string[]> {
  const { violations } = await axe.run(root, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`);
}
