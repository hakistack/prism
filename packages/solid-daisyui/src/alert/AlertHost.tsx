import { CircleAlert, CircleCheck, CircleHelp, CircleX, Info } from '../icons.js';
import { Dynamic, type JSX } from '@solidjs/web';
import { createMemo, createSignal, createUniqueId, onSettled, Show } from 'solid-js';

import { useUi } from '../config/UiProvider.jsx';
import { createOnce } from '../utils/dom.js';
import type { AlertDismissReason, AlertIcon, AlertOptions, Alerts, AlertStyle, AlertView } from './alerts.js';

const ICONS: Record<AlertIcon, typeof Info> = {
  success: CircleCheck,
  error: CircleX,
  warning: CircleAlert,
  info: Info,
  question: CircleHelp,
};
const ICON_TONES: Record<AlertIcon, string> = {
  success: 'text-success',
  error: 'text-error',
  warning: 'text-warning',
  info: 'text-info',
  question: 'text-secondary',
};
const BUTTONS: Record<AlertStyle, string> = {
  primary: 'btn-primary',
  success: 'btn-success',
  error: 'btn-error',
  warning: 'btn-warning',
};

/** Renders {@link Alerts}. Mount it once, after `<DialogHost>`: an alert raised from a dialog opens above it. */
export function AlertHost(props: { alerts: Alerts }) {
  // Keyed by id: a new alert remounts (fresh focus and timer), `updateLoading` only updates the text.
  const id = createMemo(() => props.alerts.current()?.id ?? null);
  return (
    <Show when={id()} keyed>
      {(_) => <AlertDialog view={props.alerts.current} />}
    </Show>
  );
}

function AlertDialog(props: { view: () => AlertView | null }) {
  const ui = useUi();
  const uid = createUniqueId();
  let dialog!: HTMLDialogElement;
  let confirmButton: HTMLButtonElement | undefined;
  let cancelButton: HTMLButtonElement | undefined;

  /** Every kind reduced to one shape; kit defaults are resolved here so they follow the language. */
  const options = createMemo<AlertOptions & { loading?: boolean }>((prev) => {
    const view = props.view();
    if (!view) return prev ?? { title: '' };
    if (view.kind === 'loading') return { title: view.options.title ?? ui.labels.loadingTitle, text: view.options.text, loading: true };
    if (view.kind === 'alert') return view.options;
    const o = view.options;
    return {
      title: o.title ?? ui.labels.deleteTitle,
      text: o.text ?? ui.labels.deleteText(o.itemName ?? ''),
      icon: 'warning',
      showCancel: true,
      focusCancel: true,
      confirmStyle: 'error',
      confirmText: o.confirmText ?? ui.labels.delete,
      cancelText: o.cancelText,
    };
  });

  const settle = (confirmed: boolean, dismissReason?: AlertDismissReason) => {
    const view = props.view();
    if (view && view.kind !== 'loading') view.settle({ isConfirmed: confirmed, isDismissed: !confirmed, dismissReason });
  };
  const dismiss = (reason: 'esc' | 'backdrop') => {
    if (!options().loading && options().allowOutsideClick !== false) settle(false, reason);
  };

  const [seconds, setSeconds] = createSignal(0);

  onSettled(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    (options().focusCancel ? cancelButton : confirmButton)?.focus();

    let interval: ReturnType<typeof setInterval> | undefined;
    const life = options().timer;
    if (life) {
      const deadline = Date.now() + life;
      const tick = () => {
        const left = deadline - Date.now();
        setSeconds(Math.max(0, Math.ceil(left / 1000)));
        if (left <= 0) settle(false, 'timer');
      };
      tick();
      interval = setInterval(tick, 200);
    }
    return () => {
      clearInterval(interval);
      if (dialog.open) dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  });

  return (
    <dialog
      ref={dialog}
      class="modal hk-alert"
      role="alertdialog"
      aria-labelledby={`${uid}-title`}
      aria-describedby={`${uid}-body`}
      aria-busy={options().loading ? 'true' : undefined}
      onCancel={(event) => {
        event.preventDefault();
        dismiss('esc');
      }}
      onMouseDown={(event) => {
        if (event.target === dialog) dismiss('backdrop');
      }}
    >
      <div class="modal-box relative flex max-w-md flex-col items-center gap-3 text-center">
        <Show when={options().loading}>
          <span class="loading loading-spinner loading-lg text-primary" aria-hidden="true" />
        </Show>
        <Show when={options().icon}>
          {(icon) => <Dynamic component={ICONS[icon()]} size={56} stroke-width={1.5} class={ICON_TONES[icon()]} aria-hidden="true" />}
        </Show>
        <h2 id={`${uid}-title`} class="text-xl font-semibold">
          {options().title}
        </h2>
        <div id={`${uid}-body`} class="w-full text-sm break-words">
          <Show when={options().content} fallback={options().text}>
            {(content) => createOnce(() => content()({ seconds }) as JSX.Element)}
          </Show>
        </div>
        <Show when={!options().loading}>
          <div class="mt-3 flex flex-wrap justify-center gap-2">
            <Show when={options().showCancel}>
              <button ref={cancelButton} type="button" class="btn" onClick={() => settle(false, 'cancel')}>
                {options().cancelText ?? ui.labels.cancel}
              </button>
            </Show>
            <button
              ref={confirmButton}
              type="button"
              class={['btn', BUTTONS[options().confirmStyle ?? 'primary']]}
              onClick={() => settle(true)}
            >
              {options().confirmText ?? (options().showCancel ? ui.labels.confirm : ui.labels.ok)}
            </button>
          </div>
        </Show>
        <Show when={options().timer && options().timerProgressBar}>
          <span
            class="hk-toast-progress bg-primary absolute inset-x-0 bottom-0 h-1"
            style={{ 'animation-duration': `${options().timer}ms` }}
            aria-hidden="true"
          />
        </Show>
      </div>
    </dialog>
  );
}
