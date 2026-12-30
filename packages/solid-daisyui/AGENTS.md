# AGENTS.md — @hakistack/solid-daisyui

SolidJS **2** (not React, not Solid 1.x). Read `node_modules/solid-js/CHEATSHEET.md` before writing components.

```bash
npm run test:solid · typecheck:solid · build:solid · validate:solid · test:consumer:solid   # from the repo root
npx vitest run -t "wizard"                                                                  # one test, from this folder
```

## Invariants
1. **No app knowledge.** No router, HTTP, i18n library or storage beyond `localStorage` keys the app names. Text comes from
   `useUi().labels`; add a key to `config/labels.ts` for every new string.
2. **Controlled API**: `value` + `onChange(value)`. State the consumer may own (sort, filters, page…) has an `onX`; when it
   is given, the component must not do that work itself.
3. **Zero reactivity diagnostics.** The test setup fails on any `[CODE]` Solid prints. Fix the read; never `untrack` it.
   The one deliberate exception is `createOnce` (content factories of tabs, steps and alerts).
4. **Accessible by construction**: every interactive component has an axe assertion and a keyboard test.
5. **Panels go through `Popover`** (top layer + CSS anchor positioning), dialogs through native `<dialog>`: no z-index races.
6. **Icons** are added one by one in `src/icons.ts`, never from the `@lucide/solid` barrel.
7. **File names must differ by more than case** (`Calendar.tsx` / `calendar.ts` resolve to one file on macOS).
8. Relative imports carry their emitted extension (`.js`, or `.jsx` for `.tsx`): `tsc` output is shipped as is.
