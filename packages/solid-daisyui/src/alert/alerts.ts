import { createSignal, type Accessor } from 'solid-js';

export type AlertIcon = 'success' | 'error' | 'warning' | 'info' | 'question';
export type AlertStyle = 'primary' | 'success' | 'error' | 'warning';
export type AlertDismissReason = 'cancel' | 'backdrop' | 'close' | 'esc' | 'timer';

export interface AlertResult {
  readonly isConfirmed: boolean;
  readonly isDismissed: boolean;
  readonly dismissReason?: AlertDismissReason;
}

export interface AlertOptions {
  title: string;
  /** Plain text. For markup use `content`: the kit never injects HTML strings. */
  text?: string;
  /** Rich body, rendered as JSX. `seconds` counts down when `timer` is set. */
  content?: (context: { seconds: Accessor<number> }) => unknown;
  icon?: AlertIcon;
  confirmText?: string;
  cancelText?: string;
  showCancel?: boolean;
  /** Focus the safe answer first (destructive confirmations). */
  focusCancel?: boolean;
  confirmStyle?: AlertStyle;
  /** Default true. */
  allowOutsideClick?: boolean;
  /** Dismisses itself after this many milliseconds. */
  timer?: number;
  timerProgressBar?: boolean;
}

export type ConfirmOptions = Pick<
  AlertOptions,
  'title' | 'text' | 'content' | 'confirmText' | 'cancelText' | 'icon' | 'focusCancel' | 'confirmStyle'
>;

export interface DeleteConfirmOptions {
  itemName?: string;
  title?: string;
  text?: string;
  confirmText?: string;
  cancelText?: string;
}

export interface LoadingOptions {
  title?: string;
  text?: string;
}

export type AlertView =
  | { readonly kind: 'alert'; readonly id: number; readonly options: AlertOptions; settle(result: AlertResult): void }
  | { readonly kind: 'delete'; readonly id: number; readonly options: DeleteConfirmOptions; settle(result: AlertResult): void }
  | { readonly kind: 'loading'; readonly id: number; readonly options: LoadingOptions };

export interface Alerts {
  readonly current: Accessor<AlertView | null>;
  show(options: AlertOptions): Promise<AlertResult>;
  success(title: string, text?: string): Promise<AlertResult>;
  error(title: string, text?: string): Promise<AlertResult>;
  info(title: string, text?: string): Promise<AlertResult>;
  warning(title: string, text?: string): Promise<AlertResult>;
  /** OK / Cancel. */
  confirm(options: ConfirmOptions): Promise<AlertResult>;
  /** Yes / No. */
  question(title: string, text?: string): Promise<AlertResult>;
  /** Destructive confirmation: red button, focus on Cancel. */
  confirmDelete(options?: DeleteConfirmOptions): Promise<AlertResult>;
  /** Blocks the page until {@link hideLoading}. */
  showLoading(options?: LoadingOptions): void;
  updateLoading(text: string): void;
  hideLoading(): void;
}

const DISMISSED: AlertResult = { isConfirmed: false, isDismissed: true, dismissReason: 'close' };

/** Imperative alerts and confirmations, one at a time. Render them once with `<AlertHost alerts={alerts} />`. */
export function createAlerts(): Alerts {
  const [current, setCurrent] = createSignal<AlertView | null>(null, { ownedWrite: true });
  let active: AlertView | null = null;
  let sequence = 0;
  const commit = (next: AlertView | null) => {
    // A new alert replaces the one on screen; its caller must not wait forever.
    if (active && active.kind !== 'loading' && next && next.id !== active.id) active.settle(DISMISSED);
    active = next;
    setCurrent(() => next);
  };

  function open(kind: 'alert', options: AlertOptions): Promise<AlertResult>;
  function open(kind: 'delete', options: DeleteConfirmOptions): Promise<AlertResult>;
  function open(kind: 'alert' | 'delete', options: AlertOptions | DeleteConfirmOptions): Promise<AlertResult> {
    return new Promise((resolve) => {
      const id = ++sequence;
      const settle = (result: AlertResult) => {
        resolve(result);
        if (active?.id === id) commit(null);
      };
      commit({ kind, id, options, settle } as AlertView);
    });
  }

  const message = (icon: AlertIcon) => (title: string, text?: string) => open('alert', { title, text, icon });

  return {
    current,
    show: (options) => open('alert', options),
    success: message('success'),
    error: message('error'),
    info: message('info'),
    warning: message('warning'),
    confirm: (options) => open('alert', { icon: 'question', ...options, showCancel: true }),
    question: (title, text) => open('alert', { title, text, icon: 'question', showCancel: true }),
    confirmDelete: (options = {}) => open('delete', options),
    showLoading: (options = {}) => commit({ kind: 'loading', id: ++sequence, options }),
    updateLoading(text) {
      if (active?.kind === 'loading') commit({ ...active, options: { ...active.options, text } });
    },
    hideLoading() {
      if (active?.kind === 'loading') commit(null);
    },
  };
}
