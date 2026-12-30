import { createSignal, type Accessor } from 'solid-js';

export type ToastSeverity = 'success' | 'info' | 'warning' | 'error';
export type ToastPosition = 'top-start' | 'top-center' | 'top-end' | 'bottom-start' | 'bottom-center' | 'bottom-end';

export interface ToastAction {
  label: string;
  onClick: () => void;
  /** Default true. */
  dismissOnClick?: boolean;
}

export interface ToastOptions {
  severity: ToastSeverity;
  summary: string;
  detail?: string;
  /** Milliseconds on screen. */
  life?: number;
  /** Stays until dismissed. */
  sticky?: boolean;
  soft?: boolean;
  progressBar?: boolean;
  pauseOnHover?: boolean;
  tapToDismiss?: boolean;
  onTap?: () => void;
  actions?: readonly ToastAction[];
}

export interface Toast extends ToastOptions {
  readonly id: string;
  readonly life: number;
}

type ShortcutOptions = Omit<ToastOptions, 'severity' | 'summary' | 'detail'>;

export interface ToasterConfig {
  position?: ToastPosition;
  life?: number;
  max?: number;
  /** Texts for `networkStatus()`; functions so they follow a language switch. */
  networkLabels?: Record<'online' | 'offline', () => { summary: string; detail?: string }>;
}

export interface Toaster {
  readonly toasts: Accessor<readonly Toast[]>;
  readonly position: ToastPosition;
  /** Returns the toast's id; an identical toast already on screen is not repeated (its id is returned). */
  show(options: ToastOptions): string;
  success(summary: string, detail?: string, options?: ShortcutOptions): string;
  info(summary: string, detail?: string, options?: ShortcutOptions): string;
  warning(summary: string, detail?: string, options?: ShortcutOptions): string;
  error(summary: string, detail?: string, options?: ShortcutOptions): string;
  /** "You are offline" stays until the connection is back. */
  networkStatus(status: 'online' | 'offline'): void;
  dismiss(id: string): void;
  clear(): void;
}

const NETWORK_DEFAULTS: Required<ToasterConfig>['networkLabels'] = {
  online: () => ({ summary: 'Back online' }),
  offline: () => ({ summary: 'You are offline' }),
};

/**
 * Toast queue, independent of any component, so services can raise toasts too. Render it once with
 * `<ToastRegion toaster={toaster} />`.
 */
export function createToaster(config: ToasterConfig = {}): Toaster {
  // Toasts are raised from handlers, async callbacks and effects alike.
  const [toasts, setToasts] = createSignal<readonly Toast[]>([], { ownedWrite: true });
  // Reads lag writes until the next flush: dedupe and dismiss work on the committed-to list, not on the signal.
  let list: readonly Toast[] = [];
  const commit = (next: readonly Toast[]) => {
    list = next;
    setToasts(() => next);
  };

  let sequence = 0;
  let offlineId: string | undefined;
  const max = config.max ?? 5;

  const show = (options: ToastOptions): string => {
    const twin = list.find((t) => t.severity === options.severity && t.summary === options.summary && t.detail === options.detail);
    if (twin) return twin.id;
    const id = `toast-${++sequence}`;
    const life = options.life ?? config.life ?? (options.severity === 'error' ? 8000 : 5000);
    commit([...list, { pauseOnHover: true, tapToDismiss: true, ...options, id, life }].slice(-max));
    return id;
  };
  const dismiss = (id: string) => commit(list.filter((t) => t.id !== id));
  const shortcut = (severity: ToastSeverity) => (summary: string, detail?: string, options?: ShortcutOptions) =>
    show({ ...options, severity, summary, detail });

  return {
    toasts,
    position: config.position ?? 'top-end',
    show,
    success: shortcut('success'),
    info: shortcut('info'),
    warning: shortcut('warning'),
    error: shortcut('error'),
    networkStatus(status) {
      const text = (config.networkLabels ?? NETWORK_DEFAULTS)[status]();
      if (status === 'offline') {
        offlineId = show({ ...text, severity: 'warning', sticky: true });
        return;
      }
      if (offlineId) dismiss(offlineId);
      offlineId = undefined;
      show({ ...text, severity: 'success' });
    },
    dismiss,
    clear: () => commit([]),
  };
}
