import type { JSX } from '@solidjs/web';
import { createMemo, createSignal, createUniqueId, For, Show } from 'solid-js';

import { useUi } from '../config/UiProvider.jsx';
import { createOnce } from '../utils/dom.js';

export interface StepItem {
  readonly label: string;
  readonly description?: string;
  readonly optional?: boolean;
  readonly content: () => JSX.Element;
}

export interface StepperProps {
  steps: readonly StepItem[];
  /** Current step (0-based); omit it to let the component keep it. */
  index?: number;
  onIndexChange?: (index: number) => void;
  /** Steps can only be reached in order. */
  linear?: boolean;
  /** Runs before moving forward; `false` keeps the user on the step. */
  canAdvance?: (index: number) => boolean | Promise<boolean>;
  onComplete?: () => void;
  /** Default true. */
  showIndicator?: boolean;
  previousText?: string;
  nextText?: string;
  completeText?: string;
  /** The last button is busy (a submit in flight). */
  busy?: boolean;
}

/** A step-by-step flow: indicator, one step at a time, Previous / Next / Complete. */
export function Stepper(props: StepperProps) {
  const ui = useUi();
  const uid = createUniqueId();
  let heading!: HTMLHeadingElement;
  const [own, setOwn] = createSignal(0);
  const [furthest, setFurthest] = createSignal(0);

  const last = () => props.steps.length - 1;
  const index = createMemo(() => Math.min(Math.max(props.index ?? own(), 0), last()));
  const step = () => props.steps[index()];
  const reachable = (i: number) => !props.linear || i <= Math.max(furthest(), index());

  const go = (to: number) => {
    setOwn(to);
    setFurthest((f) => Math.max(f, to));
    props.onIndexChange?.(to);
    // The content changed under the user: move them to the start of it.
    requestAnimationFrame(() => heading.focus());
  };
  const next = async () => {
    const at = index();
    if (props.canAdvance && !(await props.canAdvance(at))) return;
    if (at === last()) props.onComplete?.();
    else go(at + 1);
  };

  return (
    <div class="flex flex-col gap-6">
      <Show when={props.showIndicator !== false}>
        <nav aria-label={ui.labels.stepOf(index() + 1, props.steps.length)} class="overflow-x-auto">
          <ol class="steps w-full">
            <For each={props.steps} keyed={false}>
              {(item, i) => (
                <li class={['step', { 'step-primary': i <= index() }]}>
                  <button
                    type="button"
                    class="link link-hover max-w-40 truncate px-2 text-sm disabled:cursor-not-allowed disabled:no-underline"
                    aria-current={i === index() ? 'step' : undefined}
                    disabled={!reachable(i)}
                    onClick={() => i !== index() && go(i)}
                  >
                    {item().label}
                  </button>
                </li>
              )}
            </For>
          </ol>
        </nav>
      </Show>

      <section aria-labelledby={`${uid}-heading`} class="min-w-0">
        <h3 ref={heading} id={`${uid}-heading`} tabindex="-1" class="text-lg font-semibold outline-none">
          {step()?.label}
          <Show when={step()?.optional}>
            <span class="text-base-content-muted ms-2 text-sm font-normal">({ui.labels.optional})</span>
          </Show>
        </h3>
        <Show when={step()?.description}>
          <p class="text-base-content-muted mt-1 text-sm">{step()?.description}</p>
        </Show>
        <div class="mt-4">
          <Show when={{ at: index() }} keyed>
            {({ at }) => createOnce(() => props.steps[at]?.content())}
          </Show>
        </div>
      </section>

      <div class="flex flex-wrap justify-between gap-2">
        <button type="button" class="btn" disabled={index() === 0 || props.busy} onClick={() => go(index() - 1)}>
          {props.previousText ?? ui.labels.previous}
        </button>
        <button type="button" class="btn btn-primary" disabled={props.busy} onClick={() => void next()}>
          <Show when={props.busy}>
            <span class="loading loading-spinner loading-sm" aria-hidden="true" />
          </Show>
          {index() === last() ? (props.completeText ?? ui.labels.complete) : (props.nextText ?? ui.labels.next)}
        </button>
      </div>
    </div>
  );
}
