import { createContext, merge, useContext, type ParentProps } from 'solid-js';

import { DEFAULT_LABELS, type UiLabels } from './labels.js';

export interface UiConfig {
  /** Kit strings (see {@link UiLabels}); reads are reactive when the app passes getters. */
  readonly labels: UiLabels;
  /** BCP 47 locale for dates, numbers and the calendar (`en-US`, `es`). */
  readonly locale: string;
}

const UiContext = createContext<UiConfig>({ labels: DEFAULT_LABELS, locale: 'en-US' });

export interface UiProviderProps {
  labels?: Partial<UiLabels>;
  locale?: string;
}

/** App-wide configuration of the kit. Optional: without it, components render in English. */
export function UiProvider(props: ParentProps<UiProviderProps>) {
  const config: UiConfig = {
    get labels() {
      return merge(DEFAULT_LABELS, props.labels ?? {}) as UiLabels;
    },
    get locale() {
      return props.locale ?? 'en-US';
    },
  };
  return <UiContext value={config}>{props.children}</UiContext>;
}

/** Labels and locale for the current subtree. Read its properties in JSX or a memo — they are reactive. */
export const useUi = (): UiConfig => useContext(UiContext);
