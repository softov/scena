---
title: The rail reorders by a drag
status: todo
depends: []
layer: "scena ui/layout, sdk"
refs:
  - "[code://packages/scena/src/ui/layout/RailLayout.tsx](../../../../packages/scena/src/ui/layout/RailLayout.tsx) - the groups and the item wrappers"
  - "[code://packages/scena/src/sdk/layout.ts](../../../../packages/scena/src/sdk/layout.ts) - `rail`, which gains the order and the groups"
---

## Objective

An activity item drags to a new place in its group, or into the other group.
The rail keeps the order and the groups in its layout state, so they hold after a reload.

## Files

- `UPDATE: packages/scena/src/sdk/layout.ts` - `rail` gains `order?: string[]`, `top?: string[]` and `bottom?: string[]`.
- `UPDATE: packages/scena/src/ui/layout/RailLayout.tsx` - the item wrappers drag and take drops; the groups read the kept order.
- `UPDATE: packages/scena/test/ui/RailLayout.test.tsx` - tests for the order and the groups.

## Steps

1. Add `order`, `top` and `bottom` to the `rail` state, each with a comment.
2. Put a mount in the bottom group when `rail.bottom` holds its key.
3. Put it there too when it says `pos: 'bottom'` and `rail.top` lacks its key.
4. Sort each group by `rail.order`, and put a key that `order` lacks at its mount-order place.
5. Make each item wrapper `draggable`, unless the mount's `policy.movable` is `false`.
6. Set `application/x-scena-rail-item` to the item key on a drag start.
7. On a drag over a wrapper, mark the edge nearest the pointer, before or after, with `data-drop`.
8. On a drop, write the new `order`, and move the key to `top` or `bottom` when its group changed.
9. Refuse a drop after an item whose `policy.movable` is `false`.
10. Take a drop on the empty part of a group, at the end of that group.

## Validation

- In `test/ui/RailLayout.test.tsx`, a drop before another item reorders.
- A drop in the other group moves the item there.
- An unmovable item does not drag, and takes no drop after it.
- A rail drawn with a kept `order` and `bottom` shows them.
- `pnpm typecheck` and `pnpm test` pass.

## Resume
