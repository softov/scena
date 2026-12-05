---
title: A tab moves into a container
status: done
depends: [task-01-a-view-goes-only-where-it-may.md]
layer: "scena ui/layout"
refs:
  - "[code://packages/scena/src/ui/layout/StackLayout.tsx](../../../../packages/scena/src/ui/layout/StackLayout.tsx) - a container's drops"
  - "[code://packages/scena/src/ui/layout/RailLayout.tsx](../../../../packages/scena/src/ui/layout/RailLayout.tsx) - the activity bar"
---

## Objective

A tab of the right sidebar or the panel drops into a container, or onto the activity bar.
A view that reaches the activity bar alone gets an activity item there.

## Files

- `UPDATE: packages/scena/src/ui/layout/StackLayout.tsx` - takes a tab drag.
- `UPDATE: packages/scena/src/ui/layout/RailLayout.tsx` - takes a view's tab, and draws an item for each `view:<key>` container on the left.
- `UPDATE: packages/scena/src/ui/layout/merge.ts` - `railView`, which makes the container and shows it on the left.
- `UPDATE: packages/scena/test/ui/hosted.test.tsx` - tests for the drops and the item.

## Steps

1. Make a stack take a container's tab from another surface, and merge that container in.
2. Make a stack take a declared view's tab, and place the view in it.
3. Close a container's tab and its `hosted` entry when it merges.
4. Make the rail take a declared view's tab, and call `railView` with it.
5. Make `railView` place the view in `view:<key>`, and show that container on the left.
6. Draw a rail item for each `view:<key>` with a view and no host, from the view's title and icon.
7. Make that item drag, merge and move as any item.

## Validation

- In `test/ui/hosted.test.tsx`, a container's tab dropped on a stack merges into it.
- A view's tab dropped on the rail gets an item, and its container shows on the left.
- `pnpm typecheck` and `pnpm test` pass.

## Resume
