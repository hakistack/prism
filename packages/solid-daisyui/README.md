# @hakistack/solid-daisyui

SolidJS 2 components on daisyUI 5 / Tailwind CSS 4: data table, forms, select, date and time pickers, tabs, stepper,
dialogs, alerts and toasts. The Solid sibling of [`@hakistack/ng-daisyui`](../ng-daisyui/README.md) — same look and
coverage of the everyday building blocks, with an API designed for Solid instead of ported from Angular.

## Install

```bash
npm install @hakistack/solid-daisyui
```

Peers: `solid-js` and `@solidjs/web` ^2, `tailwindcss` ^4, `daisyui` ^5.

```css
@import 'tailwindcss';
@plugin 'daisyui';
@import '@hakistack/solid-daisyui/styles.css';
```

The package ships JSX source under the `solid` export condition, so `@solidjs/vite-plugin` compiles it with your app's
settings, and compiled ESM for everything else.

## Conventions

- **Controlled values.** `value` + `onChange(value)`; values, not events.
- **Data in, callbacks out.** A table sorts, filters, searches and pages the rows it is given. Pass the `onX` of a
  concern (`onSortChange`, `onFiltersChange`, `search.onSearch`, `pagination.mode: 'offset' | 'cursor'`) and the server
  does it instead.
- **Overlays are objects.** `createDialogs()`, `createAlerts()` and `createToaster()` work outside components (services,
  interceptors); a host component renders each one.
- **One place for text and locale.** `<UiProvider labels locale>`; English by default. Pass getters and the kit follows
  a language switch.

```tsx
const toaster = createToaster();
const alerts = createAlerts();
const dialogs = createDialogs();

<UiProvider locale={locale()} labels={labels}>
  <App />
  <DialogHost dialogs={dialogs} />
  <AlertHost alerts={alerts} />
  <ToastRegion toaster={toaster} />
</UiProvider>;
```

## Data table

```tsx
<DataTable
  aria-label="Users"
  rows={users()}
  rowKey={user => user.id}
  columns={[
    { field: 'name', header: 'Name', sortable: true, pinned: true, cell: user => <strong>{user.name}</strong> },
    { field: 'createdAt', header: 'Created', format: { date: 'medium' } },
    { field: 'salary', header: 'Salary', format: { currency: 'USD' }, filter: { type: 'numberRange' } },
  ]}
  actions={[{ label: 'Edit', icon: Pencil, onSelect: edit, disabled: user => user.locked }]}
  search={{ placeholder: 'Search users…', onSearch: setTerm }}
  pagination={{ mode: 'cursor', pageSize: 10, hasPrevious: page().hasPrevious, hasNext: page().hasNext, onNext, onPrevious }}
  loading={isPending(users)}
/>
```

Below 640px of its own width it renders one card per row from the same columns (`narrow="scroll"` keeps the table).

## Forms

```tsx
const form = createForm<Employee>({
  fields: [
    field.text('name', 'Name', { required: true, minLength: 2 }),
    field.toggle('contractor', 'Contractor'),
    field.text('agency', 'Agency', { showWhen: v => v.contractor === true, required: true }),
  ],
  initialValues: () => employee(), // the form follows the record it reads
  onSubmit: values => api.save(values),
});

<Form form={form} columns={2}>
  <button class="btn btn-primary" disabled={form.submitting()}>Save</button>
</Form>;
```

`steps` instead of `fields` makes it a wizard; `autoSave: { formId, storage }` keeps drafts (`localDraftStorage()`, or
your API behind the same three methods). Date and time fields hand their picker its options:
`field.time('from', 'From', { picker: { use24Hour: true } })`. For your own markup, bind `form.field('name')`: `value()`, `setValue()`,
`error()`, `onBlur()`.

## Icons in your app

Import Lucide icons one by one (`import Pencil from '@lucide/solid/icons/pencil'`): the barrel makes a Vite dev server
compile the whole set.

## Development

```bash
npm run test:solid        # Vitest + jsdom + axe; a Solid reactivity diagnostic fails the test that raised it
npm run typecheck:solid
npm run build:solid       # → dist/hakistack/solid-daisyui
npm run validate:solid
npm run test:consumer:solid   # packs it, installs it in a clean Vite app, builds and mounts it
```
