import type { Component } from 'solid-js';
import { createSignal, type Accessor } from 'solid-js';

/** What a component opened with {@link Dialogs.open} receives. */
export interface DialogProps<Data = undefined, Result = unknown> {
  readonly data: Data;
  /** Closes the dialog and resolves `open()` with `result` (undefined = dismissed). */
  close(result?: Result): void;
}

export interface DialogOptions<Data> {
  data?: Data;
  /** Escape and the backdrop do nothing; only the content closes it. */
  disableClose?: boolean;
  /** CSS width of the panel; by default the content decides. */
  width?: string;
  /** No enter animation. */
  raw?: boolean;
}

export interface DialogEntry {
  readonly id: string;
  readonly component: Component<DialogProps<unknown, unknown>>;
  readonly options: DialogOptions<unknown>;
  close(result?: unknown): void;
}

export interface Dialogs {
  readonly entries: Accessor<readonly DialogEntry[]>;
  /**
   * Opens `component` in a modal dialog and resolves with what it passed to `close()` — undefined when it was
   * dismissed (Escape, backdrop, navigation).
   *
   * ```ts
   * const user = await dialogs.open(InviteDialog, { data: { email }, disableClose: true });
   * ```
   */
  open<Data, Result>(component: Component<DialogProps<Data, Result>>, options?: DialogOptions<Data>): Promise<Result | undefined>;
  closeAll(): void;
}

/** Imperative dialogs. Render them once with `<DialogHost dialogs={dialogs} />`. */
export function createDialogs(): Dialogs {
  const [entries, setEntries] = createSignal<readonly DialogEntry[]>([], { ownedWrite: true });
  let list: readonly DialogEntry[] = [];
  let sequence = 0;
  const commit = (next: readonly DialogEntry[]) => {
    list = next;
    setEntries(() => next);
  };

  return {
    entries,
    open<Data, Result>(component: Component<DialogProps<Data, Result>>, options: DialogOptions<Data> = {}) {
      return new Promise<Result | undefined>((resolve) => {
        const entry: DialogEntry = {
          id: `hk-dialog-${++sequence}`,
          component: component as Component<DialogProps<unknown, unknown>>,
          options,
          close(result) {
            if (!list.includes(entry)) return;
            commit(list.filter((e) => e !== entry));
            resolve(result as Result | undefined);
          },
        };
        commit([...list, entry]);
      });
    },
    closeAll: () => list.forEach((entry) => entry.close()),
  };
}
