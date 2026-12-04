---
title: A view drags between containers
status: todo
depends: []
layer: "scena ui/layout"
refs:
  - "[code://packages/scena/src/ui/layout/StackLayout.tsx](../../../../packages/scena/src/ui/layout/StackLayout.tsx) - the pane header drag"
  - "[code://packages/scena/src/ui/layout/pane-ticks.ts](../../../../packages/scena/src/ui/layout/pane-ticks.ts) - the pane menu rows"
  - "[code://packages/scena/src/sdk/tab-drag.ts#L11-L62](../../../../packages/scena/src/sdk/tab-drag.ts#L11-L62) - the tab drag, the pattern for a view drag"
---

## Objective

A view's header drags into another container, or onto an activity item's container, and the view moves there.
A view's header dropped on the activity bar sends the view home.
The pane menu offers "Reset location" while the view is away from home.

## Files

- `CREATE: packages/scena/src/sdk/view-drag.ts` - `VIEW_DRAG_MIME` and the payload: the view key and its surface.
- `UPDATE: packages/scena/src/ui/layout/StackLayout.tsx` - the header sets the view drag too; the body takes a view from another container.
- `UPDATE: packages/scena/src/ui/layout/RailLayout.tsx` - the rail takes a view: on an item it moves into that container, elsewhere it goes home.
- `UPDATE: packages/scena/src/ui/layout/pane-ticks.ts` - `resetLocationRow`.
- `CREATE: packages/scena/test/ui/view-drag.test.tsx` - tests for the three drops and the row.

## Steps

1. Write `VIEW_DRAG_MIME` as `application/x-scena-view`, with `writeViewDrag` and `readViewDrag`.
2. Make the pane header set the view drag beside its index drag.
3. Make a stack body take a view drag from another surface, and call `surfaces.place` with its own surface.
4. Keep the index drag for a reorder inside one stack.
5. Make a rail item's middle zone take a view drag, and place the view in the item's `section`.
6. Make the rest of the rail take a view drag, and place the view at `surfaces.homeOf(key)`.
7. Write `resetLocationRow(scena, mount)`, titled `translate('layout/resetLocation', 'Reset location')`, shown while `homeOf(key)` differs from the mount's surface.
8. Add the row to the pane menu after the hide row.
9. Refuse a view drag in the tab and tab-panel layouts, which do not read the view type.

## Validation

- In `test/ui/view-drag.test.tsx`, a header dropped on another stack moves the view.
- A header dropped on a rail item joins that container.
- A header dropped on the rail goes home.
- "Reset location" shows only for a view away from home, and sends it home.
- `pnpm typecheck` and `pnpm test` pass.

## Resume
