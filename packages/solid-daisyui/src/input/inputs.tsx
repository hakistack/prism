import { Eye, EyeOff } from '../icons.js';
import type { JSX } from '@solidjs/web';
import { createEffect, createMemo, createSignal, omit, Show } from 'solid-js';

import { useUi } from '../config/UiProvider.jsx';
import { formatNumber } from '../utils/format.js';

type NativeProps = Omit<JSX.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onInput' | 'onChange' | 'size' | 'prefix' | 'class'>;

interface FrameProps {
  prefix?: string;
  suffix?: string;
  invalid?: boolean;
  class?: string;
}

export interface TextInputProps extends NativeProps, FrameProps {
  value: string;
  onChange: (value: string) => void;
}

const OWN = ['value', 'onChange', 'prefix', 'suffix', 'invalid', 'class', 'children'] as const;

/** daisyUI text input with an optional prefix / suffix. `onChange` fires on every keystroke. */
export function TextInput(props: TextInputProps) {
  const rest = omit(props, ...OWN);
  return (
    <label class={['input w-full', props.class, { 'input-error': props.invalid }]}>
      <Show when={props.prefix}>
        <span class="label">{props.prefix}</span>
      </Show>
      <input
        type="text"
        {...rest}
        class="grow"
        aria-invalid={props.invalid ? 'true' : undefined}
        value={props.value}
        onInput={(event) => props.onChange(event.currentTarget.value)}
      />
      <Show when={props.suffix}>
        <span class="label">{props.suffix}</span>
      </Show>
    </label>
  );
}

/** Password field with a show / hide toggle. */
export function PasswordInput(props: Omit<TextInputProps, 'type' | 'suffix'>) {
  const ui = useUi();
  const rest = omit(props, 'value', 'onChange', 'prefix', 'invalid', 'class', 'children');
  const [visible, setVisible] = createSignal(false);
  return (
    <label class={['input w-full pe-1', props.class, { 'input-error': props.invalid }]}>
      <Show when={props.prefix}>
        <span class="label">{props.prefix}</span>
      </Show>
      <input
        autocomplete="current-password"
        {...rest}
        type={visible() ? 'text' : 'password'}
        class="grow"
        aria-invalid={props.invalid ? 'true' : undefined}
        value={props.value}
        onInput={(event) => props.onChange(event.currentTarget.value)}
      />
      <button
        type="button"
        class="btn btn-ghost btn-sm btn-square"
        aria-pressed={visible() ? 'true' : 'false'}
        aria-label={visible() ? ui.labels.hidePassword : ui.labels.showPassword}
        disabled={props.disabled}
        onClick={() => setVisible((v) => !v)}
      >
        <Show when={visible()} fallback={<Eye size={16} aria-hidden="true" />}>
          <EyeOff size={16} aria-hidden="true" />
        </Show>
      </button>
    </label>
  );
}

interface NumericProps extends NativeProps, FrameProps {
  value: number | null;
  onChange: (value: number | null) => void;
  /** Applied when the field is left. */
  min?: number;
  max?: number;
  decimals?: number;
}

/** Parses what a person types in `locale`: grouping removed, its decimal separator understood. */
export function parseLocaleNumber(text: string, locale: string): number | null {
  const decimal = new Intl.NumberFormat(locale).formatToParts(1.1).find((p) => p.type === 'decimal')?.value ?? '.';
  const cleaned = [...text]
    .filter((c) => /[\d-]/.test(c) || c === decimal)
    .join('')
    .replace(decimal, '.');
  if (!/\d/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isNaN(value) ? null : value;
}

/** Raw text while editing, formatted once left; the value is always a number. */
function NumericInput(props: NumericProps & { display: (value: number) => string }) {
  const ui = useUi();
  const rest = omit(props, ...OWN, 'min', 'max', 'decimals', 'display');
  const [draft, setDraft] = createSignal<string | null>(null);
  const text = createMemo(() => draft() ?? (props.value === null ? '' : props.display(props.value)));

  const commit = () => {
    const typed = draft();
    if (typed === null) return;
    setDraft(null);
    let value = parseLocaleNumber(typed, ui.locale);
    if (value !== null) {
      value = Math.min(Math.max(value, props.min ?? -Infinity), props.max ?? Infinity);
      value = Number(value.toFixed(props.decimals ?? 2));
    }
    if (value !== props.value) props.onChange(value);
  };

  return (
    <TextInput
      {...rest}
      inputmode="decimal"
      prefix={props.prefix}
      suffix={props.suffix}
      invalid={props.invalid}
      class={props.class}
      value={text()}
      onChange={setDraft}
      onFocus={(event) => {
        const value = props.value;
        setDraft(value === null ? '' : formatNumber(value, { useGrouping: false, maximumFractionDigits: props.decimals ?? 2 }, ui.locale));
        const input = event.currentTarget;
        requestAnimationFrame(() => input.select());
      }}
      onBlur={commit}
    />
  );
}

export function CurrencyInput(props: NumericProps & { currency?: string }) {
  const ui = useUi();
  const rest = omit(props, 'currency');
  return <NumericInput {...rest} display={(v) => formatNumber(v, { style: 'currency', currency: props.currency ?? 'USD' }, ui.locale)} />;
}

/** Percentage as people write it: 12.5 means 12.5 %. */
export function PercentInput(props: NumericProps) {
  const ui = useUi();
  return <NumericInput suffix="%" {...props} display={(v) => formatNumber(v, { maximumFractionDigits: props.decimals ?? 2 }, ui.locale)} />;
}

export interface PhoneInputProps extends NativeProps, FrameProps {
  /** E.164 (`+12025550123`) once complete, the typed digits until then. */
  value: string;
  onChange: (value: string) => void;
  /** ISO country the national format is written in. */
  country?: string;
}

/** Formats as the person types. libphonenumber-js is loaded on first use. */
export function PhoneInput(props: PhoneInputProps) {
  const rest = omit(props, ...OWN, 'country');
  type PhoneLib = typeof import('libphonenumber-js/min');
  const [lib, setLib] = createSignal<PhoneLib | null>(null);
  /** What was typed while the formatter was still loading: its E.164 form is owed. */
  let early: string | null = null;
  const load = () =>
    void import('libphonenumber-js/min').then((module) => {
      setLib(() => module);
      const parsed = early === null ? undefined : module.parsePhoneNumberFromString(early, country());
      early = null;
      if (parsed?.isValid()) props.onChange(parsed.number);
    });

  // A value set from outside needs the formatter too.
  createEffect(
    () => !!props.value && !lib(),
    (needed) => {
      if (needed) load();
    },
  );
  type Country = import('libphonenumber-js/min').CountryCode;
  const country = () => (props.country ?? 'US') as Country;
  const text = createMemo(() => {
    const parser = lib();
    if (!parser || !props.value) return props.value;
    const parsed = parser.parsePhoneNumberFromString(props.value, country());
    return parsed?.isValid() ? parsed.formatNational() : new parser.AsYouType(country()).input(props.value);
  });

  return (
    <TextInput
      autocomplete="tel"
      {...rest}
      type="tel"
      prefix={props.prefix}
      suffix={props.suffix}
      invalid={props.invalid}
      class={props.class}
      value={text()}
      onFocus={load}
      onChange={(typed) => {
        if (!lib()) early = typed;
        const parsed = lib()?.parsePhoneNumberFromString(typed, country());
        props.onChange(parsed?.isValid() ? parsed.number : typed.replace(/[^\d+]/g, ''));
      }}
    />
  );
}
