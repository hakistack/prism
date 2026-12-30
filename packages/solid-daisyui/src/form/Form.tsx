import type { JSX } from '@solidjs/web';
import { createMemo, createUniqueId, For, Match, onSettled, Show, Switch } from 'solid-js';

import { useUi } from '../config/UiProvider.jsx';
import { DatePicker, DateRangePicker, TimePicker } from '../date/pickers.jsx';
import type { DateRange } from '../date/dates.js';
import { CurrencyInput, PasswordInput, PercentInput, PhoneInput, TextInput } from '../input/inputs.jsx';
import { MultiSelect, Select } from '../select/Select.jsx';
import { Stepper } from '../stepper/Stepper.jsx';
import { formatDate, toDate, type DateInput } from '../utils/format.js';
import type { FieldState, FormController } from './createForm.js';
import {
  isBlank,
  type ColSpan,
  type DateFieldOptions,
  type DateRangeFieldOptions,
  type FieldDef,
  type FieldType,
  type FormStep,
  type FormValues,
  type TimeFieldOptions,
} from './fields.js';

export interface FormProps<V extends FormValues> {
  form: FormController<V>;
  /** Grid columns (1–12). Default 1. */
  columns?: number;
  disabled?: boolean;
  /** Wizard only. */
  linear?: boolean;
  showStepIndicator?: boolean;
  completeText?: string;
  class?: string;
  /** Rendered inside the `<form>`, after the fields: put the submit button here so Enter submits. */
  children?: JSX.Element;
}

const COLUMNS = [
  '',
  'grid-cols-1',
  'grid-cols-2',
  'grid-cols-3',
  'grid-cols-4',
  'grid-cols-5',
  'grid-cols-6',
  'grid-cols-7',
  'grid-cols-8',
  'grid-cols-9',
  'grid-cols-10',
  'grid-cols-11',
  'grid-cols-12',
];

/** `--span-*` variables read by `.hk-field` (styles.css), so any span works without generating a class per value. */
function spanStyle(span: ColSpan | undefined): JSX.CSSProperties {
  if (span === undefined) return {};
  if (typeof span === 'number') return { '--span': String(span) };
  return Object.fromEntries(
    Object.entries(span).map(([at, n]) => [at === 'default' ? '--span' : `--span-${at}`, String(n)]),
  ) as JSX.CSSProperties;
}

/** Renders a {@link createForm} controller: a grid of fields, or a wizard when it has steps. */
export function Form<V extends FormValues>(props: FormProps<V>) {
  const uid = createUniqueId();
  let element!: HTMLFormElement;
  const fieldId = (name: string) => `${uid}-${name}`;

  onSettled(() => {
    const { form } = props;
    form.onInvalid = (names) => {
      const first = names.map((name) => document.getElementById(fieldId(name))).find((el) => el !== null);
      const target = first?.matches('input, textarea, button, select') ? first : first?.querySelector<HTMLElement>('input, button');
      target?.focus();
    };
    return () => {
      form.onInvalid = undefined;
    };
  });

  const Fields = (group: { fields: readonly FieldDef[] }) => (
    <div class={['grid gap-x-4 gap-y-3', COLUMNS[props.columns ?? 1]]}>
      <For each={group.fields} keyed={(def) => def.name}>
        {(def) => {
          const state = createMemo(() => props.form.field(def().name));
          return (
            <Show when={state().visible()}>
              <FormField id={fieldId(def().name)} state={state()} disabled={props.disabled} />
            </Show>
          );
        }}
      </For>
    </div>
  );

  const wizard = () => props.form.steps().length > 0;
  const current = () => props.form.steps()[props.form.stepIndex()];

  return (
    <form
      ref={element}
      novalidate
      class={['flex flex-col gap-4', props.class]}
      onSubmit={(event) => {
        event.preventDefault();
        if (!wizard()) void props.form.submit();
      }}
    >
      <Show when={wizard()} fallback={<Fields fields={props.form.fields()} />}>
        <Stepper
          linear={props.linear ?? true}
          showIndicator={props.showStepIndicator}
          index={props.form.stepIndex()}
          onIndexChange={props.form.goToStep}
          canAdvance={() => props.form.validateStep()}
          onComplete={() => void props.form.submit()}
          busy={props.form.submitting()}
          previousText={current()?.previousText}
          nextText={current()?.nextText}
          completeText={props.completeText}
          steps={props.form.steps().map((s) => ({
            label: s.label,
            description: s.description,
            content: () => (s.review ? <Review form={props.form} /> : <Fields fields={s.fields} />),
          }))}
        />
      </Show>
      {props.children}
    </form>
  );
}

const TEXT_TYPES: readonly FieldType[] = ['text', 'email', 'tel', 'url'];
/** Fields whose control is a group or draws its own label. */
const INLINE: readonly FieldType[] = ['checkbox', 'toggle'];

/** One field with its label, help and error, wired for assistive technology. */
export function FormField(props: { id: string; state: FieldState; disabled?: boolean }) {
  const ui = useUi();
  const def = () => props.state.def;
  const describedBy = () =>
    [def().helpText && `${props.id}-help`, props.state.error() && `${props.id}-error`].filter(Boolean).join(' ') || undefined;
  const type = () => def().type;
  const text = () => String(props.state.value() ?? '');
  const number = () => (typeof props.state.value() === 'number' ? (props.state.value() as number) : null);

  /** What every control receives. */
  const common = () => ({
    id: props.id,
    placeholder: def().placeholder,
    disabled: props.disabled || props.state.disabled(),
    invalid: !!props.state.error(),
    'aria-describedby': describedBy(),
    onBlur: () => props.state.onBlur(),
  });
  /** `name` is what password managers and autofill go by. */
  const native = () => ({
    ...common(),
    name: def().name,
    prefix: def().prefix,
    suffix: def().suffix,
    'aria-required': props.state.required() ? ('true' as const) : undefined,
  });
  const labelled = () => ({ ...common(), required: props.state.required(), 'aria-labelledby': `${props.id}-label` });

  return (
    <div class="hk-field flex min-w-0 flex-col gap-1" style={spanStyle(def().colSpan)}>
      <Show when={!INLINE.includes(type())}>
        <label id={`${props.id}-label`} for={props.id} class="text-sm font-medium">
          {def().label}
          <Show when={props.state.required()}>
            <span class="text-error" aria-hidden="true">
              {' '}
              *
            </span>
          </Show>
        </label>
      </Show>

      <Switch>
        <Match when={TEXT_TYPES.includes(type())}>
          <TextInput
            {...native()}
            type={type() as 'text'}
            inputmode={def().inputMode}
            autocomplete={def().autocomplete}
            value={text()}
            onChange={props.state.setValue}
          />
        </Match>
        <Match when={type() === 'password'}>
          <PasswordInput {...native()} autocomplete={def().autocomplete ?? 'new-password'} value={text()} onChange={props.state.setValue} />
        </Match>
        <Match when={type() === 'phone'}>
          <PhoneInput {...native()} value={text()} onChange={props.state.setValue} />
        </Match>
        <Match when={type() === 'textarea'}>
          <textarea
            id={props.id}
            name={def().name}
            class={['textarea w-full', { 'textarea-error': !!props.state.error() }]}
            rows={def().rows ?? 3}
            placeholder={def().placeholder}
            maxlength={def().maxLength}
            disabled={common().disabled}
            aria-invalid={props.state.error() ? 'true' : undefined}
            aria-required={props.state.required() ? 'true' : undefined}
            aria-describedby={describedBy()}
            value={text()}
            onInput={(event) => props.state.setValue(event.currentTarget.value)}
            onBlur={() => props.state.onBlur()}
          />
        </Match>
        <Match when={type() === 'number'}>
          <TextInput
            {...native()}
            type="number"
            min={def().min}
            max={def().max}
            step={def().step ?? 'any'}
            value={number() === null ? '' : String(number())}
            onChange={(raw) => props.state.setValue(raw === '' ? null : Number(raw))}
          />
        </Match>
        <Match when={type() === 'currency'}>
          <CurrencyInput {...native()} min={def().min} max={def().max} value={number()} onChange={props.state.setValue} />
        </Match>
        <Match when={type() === 'percent'}>
          <PercentInput {...native()} suffix="%" min={def().min} max={def().max} value={number()} onChange={props.state.setValue} />
        </Match>
        <Match when={type() === 'range'}>
          <div class="flex items-center gap-3">
            <input
              id={props.id}
              type="range"
              class="range range-primary range-sm w-full"
              min={def().min ?? 0}
              max={def().max ?? 100}
              step={def().step ?? 1}
              disabled={common().disabled}
              aria-describedby={describedBy()}
              value={number() ?? 0}
              onInput={(event) => props.state.setValue(Number(event.currentTarget.value))}
              onBlur={() => props.state.onBlur()}
            />
            <output for={props.id} class="w-10 text-end text-sm tabular-nums">
              {number() ?? 0}
            </output>
          </div>
        </Match>
        <Match when={type() === 'select'}>
          <Select
            {...labelled()}
            clearable={!props.state.required()}
            searchable={def().searchable ?? props.state.choices().length > 10}
            loading={props.state.choicesLoading()}
            options={props.state.choices()}
            value={props.state.value() as string | null}
            onChange={props.state.setValue}
          />
        </Match>
        <Match when={type() === 'multiSelect'}>
          <MultiSelect
            {...labelled()}
            chips
            clearable
            searchable={def().searchable ?? props.state.choices().length > 10}
            loading={props.state.choicesLoading()}
            options={props.state.choices()}
            value={(props.state.value() as string[] | null) ?? []}
            onChange={props.state.setValue}
          />
        </Match>
        <Match when={type() === 'radio'}>
          <div
            id={props.id}
            role="radiogroup"
            aria-labelledby={`${props.id}-label`}
            aria-describedby={describedBy()}
            aria-required={props.state.required() ? 'true' : undefined}
            class={['flex gap-3', { 'flex-col': def().orientation !== 'horizontal', 'flex-wrap': def().orientation === 'horizontal' }]}
          >
            <For each={props.state.choices()} keyed={(o) => o.value}>
              {(option) => (
                <label class="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="radio"
                    class="radio radio-primary radio-sm"
                    name={props.id}
                    disabled={common().disabled || option().disabled}
                    checked={props.state.value() === option().value}
                    onChange={() => props.state.setValue(option().value)}
                    onBlur={() => props.state.onBlur()}
                  />
                  {option().label}
                </label>
              )}
            </For>
          </div>
        </Match>
        <Match when={INLINE.includes(type())}>
          <label class="flex cursor-pointer items-center gap-3 py-1 text-sm">
            <input
              id={props.id}
              name={def().name}
              type="checkbox"
              role={type() === 'toggle' ? 'switch' : undefined}
              class={type() === 'toggle' ? 'toggle toggle-primary' : 'checkbox checkbox-primary checkbox-sm'}
              disabled={common().disabled}
              aria-describedby={describedBy()}
              aria-invalid={props.state.error() ? 'true' : undefined}
              checked={props.state.value() === true}
              onChange={(event) => props.state.setValue(event.currentTarget.checked)}
              onBlur={() => props.state.onBlur()}
            />
            <span class="font-medium">{def().label}</span>
          </label>
        </Match>
        <Match when={type() === 'date' || type() === 'datetime'}>
          <DatePicker
            showToday
            {...labelled()}
            {...(def().picker as DateFieldOptions['picker'])}
            showTime={type() === 'datetime'}
            value={toDate(props.state.value() as DateInput)}
            onChange={props.state.setValue}
          />
        </Match>
        <Match when={type() === 'dateRange'}>
          <DateRangePicker
            {...labelled()}
            {...(def().picker as DateRangeFieldOptions['picker'])}
            value={(props.state.value() as DateRange | null) ?? { start: null, end: null }}
            onChange={props.state.setValue}
          />
        </Match>
        <Match when={type() === 'time'}>
          <TimePicker
            {...labelled()}
            {...(def().picker as TimeFieldOptions['picker'])}
            value={(props.state.value() as string | null) ?? null}
            onChange={props.state.setValue}
          />
        </Match>
        <Match when={type() === 'file'}>
          <input
            id={props.id}
            name={def().name}
            type="file"
            class={['file-input w-full', { 'file-input-error': !!props.state.error() }]}
            accept={def().accept}
            multiple={def().multiple}
            disabled={common().disabled}
            aria-describedby={describedBy()}
            onChange={(event) => {
              const files = [...(event.currentTarget.files ?? [])];
              props.state.setValue(def().multiple ? files : (files[0] ?? null));
            }}
            onBlur={() => props.state.onBlur()}
          />
        </Match>
      </Switch>

      <Show when={def().helpText}>
        <p id={`${props.id}-help`} class="text-base-content-muted text-xs">
          {def().helpText}
        </p>
      </Show>
      <Show when={props.state.error()}>
        <p id={`${props.id}-error`} class="text-error text-xs" role="alert">
          {props.state.error()}
        </p>
      </Show>
      <Show when={props.state.required() && INLINE.includes(type())}>
        <span class="sr-only">{ui.labels.required}</span>
      </Show>
    </div>
  );
}

/** Read-only summary of everything entered, grouped by step. */
function Review<V extends FormValues>(props: { form: FormController<V> }) {
  const ui = useUi();
  const display = (def: FieldDef): string => {
    const state = props.form.field(def.name);
    const value = state.value();
    if (def.type === 'checkbox' || def.type === 'toggle') return value ? ui.labels.yes : ui.labels.no;
    if (isBlank(value)) return ui.labels.notProvided;
    if (def.type === 'password') return '••••••••';
    if (def.type === 'date') return formatDate(value as DateInput, 'mediumDate', ui.locale);
    if (def.type === 'datetime') return formatDate(value as DateInput, 'medium', ui.locale);
    if (def.type === 'dateRange') {
      const range = value as DateRange;
      return `${formatDate(range.start, 'mediumDate', ui.locale)} ${ui.labels.rangeSeparator} ${formatDate(range.end, 'mediumDate', ui.locale)}`;
    }
    const labelOf = (v: unknown) => state.choices().find((o) => o.value === v)?.label ?? String(v);
    if (value instanceof File) return value.name;
    return Array.isArray(value) ? value.map((v) => (v instanceof File ? v.name : labelOf(v))).join(', ') : labelOf(value);
  };
  const groups = createMemo(() => props.form.steps().filter((s: FormStep) => !s.review));
  return (
    <div class="flex flex-col gap-6">
      <For each={groups()} keyed={(s) => s.name}>
        {(group) => (
          <section>
            <h4 class="mb-2 text-sm font-semibold">{group().label}</h4>
            <dl class="grid grid-cols-[minmax(0,12rem)_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
              <For
                each={group().fields.filter((def) => def.type !== 'hidden' && props.form.field(def.name).visible())}
                keyed={(def) => def.name}
              >
                {(def) => (
                  <>
                    <dt class="text-base-content-muted">{def().label}</dt>
                    <dd class="min-w-0 break-words">{display(def())}</dd>
                  </>
                )}
              </For>
            </dl>
          </section>
        )}
      </For>
    </div>
  );
}
