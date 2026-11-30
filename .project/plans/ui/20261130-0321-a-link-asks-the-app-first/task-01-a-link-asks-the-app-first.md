---
title: A link asks the app first
status: done
depends: []
layer: "sdk, core/controls, react, ui"
refs:
  - "[code://packages/scena/src/core/builtins.ts#L162-L176](../../../../packages/scena/src/core/builtins.ts#L162-L176) - the `openUrl` command"
  - "[code://packages/scena/src/ui/display/Markdown.tsx#L73-L93](../../../../packages/scena/src/ui/display/Markdown.tsx#L73-L93) - the Markdown root"
  - "[code://packages/scena/src/ui/navigation/Link.tsx](../../../../packages/scena/src/ui/navigation/Link.tsx) - `Link`"
---

## Objective

`scena.links` keeps one gate, and opens a link outside the page only when the gate says yes.
A Markdown link, a `Link` and the `openUrl` command open through it.

## Files

- `CREATE: packages/scena/src/sdk/links.ts` - `LinkGate` and `LinksAPI`.
- `UPDATE: packages/scena/src/sdk/index.ts` - export the link types.
- `UPDATE: packages/scena/src/sdk/scena.ts` - add `links: LinksAPI` to `Scena`.
- `CREATE: packages/scena/src/core/controls/links.ts` - `createLinks`, the gate and `open`.
- `UPDATE: packages/scena/src/core/scena.ts` - build `links` and put it on the instance.
- `UPDATE: packages/scena/src/core/builtins.ts:162-176` - `openUrl` opens through `scena.links.open`.
- `UPDATE: packages/scena/src/react/ScenaProvider.tsx` - add `useOptionalScena`, which is `null` outside a provider.
- `UPDATE: packages/scena/src/ui/display/Markdown.tsx:73-93` - send a web link's click to `scena.links.open`.
- `UPDATE: packages/scena/src/ui/navigation/Link.tsx` - send an outside link's click to `scena.links.open`.
- `CREATE: packages/scena/test/core/links.test.ts` - the gate and `open`.
- `UPDATE: packages/scena/test/ui/Markdown.test.tsx` - a link click goes through the gate.

## Steps

1. Write `LinkGate` as `(url: string) => boolean | Promise<boolean>` in `sdk/links.ts`.
2. Write `LinksAPI` with `setGate(gate): Disposable` and `open(url, target?): Promise<boolean>`.
3. In `createLinks`, keep one gate, and let a second `setGate` replace the first.
4. Make a gate's dispose remove it only while it is the gate.
5. Make `open` await the gate, then call `window.open(url, target, 'noopener,noreferrer')` when the gate says yes or there is none.
6. Return whether the link opened.
7. Add `links` to `Scena` and to `createScena`.
8. Make the `openUrl` command call `scena.links.open`.
9. Add `useOptionalScena` beside `useScena`.
10. In `Markdown`, handle `click` and `auxclick` on the root for an `a[data-kind="web"]`.
11. When a Scena instance is there and the event is not prevented, prevent it and call `scena.links.open`.
12. In `Link`, do the same for an outside link, after the caller's `onClick`.
13. Add the tests that *Validation* lists.

## Validation

- `packages/scena/test/core/links.test.ts`:
  - Without a gate, `open` opens the URL in a new tab.
  - A gate that says no opens nothing, and one that says yes opens the URL.
  - `open` waits for an async gate.
  - A second gate replaces the first, and the first one's dispose leaves the second.
  - The `openUrl` command goes through the gate.
- `packages/scena/test/ui/Markdown.test.tsx`:
  - Inside a provider, a click on a web link calls the gate and the browser does not follow the link.
  - A middle click goes through the gate too.
  - Outside a provider, a click is not prevented.
- Run `pnpm typecheck`, `pnpm lint` and `pnpm test`. Expect all three to pass.

## Resume

Done on 2026-11-30.
The `openUrl` command now opens with `noopener,noreferrer`, as `Markdown` and `Link` do.

