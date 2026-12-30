import { CircleCheck, CircleX, Info, TriangleAlert, X } from '../icons.js';
import { Dynamic } from '@solidjs/web';
import { createEffect, createSignal, For, onSettled, Show } from 'solid-js';

import { useUi } from '../config/UiProvider.jsx';
import type { Toast, Toaster, ToastPosition, ToastSeverity } from './toaster.js';

const ICONS = { success: CircleCheck, info: Info, warning: TriangleAlert, error: CircleX } as const;

// Literal class names: Tailwind only generates what it can read in the source.
const TONES: Record<ToastSeverity, string> = {
  success: 'alert-success',
  info: 'alert-info',
  warning: 'alert-warning',
  error: 'alert-error',
};
const POSITIONS: Record<ToastPosition, string> = {
  'top-start': 'toast-top toast-start',
  'top-center': 'toast-top toast-center',
  'top-end': 'toast-top toast-end',
  'bottom-start': 'toast-bottom toast-start',
  'bottom-center': 'toast-bottom toast-center',
  'bottom-end': 'toast-bottom toast-end',
};

/** Renders a {@link Toaster}. Mount it once, near the root of the app. */
export function ToastRegion(props: { toaster: Toaster }) {
  const ui = useUi();
  let region!: HTMLElement;
  let shown = 0;
  createEffect(
    () => props.toaster.toasts().length,
    (count) => {
      // A modal dialog lives in the browser's top layer, above any z-index. Entering it again puts the new toast over the
      // dialog's backdrop; not done otherwise, because it restarts the animations of the toasts already there.
      if (count > shown && (!shown || document.querySelector('dialog[open]'))) {
        region.hidePopover();
        region.showPopover();
      } else if (!count) region.hidePopover();
      shown = count;
    },
  );
  return (
    <section
      ref={region}
      popover="manual"
      class={[
        'toast hk-toast-region m-0 max-w-[calc(100vw-1rem)] overflow-visible border-0 bg-transparent p-0 text-inherit',
        POSITIONS[props.toaster.position],
      ]}
      style={{ display: props.toaster.toasts().length ? 'flex' : 'none' }}
      aria-label={ui.labels.notifications}
    >
      <For each={props.toaster.toasts()}>{(toast) => <ToastItem toast={toast} onDismiss={() => props.toaster.dismiss(toast.id)} />}</For>
    </section>
  );
}

function ToastItem(props: { toast: Toast; onDismiss: () => void }) {
  const ui = useUi();
  const [paused, setPaused] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let startedAt = 0;
  let remaining = 0;

  const start = () => {
    if (props.toast.sticky) return;
    startedAt = Date.now();
    timer = setTimeout(() => props.onDismiss(), remaining);
  };
  const pause = () => {
    if (!props.toast.pauseOnHover || props.toast.sticky || paused()) return;
    clearTimeout(timer);
    remaining = Math.max(0, remaining - (Date.now() - startedAt));
    setPaused(true);
  };
  const resume = () => {
    if (!paused()) return;
    setPaused(false);
    start();
  };

  onSettled(() => {
    remaining = props.toast.life;
    start();
    return () => clearTimeout(timer);
  });

  const onTap = () => {
    props.toast.onTap?.();
    if (props.toast.tapToDismiss) props.onDismiss();
  };

  return (
    // Errors interrupt, everything else waits its turn. The click is a shortcut for the close button beside it.
    <div
      role={props.toast.severity === 'error' ? 'alert' : 'status'}
      class={[
        'alert hk-toast relative w-96 max-w-full items-start overflow-hidden text-start shadow-lg',
        TONES[props.toast.severity],
        { 'alert-soft': props.toast.soft, 'cursor-pointer': props.toast.tapToDismiss || !!props.toast.onTap },
      ]}
      onMouseEnter={pause}
      onMouseLeave={resume}
      onFocusIn={pause}
      onFocusOut={resume}
      onClick={onTap}
    >
      <Dynamic component={ICONS[props.toast.severity]} size={20} class="mt-0.5 shrink-0" aria-hidden="true" />
      <div class="min-w-0 flex-1">
        <p class="font-semibold break-words">{props.toast.summary}</p>
        <Show when={props.toast.detail}>
          <p class="text-sm break-words whitespace-normal">{props.toast.detail}</p>
        </Show>
        <Show when={props.toast.actions?.length}>
          <div class="mt-2 flex flex-wrap gap-2">
            <For each={props.toast.actions}>
              {(action) => (
                <button
                  type="button"
                  class="btn btn-xs"
                  onClick={(event) => {
                    event.stopPropagation();
                    action.onClick();
                    if (action.dismissOnClick !== false) props.onDismiss();
                  }}
                >
                  {action.label}
                </button>
              )}
            </For>
          </div>
        </Show>
      </div>
      <button
        type="button"
        class="btn btn-ghost btn-xs btn-circle shrink-0"
        aria-label={ui.labels.dismissToast}
        onClick={(event) => {
          event.stopPropagation();
          props.onDismiss();
        }}
      >
        <X size={14} aria-hidden="true" />
      </button>
      <Show when={props.toast.progressBar && !props.toast.sticky}>
        <span
          class="hk-toast-progress absolute inset-x-0 bottom-0 h-1 bg-current opacity-40"
          style={{ 'animation-duration': `${props.toast.life}ms`, 'animation-play-state': paused() ? 'paused' : 'running' }}
          aria-hidden="true"
        />
      </Show>
    </div>
  );
}
