import { ArrowDown, ArrowUp, ChevronsUpDown, X } from '../icons.js';
import { Dynamic } from '@solidjs/web';
import { createDeferred, createMemo, createSignal, For, onSettled, Show } from 'solid-js';

import { useUi } from '../config/UiProvider.jsx';
import { cellText, filterRows, isFilterActive, searchRows, sortRows } from './engine.js';
import { CursorPager, Pager } from './Pager.jsx';
import { ColumnMenu, FilterButton, RowActions, SearchBox } from './parts.jsx';
import type {
  BulkAction,
  ClientPagination,
  Column,
  CursorPagination,
  FilterState,
  FilterValue,
  OffsetPagination,
  Pagination,
  RowAction,
  SearchOptions,
  SortState,
} from './types.js';

export interface DataTableProps<T> {
  rows: readonly T[];
  columns: readonly Column<T>[];
  /** Identity of a row: keeps its DOM, and its selection across pages and refreshes. */
  rowKey: (row: T) => string | number;
  /** Names the table for assistive technology. */
  'aria-label'?: string;
  actions?: readonly RowAction<T>[];
  pagination?: Pagination;
  search?: SearchOptions<T>;
  /** Header sort; with `onSortChange` the screen owns it (server sort), otherwise the rows are sorted here. */
  sort?: SortState | null;
  onSortChange?: (sort: SortState | null) => void;
  /** With `onFiltersChange` the screen applies the filters (server side), otherwise the rows are filtered here. */
  filters?: FilterState;
  onFiltersChange?: (filters: FilterState) => void;
  selectable?: boolean;
  bulkActions?: readonly BulkAction<T>[];
  onSelectionChange?: (rows: T[]) => void;
  /** Column menu; `storageKey` remembers the choice in localStorage. */
  columnMenu?: boolean | { storageKey: string };
  onRowClick?: (row: T) => void;
  rowClass?: (row: T) => string | undefined;
  /** A request is in flight: the rows stay, dimmed; an empty table shows a spinner. */
  loading?: boolean;
  emptyText?: string;
  /**
   * How it renders below 640px of its own width: `cards` (default) draws one card per row — first column as title,
   * the rest as label / value pairs — from the same columns; `scroll` keeps the table in a scroll box.
   */
  narrow?: 'cards' | 'scroll';
  size?: 'xs' | 'sm' | 'md';
  class?: string;
}

const SIZES = { xs: 'table-xs', sm: 'table-sm', md: 'table-md' } as const;
const ALIGN = { start: 'text-start', center: 'text-center', end: 'text-end' } as const;
const NARROW_BELOW = 640;

function readHidden(storageKey: string | undefined): string[] | null {
  try {
    const raw = storageKey && localStorage.getItem(storageKey);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed.filter((f) => typeof f === 'string') : null;
  } catch {
    return null;
  }
}

/**
 * Data table: sorting, column filters, search, selection with bulk actions, row actions, column visibility and
 * client, offset or cursor pagination. Each concern works on the rows it is given, or calls back when the server does
 * the work — see the `onX` counterpart of each prop.
 */
export function DataTable<T extends object>(props: DataTableProps<T>) {
  const ui = useUi();
  let root!: HTMLDivElement;

  // ── State the screen may own ───────────────────────────────────────────────
  const [ownSort, setOwnSort] = createSignal<SortState | null>(null);
  const [ownFilters, setOwnFilters] = createSignal<FilterState>({});
  const [ownTerm, setOwnTerm] = createSignal('');
  const [ownPage, setOwnPage] = createSignal(1);
  const [ownPageSize, setOwnPageSize] = createSignal<number | null>(null);
  const [selected, setSelected] = createSignal<ReadonlyMap<string | number, T>>(new Map());
  const [narrow, setNarrow] = createSignal(false);

  const storageKey = () => (typeof props.columnMenu === 'object' ? props.columnMenu.storageKey : undefined);
  const defaultHidden = () => props.columns.filter((c) => c.defaultHidden).map((c) => c.field);
  const [chosenHidden, setChosenHidden] = createSignal<string[] | null>(() => readHidden(storageKey()));
  const hidden = createMemo(() => new Set(chosenHidden() ?? defaultHidden()));
  const saveHidden = (fields: string[] | null) => {
    setChosenHidden(fields);
    const key = storageKey();
    if (!key) return;
    try {
      if (fields) localStorage.setItem(key, JSON.stringify(fields));
      else localStorage.removeItem(key);
    } catch {
      // Storage unavailable: the choice lasts for this page only.
    }
  };

  onSettled(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => entry && setNarrow(entry.contentRect.width < NARROW_BELOW));
    observer.observe(root);
    return () => observer.disconnect();
  });

  // ── Pipeline: filter → search → sort → page ────────────────────────────────
  const columns = createMemo(() => props.columns.filter((c) => c.pinned || !hidden().has(c.field)));
  const sort = () => (props.onSortChange ? (props.sort ?? null) : ownSort());
  const filters = () => (props.onFiltersChange ? (props.filters ?? {}) : ownFilters());
  const filtered = createMemo(() => (props.onFiltersChange ? props.rows : filterRows(props.rows, props.columns, filters())));

  const fuzzy = () => props.search?.mode === 'fuzzy' && !props.search.onSearch;
  const searchable = createMemo(() => {
    const fields = props.search?.fields;
    return fields ? props.columns.filter((c) => (fields as readonly string[]).includes(c.field)) : props.columns;
  });
  // Deferred: the first fuzzy search downloads Fuse.js without holding what the user typed.
  const searched = createDeferred<readonly T[]>(() => {
    const [rows, term, cols, locale] = [filtered(), ownTerm(), searchable(), ui.locale];
    if (!props.search || props.search.onSearch || !term) return rows;
    if (!fuzzy()) return searchRows(rows, cols, term, locale);
    return import('fuse.js').then(({ default: Fuse }) => {
      const index = new Fuse(rows, {
        threshold: 0.3,
        ignoreLocation: true,
        keys: cols.map((column) => ({ name: column.field, getFn: (row: T) => cellText(column, row, locale) })),
      });
      return index.search(term).map((hit) => hit.item);
    });
  });
  const sorted = createMemo(() => (props.onSortChange ? searched() : sortRows(searched(), props.columns, sort(), ui.locale)));

  const client = () => mode(props.pagination, 'client');
  const pageSize = () => ownPageSize() ?? client()?.pageSize ?? 10;
  const pageCount = () => Math.max(1, Math.ceil(sorted().length / pageSize()));
  // Clamped: a shrinking set (a row deleted on the last page) never shows an empty page.
  const page = () => Math.min(ownPage(), pageCount());
  const visible = createMemo(() => (client() ? sorted().slice((page() - 1) * pageSize(), page() * pageSize()) : sorted()));

  // ── Handlers ───────────────────────────────────────────────────────────────
  const toggleSort = (field: string) => {
    const current = sort();
    const next: SortState | null =
      current?.field !== field ? { field, direction: 'asc' } : current.direction === 'asc' ? { field, direction: 'desc' } : null;
    if (props.onSortChange) props.onSortChange(next);
    else setOwnSort(next);
  };
  const setFilter = (field: string, value: FilterValue | undefined) => {
    const { [field]: _previous, ...others } = filters();
    commitFilters(value === undefined ? others : { ...others, [field]: value });
  };
  const commitFilters = (next: FilterState) => {
    if (props.onFiltersChange) props.onFiltersChange(next);
    else setOwnFilters(() => next);
    setOwnPage(1);
  };
  const onSearch = (term: string) => {
    if (props.search?.onSearch) return props.search.onSearch(term);
    setOwnTerm(term);
    setOwnPage(1);
  };

  const commitSelection = (next: ReadonlyMap<string | number, T>) => {
    setSelected(() => next);
    props.onSelectionChange?.([...next.values()]);
  };
  const toggleRow = (row: T) => {
    const next = new Map(selected());
    const key = props.rowKey(row);
    if (!next.delete(key)) next.set(key, row);
    commitSelection(next);
  };
  const allSelected = createMemo(() => visible().length > 0 && visible().every((row) => selected().has(props.rowKey(row))));
  const toggleAll = () => {
    const next = new Map(selected());
    for (const row of visible()) allSelected() ? next.delete(props.rowKey(row)) : next.set(props.rowKey(row), row);
    commitSelection(next);
  };
  const isSelected = (row: T) => selected().has(props.rowKey(row));

  const activeFilters = createMemo(() => props.columns.filter((c) => c.filter && isFilterActive(filters()[c.field])));
  const columnCount = () => columns().length + (props.selectable ? 1 : 0) + (props.actions?.length ? 1 : 0);
  const cards = () => narrow() && props.narrow !== 'scroll';

  const Cell = (cell: { column: Column<T>; row: T }) => {
    // `cell` gets a plain row, so it runs again when the row or the column is replaced.
    const content = createMemo(() => (cell.column.cell ? cell.column.cell(cell.row) : cellText(cell.column, cell.row, ui.locale)));
    return <>{content()}</>;
  };
  const Selector = (item: { row: T }) => (
    <input
      type="checkbox"
      class="checkbox checkbox-sm"
      aria-label={isSelected(item.row) ? ui.labels.deselectRow : ui.labels.selectRow}
      checked={isSelected(item.row)}
      onChange={() => toggleRow(item.row)}
    />
  );
  const Empty = () => (
    <div class="text-base-content-muted flex justify-center px-4 py-8 text-center text-sm" role="status">
      <Show when={props.loading} fallback={props.emptyText ?? ui.labels.tableEmpty}>
        <span class="loading loading-spinner loading-md" aria-hidden="true" />
        <span class="sr-only">{ui.labels.loading}</span>
      </Show>
    </div>
  );

  return (
    <div ref={root} class={['flex min-w-0 flex-col gap-3', props.class]}>
      <Show when={props.search || props.columnMenu}>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <Show when={props.search} fallback={<span />}>
            {(search) => (
              <SearchBox
                value={search().value ?? ''}
                placeholder={search().placeholder}
                wait={search().debounce ?? (search().onSearch ? 400 : 150)}
                onSearch={onSearch}
              />
            )}
          </Show>
          <Show when={props.columnMenu && !cards()}>
            <ColumnMenu columns={props.columns} hidden={hidden()} onChange={saveHidden} onReset={() => saveHidden(null)} />
          </Show>
        </div>
      </Show>

      <Show when={activeFilters().length}>
        <div class="flex flex-wrap items-center gap-2 text-sm">
          <span class="text-base-content-muted">{ui.labels.activeFilters}:</span>
          <For each={activeFilters()} keyed={(c) => c.field}>
            {(column) => (
              <button
                type="button"
                class="badge badge-soft gap-1"
                aria-label={ui.labels.removeFilter(column().header)}
                onClick={() => setFilter(column().field, undefined)}
              >
                {column().header}
                <X size={12} aria-hidden="true" />
              </button>
            )}
          </For>
          <button type="button" class="btn btn-ghost btn-xs" onClick={() => commitFilters({})}>
            {ui.labels.clearFilters}
          </button>
        </div>
      </Show>

      <Show when={props.selectable && selected().size > 0}>
        <div class="rounded-box bg-base-200 flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
          <span role="status">{ui.labels.selectedCount(selected().size)}</span>
          <For each={props.bulkActions ?? []} keyed={(a) => a.label}>
            {(action) => (
              <button
                type="button"
                class={['btn btn-sm', action().class]}
                disabled={action().disabled?.([...selected().values()]) ?? false}
                onClick={() => action().onSelect([...selected().values()])}
              >
                <Show when={action().icon}>{(icon) => <Dynamic component={icon()} size={16} aria-hidden="true" />}</Show>
                {action().label}
              </button>
            )}
          </For>
          <button type="button" class="btn btn-ghost btn-sm ms-auto" onClick={() => commitSelection(new Map())}>
            {ui.labels.clearSelection}
          </button>
        </div>
      </Show>

      <Show
        when={!cards()}
        fallback={
          <Show when={visible().length} fallback={<div class="rounded-box border-base-300 bg-base-100 border">{<Empty />}</div>}>
            <ul
              class={['rounded-box border-base-300 bg-base-100 divide-base-300 divide-y border', { 'hk-busy': props.loading }]}
              aria-label={props['aria-label']}
              aria-busy={props.loading ? 'true' : undefined}
            >
              <For each={visible()} keyed={props.rowKey}>
                {(row) => (
                  <li class="flex flex-col gap-2 px-4 py-3">
                    <div class="flex items-start justify-between gap-2">
                      <div class="flex min-w-0 items-start gap-3 pt-1 font-medium break-words">
                        <Show when={props.selectable}>
                          <Selector row={row()} />
                        </Show>
                        <Show when={columns()[0]}>{(column) => <Cell column={column()} row={row()} />}</Show>
                      </div>
                      <Show when={props.actions?.length}>
                        <RowActions row={row()} actions={props.actions!} />
                      </Show>
                    </div>
                    <Show when={columns().length > 1}>
                      <dl class="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
                        <For each={columns().slice(1)} keyed={(c) => c.field}>
                          {(column) => (
                            <>
                              <dt class="text-base-content-muted">{column().header}</dt>
                              <dd class="min-w-0 break-words">
                                <Cell column={column()} row={row()} />
                              </dd>
                            </>
                          )}
                        </For>
                      </dl>
                    </Show>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        }
      >
        {/* tabindex: a scrollable region must be reachable by keyboard (axe scrollable-region-focusable). */}
        <div
          class="rounded-box border-base-300 bg-base-100 overflow-x-auto border"
          tabindex="0"
          role="region"
          aria-label={props['aria-label'] ?? ui.labels.columns}
        >
          <table
            class={['table', SIZES[props.size ?? 'md'], { 'hk-busy': props.loading && visible().length > 0 }]}
            aria-label={props['aria-label']}
            aria-busy={props.loading ? 'true' : undefined}
          >
            <thead>
              <tr>
                <Show when={props.selectable}>
                  <th class="w-0">
                    <input
                      type="checkbox"
                      class="checkbox checkbox-sm"
                      aria-label={allSelected() ? ui.labels.deselectAllRows : ui.labels.selectAllRows}
                      checked={allSelected()}
                      disabled={!visible().length}
                      onChange={toggleAll}
                    />
                  </th>
                </Show>
                <For each={columns()} keyed={(c) => c.field}>
                  {(column) => {
                    const direction = () => (sort()?.field === column().field ? sort()?.direction : undefined);
                    return (
                      <th
                        scope="col"
                        class={ALIGN[column().align ?? 'start']}
                        aria-sort={direction() ? (direction() === 'asc' ? 'ascending' : 'descending') : undefined}
                      >
                        <span class="inline-flex items-center gap-1">
                          <Show when={column().sortable} fallback={column().header}>
                            <button
                              type="button"
                              class="inline-flex cursor-pointer items-center gap-1 font-semibold"
                              onClick={() => toggleSort(column().field)}
                            >
                              {column().header}
                              <Show when={direction()} fallback={<ChevronsUpDown size={14} class="opacity-40" aria-hidden="true" />}>
                                <Dynamic component={direction() === 'asc' ? ArrowUp : ArrowDown} size={14} aria-hidden="true" />
                              </Show>
                            </button>
                          </Show>
                          <Show when={column().filter}>
                            {(filter) => (
                              <FilterButton
                                header={column().header}
                                filter={filter()}
                                value={filters()[column().field]}
                                onChange={(value) => setFilter(column().field, value)}
                              />
                            )}
                          </Show>
                        </span>
                      </th>
                    );
                  }}
                </For>
                <Show when={props.actions?.length}>
                  <th scope="col" class="w-0 text-end">
                    {ui.labels.actions}
                  </th>
                </Show>
              </tr>
            </thead>
            <tbody>
              <For
                each={visible()}
                keyed={props.rowKey}
                fallback={
                  <tr>
                    <td colspan={columnCount()} class="p-0">
                      <Empty />
                    </td>
                  </tr>
                }
              >
                {(row) => (
                  <tr
                    class={[
                      'hover:bg-base-200/50',
                      props.rowClass?.(row()),
                      { 'bg-base-200': isSelected(row()), 'cursor-pointer': !!props.onRowClick },
                    ]}
                    onClick={(event) => {
                      // A control inside the row keeps its own click.
                      if (props.onRowClick && !(event.target as Element).closest('a, button, input, select, label'))
                        props.onRowClick(row());
                    }}
                  >
                    <Show when={props.selectable}>
                      <td class="w-0">
                        <Selector row={row()} />
                      </td>
                    </Show>
                    <For each={columns()} keyed={(c) => c.field}>
                      {(column) => (
                        <td class={[ALIGN[column().align ?? 'start'], column().class]}>
                          <Cell column={column()} row={row()} />
                        </td>
                      )}
                    </For>
                    <Show when={props.actions?.length}>
                      <td class="w-0 py-1">
                        <RowActions row={row()} actions={props.actions!} />
                      </td>
                    </Show>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
      </Show>

      <Show when={client() && sorted().length > 0}>
        <Pager
          label={props['aria-label']}
          page={page()}
          pageSize={pageSize()}
          total={sorted().length}
          pageSizeOptions={client()?.pageSizeOptions}
          compact={cards()}
          onPageChange={setOwnPage}
          onPageSizeChange={(size) => {
            setOwnPageSize(size);
            setOwnPage(1);
          }}
        />
      </Show>
      <Show when={mode(props.pagination, 'offset')}>
        {(p) => (
          <Pager
            label={props['aria-label']}
            page={p().page}
            pageSize={p().pageSize}
            total={p().total}
            pageSizeOptions={p().pageSizeOptions}
            compact={cards()}
            disabled={props.loading}
            onPageChange={(next) => p().onPageChange(next)}
            onPageSizeChange={p().onPageSizeChange && ((size) => p().onPageSizeChange?.(size))}
          />
        )}
      </Show>
      <Show when={mode(props.pagination, 'cursor')}>
        {(p) => (
          <CursorPager
            label={props['aria-label']}
            pageSize={p().pageSize}
            hasPrevious={p().hasPrevious}
            hasNext={p().hasNext}
            pageSizeOptions={p().pageSizeOptions}
            disabled={props.loading}
            onPrevious={() => p().onPrevious()}
            onNext={() => p().onNext()}
            onPageSizeChange={cards() || !p().onPageSizeChange ? undefined : (size) => p().onPageSizeChange?.(size)}
          />
        )}
      </Show>
    </div>
  );
}

type ByMode = { client: ClientPagination; offset: OffsetPagination; cursor: CursorPagination };
const mode = <M extends keyof ByMode>(pagination: Pagination | undefined, wanted: M): ByMode[M] | undefined =>
  pagination?.mode === wanted ? (pagination as ByMode[M]) : undefined;
