---
title: A bar sits where its state says
status: done
depends: []
layer: "scena sdk, ui/layout, react, styles"
refs:
  - "[code://packages/scena/src/ui/layout/TabLayout.tsx](../../../../packages/scena/src/ui/layout/TabLayout.tsx) - the strip"
---

## Objective

A tab strip and the activity bar follow `strip.position`, `strip.labels` and `rail.labels`.

## Files

- `UPDATE: packages/scena/src/sdk/layout.ts` - `strip` and `rail.labels`.
- `UPDATE: packages/scena/src/ui/layout/TabLayout.tsx` - the strip's position and labels.
- `UPDATE: packages/scena/src/ui/layout/TabPanelLayout.tsx` - `TabTitle` marks a tab with no icon.
- `UPDATE: packages/scena/src/styles/bar.css` - bottom, vertical and icon-only.
- `UPDATE: packages/scena/src/ui/layout/ContainersLayout.tsx` - the activity bar inside, at top or bottom.
- `UPDATE: packages/scena/src/react/DefaultShell.tsx` - no rail beside a left sidebar whose bar is inside.
- `UPDATE: packages/scena/src/ui/layout/RailLayout.tsx` - labels beside the icons.
- `UPDATE: packages/scena/src/ui/layout/merge.ts` - a view item's label as a binding.
- `CREATE: packages/scena/test/ui/strip.test.tsx` - tests for the positions and labels.

## Steps

1. Add `strip` to `SurfaceLayoutState`, and `labels` to `rail`.
2. Turn the tab layout's direction and the strip's data attributes from `strip`.
3. Style the bottom, the vertical and the icon-only strip in `bar.css`.
4. Draw the activity bar inside the left sidebar at top or bottom, in the sidebar's flow.
5. Leave the rail out of the shell when the left sidebar's bar is inside.
6. Draw an item's label beside its icon when `rail.labels` is true.

## Validation

- `test/ui/strip.test.tsx` covers the three positions, the labels and the activity bar inside.
- `pnpm typecheck` and `pnpm test` pass.

## Resume

Done 2026-12-05.
