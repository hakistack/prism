# Migration guide

Older migrations (dynamic-form field signatures, `field.*` option flattening) are in [MIGRATION.md](../../MIGRATION.md).
The `migrate-table-columns` schematic rewrites the legacy `createTable({ visible, formatters })` shape to the
`columns` map: `ng generate @hakistack/ng-daisyui:migrate-table-columns` (needs `ts-morph`, an optional peer:
`npm i -D ts-morph`).

## 0.4.x → 0.5.0 (unreleased)

### Deprecated `TableComponent` members removed

These public members of `hk-table`'s component class were deprecated in 0.4.0 and are gone: `pageSizeOptionsSignal`, `nextCursorSignal`, `prevCursorSignal`, `openFilterPos`, `openFilterField`, `actionsColIndexSignal`, `treeIndentSizeSignal`, `showIndentGuidesSignal`, `globalSearchModeSignal`, `columnWidthsSignal`, `stickyStartColumnsSignal`, `stickyEndColumnsSignal`, `hasAggregateFooterSignal`, `trackByPage`, `trackByPageSize`, `getCellDisplay()`.
The component did not use them; they only mirrored configuration. Read the values from your own `createTable()` /
`TableConfig` instead (for example `pagination.pageSizeOptions`, `treeTable.indentSize`, `globalSearch.mode`).

### Table action `buttonClass` replaces the default color and size

A `btn-<color>` (or `btn-ghost` / `btn-link`) in an action's `buttonClass` / `buttonClasses` now replaces the color its
`type` brings, and a `btn-<size>` replaces `btn-sm`. If you relied on both colors being present (the later one in the
CSS won), nothing to do; if you added a size and expected `btn-sm` to stay, drop your size class.

### Dynamic-form grid `colSpan` on small screens

`colSpan` values — numbers and responsive objects — count the configured `gridColumns` at every breakpoint and are
converted to the columns the collapsed grid really has (`colSpan: 6` of 12 is the full row on a phone and half the row
from `md`). `gridColumns: 12` collapses 1 → 6 (`md`) → 12 (`lg`). If you wrote responsive values in terms of the old
3 / 4 / 6-column steps of a 12-column grid, rewrite them in twelfths.

## 0.3.x → 0.4.0

### Peer dependencies

| Before | After | Action |
|---|---|---|
| `@angular/*` `>=21.0.0` | `^21.0.0` | none on Angular 21. On Angular 22, stay on 0.3.x until a release declares `^22` support |
| `@angular/router` optional | required | `npm i @angular/router@^21` if your app does not use the router (npm 7+ installs it automatically) |
| `rxjs` `>=7.8.0` | `^7.8.0` | none for RxJS 7 |

### PDF viewer (PDFium engine)

| Removed | Replacement |
|---|---|
| `HkPdfService` | `createPdfViewer()` controller |
| `HK_PDF_DEFAULTS`, `provideHkPdfDefaults()` | pass options through `createPdfViewer({ … })` / component inputs |
| `PdfViewerConfig.workerSrc` | not needed — the PDFium worker ships inside the package |
| `PdfViewerConfig.renderPoolSize` | the pool size is managed internally (default 2) |

### Workspaces

`hk-pdf-workspace` and `hk-document-workspace` take a **list** of documents. For a single document use
`hk-pdf-viewer` / `hk-document-viewer`.

### `hk-select` ids

The listbox and option ids are now unique per instance. If you queried `#options-list` or `#option-0` (tests,
styles), select by role instead:

```ts
// before
document.querySelector('#options-list');
// after
document.querySelector('hk-select [role="listbox"]') /* or */ selectComponent.listboxId;
```

### Dynamic-form auto-save

Password and file fields are no longer written to storage. Restored drafts leave them empty; no code change is needed.

### Tiptap is now an optional peer dependency

Only if you use `hk-editor` or `field.editor()`:

```bash
npm i @tiptap/core @tiptap/pm @tiptap/starter-kit @tiptap/extension-link @tiptap/extension-placeholder @tiptap/extension-image @tiptap/extension-file-handler @tiptap/suggestion
```

### Alert HTML is sanitized

`alert.show({ html })` / `htmlUrl` content now goes through Angular's sanitizer. If you relied on inline `style`
attributes or other stripped markup **that you control**, add `trustedHtml: true`. Never set it for content that
contains user input.

### Hidden dynamic-form fields are disabled

Fields hidden by `showWhen` / `hideWhen` are no longer part of `form.value` or validity. If you need their values,
read `formGroup().getRawValue()`.

### Required checkboxes must be checked

`field.checkbox(..., { required: true })` (and toggles) now use `Validators.requiredTrue`. If you used `required` on
a checkbox to mean "must have a value", remove it.

### `hk-tree` ARIA attributes moved

`role="tree"`, `aria-label` and `aria-labelledby` are on the node container inside `<hk-tree>`, not on the host.
Update tests or styles that target `hk-tree[role="tree"]`.

### Kaizen theme contrast

`primary-content`, `info-content`, `error-content` (dark Kaizen) and `primary-content` (Kaizen light) are now dark
to meet WCAG AA. Override them in your own theme block if you need the previous colours.

### Theme imports

New, previously unreachable paths now resolve:

```css
@import "@hakistack/ng-daisyui/themes/kaizen";       /* or kaizen.css */
@import "@hakistack/ng-daisyui/themes/kaizen-light";
```

## Planned (not released) — keep an eye on these

| Change | Why | Migration |
|---|---|---|
| `@hakistack/ng-daisyui/documents` secondary entry point | keep PDF/document code and its multi-MB lazy chunks out of apps that don't use them | change imports of `PdfViewerComponent`, `DocumentViewerComponent`, `createPdfViewer`, `Document*Renderer`, workspaces… to the new path; root re-exports stay (deprecated) for one minor |
| `[appAutoFocus]` → `[hkAutoFocus]` | consistent `hk` prefix | both selectors work during the deprecation window |
