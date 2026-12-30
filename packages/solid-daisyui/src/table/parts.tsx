import { Columns3, Funnel, Search, X } from '../icons.js';
import { Dynamic } from '@solidjs/web';
import { createMemo, createSignal, createUniqueId, For, Match, onCleanup, Show, Switch } from 'solid-js';

import { useUi } from '../config/UiProvider.jsx';
import { DateRangePicker } from '../date/pickers.jsx';
import { Popover } from '../overlay/Popover.jsx';
import { Select } from '../select/Select.jsx';
import { debounce } from '../utils/dom.js';
import { isFilterActive } from './engine.js';
import type { Column, FilterDef, FilterValue, NumberRange, RowAction } from './types.js';

const anchorName = (uid: string) => `--${uid}`.replace(/[^\w-]/g, '-');

export function SearchBox(props: { value: string; placeholder?: string; wait: number; onSearch: (term: string) => void }) {
  const ui = useUi();
  // A local draft: the committed term arrives debounced, and may be held by the request it starts.
  const [draft, setDraft] = createSignal(() => props.value);
  const commit = debounce(
    (term: string) => props.onSearch(term.trim()),
    () => props.wait,
  );
  onCleanup(() => commit.cancel());
  return (
    <label class="input input-sm w-full sm:max-w-xs">
      <Search size={16} class="text-base-content-muted" aria-hidden="true" />
      <input
        type="text"
        role="searchbox"
        class="grow"
        placeholder={props.placeholder ?? ui.labels.search}
        aria-label={props.placeholder ?? ui.labels.search}
        value={draft()}
        onInput={(event) => {
          setDraft(event.currentTarget.value);
          commit(event.currentTarget.value);
        }}
        onKeyDown={(event) => event.key === 'Enter' && commit.flush()}
      />
      <Show when={draft()}>
        <button
          type="button"
          class="btn btn-ghost btn-xs btn-circle"
          aria-label={ui.labels.clearSearch}
          onClick={() => {
            commit.cancel();
            setDraft('');
            props.onSearch('');
          }}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </Show>
    </label>
  );
}

export function ColumnMenu<T>(props: {
  columns: readonly Column<T>[];
  hidden: ReadonlySet<string>;
  onChange: (hidden: string[]) => void;
  onReset: () => void;
}) {
  const ui = useUi();
  const uid = createUniqueId();
  const [open, setOpen] = createSignal(false);
  const optional = createMemo(() => props.columns.filter((c) => !c.pinned));
  const toggle = (field: string) =>
    props.onChange(props.hidden.has(field) ? [...props.hidden].filter((f) => f !== field) : [...props.hidden, field]);
  return (
    <div style={{ 'anchor-name': anchorName(uid) }}>
      <button
        type="button"
        class="btn btn-sm"
        aria-haspopup="dialog"
        aria-expanded={open() ? 'true' : 'false'}
        onClick={() => setOpen(!open())}
      >
        <Columns3 size={16} aria-hidden="true" />
        {ui.labels.columns}
      </button>
      <Popover
        id={`${uid}-menu`}
        anchor={anchorName(uid)}
        role="dialog"
        aria-label={ui.labels.columns}
        open={open()}
        onOpenChange={setOpen}
        class="rounded-box border-base-300 bg-base-100 w-60 border p-2 shadow-lg"
      >
        <Show when={open()}>
          <ul class="max-h-72 overflow-y-auto">
            <For each={optional()} keyed={(c) => c.field}>
              {(column) => (
                <li>
                  <label class="rounded-field hover:bg-base-200 flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm">
                    <input
                      type="checkbox"
                      class="checkbox checkbox-sm"
                      checked={!props.hidden.has(column().field)}
                      onChange={() => toggle(column().field)}
                    />
                    {column().header}
                  </label>
                </li>
              )}
            </For>
          </ul>
          <div class="border-base-300 mt-2 flex justify-between border-t pt-2">
            <button type="button" class="btn btn-ghost btn-xs" onClick={() => props.onChange([])}>
              {ui.labels.showAllColumns}
            </button>
            <button type="button" class="btn btn-ghost btn-xs" onClick={() => props.onChange(optional().map((c) => c.field))}>
              {ui.labels.hideAllColumns}
            </button>
            <button type="button" class="btn btn-ghost btn-xs" onClick={() => props.onReset()}>
              {ui.labels.resetColumns}
            </button>
          </div>
        </Show>
      </Popover>
    </div>
  );
}

const as = <K extends FilterDef['type']>(def: FilterDef, type: K) =>
  def.type === type ? (def as Extract<FilterDef, { type: K }>) : undefined;

export function FilterButton(props: {
  header: string;
  filter: FilterDef;
  value: FilterValue | undefined;
  onChange: (value: FilterValue | undefined) => void;
}) {
  const ui = useUi();
  const uid = createUniqueId();
  const [open, setOpen] = createSignal(false);
  const active = () => isFilterActive(props.value);
  const range = (): NumberRange =>
    props.value && typeof props.value === 'object' && 'min' in props.value ? props.value : { min: null, max: null };
  const dates = () => (props.value && typeof props.value === 'object' && 'start' in props.value ? props.value : { start: null, end: null });
  const text = () => (typeof props.value === 'string' ? props.value : '');
  const toNumber = (raw: string) => (raw.trim() === '' || Number.isNaN(Number(raw)) ? null : Number(raw));

  return (
    <span style={{ 'anchor-name': anchorName(uid) }}>
      <button
        type="button"
        class={['btn btn-ghost btn-xs btn-square', { 'text-primary': active() }]}
        aria-label={ui.labels.filterColumn(props.header)}
        aria-haspopup="dialog"
        aria-expanded={open() ? 'true' : 'false'}
        onClick={() => setOpen(!open())}
      >
        <Funnel size={14} fill={active() ? 'currentColor' : 'none'} aria-hidden="true" />
      </button>
      <Popover
        id={`${uid}-filter`}
        anchor={anchorName(uid)}
        role="dialog"
        aria-label={ui.labels.filterColumn(props.header)}
        open={open()}
        onOpenChange={setOpen}
        class="rounded-box border-base-300 bg-base-100 w-64 border p-3 font-normal shadow-lg"
      >
        <Show when={open()}>
          <Switch>
            <Match when={as(props.filter, 'text')}>
              {(def) => (
                <input
                  type="text"
                  class="input input-sm w-full"
                  aria-label={ui.labels.filterColumn(props.header)}
                  placeholder={def().placeholder ?? ui.labels.search}
                  value={text()}
                  onInput={(event) => props.onChange(event.currentTarget.value || undefined)}
                />
              )}
            </Match>
            <Match when={as(props.filter, 'select')}>
              {(def) => (
                <Select
                  size="sm"
                  clearable
                  options={def().options}
                  aria-label={ui.labels.filterColumn(props.header)}
                  placeholder={props.header}
                  value={text() || null}
                  onChange={(value) => props.onChange(value ?? undefined)}
                />
              )}
            </Match>
            <Match when={as(props.filter, 'numberRange')}>
              <div class="flex items-center gap-2">
                <input
                  type="number"
                  class="input input-sm w-full"
                  aria-label={ui.labels.filterMin}
                  placeholder={ui.labels.filterMin}
                  value={range().min ?? ''}
                  onChange={(event) => props.onChange({ ...range(), min: toNumber(event.currentTarget.value) })}
                />
                <input
                  type="number"
                  class="input input-sm w-full"
                  aria-label={ui.labels.filterMax}
                  placeholder={ui.labels.filterMax}
                  value={range().max ?? ''}
                  onChange={(event) => props.onChange({ ...range(), max: toNumber(event.currentTarget.value) })}
                />
              </div>
            </Match>
            <Match when={as(props.filter, 'dateRange')}>
              <DateRangePicker aria-label={props.header} value={dates()} onChange={(value) => props.onChange(value)} />
            </Match>
          </Switch>
          <div class="mt-3 flex justify-end">
            <button
              type="button"
              class="btn btn-ghost btn-xs"
              disabled={!active()}
              onClick={() => {
                props.onChange(undefined);
                setOpen(false);
              }}
            >
              {ui.labels.clear}
            </button>
          </div>
        </Show>
      </Popover>
    </span>
  );
}

/** Icon buttons of a row, shared by the table and the cards. */
export function RowActions<T>(props: { row: T; actions: readonly RowAction<T>[] }) {
  const visible = createMemo(() => props.actions.filter((action) => !action.hidden?.(props.row)));
  const tooltip = (action: RowAction<T>) =>
    (typeof action.tooltip === 'function' ? action.tooltip(props.row) : action.tooltip) || action.label;
  return (
    <div class="flex shrink-0 items-center justify-end">
      <For each={visible()} keyed={(action) => action.label}>
        {(action) => (
          <button
            type="button"
            class={['btn btn-ghost btn-sm', action().class, { 'btn-square': !!action().icon }]}
            aria-label={action().label}
            title={tooltip(action())}
            disabled={action().disabled?.(props.row) ?? false}
            onClick={() => action().onSelect(props.row)}
          >
            <Show when={action().icon} fallback={action().label}>
              {(icon) => <Dynamic component={icon()} size={16} aria-hidden="true" />}
            </Show>
          </button>
        )}
      </For>
    </div>
  );
}
