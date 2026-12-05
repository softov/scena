---
title: A container opens as a tab
status: done
depends: []
layer: "scena ui/layout, sdk"
refs:
  - "[code://packages/scena/src/ui/layout/merge.ts](../../../../packages/scena/src/ui/layout/merge.ts) - the moves, where the container moves join"
  - "[code://packages/scena/src/ui/register.ts#L26-L37](../../../../packages/scena/src/ui/register.ts#L26-L37) - where `ContainerView` registers"
---

## Objective

`openContainer(scena, container, host)` shows a container as a tab of a place's strip, and keeps it there after a reload.
`closeContainer(scena, container)` sends it back to the left sidebar.

## Files

- `CREATE: packages/scena/src/ui/layout/ContainerView.tsx` - draws one container surface as a stack.
- `UPDATE: packages/scena/src/ui/register.ts:26-37` - registers `ContainerView`.
- `UPDATE: packages/scena/src/sdk/layout.ts` - `ScenaLayout` gains `hosted?: Record<string, SurfaceName>`.
- `UPDATE: packages/scena/src/ui/layout/merge.ts` - `openContainer`, `closeContainer`, `hostOf` and `reopenHosted`.
- `UPDATE: packages/scena/src/ui/layout/RailLayout.tsx` - an item whose container is hosted elsewhere is not drawn.
- `CREATE: packages/scena/test/ui/hosted.test.tsx` - tests for the tab, the bar and a reload.

## Steps

1. Write `ContainerView({ surface })`, which draws `<SurfaceArea surface={surface} layout="stack" />`.
2. Add `hosted` to `ScenaLayout`, with a comment: the place a person moved a container to, outside the left sidebar.
3. Write `openContainer`, which opens `container:<c>` on the host with `ContainerView` and the policy `{ closable: false, places: [the hosts] }`.
4. Take the tab's title and icon from the activity item of `c`, else `stack.container`, else the first view.
5. Make `openContainer` write `hosted[c]`, show the host and focus the tab.
6. Make `openContainer` move a left sidebar that showed `c` to the next shown item's container.
7. Write `closeContainer`, which closes the tab and removes `hosted[c]`.
8. Write `reopenHosted(scena)`, which opens the tab of each `hosted` entry that has none; call it when the layout loads.
9. Leave an item out of the rail while `hosted` has its `section`.

## Validation

- In `test/ui/hosted.test.tsx`, `openContainer` opens one tab, and `hosted` holds the container.
- The tab draws the container's views, and the rail no longer draws its item.
- `closeContainer` removes the tab and the entry, and the item comes back.
- A layout that loads with `hosted` opens the tab.
- `pnpm typecheck` and `pnpm test` pass.

## Resume
