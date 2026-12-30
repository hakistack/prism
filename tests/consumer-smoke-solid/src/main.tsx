import { createForm, createToaster, DataTable, field, Form, ToastRegion, UiProvider } from '@hakistack/solid-daisyui';
import { render } from '@solidjs/web';

import './styles.css';

function App() {
  const toaster = createToaster();
  const form = createForm<{ name: string }>({
    fields: [field.text('name', 'Name', { required: true })],
    onSubmit: (v) => void toaster.success(v.name),
  });
  return (
    <UiProvider>
      <DataTable aria-label="Rows" rows={[{ id: 1, name: 'Ada' }]} rowKey={(r) => r.id} columns={[{ field: 'name', header: 'Name' }]} />
      <Form form={form} />
      <ToastRegion toaster={toaster} />
    </UiProvider>
  );
}
render(() => <App />, document.getElementById('app')!);
