/** Pure data operations behind the table: value access, formatting, filtering, searching and sorting rows. */
import { normalizeText } from '../utils/dom.js';
import { formatCurrency, formatDate, formatNumber, toDate, type DateInput } from '../utils/format.js';
import type { Column, FilterState, FilterValue, SortState } from './types.js';

export const cellValue = <T>(column: Column<T>, row: T): unknown =>
  column.value ? column.value(row) : (row as Record<string, unknown>)[column.field];

const isEmpty = (value: unknown) => value === null || value === undefined || value === '';

/** The cell's text: formatted, or the column's fallback when there is no value. */
export function cellText<T>(column: Column<T>, row: T, locale: string): string {
  const value = cellValue(column, row);
  const fallback = column.fallback ?? '—';
  const { format } = column;
  if (typeof format === 'function') return format(value, row) || fallback;
  if (isEmpty(value)) return fallback;
  if (format === 'number') return formatNumber(Number(value), {}, locale);
  if (format === 'percent') return formatNumber(Number(value), { style: 'percent', maximumFractionDigits: 1 }, locale);
  if (format && 'date' in format) return formatDate(value as DateInput, format.date, locale) || fallback;
  if (format && 'currency' in format) return formatCurrency(Number(value), format.currency, locale);
  if (format && 'number' in format) return formatNumber(Number(value), format.number, locale);
  return Array.isArray(value) ? value.join(', ') : String(value);
}

export function isFilterActive(value: FilterValue | undefined): boolean {
  if (value === undefined) return false;
  if (typeof value === 'string') return value !== '';
  return Object.values(value).some((v) => v !== null);
}

function matches(value: unknown, column: { filter?: { type: string } }, wanted: FilterValue): boolean {
  if (typeof wanted === 'string') {
    if (column.filter?.type === 'select') return Array.isArray(value) ? value.map(String).includes(wanted) : String(value ?? '') === wanted;
    return normalizeText(String(value ?? '')).includes(normalizeText(wanted));
  }
  if ('min' in wanted) {
    if (isEmpty(value)) return false;
    const n = Number(value);
    return n >= (wanted.min ?? -Infinity) && n <= (wanted.max ?? Infinity);
  }
  const date = toDate(value as DateInput);
  if (!date) return false;
  // Whole local days, both ends included.
  const end = wanted.end && new Date(wanted.end.getFullYear(), wanted.end.getMonth(), wanted.end.getDate() + 1);
  return (!wanted.start || date >= wanted.start) && (!end || date < end);
}

export function filterRows<T>(rows: readonly T[], columns: readonly Column<T>[], filters: FilterState): readonly T[] {
  const active = columns.flatMap((column) => {
    const wanted = filters[column.field];
    return wanted !== undefined && isFilterActive(wanted) ? [{ column, wanted }] : [];
  });
  return active.length ? rows.filter((row) => active.every(({ column, wanted }) => matches(cellValue(column, row), column, wanted))) : rows;
}

/** Every word of the term must appear somewhere in the row (raw values and formatted text). */
export function searchRows<T>(rows: readonly T[], columns: readonly Column<T>[], term: string, locale: string): readonly T[] {
  const words = normalizeText(term).split(/\s+/).filter(Boolean);
  if (!words.length) return rows;
  return rows.filter((row) => {
    const text = normalizeText(
      columns.map((column) => `${String(cellValue(column, row) ?? '')} ${cellText(column, row, locale)}`).join(' '),
    );
    return words.every((word) => text.includes(word));
  });
}

export function sortRows<T>(rows: readonly T[], columns: readonly Column<T>[], sort: SortState | null, locale: string): readonly T[] {
  const column = sort && columns.find((c) => c.field === sort.field);
  if (!column) return rows;
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  const sign = sort.direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const [x, y] = [cellValue(column, a), cellValue(column, b)];
    // Empty values go last in both directions.
    if (isEmpty(x) || isEmpty(y)) return Number(isEmpty(x)) - Number(isEmpty(y));
    if (typeof x === 'number' && typeof y === 'number') return (x - y) * sign;
    if (x instanceof Date && y instanceof Date) return (x.getTime() - y.getTime()) * sign;
    return collator.compare(String(x), String(y)) * sign;
  });
}

/** Page numbers to show around the current one: `[1, '…', 4, 5, 6, '…', 20]`. */
export function pageNumbers(page: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const middle = [page - 1, page, page + 1].filter((p) => p > 1 && p < total);
  const pages: (number | '…')[] = [1];
  if (middle[0]! > 2) pages.push('…');
  pages.push(...middle);
  if (middle.at(-1)! < total - 1) pages.push('…');
  pages.push(total);
  return pages;
}
