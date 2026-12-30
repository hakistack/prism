import { Check, ChevronDown, X } from '../icons.js';
import { createMemo, createSignal, createUniqueId, flush, For, onCleanup, Show } from 'solid-js';

import { useUi } from '../config/UiProvider.jsx';
import { Popover } from '../overlay/Popover.jsx';
import { debounce, focusSoon } from '../utils/dom.js';
import { filterOptions, toRows, type SelectOption, type SelectRow, type SelectSize } from './options.js';

interface BaseProps<V> {
  options: readonly SelectOption<V>[];
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  size?: SelectSize;
  class?: string;
  /** Show a clear button while something is selected. */
  clearable?: boolean;
  /** Search box above the options. */
  searchable?: boolean;
  searchPlaceholder?: string;
  /**
   * Server-side search: called (debounced) with the query, and `options` is taken as the answer instead of being
   * filtered here.
   */
  onSearch?: (query: string) => void;
  /** Options are being fetched. */
  loading?: boolean;
  emptyText?: string;
  onBlur?: () => void;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
}

export interface SelectProps<V = string> extends BaseProps<V> {
  value: V | null | undefined;
  onChange: (value: V | null) => void;
}

export interface MultiSelectProps<V = string> extends BaseProps<V> {
  value: readonly V[];
  onChange: (value: V[]) => void;
  /** Selected options as removable chips instead of a comma-separated text. */
  chips?: boolean;
  selectAll?: boolean;
  max?: number;
}

const SIZES: Record<SelectSize, string> = { xs: 'select-xs', sm: 'select-sm', md: 'select-md', lg: 'select-lg' };
const ROW_HEIGHT = 40;
const OVERSCAN = 6;
/** Above this many options only the visible rows are rendered. */
const VIRTUAL_FROM = 200;

/** Single choice from a list. */
export function Select<V = string>(props: SelectProps<V>) {
  const selected = createMemo(() => (props.value === null || props.value === undefined ? [] : [props.value]));
  return (
    <SelectCore<V>
      field={props}
      selected={selected()}
      onToggle={(value, close) => {
        close();
        if (value !== props.value) props.onChange(value);
      }}
      onClear={() => props.onChange(null)}
    />
  );
}

/** Several choices from a list. */
export function MultiSelect<V = string>(props: MultiSelectProps<V>) {
  const full = () => props.max !== undefined && props.value.length >= props.max;
  return (
    <SelectCore<V>
      multiple
      field={props}
      selected={props.value}
      chips={props.chips}
      full={full()}
      onToggle={(value) => {
        if (props.value.includes(value)) props.onChange(props.value.filter((v) => v !== value));
        else if (!full()) props.onChange([...props.value, value]);
      }}
      onClear={() => props.onChange([])}
      onSelectAll={props.selectAll ? (values) => props.onChange(props.max === undefined ? values : values.slice(0, props.max)) : undefined}
    />
  );
}

interface CoreProps<V> {
  field: BaseProps<V>;
  selected: readonly V[];
  multiple?: boolean;
  chips?: boolean;
  /** No more options can be added. */
  full?: boolean;
  onToggle: (value: V, close: () => void) => void;
  onClear: () => void;
  onSelectAll?: (values: V[]) => void;
}

/**
 * WAI-ARIA combobox (select-only, or with a search box in the panel) over a listbox in the top layer. Focus stays on
 * the trigger or the search box; `aria-activedescendant` points at the highlighted option.
 */
function SelectCore<V>(props: CoreProps<V>) {
  const ui = useUi();
  const uid = createUniqueId();
  const listId = `${uid}-list`;
  const anchor = `--${uid}`.replace(/[^\w-]/g, '-');
  const optionId = (index: number) => `${uid}-option-${index}`;

  let trigger!: HTMLButtonElement;
  let searchBox: HTMLInputElement | undefined;
  let scroller: HTMLDivElement | undefined;

  const [open, setOpen] = createSignal(false);
  const [query, setQuery] = createSignal('');
  const [active, setActive] = createSignal(0);
  const [scrollTop, setScrollTop] = createSignal(0);

  const matches = createMemo(() => (props.field.onSearch ? props.field.options : filterOptions(props.field.options, query())));
  const rows = createMemo(() => toRows(matches()));
  const options = createMemo(() => rows().flatMap((row) => (row.kind === 'option' ? [row.option] : [])));
  const virtual = () => rows().length > VIRTUAL_FROM;

  // Labels survive a server-side search whose answer no longer contains the selected option.
  const known = new Map<V, string>();
  const chosen = createMemo(() => {
    for (const option of props.field.options) known.set(option.value, option.label);
    return props.selected.map((value) => ({ value, label: known.get(value) ?? String(value) }));
  });
  const isSelected = (value: V) => props.selected.includes(value);
  const isDisabled = (option: SelectOption<V>) => !!option.disabled || (!!props.full && !isSelected(option.value));

  const search = debounce((term: string) => props.field.onSearch?.(term), 300);
  onCleanup(() => search.cancel());

  const show = () => {
    if (open() || props.field.disabled) return;
    const current = options().findIndex((o) => isSelected(o.value));
    setActive(Math.max(0, current));
    setOpen(true);
    flush();
    if (props.field.searchable) focusSoon(() => searchBox);
    scrollToActive();
  };
  const close = (refocus = true) => {
    if (!open()) return;
    setOpen(false);
    search.cancel();
    if (query()) {
      setQuery('');
      props.field.onSearch?.('');
    }
    if (refocus) trigger.focus();
    props.field.onBlur?.();
  };

  const scrollToActive = () => {
    requestAnimationFrame(() => {
      if (!scroller) return;
      if (virtual()) {
        const top = rows().findIndex((row) => row.kind === 'option' && row.index === active()) * ROW_HEIGHT;
        if (top < scroller.scrollTop) scroller.scrollTop = top;
        else if (top + ROW_HEIGHT > scroller.scrollTop + scroller.clientHeight)
          scroller.scrollTop = top + ROW_HEIGHT - scroller.clientHeight;
      } else document.getElementById(optionId(active()))?.scrollIntoView({ block: 'nearest' });
    });
  };
  const move = (to: number) => {
    const count = options().length;
    if (!count) return;
    setActive(Math.min(Math.max(to, 0), count - 1));
    scrollToActive();
  };
  const toggle = (option: SelectOption<V> | undefined) => {
    if (option && !isDisabled(option)) props.onToggle(option.value, close);
  };

  let typed = '';
  const resetTyped = debounce(() => (typed = ''), 600);
  onCleanup(() => resetTyped.cancel());
  const typeahead = (char: string) => {
    typed += char;
    resetTyped();
    const hit = filterOptions(options(), typed).find((o) => o.label.toLowerCase().startsWith(typed.toLowerCase()));
    if (hit) move(options().indexOf(hit));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const inSearch = event.currentTarget === searchBox;
    if (!open()) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        show();
      }
      return;
    }
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        return move(active() + 1);
      case 'ArrowUp':
        event.preventDefault();
        return move(active() - 1);
      case 'PageDown':
        event.preventDefault();
        return move(active() + 8);
      case 'PageUp':
        event.preventDefault();
        return move(active() - 8);
      case 'Home':
      case 'End':
        if (inSearch) return;
        event.preventDefault();
        return move(event.key === 'Home' ? 0 : options().length - 1);
      case 'Enter':
        event.preventDefault();
        return toggle(options()[active()]);
      case ' ':
        if (inSearch) return;
        event.preventDefault();
        return toggle(options()[active()]);
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        return close();
      case 'Tab':
        return close(false);
      default:
        if (!inSearch && event.key.length === 1 && !event.ctrlKey && !event.metaKey) typeahead(event.key);
    }
  };

  const window = createMemo(() => {
    if (!virtual()) return { rows: rows(), before: 0, after: 0 };
    const start = Math.max(0, Math.floor(scrollTop() / ROW_HEIGHT) - OVERSCAN);
    const end = Math.min(rows().length, start + 8 + OVERSCAN * 2);
    return { rows: rows().slice(start, end), before: start * ROW_HEIGHT, after: (rows().length - end) * ROW_HEIGHT };
  });

  const triggerAria = () => ({
    'aria-label': props.field['aria-label'],
    'aria-labelledby': props.field['aria-labelledby'],
    'aria-describedby': props.field['aria-describedby'],
  });

  return (
    <div class={['hk-select relative w-full', props.field.class]} style={{ 'anchor-name': anchor }}>
      <button
        ref={trigger}
        type="button"
        id={props.field.id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open() ? 'true' : 'false'}
        aria-controls={listId}
        aria-activedescendant={open() && !props.field.searchable && options().length ? optionId(active()) : undefined}
        aria-required={props.field.required ? 'true' : undefined}
        aria-invalid={props.field.invalid ? 'true' : undefined}
        {...triggerAria()}
        disabled={props.field.disabled}
        class={[
          'select hk-select-trigger h-auto min-h-(--size) w-full items-center gap-1 text-start',
          SIZES[props.field.size ?? 'md'],
          { 'select-error': props.field.invalid, 'pe-14': props.field.clearable && chosen().length > 0 },
        ]}
        onClick={() => (open() ? close() : show())}
        onKeyDown={onKeyDown}
      >
        <Show when={chosen().length} fallback={<span class="text-base-content-muted truncate">{props.field.placeholder ?? '\u00a0'}</span>}>
          <Show
            when={props.chips}
            fallback={
              <span class="truncate">
                {chosen()
                  .map((c) => c.label)
                  .join(', ')}
              </span>
            }
          >
            <span class="flex min-w-0 flex-wrap gap-1 py-1">
              <For each={chosen()} keyed={(c) => c.value}>
                {(chip) => <span class="badge badge-soft badge-sm max-w-full truncate">{chip().label}</span>}
              </For>
            </span>
          </Show>
        </Show>
        <ChevronDown size={14} class="hk-select-caret ms-auto shrink-0 opacity-60" aria-hidden="true" />
      </button>

      <Show when={props.field.clearable && chosen().length > 0 && !props.field.disabled}>
        <button
          type="button"
          class="btn btn-ghost btn-xs btn-circle absolute inset-e-8 top-1/2 -translate-y-1/2"
          aria-label={ui.labels.clear}
          onClick={() => {
            props.onClear();
            trigger.focus();
          }}
        >
          <X size={12} aria-hidden="true" />
        </button>
      </Show>

      <Popover
        id={`${uid}-panel`}
        anchor={anchor}
        open={open()}
        onOpenChange={(next) => !next && close(false)}
        matchWidth
        class="rounded-box border-base-300 bg-base-100 border shadow-lg"
      >
        <Show when={open()}>
          <Show when={props.field.searchable}>
            <div class="border-base-300 border-b p-2">
              <input
                ref={searchBox}
                type="text"
                role="combobox"
                class="input input-sm w-full"
                autocomplete="off"
                aria-label={props.field.searchPlaceholder ?? ui.labels.search}
                aria-expanded="true"
                aria-autocomplete="list"
                aria-controls={listId}
                aria-activedescendant={options().length ? optionId(active()) : undefined}
                placeholder={props.field.searchPlaceholder ?? ui.labels.search}
                value={query()}
                onInput={(event) => {
                  const term = event.currentTarget.value;
                  setQuery(term);
                  setActive(0);
                  if (props.field.onSearch) search(term);
                }}
                onKeyDown={onKeyDown}
              />
            </div>
          </Show>

          <Show when={props.onSelectAll}>
            {(selectAll) => (
              <div class="border-base-300 flex items-center justify-between gap-2 border-b px-3 py-1.5 text-xs">
                <span>{ui.labels.selectedCount(chosen().length)}</span>
                <button
                  type="button"
                  class="btn btn-ghost btn-xs"
                  onClick={() =>
                    chosen().length
                      ? props.onClear()
                      : selectAll()(
                          options()
                            .filter((o) => !o.disabled)
                            .map((o) => o.value),
                        )
                  }
                >
                  {chosen().length ? ui.labels.deselectAll : ui.labels.selectAll}
                </button>
              </div>
            )}
          </Show>

          <div
            ref={scroller}
            class="max-h-80 overflow-y-auto overscroll-contain p-1"
            onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
          >
            <Show
              when={rows().length}
              fallback={
                <p class="text-base-content-muted flex items-center justify-center gap-2 px-3 py-4 text-sm" role="status">
                  <Show when={props.field.loading} fallback={props.field.emptyText ?? ui.labels.noOptions}>
                    <span class="loading loading-spinner loading-sm" aria-hidden="true" />
                    {ui.labels.loading}
                  </Show>
                </p>
              }
            >
              <ul
                id={listId}
                role="listbox"
                aria-label={props.field['aria-label'] ?? props.field.placeholder ?? ui.labels.search}
                aria-multiselectable={props.multiple ? 'true' : undefined}
                style={{ 'padding-top': `${window().before}px`, 'padding-bottom': `${window().after}px` }}
              >
                <For each={window().rows} keyed={rowKey}>
                  {(row) => (
                    <Show
                      when={asOption(row())}
                      fallback={
                        <li role="presentation" class="text-base-content-muted flex h-10 items-end px-3 pb-1 text-xs font-semibold">
                          {asGroup(row())}
                        </li>
                      }
                    >
                      {(item) => (
                        // Keyboard interaction lives on the combobox (aria-activedescendant), per the ARIA pattern.
                        <li
                          id={optionId(item().index)}
                          role="option"
                          aria-selected={isSelected(item().option.value) ? 'true' : 'false'}
                          aria-disabled={isDisabled(item().option) ? 'true' : undefined}
                          class={[
                            'rounded-field flex min-h-10 cursor-pointer items-center gap-2 px-3 py-1 text-sm',
                            {
                              'h-10': virtual(),
                              'bg-base-200': item().index === active(),
                              'cursor-not-allowed opacity-50': isDisabled(item().option),
                            },
                          ]}
                          onMouseMove={() => item().index !== active() && setActive(item().index)}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => toggle(item().option)}
                        >
                          <span class="min-w-0 flex-1">
                            <span class="block truncate">{item().option.label}</span>
                            <Show when={item().option.description}>
                              <span class="text-base-content-muted block truncate text-xs">{item().option.description}</span>
                            </Show>
                          </span>
                          <Show when={isSelected(item().option.value)}>
                            <Check size={16} class="text-primary shrink-0" aria-hidden="true" />
                          </Show>
                        </li>
                      )}
                    </Show>
                  )}
                </For>
              </ul>
            </Show>
          </div>
        </Show>
      </Popover>
    </div>
  );
}

const rowKey = <V,>(row: SelectRow<V>): unknown => (row.kind === 'group' ? `group:${row.label}` : row.option.value);
const asOption = <V,>(row: SelectRow<V>) => (row.kind === 'option' ? row : undefined);
const asGroup = <V,>(row: SelectRow<V>) => (row.kind === 'group' ? row.label : '');
