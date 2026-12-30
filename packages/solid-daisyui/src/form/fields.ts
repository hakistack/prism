import type { PickerFieldProps } from '../date/PickerField.jsx';
import type { DatePickerProps, DateRangePickerProps, TimePickerProps } from '../date/pickers.jsx';
import type { SelectOption } from '../select/options.js';

export type FormValues = Record<string, unknown>;

/** True / false, computed from the current values. Runs in a tracking scope. */
export type Condition = (values: FormValues) => boolean;

/** Returns the error text, or null / undefined when the value is fine. */
export type Validator = (value: unknown, values: FormValues) => string | null | undefined;

/** Columns a field takes in the form's 12-column-or-fewer grid, per breakpoint. */
export type ColSpan =
  | number
  | { readonly default?: number; readonly sm?: number; readonly md?: number; readonly lg?: number; readonly xl?: number };

export type FieldType =
  | 'text'
  | 'email'
  | 'password'
  | 'tel'
  | 'url'
  | 'textarea'
  | 'number'
  | 'range'
  | 'currency'
  | 'percent'
  | 'phone'
  | 'select'
  | 'multiSelect'
  | 'radio'
  | 'checkbox'
  | 'toggle'
  | 'date'
  | 'dateRange'
  | 'datetime'
  | 'time'
  | 'file'
  | 'hidden';

export interface FieldOptions {
  placeholder?: string;
  defaultValue?: unknown;
  helpText?: string;
  colSpan?: ColSpan;
  required?: boolean;
  disabled?: boolean;
  prefix?: string;
  suffix?: string;
  autocomplete?: string;
  /** Hidden fields are neither validated nor submitted. */
  showWhen?: Condition;
  requiredWhen?: Condition;
  disabledWhen?: Condition;
  validate?: Validator | readonly Validator[];
}

export interface TextFieldOptions extends FieldOptions {
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  /** On-screen keyboard, when the type alone does not choose it (`numeric` for a code). */
  inputMode?: 'text' | 'numeric' | 'decimal' | 'tel' | 'email' | 'url' | 'search';
}
export interface TextareaFieldOptions extends TextFieldOptions {
  rows?: number;
}
export interface NumberFieldOptions extends FieldOptions {
  min?: number;
  max?: number;
  step?: number;
}
export interface ChoiceFieldOptions extends FieldOptions {
  /** Strings, options, or a function of the values (dependent choices; may return a promise). */
  choices: readonly (string | SelectOption)[] | ((values: FormValues) => readonly SelectOption[] | Promise<readonly SelectOption[]>);
  searchable?: boolean;
}
export interface RadioFieldOptions extends ChoiceFieldOptions {
  orientation?: 'horizontal' | 'vertical';
}
/** What a picker needs besides its value and label, passed on as is: `field.time('from', 'From', { picker: { use24Hour: true } })`. */
type PickerOptions<P> = Omit<P, keyof PickerFieldProps | 'value' | 'onChange' | 'showTime'>;
export interface DateFieldOptions extends FieldOptions {
  picker?: PickerOptions<DatePickerProps>;
}
export interface DateRangeFieldOptions extends FieldOptions {
  picker?: PickerOptions<DateRangePickerProps>;
}
export interface TimeFieldOptions extends FieldOptions {
  picker?: PickerOptions<TimePickerProps>;
}
export interface FileFieldOptions extends FieldOptions {
  accept?: string;
  multiple?: boolean;
}

export interface FieldDef extends TextareaFieldOptions, NumberFieldOptions, Partial<RadioFieldOptions>, FileFieldOptions {
  readonly picker?: PickerOptions<DatePickerProps> | PickerOptions<DateRangePickerProps> | PickerOptions<TimePickerProps>;
  readonly name: string;
  readonly type: FieldType;
  readonly label: string;
}

/** `firstName` → `First name`. */
export function humanize(name: string): string {
  const words = name
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const make =
  <O extends FieldOptions>(type: FieldType) =>
  (name: string, label?: string, options?: O): FieldDef => ({ ...options, name, type, label: label ?? humanize(name) });
const makeChoice =
  <O extends ChoiceFieldOptions>(type: FieldType) =>
  (name: string, label: string | undefined, options: O): FieldDef => ({ ...options, name, type, label: label ?? humanize(name) });

/**
 * Field builders for {@link createForm}: `field.text('name', 'Name', { required: true })`. The label defaults to the
 * humanized name.
 */
export const field = {
  text: make<TextFieldOptions>('text'),
  email: make<TextFieldOptions>('email'),
  password: make<TextFieldOptions>('password'),
  tel: make<TextFieldOptions>('tel'),
  url: make<TextFieldOptions>('url'),
  textarea: make<TextareaFieldOptions>('textarea'),
  number: make<NumberFieldOptions>('number'),
  range: make<NumberFieldOptions>('range'),
  currency: make<NumberFieldOptions>('currency'),
  percent: make<NumberFieldOptions>('percent'),
  phone: make<TextFieldOptions>('phone'),
  select: makeChoice<ChoiceFieldOptions>('select'),
  multiSelect: makeChoice<ChoiceFieldOptions>('multiSelect'),
  radio: makeChoice<RadioFieldOptions>('radio'),
  checkbox: make<FieldOptions>('checkbox'),
  toggle: make<FieldOptions>('toggle'),
  date: make<DateFieldOptions>('date'),
  dateRange: make<DateRangeFieldOptions>('dateRange'),
  datetime: make<DateFieldOptions>('datetime'),
  time: make<TimeFieldOptions>('time'),
  file: make<FileFieldOptions>('file'),
  hidden: (name: string, options?: Pick<FieldOptions, 'defaultValue'>): FieldDef => ({ ...options, name, type: 'hidden', label: name }),
} as const;

export interface FormStep {
  readonly name: string;
  readonly label: string;
  readonly description?: string;
  readonly fields: readonly FieldDef[];
  readonly nextText?: string;
  readonly previousText?: string;
  /** Shows every value entered so far instead of fields. */
  readonly review?: boolean;
}

/** Steps of a wizard form. */
export const step = {
  create: (
    name: string,
    label: string,
    fields: readonly FieldDef[],
    options?: Pick<FormStep, 'description' | 'nextText' | 'previousText'>,
  ): FormStep => ({
    ...options,
    name,
    label,
    fields,
  }),
  review: (name: string, label: string, description?: string): FormStep => ({ name, label, description, fields: [], review: true }),
} as const;

const EMPTY: Partial<Record<FieldType, unknown>> = {
  number: null,
  range: 0,
  currency: null,
  percent: null,
  select: null,
  radio: null,
  multiSelect: [],
  checkbox: false,
  toggle: false,
  date: null,
  datetime: null,
  time: null,
  dateRange: { start: null, end: null },
  file: null,
  hidden: null,
};

export const defaultOf = (def: FieldDef): unknown =>
  def.defaultValue ?? (def.type === 'range' ? (def.min ?? 0) : def.type in EMPTY ? EMPTY[def.type] : '');

/** Nothing entered. A checkbox counts as empty while unchecked, so `required` means "must be accepted". */
export function isBlank(value: unknown): boolean {
  if (value === null || value === undefined || value === false) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'object' && 'start' in value && 'end' in value) return value.start === null || value.end === null;
  return false;
}
