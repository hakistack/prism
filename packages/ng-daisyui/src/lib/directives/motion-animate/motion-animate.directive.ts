import { Directive, ElementRef, input, OnInit, OnDestroy, OnChanges, SimpleChanges, inject, PLATFORM_ID } from '@angular/core';
import { inView, animate, scroll, stagger } from 'motion';
import {
  type AnimationControls,
  type AnimationPreset,
  ANIMATION_PRESETS,
  type MotionAnimationOptions,
  type MotionDirectiveOptions,
  type TriggerType,
} from '../motion.types';
import { prefersReducedMotion, safeStopAnimation } from '../motion.utils';

type InViewOptions = NonNullable<Parameters<typeof inView>[2]>;

/** motion's transform shorthands → CSS transform functions, with the unit a bare number gets. */
const TRANSFORMS: Record<string, [fn: string, unit: string]> = {
  x: ['translateX', 'px'],
  y: ['translateY', 'px'],
  z: ['translateZ', 'px'],
  scale: ['scale', ''],
  scaleX: ['scaleX', ''],
  scaleY: ['scaleY', ''],
  rotate: ['rotate', 'deg'],
  rotateX: ['rotateX', 'deg'],
  rotateY: ['rotateY', 'deg'],
  rotateZ: ['rotateZ', 'deg'],
  skewX: ['skewX', 'deg'],
  skewY: ['skewY', 'deg'],
};

/** The CSS declarations for the last frame of a keyframes object (transform shorthands folded into `transform`). */
function finalStyle(keyframes: Record<string, unknown>): Record<string, string> {
  const style: Record<string, string> = {};
  const transform: string[] = [];
  for (const [prop, value] of Object.entries(keyframes)) {
    const last = Array.isArray(value) ? value[value.length - 1] : value;
    if (typeof last !== 'string' && typeof last !== 'number') continue;
    const fn = TRANSFORMS[prop];
    if (fn) transform.push(`${fn[0]}(${typeof last === 'number' ? `${last}${fn[1]}` : last})`);
    else style[prop.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)] = String(last);
  }
  if (transform.length) style['transform'] = transform.join(' ');
  return style;
}

/**
 * Animate an element using `motion` (Framer Motion's vanilla port).
 *
 * Pick a preset (`'fadeIn'`, `'zoomIn'`, `'slideInUp'`, etc.) or pass a custom
 * keyframes object. Honors `prefers-reduced-motion`: if the user has it enabled,
 * the final keyframe values (opacity and transforms, on staggered children too)
 * are applied instantly with no animation.
 *
 * **Trigger modes** (`hkAnimateOptions.trigger`):
 * - `'immediate'` (default) — plays on init.
 * - `'scroll'` — plays when the element scrolls into view (uses `inView`).
 *   Pair with `once: true` to fire only the first time, plus `margin` / `amount` for thresholds.
 *   With `offset` (and optionally `axis`) the animation is instead linked to scroll progress:
 *   it scrubs between the two offsets as the element crosses the viewport.
 * - `'click'` — plays on each click of the host element.
 *
 * Imperative methods are exposed: `play()`, `stop()`, `reset()` — grab the directive
 * via `viewChild` if you need to drive it manually.
 *
 * @example Preset, immediate
 * <div hkAnimate="fadeInUp">Hello</div>
 *
 * @example Scroll-triggered, fire once
 * <section hkAnimate="zoomIn" [hkAnimateOptions]="{ trigger: 'scroll', once: true, amount: 0.3 }">
 *
 * @example Custom keyframes + stagger over children
 * <ul [hkAnimate]="{ opacity: [0, 1], y: [20, 0] }"
 *     [hkAnimateOptions]="{ trigger: 'scroll', stagger: 0.1, staggerSelector: 'li' }">
 *   <li>...</li>
 * </ul>
 */
@Directive({
  selector: '[hkAnimate]',
})
export class MotionAnimateDirective implements OnInit, OnDestroy, OnChanges {
  private readonly elementRef = inject(ElementRef);
  private readonly platformId = inject(PLATFORM_ID);

  /**
   * Animation to play. Pass a preset name (see `AnimationPreset`) or a raw
   * keyframes object (e.g. `{ opacity: [0, 1], y: [20, 0] }`).
   * Default: `'fadeIn'`.
   */
  // Accepts the bare attribute (`<div hkAnimate>`), which Angular passes as '' → default preset.
  readonly hkAnimate = input<AnimationPreset | Record<string, unknown>, AnimationPreset | Record<string, unknown> | ''>('fadeIn', {
    transform: (value) => (value === '' ? 'fadeIn' : value),
  });
  /**
   * Trigger, timing, easing, scroll thresholds, and optional child stagger.
   * See `MotionDirectiveOptions` for the full shape.
   */
  readonly hkAnimateOptions = input<MotionDirectiveOptions>({});

  private element!: HTMLElement;
  private cleanupFunctions: (() => void)[] = [];
  private hasAnimated = false;
  private animationControls: AnimationControls | null = null;
  private clickHandler: (() => void) | null = null;

  ngOnInit(): void {
    this.element = this.elementRef.nativeElement;
    this.setupAnimation();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['hkAnimate'] || changes['hkAnimateOptions']) {
      this.cleanup();
      this.hasAnimated = false;
      this.setupAnimation();
    }
  }

  ngOnDestroy(): void {
    this.cleanup();
  }

  private setupAnimation(): void {
    if (!this.element) return;
    const trigger: TriggerType = this.hkAnimateOptions().trigger || 'immediate';

    switch (trigger) {
      case 'scroll':
        if (this.hkAnimateOptions().offset || this.hkAnimateOptions().axis) this.setupScrollLinkedAnimation();
        else this.setupScrollAnimation();
        break;
      case 'click':
        this.setupClickAnimation();
        break;
      case 'immediate':
      default:
        this.playAnimation();
        break;
    }
  }

  private setupScrollAnimation(): void {
    const options: InViewOptions = {};
    const motionOpts = this.hkAnimateOptions();

    if (motionOpts.margin) options.margin = motionOpts.margin;
    if (motionOpts.amount !== undefined) options.amount = motionOpts.amount;

    const cleanup = inView(
      this.element,
      () => {
        if (!this.hasAnimated || !motionOpts.once) {
          this.playAnimation();
          this.hasAnimated = true;
        }
      },
      options,
    );

    if (typeof cleanup === 'function') {
      this.cleanupFunctions.push(cleanup);
    }
  }

  /** `offset` / `axis` given: progress through the element's scroll range drives the animation. */
  private setupScrollLinkedAnimation(): void {
    if (prefersReducedMotion(this.platformId)) {
      this.applyFinalState();
      return;
    }
    const { offset, axis } = this.hkAnimateOptions();
    try {
      const targets = this.animationTargets();
      if (!targets) return;
      this.animationControls = animate(
        targets as Element[],
        this.getKeyframes() as Record<string, string | number | (string | number)[]>,
        {
          ...this.getAnimationOptions(),
          ease: 'linear',
          ...this.staggerDelay(),
        } as never,
      ) as AnimationControls;
      const stop = scroll(
        this.animationControls as never,
        {
          target: this.element,
          ...(offset ? { offset } : {}),
          ...(axis ? { axis } : {}),
        } as Parameters<typeof scroll>[1],
      );
      if (typeof stop === 'function') this.cleanupFunctions.push(stop);
    } catch {
      this.animationControls = null;
    }
  }

  private setupClickAnimation(): void {
    this.clickHandler = () => this.playAnimation();
    this.element.addEventListener('click', this.clickHandler);
    const handler = this.clickHandler;
    this.cleanupFunctions.push(() => this.element.removeEventListener('click', handler));
  }

  private playAnimation(): void {
    if (prefersReducedMotion(this.platformId)) {
      this.applyFinalState();
      return;
    }

    safeStopAnimation(this.animationControls);

    try {
      const targets = this.animationTargets();
      if (!targets) return;
      this.animationControls = animate(
        targets as Element[],
        this.getKeyframes() as Record<string, string | number | (string | number)[]>,
        {
          ...this.getAnimationOptions(),
          ...this.staggerDelay(),
        } as never,
      ) as AnimationControls;
    } catch {
      this.animationControls = null;
    }
  }

  /** Reduced motion: jump every animated property (opacity, x / y, scale, rotate…) to its last keyframe. */
  private applyFinalState(): void {
    safeStopAnimation(this.animationControls);
    this.animationControls = null;
    const targets = this.animationTargets();
    if (!targets) return;
    const style = finalStyle(this.getKeyframes());
    for (const el of targets) {
      for (const [prop, value] of Object.entries(style)) (el as HTMLElement).style.setProperty(prop, value);
    }
  }

  /** The host, or its staggered children; `null` when a stagger selector matches nothing. */
  private animationTargets(): Element[] | null {
    const opts = this.hkAnimateOptions();
    if (!opts.stagger) return [this.element];
    const children = Array.from(this.element.querySelectorAll(opts.staggerSelector || ':scope > *'));
    return children.length ? children : null;
  }

  private staggerDelay(): { delay?: ReturnType<typeof stagger> } {
    const config = this.hkAnimateOptions().stagger;
    if (!config) return {};
    const { duration, ...staggerOpts } = typeof config === 'number' ? { duration: config } : config;
    return { delay: stagger(duration, staggerOpts) };
  }

  private getKeyframes(): Record<string, unknown> {
    const anim = this.hkAnimate();
    if (typeof anim === 'string') {
      return ANIMATION_PRESETS[anim] || ANIMATION_PRESETS.fadeIn;
    }
    return anim;
  }

  private getAnimationOptions(): MotionAnimationOptions {
    const opts = this.hkAnimateOptions();
    const { trigger, margin, amount, once, offset, axis, stagger, staggerSelector, ...animationOptions } = opts;
    void trigger;
    void margin;
    void amount;
    void once;
    void offset;
    void axis;
    void stagger;
    void staggerSelector;
    return { duration: 0.6, ease: 'easeOut' as const, ...animationOptions };
  }

  private cleanup(): void {
    safeStopAnimation(this.animationControls);
    this.animationControls = null;
    this.clickHandler = null;

    for (const fn of this.cleanupFunctions) {
      try {
        fn();
      } catch {
        /* element may already be removed */
      }
    }
    this.cleanupFunctions = [];
  }

  play(): void {
    this.playAnimation();
  }
  stop(): void {
    safeStopAnimation(this.animationControls);
  }
  reset(): void {
    this.hasAnimated = false;
  }
}
