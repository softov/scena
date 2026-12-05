---
title: Fixes from the first check
status: done
depends:
  - task-03-the-right-bar-merges-containers.md
layer: "scena ui/layout"
refs:
  - "[code://packages/scena/src/react/SurfaceArea.tsx](../../../../packages/scena/src/react/SurfaceArea.tsx) - its `dragover` sets `dropEffect` to `none` for a tab its policy refuses"
---

## Objective

The four faults that Softov found in ahpw on 2026-12-05 are fixed, as the plan's *Answers* set.

## Files

- `UPDATE: packages/scena/src/ui/layout/merge.ts` - `openTab` keeps the active tab and the focus; `displayOf` falls back to the declared container.
- `UPDATE: packages/scena/src/ui/layout/StackLayout.tsx` - a taken `dragover` stops there.
- `UPDATE: packages/scena/src/ui/layout/RailLayout.tsx` - a tab drag opens an item on rest, and merges on its middle third.
- `UPDATE: packages/scena/src/ui/navigation/ActivityBarItem.tsx` - the menu opens beside the bar entry, as the item takes no box.
- `UPDATE: packages/scena/test/ui/hosted.test.tsx` - tests for the active tab, the fallback title and the drop over a stack.
- `UPDATE: packages/scena/test/ui/RailLayout.test.tsx` - a test for a click in an item's menu.

## Steps

1. Restore the host's active tab and the focus after `openTab` opens a tab.
2. Stop a `dragover` that the stack takes.
3. Open an item on rest and merge on its middle third for a tab drag.
4. Take a missing title or icon from the container that declared the view.
5. Open an item's menu beside its bar entry.
6. Ignore a click on an entry that comes from outside its element, as from a portal.

## Validation

- `pnpm test` passes; the drop test fails without the fix to `StackLayout.tsx`.

## Resume

Done 2026-12-05.
