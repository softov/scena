---
title: A container always has its strip
status: done
depends: []
layer: "scena ui/layout"
refs:
  - "[code://packages/scena/src/ui/layout/StackLayout.tsx](../../../../packages/scena/src/ui/layout/StackLayout.tsx) - the pane headers"
  - "[code://packages/scena/src/ui/layout/StackHeader.tsx](../../../../packages/scena/src/ui/layout/StackHeader.tsx) - the strip, and its `Details` fallback"
  - "[code://packages/scena/src/ui/layout/SingleLayout.tsx#L8-L35](../../../../packages/scena/src/ui/layout/SingleLayout.tsx#L8-L35) - how a lone mount's title and buttons draw today"
---

## Objective

A stack with one shown view draws its strip and the view, with no header for the view.
The view's buttons sit on the strip, at the right, before the `...` button.

## Files

- `UPDATE: packages/scena/src/ui/layout/StackLayout.tsx` - no pane header when one view shows; the strip gets the view's buttons.
- `UPDATE: packages/scena/src/ui/layout/StackHeader.tsx` - takes buttons to draw, and falls back to the first view's title.
- `UPDATE: packages/scena/test/ui/StackLayout.test.tsx` - tests for the lone view.

## Steps

1. In `StackLayout`, count the views that show after `stack.hidden`.
2. With one view showing, draw its body under the strip, with no pane header and no divider.
3. Pass that view's `actions` to `StackHeader`, which draws them with `HeaderAction` before the `...` button.
4. Make the strip title `stack.container.title`, or the first view's title from `resolveMountTitle`, in place of `Details`.
5. Keep the right-click on the strip opening the background menu, with the ticks.

## Validation

- In `test/ui/StackLayout.test.tsx`, one view draws no `.oo-stack-header`.
- Its button sits in the strip and runs its command.
- Two views draw both headers.
- A strip with no container title shows the first view's title.
- `pnpm typecheck` and `pnpm test` pass.

## Resume
