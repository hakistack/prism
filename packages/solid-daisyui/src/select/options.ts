import { normalizeText } from '../utils/dom.js';

export interface SelectOption<V = string> {
  readonly value: V;
  readonly label: string;
  /** Second line under the label. */
  readonly description?: string;
  readonly group?: string;
  readonly disabled?: boolean;
}

export type SelectSize = 'xs' | 'sm' | 'md' | 'lg';

/** One line of the listbox: a group heading or an option with its index among the options. */
export type SelectRow<V> =
  | { readonly kind: 'group'; readonly label: string }
  | { readonly kind: 'option'; readonly option: SelectOption<V>; readonly index: number };

/** Options whose label, description or group contain the query (accent- and case-insensitive). */
export function filterOptions<V>(options: readonly SelectOption<V>[], query: string): readonly SelectOption<V>[] {
  const q = normalizeText(query);
  if (!q) return options;
  return options.filter((o) => normalizeText(`${o.label} ${o.description ?? ''} ${o.group ?? ''}`).includes(q));
}

/** Options in display order with a heading before each group; ungrouped options come first. */
export function toRows<V>(options: readonly SelectOption<V>[]): SelectRow<V>[] {
  if (!options.some((o) => o.group)) return options.map((option, index) => ({ kind: 'option', option, index }));
  const groups = new Map<string, SelectOption<V>[]>();
  for (const option of options) {
    const key = option.group ?? '';
    const members = groups.get(key);
    if (members) members.push(option);
    else groups.set(key, [option]);
  }
  const rows: SelectRow<V>[] = [];
  let index = 0;
  for (const [label, members] of [...groups].sort(([a], [b]) => Number(a !== '') - Number(b !== ''))) {
    if (label) rows.push({ kind: 'group', label });
    for (const option of members) rows.push({ kind: 'option', option, index: index++ });
  }
  return rows;
}
