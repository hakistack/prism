import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { createSignal, flush } from 'solid-js';
import { describe, expect, test, vi } from 'vitest';

import {
  createForm,
  DataTable,
  field,
  Form,
  localDraftStorage,
  step,
  type Column,
  type DataTableProps,
  type FormController,
} from '../src/index.js';
import { a11y, settle } from './helpers.jsx';

interface Person {
  id: number;
  name: string;
  salary: number;
}
const PEOPLE: Person[] = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1,
  name: `Person ${String(i + 1).padStart(2, '0')}`,
  salary: (12 - i) * 100,
}));
const COLUMNS: Column<Person>[] = [
  { field: 'name', header: 'Name', sortable: true, pinned: true, filter: { type: 'text' } },
  { field: 'salary', header: 'Salary', sortable: true, format: { currency: 'USD' } },
];
const cells = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]!.textContent);
const table = (props: Partial<DataTableProps<Person>> = {}) =>
  render(() => <DataTable aria-label="People" rows={PEOPLE} columns={COLUMNS} rowKey={(p) => p.id} {...props} />);

describe('DataTable', () => {
  test('pages, sorts and searches on the client', async () => {
    table({ pagination: { mode: 'client', pageSize: 5 }, search: { debounce: 0 } });
    expect(cells()).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'Go to page 3' }));
    flush();
    expect(cells()).toEqual(['Person 11', 'Person 12']);
    fireEvent.click(screen.getByRole('button', { name: 'Salary' }));
    flush();
    expect(screen.getByRole('columnheader', { name: 'Salary' })).toHaveAttribute('aria-sort', 'ascending');
    expect(cells()).toEqual(['Person 02', 'Person 01']);
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'person 07' } });
    await settle(20);
    expect(cells()).toEqual(['Person 07']);
    expect(await a11y()).toEqual([]);
  });

  test('fuzzy search tolerates typos', async () => {
    table({
      search: { debounce: 0, mode: 'fuzzy', fields: ['name'] },
      rows: [
        { id: 1, name: 'Engineer', salary: 1 },
        { id: 2, name: 'Baker', salary: 2 },
      ],
    });
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'Enginer' } });
    await vi.waitFor(() => {
      flush();
      expect(cells()).toEqual(['Engineer']);
    });
  });

  test('cursor pagination and server search call back instead of touching the rows', async () => {
    const onNext = vi.fn();
    const onSearch = vi.fn();
    table({
      pagination: { mode: 'cursor', pageSize: 10, hasPrevious: false, hasNext: true, onNext, onPrevious: () => {} },
      search: { debounce: 0, onSearch },
    });
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'zzz' } });
    await settle(20);
    expect(onNext).toHaveBeenCalledOnce();
    expect(onSearch).toHaveBeenCalledWith('zzz');
    expect(cells()).toHaveLength(12);
  });

  test('selection survives paging and feeds the bulk actions', () => {
    const onSelect = vi.fn();
    table({ pagination: { mode: 'client', pageSize: 5 }, selectable: true, bulkActions: [{ label: 'Archive', onSelect }] });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all rows' }));
    flush();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    flush();
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Select row' })[0]!);
    flush();
    expect(screen.getByText('6 selected')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }));
    expect(onSelect.mock.calls[0]![0].map((p: Person) => p.id)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  test('row actions: hidden, disabled, called with the row', () => {
    const edit = vi.fn();
    table({
      rows: PEOPLE.slice(0, 2),
      actions: [
        { label: 'Edit', onSelect: edit, disabled: (p) => p.id === 2 },
        { label: 'Ghost', onSelect: edit, hidden: () => true },
      ],
    });
    const [first, second] = screen.getAllByRole('button', { name: 'Edit' });
    expect(second).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Ghost' })).toBeNull();
    fireEvent.click(first!);
    expect(edit).toHaveBeenCalledWith(PEOPLE[0]);
  });

  test('the column menu hides columns and remembers it', async () => {
    const first = table({ columnMenu: { storageKey: 'cols' } });
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    await settle();
    fireEvent.click(screen.getByLabelText('Salary'));
    flush();
    expect(screen.queryByRole('columnheader', { name: 'Salary' })).toBeNull();
    first.unmount();
    table({ columnMenu: { storageKey: 'cols' } });
    expect(screen.queryByRole('columnheader', { name: 'Salary' })).toBeNull();
  });

  test('a custom cell follows its row', () => {
    const [rows, setRows] = createSignal(PEOPLE.slice(0, 1));
    const columns: Column<Person>[] = [{ field: 'name', header: 'Name', cell: (p) => <strong>{p.name}!</strong> }];
    render(() => <DataTable aria-label="People" rows={rows()} columns={columns} rowKey={(p) => p.id} />);
    expect(cells()).toEqual(['Person 01!']);
    setRows((list) => list.map((p) => ({ ...p, name: 'Renamed' })));
    flush();
    expect(cells()).toEqual(['Renamed!']);
  });

  test('updates a row in place and shows the empty state', () => {
    const [rows, setRows] = createSignal(PEOPLE.slice(0, 2));
    render(() => <DataTable aria-label="People" rows={rows()} columns={COLUMNS} rowKey={(p) => p.id} />);
    const before = screen.getAllByRole('row')[1];
    setRows((list) => list.map((p) => (p.id === 1 ? { ...p, name: 'Renamed' } : p)));
    flush();
    expect(screen.getAllByRole('row')[1]).toBe(before);
    expect(cells()[0]).toBe('Renamed');
    setRows([]);
    flush();
    expect(screen.getByText('No data available')).toBeInTheDocument();
  });
});

describe('Form', () => {
  function mount<V extends Record<string, unknown>>(create: () => FormController<V>) {
    let form!: FormController<V>;
    const view = render(() => {
      form = create();
      return (
        <Form form={form}>
          <button type="submit">Save</button>
        </Form>
      );
    });
    return { form, view };
  }

  test('shows errors on submit, focuses the first one, submits valid values', async () => {
    const onSubmit = vi.fn();
    mount(() =>
      createForm({
        fields: [field.text('name', 'Name', { required: true }), field.email('email', 'Email', { helpText: 'Work address' })],
        onSubmit,
      }),
    );
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.submit(screen.getByRole('button', { name: 'Save' }).closest('form')!);
    await settle();
    expect(screen.getByRole('alert')).toHaveTextContent('This field is required.');
    const name = screen.getByLabelText(/Name/);
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(await a11y()).toEqual([]);
    fireEvent.input(name, { target: { value: 'Ada' } });
    fireEvent.submit(name.closest('form')!);
    await settle();
    expect(onSubmit).toHaveBeenCalledWith({ name: 'Ada', email: '' });
  });

  test('conditional fields are neither validated nor submitted while hidden', async () => {
    const onSubmit = vi.fn();
    mount(() =>
      createForm({
        fields: [
          field.checkbox('business', 'Business'),
          field.text('company', 'Company', { showWhen: (v) => v['business'] === true, requiredWhen: (v) => v['business'] === true }),
        ],
        onSubmit,
      }),
    );
    expect(screen.queryByLabelText(/Company/)).toBeNull();
    fireEvent.submit(document.querySelector('form')!);
    await settle();
    expect(onSubmit).toHaveBeenCalledWith({ business: false });
    fireEvent.click(screen.getByLabelText('Business'));
    flush();
    expect(screen.getByLabelText(/Company/)).toBeInTheDocument();
    fireEvent.submit(document.querySelector('form')!);
    await settle();
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  test('resets to a record loaded later, tracks dirty, shows server errors until edited', async () => {
    const [user, setUser] = createSignal<{ name: string } | null>(null);
    const { form } = mount(() => createForm<{ name: string }>({ fields: [field.text('name', 'Name')], initialValues: () => user() }));
    setUser({ name: 'Grace' });
    flush();
    const input = screen.getByLabelText('Name');
    expect(input).toHaveValue('Grace');
    expect(form.dirty()).toBe(false);
    fireEvent.input(input, { target: { value: 'Hopper' } });
    flush();
    expect(form.dirty()).toBe(true);
    form.setErrors({ name: 'Taken' });
    flush();
    expect(screen.getByRole('alert')).toHaveTextContent('Taken');
    fireEvent.input(input, { target: { value: 'Hopper G' } });
    flush();
    expect(screen.queryByRole('alert')).toBeNull();
    form.reset();
    flush();
    expect(input).toHaveValue('Grace');
  });

  test('is busy while onSubmit runs', async () => {
    let finish!: () => void;
    const { form } = mount(() =>
      createForm({ fields: [field.text('name', 'Name')], onSubmit: () => new Promise<void>((resolve) => (finish = resolve)) }),
    );
    const done = form.submit();
    await settle();
    expect(form.submitting()).toBe(true);
    expect(screen.getByLabelText('Name')).toBeDisabled();
    finish();
    await expect(done).resolves.toBe(true);
    flush();
    expect(form.submitting()).toBe(false);
  });

  test('wizard: validates each step, reviews, submits everything', async () => {
    const onSubmit = vi.fn();
    mount(() =>
      createForm({
        steps: [
          step.create('who', 'Who', [field.text('name', 'Name', { required: true })]),
          step.create('where', 'Where', [
            field.select('country', 'Country', { choices: [{ value: 'pr', label: 'Puerto Rico' }], defaultValue: 'pr' }),
          ]),
          step.review('review', 'Review'),
        ],
        onSubmit,
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await settle();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.input(screen.getByLabelText(/Name/), { target: { value: 'Ada' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await settle();
    expect(screen.getByText('Ada')).toBeInTheDocument();
    expect(screen.getByText('Puerto Rico')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Complete' }));
    await settle();
    expect(onSubmit).toHaveBeenCalledWith({ name: 'Ada', country: 'pr' });
  });

  test('a draft is saved, restored and cleared on submit', async () => {
    const storage = localDraftStorage();
    const make = () =>
      createForm({ fields: [field.text('title', 'Title')], onSubmit: () => {}, autoSave: { formId: 'f', storage, debounce: 10 } });
    const first = mount(make);
    fireEvent.input(screen.getByLabelText('Title'), { target: { value: 'Draft' } });
    await settle(30);
    expect(first.form.autoSaveStatus()).toBe('saved');
    first.view.unmount();
    const second = mount(make);
    await settle();
    expect(screen.getByLabelText('Title')).toHaveValue('Draft');
    await second.form.submit();
    expect(storage.load('f')).toBeNull();
  });

  test('dependent choices reload when the field they read changes', async () => {
    const choices = vi.fn(async (v: Record<string, unknown>) => [
      { value: `${String(v['country'])}-1`, label: `City of ${String(v['country'])}` },
    ]);
    const { form } = mount(() =>
      createForm({ fields: [field.text('country', 'Country', { defaultValue: 'pr' }), field.select('city', 'City', { choices })] }),
    );
    await settle();
    fireEvent.input(screen.getByLabelText('Country'), { target: { value: 'es' } });
    flush();
    expect(form.values()['country']).toBe('es'); // not held by the request
    await settle();
    expect(
      form
        .field('city')
        .choices()
        .map((o) => o.label),
    ).toEqual(['City of es']);
  });

  test('a date or time field configures its picker', async () => {
    mount(() =>
      createForm({
        initialValues: () => ({ at: '15:30' }),
        fields: [field.time('at', 'At', { picker: { use24Hour: true, showNow: true } })],
      }),
    );
    await settle();
    const input = screen.getByLabelText('At');
    expect(input.textContent || (input as HTMLInputElement).value).toContain('15:30');
  });

  test('renders every field type without diagnostics or violations', async () => {
    const options = { choices: ['a', 'b'] };
    mount(() =>
      createForm({
        fields: [
          field.text('t1'),
          field.email('t2'),
          field.password('t3'),
          field.tel('t4'),
          field.url('t5'),
          field.textarea('t6'),
          field.number('t7'),
          field.range('t8'),
          field.currency('t9'),
          field.percent('t10'),
          field.phone('t11'),
          field.select('t12', undefined, options),
          field.multiSelect('t13', undefined, options),
          field.radio('t14', undefined, options),
          field.checkbox('t15'),
          field.toggle('t16'),
          field.date('t17'),
          field.dateRange('t18'),
          field.datetime('t19'),
          field.time('t20'),
          field.file('t21'),
          field.hidden('t22'),
        ],
      }),
    );
    await settle();
    expect(await a11y()).toEqual([]);
  });
});
