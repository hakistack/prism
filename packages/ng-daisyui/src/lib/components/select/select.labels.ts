import { EnvironmentProviders, InjectionToken } from '@angular/core';
import { HkLabelsSource, provideLabelsSource } from '../../utils/labels-source';

/**
 * App-wide default text for `<hk-select>`. Override globally with `provideHkSelectLabels({...})`;
 * the matching inputs (`placeholder`, `selectAllLabel`, …) still win for a single select.
 */
export interface SelectLabels {
  /** Trigger placeholder when nothing is selected. Default: "Select an option" */
  placeholder?: string;
  /** Search field placeholder. Default: "Search options..." */
  searchPlaceholder?: string;
  /** Multi-select "select all" button. Default: "Select All" */
  selectAll?: string;
  /** Multi-select "clear all" button. Default: "Clear All" */
  clearAll?: string;
  /** Selection count next to the select-all button. Default: `${count} selected` */
  selectedCount?: (count: number) => string;
  /** Empty state when the search matches nothing. Default: "No options found" */
  noOptionsFound?: string;
  /** Button / aria-label that clears the search. Default: "Clear search" */
  clearSearch?: string;
  /** Empty state when there are no options at all. Default: "No options available" */
  noOptionsAvailable?: string;
  /** Accessible name of the chip group. Default: "Selected options" */
  selectedOptionsAriaLabel?: string;
  /** Accessible name of a chip's remove button. Default: `Remove ${label}` */
  removeOptionAriaLabel?: (label: string) => string;
  /** Accessible name of the "+N" overflow chip. Default: `${count} more selected` */
  moreSelectedAriaLabel?: (count: number) => string;
  /** Accessible name of the clear-selection button. Default: "Clear selection" */
  clearSelectionAriaLabel?: string;
  /** Accessible name of the dropdown panel. Default: "Options" */
  optionsAriaLabel?: string;
  /** Accessible name of the search field. Default: "Search options" */
  searchAriaLabel?: string;
}

export type ResolvedSelectLabels = Required<SelectLabels>;

export const DEFAULT_SELECT_LABELS: ResolvedSelectLabels = {
  placeholder: 'Select an option',
  searchPlaceholder: 'Search options...',
  selectAll: 'Select All',
  clearAll: 'Clear All',
  selectedCount: (count) => `${count} selected`,
  noOptionsFound: 'No options found',
  clearSearch: 'Clear search',
  noOptionsAvailable: 'No options available',
  selectedOptionsAriaLabel: 'Selected options',
  removeOptionAriaLabel: (label) => `Remove ${label}`,
  moreSelectedAriaLabel: (count) => `${count} more selected`,
  clearSelectionAriaLabel: 'Clear selection',
  optionsAriaLabel: 'Options',
  searchAriaLabel: 'Search options',
};

export const HK_SELECT_LABELS = new InjectionToken<HkLabelsSource<SelectLabels>>('HK_SELECT_LABELS');

/**
 * Register app-wide text defaults for `<hk-select>`. Any field omitted falls back to the English
 * default in `DEFAULT_SELECT_LABELS`. Accepts a labels object, a `Signal` of labels, or a function
 * run in an injection context (see `HkLabelsSource`); a signal source follows language switches.
 *
 * @example
 * providers: [
 *   provideHkSelectLabels({
 *     placeholder: 'Selecciona una opción',
 *     selectedCount: (n) => `${n} seleccionados`,
 *     removeOptionAriaLabel: (label) => `Quitar ${label}`,
 *   }),
 * ]
 */
export function provideHkSelectLabels(labels: HkLabelsSource<SelectLabels>): EnvironmentProviders {
  return provideLabelsSource(HK_SELECT_LABELS, labels);
}
