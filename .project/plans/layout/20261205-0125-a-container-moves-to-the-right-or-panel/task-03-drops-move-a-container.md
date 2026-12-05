---
title: Drops move a container to a place
status: done
depends: [task-01-a-container-opens-as-a-tab.md]
layer: "scena ui/layout"
refs:
  - "[code://packages/scena/src/ui/layout/TabLayout.tsx](../../../../packages/scena/src/ui/layout/TabLayout.tsx) - the strip and body that take the drop"
  - "[code://packages/scena/src/ui/layout/StackHeader.tsx](../../../../packages/scena/src/ui/layout/StackHeader.tsx) - the title strip, which drags its container"
---

## Objective

An activity item, a container's title strip, or a view's header dropped on a place that hosts containers moves it there.

## Files

- `UPDATE: packages/scena/src/sdk/view-drag.ts` - a container drag: `CONTAINER_DRAG_MIME` and its record.
- `UPDATE: packages/scena/src/ui/layout/StackHeader.tsx` - the strip of a container with two or more views drags the container.
- `UPDATE: packages/scena/src/ui/layout/TabLayout.tsx` - a host takes the three drags.
- `UPDATE: packages/scena/src/ui/layout/merge.ts` - `hostView`, which makes a container of one view and opens it.
- `UPDATE: packages/scena/test/ui/hosted.test.tsx` - tests for the three drops.

## Steps

1. Add `CONTAINER_DRAG_MIME` as `application/x-scena-container`, with its start, read and end.
2. Make the strip of a container with two or more views start a container drag.
3. Keep the view drag on a lone view's strip.
4. Make a tab layout take a drop of the three drags when its surface is one that hosts containers.
5. On an activity item or a container, call `openContainer` with the dropped container.
6. On a view, call `hostView`, which places the view in `view:<key>` and opens that container.
7. Mark the strip while such a drag is over the place.

## Validation

- In `test/ui/hosted.test.tsx`, an item dropped on the panel opens its container there.
- A view dropped on the right sidebar sits in `view:<key>`, shown as a tab.
- `pnpm typecheck` and `pnpm test` pass.

## Resume
