---
title: An item merges its container
status: todo
depends: [task-01-the-rail-reorders-by-a-drag.md]
layer: "scena ui/layout"
refs:
  - "[code://packages/scena/src/ui/layout/RailLayout.tsx](../../../../packages/scena/src/ui/layout/RailLayout.tsx) - the drop on an item"
  - "[code://packages/scena/src/ui/layout/StackLayout.tsx](../../../../packages/scena/src/ui/layout/StackLayout.tsx) - the drop on a container's body"
---

## Objective

An activity item dropped on the middle of another item, or on another container's body, moves every view of its container to that container.
An activity item whose container has no view leaves the bar.

## Files

- `CREATE: packages/scena/src/ui/layout/merge.ts` - `mergeContainer(scena, from, to)`, which moves every view.
- `UPDATE: packages/scena/src/ui/layout/RailLayout.tsx` - the middle drop zone, and the items whose container is empty.
- `UPDATE: packages/scena/src/ui/layout/StackLayout.tsx` - a container's body takes a dropped item.
- `CREATE: packages/scena/test/ui/merge.test.tsx` - tests for the merge.

## Steps

1. Write `mergeContainer`, which calls `surfaces.place` for each view of `from`, in its order, with `to`.
2. Append the moved keys to the order of `to`, in its `split.order`.
3. In the rail, treat the middle third of an item as a merge zone, marked `data-drop="into"`.
4. On a drop there, call `mergeContainer` with the two items' `section` values.
5. Make the stack take an `application/x-scena-rail-item` drop on its body, and merge into its own surface.
6. Read the dragged item's `section` from the rail's mounts; ignore an item with no `section`.
7. Leave out of the rail an item whose `section` surface has no mount, and draw it again when one comes.
8. Leave such an item out of the rail's ticks too.

## Validation

- In `test/ui/merge.test.tsx`, a merge moves every view in order.
- The target's own views stay first, and `placed` holds the moves.
- In `test/ui/RailLayout.test.tsx`, an item whose container is empty is not drawn, and a drop on an item's middle merges.
- `pnpm typecheck` and `pnpm test` pass.

## Resume
