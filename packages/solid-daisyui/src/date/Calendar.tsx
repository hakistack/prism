import { ChevronLeft, ChevronRight } from '../icons.js';
import { createMemo, createSignal, For, onSettled, Show } from 'solid-js';

import { useUi } from '../config/UiProvider.jsx';
import { formatDate } from '../utils/format.js';
import {
  addDays,
  addMonths,
  dayKey,
  isoWeek,
  isSameDay,
  localeFirstDay,
  monthGrid,
  monthNames,
  startOfDay,
  weekdayNames,
  type DateRange,
} from './dates.js';

export interface CalendarLimits {
  min?: Date;
  max?: Date;
  /** 0 = Sunday … 6 = Saturday. */
  disabledDaysOfWeek?: readonly number[];
  /** 0 = Sunday; the locale's first day by default. */
  firstDayOfWeek?: number;
  showWeekNumbers?: boolean;
}

export function isDayDisabled(date: Date, limits: CalendarLimits): boolean {
  const day = startOfDay(date).getTime();
  if (limits.min && day < startOfDay(limits.min).getTime()) return true;
  if (limits.max && day > startOfDay(limits.max).getTime()) return true;
  return limits.disabledDaysOfWeek?.includes(date.getDay()) ?? false;
}

/** A month grid with the ARIA date-grid keyboard model (arrows, Home/End, PageUp/PageDown with Shift for years). */
export function Calendar(props: { selected?: Date | null; range?: DateRange; limits: CalendarLimits; onPick: (date: Date) => void }) {
  const ui = useUi();
  let grid!: HTMLTableElement;
  const [focused, setFocused] = createSignal<Date>(() => startOfDay(props.selected ?? props.range?.start ?? new Date()));

  const firstDay = () => props.limits.firstDayOfWeek ?? localeFirstDay(ui.locale);
  const weeks = createMemo(() => monthGrid(focused(), firstDay()));
  const weekdays = createMemo(() => weekdayNames(ui.locale, firstDay()));
  const months = createMemo(() => monthNames(ui.locale));
  const years = createMemo(() => {
    const year = focused().getFullYear();
    const from = props.limits.min?.getFullYear() ?? year - 100;
    const to = props.limits.max?.getFullYear() ?? year + 20;
    return Array.from({ length: Math.max(1, to - from + 1) }, (_, i) => from + i);
  });

  const focusDay = (date: Date) => {
    setFocused(startOfDay(date));
    requestAnimationFrame(() => grid.querySelector<HTMLElement>(`[data-day="${dayKey(date)}"]`)?.focus());
  };
  onSettled(() => focusDay(focused()));

  const onKeyDown = (event: KeyboardEvent) => {
    const at = focused();
    const offset = (at.getDay() - firstDay() + 7) % 7;
    const target: Record<string, () => Date> = {
      ArrowLeft: () => addDays(at, -1),
      ArrowRight: () => addDays(at, 1),
      ArrowUp: () => addDays(at, -7),
      ArrowDown: () => addDays(at, 7),
      Home: () => addDays(at, -offset),
      End: () => addDays(at, 6 - offset),
      PageUp: () => addMonths(at, event.shiftKey ? -12 : -1),
      PageDown: () => addMonths(at, event.shiftKey ? 12 : 1),
    };
    const next = target[event.key]?.();
    if (!next) return;
    event.preventDefault();
    focusDay(next);
  };

  const inRange = (date: Date) => {
    const { start, end } = props.range ?? {};
    return !!start && !!end && date > startOfDay(start) && date < startOfDay(end);
  };
  const isPicked = (date: Date) =>
    isSameDay(date, props.selected) || isSameDay(date, props.range?.start) || isSameDay(date, props.range?.end);

  return (
    <div class="w-max">
      <div class="mb-2 flex items-center gap-1">
        <button
          type="button"
          class="btn btn-ghost btn-sm btn-square"
          aria-label={ui.labels.previousMonth}
          onClick={() => setFocused((d) => addMonths(d, -1))}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        <select
          class="select select-sm select-ghost w-auto grow capitalize"
          aria-label={ui.labels.month}
          value={focused().getMonth()}
          onChange={(event) => setFocused((d) => addMonths(d, Number(event.currentTarget.value) - d.getMonth()))}
        >
          <For each={months()}>{(name, i) => <option value={i()}>{name}</option>}</For>
        </select>
        <select
          class="select select-sm select-ghost w-auto"
          aria-label={ui.labels.year}
          value={focused().getFullYear()}
          onChange={(event) => setFocused((d) => addMonths(d, (Number(event.currentTarget.value) - d.getFullYear()) * 12))}
        >
          <For each={years()}>{(year) => <option value={year}>{year}</option>}</For>
        </select>
        <button
          type="button"
          class="btn btn-ghost btn-sm btn-square"
          aria-label={ui.labels.nextMonth}
          onClick={() => setFocused((d) => addMonths(d, 1))}
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>

      <table ref={grid} role="grid" aria-label={formatDate(focused(), { month: 'long', year: 'numeric' }, ui.locale)} onKeyDown={onKeyDown}>
        <thead>
          <tr>
            <Show when={props.limits.showWeekNumbers}>
              <th scope="col" class="text-base-content-muted size-9 text-xs font-normal">
                {ui.labels.week}
              </th>
            </Show>
            <For each={weekdays()} keyed={false}>
              {(day) => (
                <th scope="col" abbr={day().long} class="text-base-content-muted size-9 text-xs font-medium">
                  {day().short}
                </th>
              )}
            </For>
          </tr>
        </thead>
        <tbody>
          <For each={weeks()} keyed={false}>
            {(week) => (
              <tr>
                <Show when={props.limits.showWeekNumbers}>
                  <th scope="row" class="text-base-content-muted size-9 text-xs font-normal">
                    {isoWeek(week()[3]!.date)}
                  </th>
                </Show>
                <For each={week()} keyed={false}>
                  {(cell) => (
                    <td
                      role="gridcell"
                      aria-selected={isPicked(cell().date) ? 'true' : 'false'}
                      class={{ 'bg-base-200': inRange(cell().date) }}
                    >
                      <button
                        type="button"
                        data-day={cell().key}
                        class={[
                          'btn btn-ghost btn-sm size-9 p-0 font-normal',
                          {
                            'text-base-content-muted':
                              !cell().inMonth && !isPicked(cell().date) && !isDayDisabled(cell().date, props.limits),
                            'btn-primary btn-active': isPicked(cell().date),
                            'outline-base-content/30 outline -outline-offset-2': isSameDay(cell().date, new Date()),
                          },
                        ]}
                        tabindex={isSameDay(cell().date, focused()) ? 0 : -1}
                        aria-label={formatDate(cell().date, { dateStyle: 'full' }, ui.locale)}
                        aria-current={isSameDay(cell().date, new Date()) ? 'date' : undefined}
                        disabled={isDayDisabled(cell().date, props.limits)}
                        onClick={() => props.onPick(cell().date)}
                      >
                        {cell().date.getDate()}
                      </button>
                    </td>
                  )}
                </For>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  );
}
