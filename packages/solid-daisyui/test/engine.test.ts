import { describe, expect, test } from 'vitest';

import { addMonths, isoWeek, monthGrid, parseTime, toTimeString } from '../src/date/dates.js';
import { DEFAULT_LABELS } from '../src/config/labels.js';
import { validateField } from '../src/form/createForm.js';
import { field, humanize, isBlank } from '../src/form/fields.js';
import { parseLocaleNumber } from '../src/input/inputs.jsx';
import { filterOptions, toRows } from '../src/select/options.js';
import { cellText, filterRows, pageNumbers, searchRows, sortRows } from '../src/table/engine.js';
import type { Column } from '../src/table/types.js';

interface Row {
  name: string;
  salary: number | null;
  since: string;
}
const rows: Row[] = [
  { name: 'Zoé', salary: 90, since: '2026-01-15T23:30:00' },
  { name: 'ana', salary: null, since: '2026-02-01T08:00:00' },
  { name: 'Bob', salary: 120, since: '2026-03-10T08:00:00' },
];
const columns: Column<Row>[] = [
  { field: 'name', header: 'Name', filter: { type: 'text' } },
  { field: 'salary', header: 'Salary', format: { currency: 'USD' }, filter: { type: 'numberRange' } },
  { field: 'since', header: 'Since', format: { date: 'mediumDate' }, filter: { type: 'dateRange' } },
];
const names = (list: readonly Row[]) => list.map((r) => r.name);

describe('table engine', () => {
  test('formats values and falls back for empty ones', () => {
    expect(cellText(columns[1]!, rows[0]!, 'en-US')).toBe('$90.00');
    expect(cellText(columns[1]!, rows[1]!, 'en-US')).toBe('—');
    expect(cellText(columns[2]!, rows[0]!, 'en-US')).toBe('Jan 15, 2026');
  });
  test('sorts ignoring case and accents, empty values last in both directions', () => {
    expect(names(sortRows(rows, columns, { field: 'name', direction: 'asc' }, 'es'))).toEqual(['ana', 'Bob', 'Zoé']);
    expect(names(sortRows(rows, columns, { field: 'salary', direction: 'asc' }, 'en'))).toEqual(['Zoé', 'Bob', 'ana']);
    expect(names(sortRows(rows, columns, { field: 'salary', direction: 'desc' }, 'en'))).toEqual(['Bob', 'Zoé', 'ana']);
  });
  test('filters by text, range and whole local days', () => {
    expect(names(filterRows(rows, columns, { name: 'zoe' }))).toEqual(['Zoé']);
    expect(names(filterRows(rows, columns, { salary: { min: 100, max: null } }))).toEqual(['Bob']);
    // 23:30 on the end day is still inside the range.
    expect(names(filterRows(rows, columns, { since: { start: new Date(2026, 0, 1), end: new Date(2026, 0, 15) } }))).toEqual(['Zoé']);
  });
  test('search matches raw values and formatted text, every word', () => {
    expect(names(searchRows(rows, columns, '$120', 'en-US'))).toEqual(['Bob']);
    expect(names(searchRows(rows, columns, 'zoe jan', 'en-US'))).toEqual(['Zoé']);
  });
  test('page numbers collapse around the current page', () => {
    expect(pageNumbers(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageNumbers(1, 20)).toEqual([1, 2, '…', 20]);
    expect(pageNumbers(10, 20)).toEqual([1, '…', 9, 10, 11, '…', 20]);
    expect(pageNumbers(20, 20)).toEqual([1, '…', 19, 20]);
  });
});

describe('dates', () => {
  test('month arithmetic clamps to the last day', () => {
    expect(addMonths(new Date(2026, 0, 31), 1).getDate()).toBe(28);
    expect(addMonths(new Date(2026, 2, 31), -1).getMonth()).toBe(1);
  });
  test('the grid starts on the requested weekday', () => {
    const grid = monthGrid(new Date(2026, 1, 1), 1);
    expect(grid).toHaveLength(6);
    expect(grid[0]![0]!.date.getDay()).toBe(1);
    expect(grid.flat().filter((d) => d.inMonth)).toHaveLength(28);
  });
  test('ISO weeks and time strings', () => {
    expect(isoWeek(new Date(2027, 0, 1))).toBe(53);
    expect(isoWeek(new Date(2026, 0, 1))).toBe(1);
    expect(parseTime('25:00')).toBeNull();
    expect(toTimeString(parseTime('9:05')!)).toBe('09:05');
  });
});

describe('options and inputs', () => {
  test('groups come after ungrouped options and keep a running index', () => {
    const list = toRows([
      { value: 'a', label: 'A', group: 'G' },
      { value: 'b', label: 'B' },
    ]);
    expect(list.map((r) => (r.kind === 'group' ? r.label : `${r.option.value}${r.index}`))).toEqual(['b0', 'G', 'a1']);
  });
  test('filtering ignores accents', () => {
    expect(filterOptions([{ value: 1, label: 'Configuración' }], 'configuracion')).toHaveLength(1);
  });
  test('numbers are read in the locale they are typed in', () => {
    expect(parseLocaleNumber('$1,234.5', 'en-US')).toBe(1234.5);
    expect(parseLocaleNumber('1.234,5', 'de-DE')).toBe(1234.5);
    expect(parseLocaleNumber('abc', 'en-US')).toBeNull();
  });
});

describe('field rules', () => {
  const check = (def: Parameters<typeof validateField>[0], value: unknown, required = !!def.required) =>
    validateField(def, value, {}, required, DEFAULT_LABELS);
  test('an empty optional field is valid whatever its other rules', () => {
    expect(check(field.text('a', 'A', { minLength: 3 }), '')).toBeNull();
    expect(check(field.text('a', 'A', { required: true }), '  ')).toBe(DEFAULT_LABELS.errorRequired);
  });
  test('built-in and custom rules', () => {
    expect(check(field.email('e'), 'nope')).toBe(DEFAULT_LABELS.errorEmail);
    expect(check(field.number('n', 'N', { min: 2 }), 1)).toBe(DEFAULT_LABELS.errorMin(2));
    expect(check(field.text('t', 'T', { validate: (v) => (v === 'x' ? 'no x' : null) }), 'x')).toBe('no x');
  });
  test('helpers', () => {
    expect(humanize('confirmPassword')).toBe('Confirm password');
    expect(isBlank(0)).toBe(false);
    expect(isBlank(false)).toBe(true);
    expect(isBlank({ start: new Date(), end: null })).toBe(true);
  });
});
