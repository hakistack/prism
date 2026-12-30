import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { MotionDirectiveOptions } from '../motion.types';
import { MotionAnimateDirective } from './motion-animate.directive';

@Component({
  imports: [MotionAnimateDirective],
  template: `
    <ul [hkAnimate]="keyframes()" [hkAnimateOptions]="options()">
      <li>a</li>
      <li>b</li>
    </ul>
  `,
})
class HostComponent {
  readonly keyframes = signal<Record<string, unknown>>({ opacity: [0, 1], x: [-40, 0], scale: [0.5, 1] });
  readonly options = signal<MotionDirectiveOptions>({});
}

describe('MotionAnimateDirective under prefers-reduced-motion', () => {
  const original = window.matchMedia;
  const query = { matches: true, media: '(prefers-reduced-motion: reduce)' } as MediaQueryList;

  beforeEach(() => {
    window.matchMedia = (() => query) as typeof window.matchMedia;
  });
  afterEach(() => {
    window.matchMedia = original;
  });

  function render(options: MotionDirectiveOptions) {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.options.set(options);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('applies the final transform as well as the final opacity, without animating', () => {
    const host = render({}).querySelector('ul') as HTMLElement;
    expect(host.style.opacity).toBe('1');
    expect(host.style.transform).toBe('translateX(0px) scale(1)');
  });

  it('applies the final state to staggered children', () => {
    const items = Array.from(render({ stagger: 0.1, staggerSelector: 'li' }).querySelectorAll('li'));
    for (const li of items) {
      expect(li.style.opacity).toBe('1');
      expect(li.style.transform).toBe('translateX(0px) scale(1)');
    }
  });

  it('applies the final state for a scroll-linked animation (offset)', () => {
    const host = render({ trigger: 'scroll', offset: ['start end', 'end start'] }).querySelector('ul') as HTMLElement;
    expect(host.style.opacity).toBe('1');
  });
});
