import type { LucideIcon } from '@lucide/solid';
import type { JSX } from '@solidjs/web';

import type { SelectOption } from '../select/options.js';
import type { DateStyle } from '../utils/format.js';

export type SortDirection = 'asc' | 'desc';
export interface SortState {
  readonly field: string;
  readonly direction: SortDirection;
}

/** Built-in cell formats; anything else is a function. */
export type CellFormat<T> =
  | 'number'
  | 'percent'
  | { readonly date: DateStyle | Intl.DateTimeFormatOptions }
  | { readonly currency: string }
  | { readonly number: Intl.NumberFormatOptions }
  | ((value: unknown, row: T) => string);

export type FilterDef =
  | { readonly type: 'text'; readonly placeholder?: string }
  | { readonly type: 'select'; readonly options: readonly SelectOption[] }
  | { readonly type: 'numberRange' }
  | { readonly type: 'dateRange' };

export interface NumberRange {
  readonly min: number | null;
  readonly max: number | null;
}

export type FilterValue = string | NumberRange | { readonly start: Date | null; readonly end: Date | null };
export type FilterState = Readonly<Record<string, FilterValue>>;

export interface Column<T> {
  /** Key of the row, or any id for a column that only has a `cell`. */
  readonly field: string;
  readonly header: string;
  /** Value used to sort, filter, search and format; `row[field]` by default. */
  readonly value?: (row: T) => unknown;
  readonly format?: CellFormat<T>;
  /** Shown when the value is empty. Default `—`. */
  readonly fallback?: string;
  /** Custom rendering, used by the table and by the phone cards. */
  readonly cell?: (row: T) => JSX.Element;
  readonly sortable?: boolean;
  readonly filter?: FilterDef;
  readonly align?: 'start' | 'center' | 'end';
  /** Extra classes for the cell. */
  readonly class?: string;
  /** Always on screen: left out of the column menu. */
  readonly pinned?: boolean;
  /** Hidden until the user turns it on. */
  readonly defaultHidden?: boolean;
}

export interface RowAction<T> {
  readonly label: string;
  readonly icon?: LucideIcon;
  readonly onSelect: (row: T) => void;
  readonly tooltip?: string | ((row: T) => string);
  readonly hidden?: (row: T) => boolean;
  readonly disabled?: (row: T) => boolean;
  readonly class?: string;
}

export interface BulkAction<T> {
  readonly label: string;
  readonly icon?: LucideIcon;
  readonly onSelect: (rows: T[]) => void;
  readonly disabled?: (rows: T[]) => boolean;
  readonly class?: string;
}

export interface SearchOptions<T> {
  readonly placeholder?: string;
  /** Current term, for a search owned by the screen (it survives a switch between table and cards). */
  readonly value?: string;
  /**
   * Server-side search: called debounced, and the rows are taken as the answer. Without it the table searches the
   * rows it has.
   */
  readonly onSearch?: (term: string) => void;
  readonly debounce?: number;
  /** Client-side search: `fuzzy` tolerates typos (Fuse.js, loaded on first use). Default `contains`. */
  readonly mode?: 'contains' | 'fuzzy';
  /** Client-side search over these fields only. */
  readonly fields?: readonly (keyof T & string)[];
}

/** Rows are the whole set; the table pages them. */
export interface ClientPagination {
  readonly mode: 'client';
  readonly pageSize?: number;
  readonly pageSizeOptions?: readonly number[];
}
/** Rows are one page chosen by number. `page` is 1-based. */
export interface OffsetPagination {
  readonly mode: 'offset';
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
  readonly pageSizeOptions?: readonly number[];
  readonly onPageChange: (page: number) => void;
  readonly onPageSizeChange?: (size: number) => void;
}
/** Rows are one page of a cursor API: it only knows whether there is a previous / next one. */
export interface CursorPagination {
  readonly mode: 'cursor';
  readonly pageSize: number;
  readonly hasPrevious: boolean;
  readonly hasNext: boolean;
  readonly pageSizeOptions?: readonly number[];
  readonly onPrevious: () => void;
  readonly onNext: () => void;
  readonly onPageSizeChange?: (size: number) => void;
}
export type Pagination = ClientPagination | OffsetPagination | CursorPagination;
