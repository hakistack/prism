import type { LucideIcon } from '@lucide/solid';
import { Dynamic, type JSX } from '@solidjs/web';
import { createMemo, createSignal, createUniqueId, For, Show } from 'solid-js';

import { createOnce } from '../utils/dom.js';

export type TabsVariant = 'box' | 'border' | 'lift';

export interface TabItem<V extends string = string> {
  readonly value: V;
  readonly label: string;
  readonly icon?: LucideIcon;
  readonly disabled?: boolean;
  /** Created when the tab is shown, disposed when it is left. */
  readonly content: () => JSX.Element;
}

export interface TabsProps<V extends string = string> {
  tabs: readonly TabItem<V>[];
  /** Selected tab; omit it to let the component keep the selection. */
  value?: V;
  onChange?: (value: V) => void;
  variant?: TabsVariant;
  orientation?: 'horizontal' | 'vertical';
  'aria-label'?: string;
  class?: string;
}

const VARIANTS: Record<TabsVariant, string> = { box: 'tabs-box', border: 'tabs-border', lift: 'tabs-lift' };

/** WAI-ARIA tabs (automatic activation, roving tabindex) in daisyUI's `tabs` styles. */
export function Tabs<V extends string = string>(props: TabsProps<V>) {
  const uid = createUniqueId();
  const [own, setOwn] = createSignal<string | undefined>(undefined);
  let list!: HTMLDivElement;

  const enabled = () => props.tabs.filter((tab) => !tab.disabled);
  const selected = createMemo(() => {
    const wanted = props.value ?? own();
    return props.tabs.find((tab) => tab.value === wanted && !tab.disabled) ?? enabled()[0];
  });
  const vertical = () => props.orientation === 'vertical';
  const tabId = (value: string) => `${uid}-tab-${value}`;

  const select = (value: V) => {
    if (value === selected()?.value) return;
    setOwn(() => value);
    props.onChange?.(value);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const items = enabled();
    const at = items.findIndex((tab) => tab.value === selected()?.value);
    const [back, forward] = vertical() ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
    const to =
      event.key === forward
        ? at + 1
        : event.key === back
          ? at - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? items.length - 1
              : null;
    const target = to === null ? undefined : items[(to + items.length) % items.length];
    if (!target) return;
    event.preventDefault();
    select(target.value);
    list.querySelector<HTMLElement>(`#${CSS.escape(tabId(target.value))}`)?.focus();
  };

  return (
    <div class={[props.class, { 'flex flex-col gap-4 sm:flex-row': vertical() }]}>
      <div
        ref={list}
        role="tablist"
        aria-label={props['aria-label']}
        aria-orientation={props.orientation ?? 'horizontal'}
        class={
          vertical() ? 'flex shrink-0 flex-col gap-1' : ['tabs max-w-full flex-nowrap overflow-x-auto', VARIANTS[props.variant ?? 'border']]
        }
        onKeyDown={onKeyDown}
      >
        <For each={props.tabs} keyed={(tab) => tab.value}>
          {(tab) => {
            const active = () => selected()?.value === tab().value;
            return (
              <button
                type="button"
                role="tab"
                id={tabId(tab().value)}
                aria-selected={active() ? 'true' : 'false'}
                aria-controls={active() ? `${uid}-panel` : undefined}
                tabindex={active() ? 0 : -1}
                disabled={tab().disabled}
                class={
                  vertical()
                    ? ['btn btn-ghost btn-sm justify-start whitespace-nowrap', { 'btn-active': active() }]
                    : ['tab shrink-0 flex-nowrap gap-2 whitespace-nowrap', { 'tab-active': active(), 'tab-disabled': tab().disabled }]
                }
                onClick={() => select(tab().value)}
              >
                <Show when={tab().icon}>{(icon) => <Dynamic component={icon()} size={16} aria-hidden="true" />}</Show>
                {tab().label}
              </button>
            );
          }}
        </For>
      </div>
      <div
        role="tabpanel"
        id={`${uid}-panel`}
        aria-labelledby={selected() ? tabId(selected()!.value) : undefined}
        tabindex="0"
        class={['hk-tab-panel min-w-0 flex-1', { 'border-base-300 bg-base-100 rounded-box mt-4 border p-4 md:p-6': !vertical() }]}
      >
        <Show when={selected()?.value} keyed>
          {(value) => createOnce(() => props.tabs.find((tab) => tab.value === value)?.content())}
        </Show>
      </div>
    </div>
  );
}
