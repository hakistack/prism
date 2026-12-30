# ADR-0012 — `packages/` + `apps/`; every framework is a first-class product kind

**Status:** Accepted, applied 2026-12-22. Supersedes [ADR-0004](0004-keep-folder-layout.md).

## Context
ADR-0004 kept the Angular CLI layout (`projects/hakistack/*`) until "a third product kind arrives that does not fit
`projects/`". It arrived: `@hakistack/solid-daisyui`, a SolidJS 2 library with a toolchain (Vite 8, Vitest 5,
TypeScript 7) that cannot share versions with Angular 21's. The repository is now the home of all Hakistack libraries,
not an Angular workspace with extras.

## Decision
- `packages/<name>` for everything published, `apps/<name>` for everything private. The folder is the unscoped npm name.
- `scripts/workspace/products.mjs` gains the kind `npm-solid-library`; boundaries, validation, release and publish are
  driven by that list, so they needed no framework-specific code beyond reading `.tsx`.
- A library whose toolchain conflicts with the root's is an npm workspace (ADR-0003); npm nests its versions.
- Angular CLI still builds the Angular libraries; `angular.json` only points at the new folders.
- Unchanged: npm names, versions, tags, `dist/hakistack/<name>`, script names, `hakistack-engine/`.

## Consequences
- `repository.directory` and `homepage` in the manifests changed; published versions keep the old links until their next
  release.
- Open branches must rebase across the rename (`git` follows it; new files under `projects/` have to be moved by hand).
- Dated audits, the migration plan, changelogs and older ADRs keep the old paths: they describe the past.
