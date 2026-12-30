import { CalendarDays, Clock } from '../icons.js';
import { createMemo, createSignal, Show } from 'solid-js';

import { useUi } from '../config/UiProvider.jsx';
import { formatDate } from '../utils/format.js';
import { Calendar, isDayDisabled, type CalendarLimits } from './Calendar.jsx';
import { parseTime, toTimeString, type DateRange, type TimeOfDay } from './dates.js';
import { PickerField, type PickerFieldProps } from './PickerField.jsx';
import { TimeFields } from './TimeFields.jsx';

export interface DatePickerProps extends PickerFieldProps, CalendarLimits {
  value: Date | null;
  onChange: (value: Date | null) => void;
  /** Also pick the time of day. */
  showTime?: boolean;
  minuteStep?: number;
  use24Hour?: boolean;
  showToday?: boolean;
}

const timeOf = (date: Date | null): TimeOfDay => ({
  hours: date?.getHours() ?? 0,
  minutes: date?.getMinutes() ?? 0,
  seconds: date?.getSeconds() ?? 0,
});
const withTime = (date: Date, time: TimeOfDay) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), time.hours, time.minutes, time.seconds);

/** One date, optionally with its time. */
export function DatePicker(props: DatePickerProps) {
  const ui = useUi();
  const [open, setOpen] = createSignal(false);
  const text = createMemo(() =>
    formatDate(
      props.value,
      props.showTime ? { dateStyle: 'medium', timeStyle: 'short', hour12: props.use24Hour ? false : undefined } : 'mediumDate',
      ui.locale,
    ),
  );
  const pick = (date: Date) => {
    props.onChange(props.showTime ? withTime(date, timeOf(props.value)) : date);
    if (!props.showTime) setOpen(false);
  };

  return (
    <PickerField
      field={props}
      text={text()}
      icon={CalendarDays}
      panelLabel={ui.labels.openCalendar}
      open={open()}
      onOpenChange={setOpen}
      onClear={() => props.onChange(null)}
    >
      <Calendar selected={props.value} limits={props} onPick={pick} />
      <Show when={props.showTime || props.showToday}>
        <div class="border-base-300 mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <Show when={props.showTime}>
            <TimeFields
              value={timeOf(props.value)}
              minuteStep={props.minuteStep}
              use24Hour={props.use24Hour}
              onChange={(time) => props.onChange(withTime(props.value ?? new Date(), time))}
            />
          </Show>
          <Show when={props.showToday}>
            <button type="button" class="btn btn-ghost btn-sm" disabled={isDayDisabled(new Date(), props)} onClick={() => pick(new Date())}>
              {ui.labels.today}
            </button>
          </Show>
          <Show when={props.showTime}>
            <button type="button" class="btn btn-primary btn-sm ms-auto" onClick={() => setOpen(false)}>
              {ui.labels.apply}
            </button>
          </Show>
        </div>
      </Show>
    </PickerField>
  );
}

export interface DateRangePickerProps extends PickerFieldProps, CalendarLimits {
  value: DateRange;
  /** Called with `end: null` after the first day is picked, and again once the range is complete. */
  onChange: (value: DateRange) => void;
}

/** A start and an end day; picking them in reverse order swaps them. */
export function DateRangePicker(props: DateRangePickerProps) {
  const ui = useUi();
  const [open, setOpen] = createSignal(false);
  const text = createMemo(() =>
    [props.value.start, props.value.end]
      .filter((d) => d !== null)
      .map((d) => formatDate(d, 'mediumDate', ui.locale))
      .join(` ${ui.labels.rangeSeparator} `),
  );
  const pick = (date: Date) => {
    const { start, end } = props.value;
    if (!start || end) return props.onChange({ start: date, end: null });
    props.onChange(date < start ? { start: date, end: start } : { start, end: date });
    setOpen(false);
  };
  return (
    <PickerField
      field={props}
      text={text()}
      icon={CalendarDays}
      panelLabel={ui.labels.openCalendar}
      open={open()}
      onOpenChange={setOpen}
      onClear={() => props.onChange({ start: null, end: null })}
    >
      <Calendar range={props.value} limits={props} onPick={pick} />
    </PickerField>
  );
}

export interface TimePickerProps extends PickerFieldProps {
  /** `HH:mm`, or `HH:mm:ss` with `showSeconds` — always 24-hour, whatever is displayed. */
  value: string | null;
  onChange: (value: string | null) => void;
  use24Hour?: boolean;
  minuteStep?: number;
  showSeconds?: boolean;
  showNow?: boolean;
  /** `HH:mm`; the value is clamped to the limits. */
  min?: string;
  max?: string;
}

/** A time of day. */
export function TimePicker(props: TimePickerProps) {
  const ui = useUi();
  const [open, setOpen] = createSignal(false);
  const time = createMemo(() => parseTime(props.value));
  const text = createMemo(() => {
    const t = time();
    if (!t) return '';
    return formatDate(
      new Date(2000, 0, 1, t.hours, t.minutes, t.seconds),
      { timeStyle: props.showSeconds ? 'medium' : 'short', hour12: !props.use24Hour },
      ui.locale,
    );
  });
  const emit = (next: TimeOfDay) => {
    let value = toTimeString(next, props.showSeconds);
    if (props.min && value < props.min) value = toTimeString(parseTime(props.min) ?? next, props.showSeconds);
    if (props.max && value > props.max) value = toTimeString(parseTime(props.max) ?? next, props.showSeconds);
    props.onChange(value);
  };
  const initial = (): TimeOfDay => time() ?? parseTime(props.min) ?? { hours: 0, minutes: 0, seconds: 0 };

  return (
    <PickerField
      field={props}
      text={text()}
      icon={Clock}
      panelLabel={ui.labels.openTime}
      open={open()}
      onOpenChange={setOpen}
      onClear={() => props.onChange(null)}
    >
      <TimeFields
        value={initial()}
        onChange={emit}
        minuteStep={props.minuteStep}
        showSeconds={props.showSeconds}
        use24Hour={props.use24Hour}
      />
      <div class="mt-3 flex justify-end gap-2">
        <Show when={props.showNow}>
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            onClick={() => {
              const now = new Date();
              emit(timeOf(now));
              setOpen(false);
            }}
          >
            {ui.labels.now}
          </button>
        </Show>
        <button
          type="button"
          class="btn btn-primary btn-sm"
          onClick={() => {
            if (!time()) emit(initial());
            setOpen(false);
          }}
        >
          {ui.labels.apply}
        </button>
      </div>
    </PickerField>
  );
}
