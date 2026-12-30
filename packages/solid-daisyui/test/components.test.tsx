import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { createSignal, flush } from 'solid-js';
import { describe, expect, test, vi } from 'vitest';

import {
  AlertHost,
  createAlerts,
  createDialogs,
  createToaster,
  DatePicker,
  DateRangePicker,
  DialogHost,
  MultiSelect,
  PasswordInput,
  PhoneInput,
  Select,
  Stepper,
  Tabs,
  TimePicker,
  ToastRegion,
  UiProvider,
  type DateRange,
  type DialogProps,
} from '../src/index.js';
import { a11y, settle } from './helpers.jsx';

const FRUIT = [
  { value: 'apple', label: 'Apple' },
  { value: 'pear', label: 'Pear', disabled: true },
  { value: 'plum', label: 'Plum' },
];

describe('Select', () => {
  test('picks with the keyboard, skips nothing but refuses disabled options', async () => {
    const [value, setValue] = createSignal<string | null>(null);
    render(() => <Select aria-label="Fruit" options={FRUIT} value={value()} onChange={setValue} />);
    const box = screen.getByRole('combobox', { name: 'Fruit' });
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    await settle();
    expect(box).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    flush(); // real key presses are separate tasks, so each sees the previous one applied
    fireEvent.keyDown(box, { key: 'Enter' });
    flush();
    expect(value()).toBeNull(); // Pear is disabled
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    flush();
    fireEvent.keyDown(box, { key: 'Enter' });
    await settle();
    expect(value()).toBe('plum');
    expect(box).toHaveTextContent('Plum');
    expect(box).toHaveAttribute('aria-expanded', 'false');
  });

  test('filters as you type and has no axe violations open', async () => {
    render(() => <Select aria-label="Fruit" searchable options={FRUIT} value={null} onChange={() => {}} />);
    fireEvent.click(screen.getByRole('combobox', { name: 'Fruit' }));
    await settle();
    expect(await a11y()).toEqual([]);
    fireEvent.input(screen.getByPlaceholderText('Search…'), { target: { value: 'plu' } });
    flush();
    expect(screen.getAllByRole('option', { hidden: true }).map((o) => o.textContent)).toEqual(['Plum']);
  });

  test('server search is debounced and keeps the label of a selected option the answer dropped', async () => {
    const onSearch = vi.fn();
    const [options, setOptions] = createSignal(FRUIT);
    render(() => <Select aria-label="Fruit" searchable options={options()} value="plum" onChange={() => {}} onSearch={onSearch} />);
    fireEvent.click(screen.getByRole('combobox', { name: 'Fruit' }));
    await settle();
    const search = screen.getByPlaceholderText('Search…');
    fireEvent.input(search, { target: { value: 'a' } });
    fireEvent.input(search, { target: { value: 'ap' } });
    await settle(320);
    expect(onSearch.mock.calls).toEqual([['ap']]);
    setOptions([{ value: 'apple', label: 'Apple' }]);
    flush();
    expect(screen.getByRole('combobox', { name: 'Fruit' })).toHaveTextContent('Plum');
  });

  test('closing drops the search still waiting to be sent', async () => {
    const onSearch = vi.fn();
    render(() => <Select aria-label="Fruit" searchable options={FRUIT} value={null} onChange={() => {}} onSearch={onSearch} />);
    fireEvent.click(screen.getByRole('combobox', { name: 'Fruit' }));
    await settle();
    fireEvent.input(document.querySelector('input')!, { target: { value: 'pl' } });
    await settle();
    fireEvent.click(screen.getByRole('combobox', { name: 'Fruit' }));
    await settle(350);
    expect(onSearch.mock.calls).toEqual([['']]);
  });

  test('renders a window of a large list', async () => {
    const many = Array.from({ length: 5000 }, (_, i) => ({ value: String(i), label: `Option ${i}` }));
    render(() => <Select aria-label="Many" options={many} value={null} onChange={() => {}} />);
    fireEvent.click(screen.getByRole('combobox', { name: 'Many' }));
    await settle();
    expect(screen.getAllByRole('option', { hidden: true }).length).toBeLessThan(40);
  });

  test('multiple: respects max and clears', async () => {
    const [value, setValue] = createSignal<string[]>([]);
    render(() => <MultiSelect aria-label="Fruit" clearable chips max={1} options={FRUIT} value={value()} onChange={setValue} />);
    fireEvent.click(screen.getByRole('combobox', { name: 'Fruit' }));
    await settle();
    fireEvent.click(screen.getByRole('option', { name: 'Apple', hidden: true }));
    flush();
    fireEvent.click(screen.getByRole('option', { name: 'Plum', hidden: true }));
    flush();
    expect(value()).toEqual(['apple']);
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    flush();
    expect(value()).toEqual([]);
  });
});

describe('Tabs', () => {
  test('arrow keys activate, disabled tabs are skipped, only the shown panel exists', async () => {
    const onChange = vi.fn();
    render(() => (
      <Tabs
        aria-label="Sections"
        onChange={onChange}
        tabs={[
          { value: 'a', label: 'A', content: () => <p>Panel A</p> },
          { value: 'b', label: 'B', disabled: true, content: () => <p>Panel B</p> },
          { value: 'c', label: 'C', content: () => <p>Panel C</p> },
        ]}
      />
    ));
    expect(screen.getByText('Panel A')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'A' }), { key: 'ArrowRight' });
    flush();
    expect(onChange).toHaveBeenCalledWith('c');
    expect(screen.getByText('Panel C')).toBeInTheDocument();
    expect(screen.queryByText('Panel A')).toBeNull();
    expect(await a11y()).toEqual([]);
  });
});

describe('Stepper', () => {
  test('linear: later steps are unreachable, canAdvance blocks, the last button completes', async () => {
    const onComplete = vi.fn();
    const [allowed, setAllowed] = createSignal(false);
    render(() => (
      <Stepper
        linear
        canAdvance={() => allowed()}
        onComplete={onComplete}
        steps={[
          { label: 'One', content: () => <p>First</p> },
          { label: 'Two', content: () => <p>Second</p> },
        ]}
      />
    ));
    expect(screen.getByRole('button', { name: 'Two' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await settle();
    expect(screen.getByText('First')).toBeInTheDocument();
    setAllowed(true);
    flush();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await settle();
    expect(screen.getByText('Second')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Complete' }));
    await settle();
    expect(onComplete).toHaveBeenCalledOnce();
    expect(await a11y()).toEqual([]);
  });
});

describe('Pickers', () => {
  test('a day is picked and shown in the locale', async () => {
    const [value, setValue] = createSignal<Date | null>(new Date(2026, 5, 15));
    render(() => (
      <UiProvider locale="es">
        <DatePicker aria-label="Fecha" value={value()} onChange={setValue} />
      </UiProvider>
    ));
    fireEvent.click(screen.getByRole('button', { name: /Fecha/ }));
    await settle();
    expect(await a11y()).toEqual([]);
    fireEvent.click(document.querySelector('[data-day="2026-06-20"]')!);
    await settle();
    expect(value()?.getDate()).toBe(20);
    expect(screen.getByRole('button', { name: /Fecha/ })).toHaveTextContent('20 jun 2026');
  });

  test('limits disable days', async () => {
    render(() => (
      <DatePicker
        aria-label="Date"
        value={new Date(2026, 5, 15)}
        min={new Date(2026, 5, 10)}
        disabledDaysOfWeek={[0]}
        onChange={() => {}}
      />
    ));
    fireEvent.click(screen.getByRole('button', { name: /Date/ }));
    await settle();
    expect(document.querySelector('[data-day="2026-06-09"]')).toBeDisabled();
    expect(document.querySelector('[data-day="2026-06-14"]')).toBeDisabled(); // Sunday
    expect(document.querySelector('[data-day="2026-06-16"]')).toBeEnabled();
  });

  test('a range picked backwards is swapped', async () => {
    const [value, setValue] = createSignal<DateRange>({ start: new Date(2026, 5, 20), end: null });
    render(() => <DateRangePicker aria-label="Range" value={value()} onChange={setValue} />);
    fireEvent.click(screen.getByRole('button', { name: /Range/ }));
    await settle();
    fireEvent.click(document.querySelector('[data-day="2026-06-10"]')!);
    flush();
    expect([value().start?.getDate(), value().end?.getDate()]).toEqual([10, 20]);
  });

  test('time is clamped to its limits and always 24-hour', async () => {
    const [value, setValue] = createSignal<string | null>('16:30');
    render(() => <TimePicker aria-label="Time" min="09:00" max="17:00" value={value()} onChange={setValue} />);
    expect(screen.getByRole('button', { name: /Time/ })).toHaveTextContent(/4:30\sPM/);
    fireEvent.click(screen.getByRole('button', { name: /Time/ }));
    await settle();
    fireEvent.change(screen.getByRole('combobox', { name: 'Hours', hidden: true }), { target: { value: '11' } });
    flush();
    expect(value()).toBe('17:00');
  });
});

test('PasswordInput toggles visibility', () => {
  render(() => <PasswordInput aria-label="Password" value="secret" onChange={() => {}} />);
  const input = screen.getByLabelText('Password');
  expect(input).toHaveAttribute('type', 'password');
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
  flush();
  expect(input).toHaveAttribute('type', 'text');
});

describe('Imperative overlays', () => {
  test('a dialog receives its data and resolves with its result; Escape dismisses', async () => {
    const dialogs = createDialogs();
    const Ask = (props: DialogProps<{ name: string }, boolean>) => (
      <div>
        <h2>Hello {props.data.name}</h2>
        <button type="button" onClick={() => props.close(true)}>
          Yes
        </button>
      </div>
    );
    render(() => <DialogHost dialogs={dialogs} />);
    const first = dialogs.open(Ask, { data: { name: 'Ada' } });
    await settle();
    const dialog = screen.getByRole('dialog', { name: 'Hello Ada' });
    expect(await a11y()).toEqual([]);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Yes' }));
    await expect(first).resolves.toBe(true);

    const second = dialogs.open(Ask, { data: { name: 'Bob' } });
    await settle();
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    await expect(second).resolves.toBeUndefined();
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('disableClose ignores Escape', async () => {
    const dialogs = createDialogs();
    render(() => <DialogHost dialogs={dialogs} />);
    void dialogs.open(() => <h2>Stay</h2>, { disableClose: true });
    await settle();
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    await settle();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('confirmations: focus on the safe answer, results, replacement', async () => {
    const alerts = createAlerts();
    render(() => <AlertHost alerts={alerts} />);
    const deletion = alerts.confirmDelete({ itemName: 'Ada' });
    await settle();
    expect(screen.getByRole('alertdialog')).toHaveTextContent('"Ada" will be deleted');
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    expect(await a11y()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await expect(deletion).resolves.toMatchObject({ isConfirmed: true });

    const replaced = alerts.info('First');
    const shown = alerts.info('Second');
    await expect(replaced).resolves.toMatchObject({ isDismissed: true });
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    await expect(shown).resolves.toMatchObject({ isConfirmed: true });
  });

  test('a timed alert counts down and dismisses itself', async () => {
    const alerts = createAlerts();
    render(() => <AlertHost alerts={alerts} />);
    const result = alerts.show({ title: 'Bye', timer: 300, content: ({ seconds }) => <p>In {seconds()}</p> });
    await settle();
    expect(screen.getByText('In 1')).toBeInTheDocument();
    await expect(result).resolves.toMatchObject({ isConfirmed: false, dismissReason: 'timer' });
  });

  test('toasts: no duplicates, actions, timeout', async () => {
    const toaster = createToaster({ life: 60 });
    const undo = vi.fn();
    render(() => <ToastRegion toaster={toaster} />);
    expect(toaster.error('Failed', 'Twice', { life: 5000 })).toBe(toaster.error('Failed', 'Twice'));
    toaster.info('Saved');
    toaster.show({ severity: 'warning', summary: 'Deleted', sticky: true, actions: [{ label: 'Undo', onClick: undo }] });
    await settle();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(await a11y()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await settle(80);
    expect(undo).toHaveBeenCalledOnce();
    expect(toaster.toasts().map((t) => t.summary)).toEqual(['Failed']);
  });
});

test('a phone number typed before the formatter loads still ends in E.164', async () => {
  const onChange = vi.fn();
  render(() => <PhoneInput aria-label="Phone" value="" onChange={onChange} />);
  fireEvent.input(screen.getByLabelText('Phone'), { target: { value: '2025550123' } });
  fireEvent.focus(screen.getByLabelText('Phone'));
  await vi.waitFor(() => expect(onChange).toHaveBeenLastCalledWith('+12025550123'));
  expect(onChange.mock.calls[0]).toEqual(['2025550123']);
});
