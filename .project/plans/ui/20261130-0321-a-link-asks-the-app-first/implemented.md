---
title: A link asks the app before it opens - implemented
---

## What exists now

- `LinkGate` and `LinksAPI` in `sdk/links.ts`, and `scena.links`, built by `createLinks`.
- `scena.links.setGate(gate)` keeps one gate. A second gate replaces the first, and a gate's dispose removes it only while it is the gate.
- `scena.links.open(url, target)` waits for the gate, then opens the URL with `noopener,noreferrer`. It says whether the URL opened.
- The `openUrl` command opens through `scena.links.open`.
- `useOptionalScena`, which is `null` outside a provider.
- `Markdown` sends a click and a middle click on a web link to `scena.links.open`. `Link` does the same for an outside link, after the caller's `onClick`.
- Outside a provider, or after something prevented the click, the browser follows the link as before.

## Verified

- `pnpm typecheck`, `pnpm lint` and `pnpm test` pass, 483 tests.
- `test/core/links.test.ts` has five cases, and `test/ui/Markdown.test.tsx` three more.

## Departures from the plan

- `openUrl` used `window.open(url, target)` with no features. It now passes `noopener,noreferrer`.
