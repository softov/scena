---
title: A view goes only where it may
status: done
depends: []
layer: "scena sdk, ui/layout"
refs:
  - "[code://packages/scena/src/sdk/tab-drag.ts#L53-L64](../../../../packages/scena/src/sdk/tab-drag.ts#L53-L64) - `canMoveTo`"
  - "[code://packages/scena/src/ui/layout/merge.ts](../../../../packages/scena/src/ui/layout/merge.ts) - the moves"
---

## Objective

`placeOfSurface` names the place a surface is in, and every move refuses a place that the moved view's `places` lacks.

## Files

- `UPDATE: packages/scena/src/sdk/tab-drag.ts:53-64` - `canMoveTo` reads `places` by place; a window counts as `main`.
- `UPDATE: packages/scena/src/ui/layout/merge.ts` - `placeOfSurface` and `mayGo`.
- `UPDATE: packages/scena/src/ui/layout/StackLayout.tsx` - a refused view shows no drop.
- `UPDATE: packages/scena/src/ui/layout/RailLayout.tsx` - the same.
- `UPDATE: packages/scena/src/ui/layout/host-drops.ts` - the same.
- `CREATE: packages/scena/test/ui/places.test.tsx` - tests for the places.

## Steps

1. Write `placeOfSurface(scena, surface)`, which names a host itself and a window `main`.
2. Make it name a container by its host, or `sidebar:left` when it has none.
3. Write `mayGo(scena, key, surface)`, which reads the mount's `places` against `placeOfSurface`.
4. Make `canMoveTo` count `window:<id>` as `main` when it reads `places`.
5. Check `mayGo` in the stack, rail and host drops before they take a view.
6. Check every view of a container before a merge or a move of the whole container.

## Validation

- In `test/ui/places.test.tsx`, the panel refuses a view whose places are the two sidebars.
- A view in a container on the right is in `sidebar:right`.
- `pnpm typecheck` and `pnpm test` pass.

## Resume
