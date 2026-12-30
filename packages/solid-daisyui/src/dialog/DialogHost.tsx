import { Dynamic } from '@solidjs/web';
import { For, onSettled } from 'solid-js';

import type { DialogEntry, Dialogs } from './dialogs.js';

/** Renders what {@link Dialogs.open} opened. Mount it once, inside the providers the dialogs' content needs. */
export function DialogHost(props: { dialogs: Dialogs }) {
  return <For each={props.dialogs.entries()}>{(entry) => <DialogFrame entry={entry} />}</For>;
}

/**
 * Native modal `<dialog>`: focus containment, Escape and focus restoration come from the platform. The frame owns the
 * backdrop and scrolling (WCAG 1.4.10: a dialog taller than the viewport scrolls); the content brings its own surface.
 */
function DialogFrame(props: { entry: DialogEntry }) {
  let dialog!: HTMLDialogElement;
  const dismiss = () => {
    if (!props.entry.options.disableClose) props.entry.close();
  };

  onSettled(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    // The first heading names the dialog, unless the content labelled it itself.
    const heading = dialog.querySelector<HTMLElement>('h1, h2, h3');
    if (heading && !dialog.hasAttribute('aria-label')) {
      heading.id ||= `${props.entry.id}-title`;
      dialog.setAttribute('aria-labelledby', heading.id);
    }
    return () => {
      if (dialog.open) dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  });

  return (
    <dialog
      ref={dialog}
      id={props.entry.id}
      class={['modal hk-dialog', { 'hk-dialog-raw': props.entry.options.raw }]}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      // mousedown, not click: a text selection that ends outside the panel must not close it.
      onMouseDown={(event) => {
        if (event.target === dialog) dismiss();
      }}
    >
      <div class="hk-dialog-panel" style={{ width: props.entry.options.width }}>
        <Dynamic
          component={props.entry.component}
          data={props.entry.options.data}
          close={(result?: unknown) => props.entry.close(result)}
        />
      </div>
    </dialog>
  );
}
