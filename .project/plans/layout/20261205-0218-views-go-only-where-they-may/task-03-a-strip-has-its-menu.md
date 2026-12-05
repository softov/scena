---
title: A strip has its menu
status: done
depends: []
layer: "scena ui/layout"
refs:
  - "[code://packages/scena/src/ui/layout/TabLayout.tsx#L24-L32](../../../../packages/scena/src/ui/layout/TabLayout.tsx#L24-L32) - the strip's menus"
---

## Objective

A right-click on the empty part of a tab strip opens `tab-group:context`, as its "..." button does.
A container's tab menu offers "Move to" each other place that takes it.

## Files

- `UPDATE: packages/scena/src/ui/layout/TabLayout.tsx` - the strip's right-click, and the container rows.
- `UPDATE: packages/scena/src/ui/layout/merge.ts` - `moveToRows`, the rows of a container's tab.
- `UPDATE: packages/scena/test/ui/hosted.test.tsx` - tests for the two menus.

## Steps

1. Open `tab-group:context` on a right-click on the strip that does not land on a tab.
2. Write `moveToRows(scena, container)`: "Move to left sidebar", "Move to right sidebar" and "Move to panel", without its own place.
3. Add the rows to a container's tab menu, ahead of `tab:context`.

## Validation

- In `test/ui/hosted.test.tsx`, a right-click on the empty strip lists the `tab-group:context` rows.
- A container's tab menu lists "Move to panel" on the right sidebar, and the row moves it.
- `pnpm typecheck` and `pnpm test` pass.

## Resume
