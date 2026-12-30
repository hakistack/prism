import type { LucideIcon } from '@lucide/solid';
import { X } from '../icons.js';
import { Dynamic } from '@solidjs/web';
import { createUniqueId, Show, type ParentProps } from 'solid-js';

import { useUi } from '../config/UiProvider.jsx';
import { Popover } from '../overlay/Popover.jsx';

/** Props every picker shares. */
export interface PickerFieldProps {
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  /** Default true. */
  clearable?: boolean;
  class?: string;
  onBlur?: () => void;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
}

/** The closed field of a picker (value, clear button, icon) and its panel. */
export function PickerField(
  props: ParentProps<{
    field: PickerFieldProps;
    text: string;
    icon: LucideIcon;
    panelLabel: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onClear: () => void;
  }>,
) {
  const ui = useUi();
  const uid = createUniqueId();
  const anchor = `--${uid}`.replace(/[^\w-]/g, '-');
  let trigger!: HTMLButtonElement;
  const clearable = () => props.field.clearable !== false && !!props.text && !props.field.disabled;

  return (
    <div class={['relative w-full', props.field.class]} style={{ 'anchor-name': anchor }}>
      <button
        ref={trigger}
        type="button"
        id={props.field.id}
        // The value is part of the name: a button named only "Birth date" would hide what was picked.
        aria-label={
          props.field['aria-label']
            ? `${props.field['aria-label']}: ${props.text || props.field.placeholder || props.panelLabel}`
            : undefined
        }
        aria-labelledby={props.field['aria-labelledby'] ? `${props.field['aria-labelledby']} ${uid}-text` : undefined}
        aria-describedby={props.field['aria-describedby']}
        aria-haspopup="dialog"
        aria-expanded={props.open ? 'true' : 'false'}
        disabled={props.field.disabled}
        class={['input w-full cursor-pointer justify-between text-start', { 'input-error': props.field.invalid, 'pe-3': true }]}
        onClick={() => props.onOpenChange(!props.open)}
      >
        <span id={`${uid}-text`} class={['truncate', { 'text-base-content-muted': !props.text }]}>
          {props.text || props.field.placeholder || props.panelLabel}
        </span>
        <Dynamic component={props.icon} size={16} class="shrink-0 opacity-60" aria-hidden="true" />
      </button>
      <Show when={clearable()}>
        <button
          type="button"
          class="btn btn-ghost btn-xs btn-circle absolute inset-e-9 top-1/2 -translate-y-1/2"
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
        role="dialog"
        aria-label={props.panelLabel}
        class="rounded-box border-base-300 bg-base-100 border p-3 shadow-lg"
        open={props.open}
        onOpenChange={(open) => {
          props.onOpenChange(open);
          if (!open) props.field.onBlur?.();
        }}
      >
        <Show when={props.open}>{props.children}</Show>
      </Popover>
    </div>
  );
}
