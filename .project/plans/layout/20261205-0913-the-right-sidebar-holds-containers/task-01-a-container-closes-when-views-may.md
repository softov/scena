---
title: A container closes when its views may
status: done
depends: []
layer: "scena ui/layout"
refs:
  - "[code://packages/scena/src/ui/layout/merge.ts](../../../../packages/scena/src/ui/layout/merge.ts) - `containerClosable`, `tabClosable`, `closeViews`, `closedByPerson`"
---

## Objective

A container's tab and its activity item show a close only when the container may close, as the plan's *Answers* set.

## Files

- `UPDATE: packages/scena/src/ui/layout/merge.ts` - `containerClosable`, `tabClosable` and `closeViews`; `closedByPerson` closes the views of a closable container.
- `UPDATE: packages/scena/src/ui/layout/TabLayout.tsx` - the bar's close follows `tabClosable`; the missing `CSSProperties` import.
- `UPDATE: packages/scena/src/ui/layout/TabPanelLayout.tsx` - the tab's close follows `tabClosable`.
- `UPDATE: packages/scena/src/ui/layout/RailLayout.tsx` - an item of a closable container gets a close that runs `closeViews`.
- `UPDATE: packages/scena/test/ui/hosted.test.tsx` - tests for both closes.

## Steps

1. Write `containerClosable` and `tabClosable` in `merge.ts`.
2. Draw the close in both tab layouts and on the activity bar from them.
3. Close the views of a closable container when a person closes its tab.

## Validation

- `pnpm test` passes, with the two new tests in `hosted.test.tsx`.
- `tsc --noEmit` passes.

## Resume

Done 2026-12-05.
