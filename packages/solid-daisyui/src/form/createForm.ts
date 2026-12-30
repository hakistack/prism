import { createEffect, createMemo, createSignal, flush, onCleanup, type Accessor } from 'solid-js';

import { useUi } from '../config/UiProvider.jsx';
import type { UiLabels } from '../config/labels.js';
import type { SelectOption } from '../select/options.js';
import { debounce } from '../utils/dom.js';
import { defaultOf, isBlank, type FieldDef, type FormStep, type FormValues } from './fields.js';

/** Where auto-saved drafts live. Implement it over your API; {@link localDraftStorage} keeps them in the browser. */
export interface DraftStorage {
  load(formId: string): Promise<DraftState | null> | DraftState | null;
  save(formId: string, state: DraftState): Promise<void> | void;
  clear(formId: string): Promise<void> | void;
}
export interface DraftState {
  readonly values: FormValues;
  readonly step?: string;
  readonly completedSteps?: readonly string[];
}
export type AutoSaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface CreateFormOptions<V extends FormValues> {
  /** An accessor when labels follow the language or fields depend on state. */
  fields?: readonly FieldDef[] | (() => readonly FieldDef[]);
  /** A wizard: one group of fields at a time. */
  steps?: readonly FormStep[] | (() => readonly FormStep[]);
  /** Tracked: when the record it reads changes (loaded, saved), the form resets to it. */
  initialValues?: () => Partial<V> | null | undefined;
  /** Cross-field validation: error text per field name. */
  validate?: (values: V) => Partial<Record<string, string>> | null | undefined;
  /** Runs with the values of the visible fields once everything is valid. The form is `submitting` until it settles. */
  onSubmit?: (values: V) => unknown;
  onChange?: (values: V) => void;
  onStepChange?: (event: { from: string; to: string; index: number }) => void;
  autoSave?: { formId: string; storage: DraftStorage; debounce?: number; onRestore?: (values: FormValues) => void };
}

export interface FieldState {
  readonly def: FieldDef;
  readonly value: Accessor<unknown>;
  /** Marks the field as dirty. */
  setValue(value: unknown): void;
  /** Error to show now: only once the field was left or a submit was tried. */
  readonly error: Accessor<string | null>;
  readonly visible: Accessor<boolean>;
  readonly required: Accessor<boolean>;
  readonly disabled: Accessor<boolean>;
  readonly choices: Accessor<readonly SelectOption[]>;
  readonly choicesLoading: Accessor<boolean>;
  onBlur(): void;
}

export interface FormController<V extends FormValues = FormValues> {
  /** Every value, hidden fields included. */
  readonly values: Accessor<V>;
  readonly fields: Accessor<readonly FieldDef[]>;
  readonly steps: Accessor<readonly FormStep[]>;
  field(name: keyof V & string): FieldState;
  setValue<K extends keyof V & string>(name: K, value: V[K]): void;
  /** Errors of the visible fields, shown or not. */
  readonly errors: Accessor<Readonly<Record<string, string>>>;
  readonly valid: Accessor<boolean>;
  readonly dirty: Accessor<boolean>;
  readonly submitting: Accessor<boolean>;
  /** Errors from the server, by field name; each goes away when its field changes. */
  setErrors(errors: Record<string, string>): void;
  /** Validates, shows the errors and runs `onSubmit`. Resolves false when invalid or when `onSubmit` threw. */
  submit(): Promise<boolean>;
  /** Back to the initial values (or to `values`, which become the new baseline). */
  reset(values?: Partial<V>): void;
  // Wizard
  readonly stepIndex: Accessor<number>;
  readonly completedSteps: Accessor<readonly string[]>;
  goToStep(index: number): void;
  /** Validates the current step and shows its errors. */
  validateStep(): boolean;
  readonly autoSaveStatus: Accessor<AutoSaveStatus>;
  /** Set by {@link Form} to move focus to the first invalid field. */
  onInvalid?: (names: string[]) => void;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** First broken rule of a field, or null. */
export function validateField(def: FieldDef, value: unknown, values: FormValues, required: boolean, labels: UiLabels): string | null {
  if (isBlank(value)) {
    if (required) return labels.errorRequired;
  } else if (typeof value === 'string') {
    if (def.type === 'email' && !EMAIL.test(value.trim())) return labels.errorEmail;
    if (def.minLength !== undefined && value.length < def.minLength) return labels.errorMinLength(def.minLength);
    if (def.maxLength !== undefined && value.length > def.maxLength) return labels.errorMaxLength(def.maxLength);
    if (def.pattern && !def.pattern.test(value)) return labels.errorPattern;
  } else if (typeof value === 'number') {
    if (def.min !== undefined && value < def.min) return labels.errorMin(def.min);
    if (def.max !== undefined && value > def.max) return labels.errorMax(def.max);
  }
  for (const rule of typeof def.validate === 'function' ? [def.validate] : (def.validate ?? [])) {
    const error = rule(value, values);
    if (error) return error;
  }
  return null;
}

const toOption = (choice: string | SelectOption): SelectOption => (typeof choice === 'string' ? { value: choice, label: choice } : choice);
const resolve = <T>(source: readonly T[] | (() => readonly T[]) | undefined): readonly T[] =>
  typeof source === 'function' ? source() : (source ?? []);

/**
 * Form state without markup: values, validation, conditional fields, wizard steps and draft auto-save. Render it with
 * `<Form form={form} />`, or bind your own markup with `form.field(name)`.
 *
 * ```tsx
 * const form = createForm<{ name: string }>({
 *   fields: [field.text('name', 'Name', { required: true })],
 *   initialValues: () => user(),
 *   onSubmit: values => api.save(values),
 * });
 * <Form form={form} />
 * <button onClick={() => form.submit()} disabled={form.submitting()}>Save</button>
 * ```
 *
 * Call it in a component body (it owns reactive state).
 */
export function createForm<V extends FormValues = FormValues>(options: CreateFormOptions<V>): FormController<V> {
  const ui = useUi();

  const steps = createMemo(() => resolve(options.steps));
  const fields = createMemo(() => (options.steps ? steps().flatMap((s) => s.fields) : resolve(options.fields)));
  const defs = createMemo(() => new Map(fields().map((def) => [def.name, def])));

  // ── Values ─────────────────────────────────────────────────────────────────
  const [baseline, setBaseline] = createSignal<FormValues>(() => ({ ...options.initialValues?.() }));
  /** What the user (or `setValue`) changed on top of the baseline; a new baseline drops it. */
  const [edits, setEdits] = createSignal<FormValues>(() => (baseline(), {}));
  const values = createMemo(() => {
    const defaults = Object.fromEntries(fields().map((def) => [def.name, defaultOf(def)]));
    const base = Object.fromEntries(Object.entries(baseline()).filter(([, value]) => value !== undefined));
    return { ...defaults, ...base, ...edits() } as V;
  });

  // ── Wizard ─────────────────────────────────────────────────────────────────
  const [stepIndex, setStepIndex] = createSignal(0);
  const [completedSteps, setCompletedSteps] = createSignal<readonly string[]>([]);

  // ── Rules ──────────────────────────────────────────────────────────────────
  /** Conditions also see where the wizard is, as `__completedSteps` and `__step`. */
  const context = createMemo<FormValues>(() => ({ ...values(), __completedSteps: completedSteps(), __step: steps()[stepIndex()]?.name }));
  const isVisible = (def: FieldDef) => def.type !== 'hidden' && (def.showWhen?.(context()) ?? true);
  const isRequired = (def: FieldDef) => (def.requiredWhen ? def.requiredWhen(context()) : !!def.required);
  const isDisabled = (def: FieldDef) => !!def.disabled || (def.disabledWhen?.(context()) ?? false);

  const [touched, setTouched] = createSignal<ReadonlySet<string>>(new Set<string>());
  const [serverErrors, setServerErrors] = createSignal<Record<string, string>>({});
  const errors = createMemo(() => {
    const found: Record<string, string> = {};
    const cross = options.validate?.(values()) ?? {};
    for (const def of fields()) {
      if (!isVisible(def) || isDisabled(def)) continue;
      const error =
        serverErrors()[def.name] ?? validateField(def, values()[def.name], values(), isRequired(def), ui.labels) ?? cross[def.name];
      if (error) found[def.name] = error;
    }
    return found;
  });
  const valid = createMemo(() => Object.keys(errors()).length === 0);
  const dirty = createMemo(() =>
    Object.entries(edits()).some(
      ([name, value]) => value !== (baseline()[name] ?? defaultOf(defs().get(name) ?? { name, type: 'hidden', label: '' })),
    ),
  );
  const [submitting, setSubmitting] = createSignal(false);

  /** Values that count: no hidden-by-condition fields. */
  const output = () => {
    const result: FormValues = { ...values() };
    for (const def of fields()) if (def.type !== 'hidden' && !isVisible(def)) delete result[def.name];
    return result as V;
  };

  const write = (name: string, value: unknown) => {
    setEdits((e) => ({ ...e, [name]: value }));
    setServerErrors((e) => {
      if (!(name in e)) return e;
      const { [name]: _fixed, ...others } = e;
      return others;
    });
    // Reads lag writes: hand the caller the values as they are about to be.
    options.onChange?.({ ...values(), [name]: value } as V);
    saveDraft();
  };

  // ── Drafts ─────────────────────────────────────────────────────────────────
  const [autoSaveStatus, setAutoSaveStatus] = createSignal<AutoSaveStatus>('idle');
  const saveDraft = debounce(() => {
    const auto = options.autoSave;
    if (!auto) return;
    setAutoSaveStatus('saving');
    const state: DraftState = { values: values(), step: steps()[stepIndex()]?.name, completedSteps: completedSteps() };
    Promise.resolve(auto.storage.save(auto.formId, state)).then(
      () => setAutoSaveStatus('saved'),
      () => setAutoSaveStatus('error'),
    );
  }, options.autoSave?.debounce ?? 1500);
  onCleanup(() => saveDraft.cancel());

  createEffect(
    () => options.autoSave?.formId,
    (formId) => {
      if (!formId || !options.autoSave) return;
      let live = true;
      const { storage, onRestore } = options.autoSave;
      Promise.resolve(storage.load(formId)).then(
        (state) => {
          if (!live || !state || !Object.keys(state.values).length) return;
          setEdits((e) => ({ ...state.values, ...e }));
          setCompletedSteps(state.completedSteps ?? []);
          const at = steps().findIndex((s) => s.name === state.step);
          if (at > 0) setStepIndex(at);
          onRestore?.(state.values);
        },
        () => undefined, // No draft to restore is not an error the user can act on.
      );
      return () => {
        live = false;
      };
    },
  );

  // ── Fields ─────────────────────────────────────────────────────────────────
  const states = new Map<string, FieldState>();
  const createField = (name: string): FieldState => {
    const def = () => defs().get(name) ?? ({ name, type: 'hidden', label: name } satisfies FieldDef);
    // The promise is boxed: returned bare, it would make this an async computation, and every write to a field the
    // choices depend on would be held until the request lands.
    const source = createMemo(() => {
      const { choices } = def();
      const result = typeof choices === 'function' ? choices(values()) : (choices ?? []).map(toOption);
      return result instanceof Promise ? { later: result } : { now: result };
    });
    const [loaded, setLoaded] = createSignal<readonly SelectOption[]>([]);
    const [loading, setLoading] = createSignal(false);
    createEffect(
      () => source(),
      ({ later: request }) => {
        setLoading(!!request);
        if (!request) return;
        let live = true;
        const land = (options: readonly SelectOption[]) => {
          if (!live) return;
          setLoaded(() => options);
          setLoading(false);
        };
        request.then(land, () => land([]));
        return () => {
          live = false;
        };
      },
    );
    return {
      get def() {
        return def();
      },
      value: createMemo(() => values()[name]),
      setValue: (value) => write(name, value),
      error: createMemo(() => (touched().has(name) || name in serverErrors() ? (errors()[name] ?? null) : null)),
      visible: createMemo(() => isVisible(def())),
      required: createMemo(() => isRequired(def())),
      disabled: createMemo(() => submitting() || isDisabled(def())),
      choices: createMemo(() => source().now ?? loaded()),
      choicesLoading: loading,
      onBlur: () => setTouched((t) => (t.has(name) ? t : new Set([...t, name]))),
    };
  };

  /** Shows the errors of `names`; true when there are none. */
  const reveal = (names: readonly string[]) => {
    flush();
    const broken = names.filter((name) => name in errors());
    setTouched((t) => new Set([...t, ...names]));
    if (broken.length) {
      flush();
      controller.onInvalid?.(broken);
    }
    return broken.length === 0;
  };

  const goToStep = (index: number) => {
    const from = steps()[stepIndex()]?.name ?? '';
    const target = steps()[index];
    if (!target || index === stepIndex()) return;
    if (index > stepIndex()) setCompletedSteps((done) => (done.includes(from) ? done : [...done, from]));
    setStepIndex(index);
    options.onStepChange?.({ from, to: target.name, index });
    saveDraft();
  };

  // Field state is created on demand but must live as long as the form, not as the component that first asked for it.
  const fieldFactory = createMemo(() => {
    states.clear();
    for (const def of fields()) states.set(def.name, createField(def.name));
    return states;
  });

  const controller: FormController<V> = {
    values,
    fields,
    steps,
    field(name) {
      const state = fieldFactory().get(name);
      if (!state) throw new Error(`Form has no field "${name}"`);
      return state;
    },
    setValue: write,
    errors,
    valid,
    dirty,
    submitting,
    setErrors: (next) => setServerErrors(() => next),
    async submit() {
      if (submitting() || !reveal(fields().map((def) => def.name))) return false;
      setSubmitting(true);
      try {
        await options.onSubmit?.(output());
        saveDraft.cancel();
        if (options.autoSave) await options.autoSave.storage.clear(options.autoSave.formId);
        return true;
      } catch (error) {
        console.error('[form] onSubmit failed', error);
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    reset(next) {
      saveDraft.cancel();
      if (next) setBaseline((b) => ({ ...b, ...next }));
      setEdits({});
      setServerErrors({});
      setTouched(new Set<string>());
      setStepIndex(0);
      setCompletedSteps([]);
      setAutoSaveStatus('idle');
    },
    stepIndex,
    completedSteps,
    goToStep,
    validateStep: () => reveal((steps()[stepIndex()]?.fields ?? []).map((def) => def.name)),
    autoSaveStatus,
  };
  return controller;
}

/** Drafts in localStorage. Files cannot be serialized and are left out. */
export function localDraftStorage(prefix = 'form-draft:'): DraftStorage {
  return {
    load: (id) => {
      const raw = localStorage.getItem(prefix + id);
      return raw ? (JSON.parse(raw) as DraftState) : null;
    },
    save: (id, state) => localStorage.setItem(prefix + id, JSON.stringify(state)),
    clear: (id) => localStorage.removeItem(prefix + id),
  };
}
