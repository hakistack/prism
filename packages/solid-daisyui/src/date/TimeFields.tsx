import { createMemo, For, Show } from 'solid-js';

import { useUi } from '../config/UiProvider.jsx';
import type { TimeOfDay } from './dates.js';

const pad = (n: number) => String(n).padStart(2, '0');
const range = (count: number, step = 1) => Array.from({ length: Math.ceil(count / step) }, (_, i) => i * step);

/** Hour / minute / second dropdowns shared by the time picker and the date picker's time mode. */
export function TimeFields(props: {
  value: TimeOfDay;
  onChange: (value: TimeOfDay) => void;
  minuteStep?: number;
  showSeconds?: boolean;
  use24Hour?: boolean;
}) {
  const ui = useUi();
  const hours = createMemo(() => (props.use24Hour ? range(24) : range(12).map((h) => (h === 0 ? 12 : h))));
  // A value off the step (09:07 with a 15-minute step) stays selectable instead of being shown as another one.
  const minutes = createMemo(() => [...new Set([...range(60, props.minuteStep ?? 1), props.value.minutes])].sort((a, b) => a - b));
  const isPm = () => props.value.hours >= 12;
  const shownHour = () => (props.use24Hour ? props.value.hours : props.value.hours % 12 || 12);
  const set = (part: Partial<TimeOfDay>) => props.onChange({ ...props.value, ...part });

  return (
    <div class="flex items-center gap-1">
      <select
        class="select select-sm w-auto"
        aria-label={ui.labels.hours}
        value={shownHour()}
        onChange={(event) => {
          const hour = Number(event.currentTarget.value);
          set({ hours: props.use24Hour ? hour : (hour % 12) + (isPm() ? 12 : 0) });
        }}
      >
        <For each={hours()}>{(h) => <option value={h}>{pad(h)}</option>}</For>
      </select>
      <span aria-hidden="true">:</span>
      <select
        class="select select-sm w-auto"
        aria-label={ui.labels.minutes}
        value={props.value.minutes}
        onChange={(event) => set({ minutes: Number(event.currentTarget.value) })}
      >
        <For each={minutes()}>{(m) => <option value={m}>{pad(m)}</option>}</For>
      </select>
      <Show when={props.showSeconds}>
        <span aria-hidden="true">:</span>
        <select
          class="select select-sm w-auto"
          aria-label={ui.labels.seconds}
          value={props.value.seconds}
          onChange={(event) => set({ seconds: Number(event.currentTarget.value) })}
        >
          <For each={range(60)}>{(s) => <option value={s}>{pad(s)}</option>}</For>
        </select>
      </Show>
      <Show when={!props.use24Hour}>
        <select
          class="select select-sm w-auto"
          aria-label={ui.labels.period}
          value={isPm() ? 'pm' : 'am'}
          onChange={(event) => set({ hours: (props.value.hours % 12) + (event.currentTarget.value === 'pm' ? 12 : 0) })}
        >
          <option value="am">AM</option>
          <option value="pm">PM</option>
        </select>
      </Show>
    </div>
  );
}
