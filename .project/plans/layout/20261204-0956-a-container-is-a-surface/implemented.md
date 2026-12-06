---
title: A container is a surface - implemented
date: 2026-12-05
refs:
  - git://v0.10.0 - the release that ships it
  - "[code://packages/scena/src/sdk/layout.ts](../../../../packages/scena/src/sdk/layout.ts)"
  - "[code://packages/scena/src/core/graph/mount-surface.ts](../../../../packages/scena/src/core/graph/mount-surface.ts)"
  - "[code://packages/scena/src/ui/layout/ContainersLayout.tsx](../../../../packages/scena/src/ui/layout/ContainersLayout.tsx)"
  - "[code://packages/scena/src/ui/layout/StackLayout.tsx](../../../../packages/scena/src/ui/layout/StackLayout.tsx)"
  - "[code://packages/scena/src/ui/layout/StackHeader.tsx](../../../../packages/scena/src/ui/layout/StackHeader.tsx)"
---

A container is a surface whose views stack, and a sidebar draws the container its `section` names.
A view moved with `surfaces.place` stays in its new container after a reload, and every container draws its title strip.

## What was built

- [`code://packages/scena/src/sdk/layout.ts`](../../../../packages/scena/src/sdk/layout.ts) - `placed`, the views a person moved, by mount key.
- [`code://packages/scena/src/core/graph/mount-surface.ts`](../../../../packages/scena/src/core/graph/mount-surface.ts) - `place` keeps a move in `placed` and `homeOf` returns a mount's declared surface; a saved layout that loads late moves the mounts again.
- [`code://packages/scena/src/ui/layout/ContainersLayout.tsx`](../../../../packages/scena/src/ui/layout/ContainersLayout.tsx) - the `containers` layout, which draws the `section` surface as a stack.
- [`code://packages/scena/src/ui/layout/StackHeader.tsx`](../../../../packages/scena/src/ui/layout/StackHeader.tsx) and `StackLayout.tsx` - the strip on every container; a lone view has no header and fills its container.
- "Close all" closes only what may close, and a surface menu offers only the layouts whose `appliesTo` holds the surface.

## Verified

- `test/core/placed.test.ts`, `ContainersLayout.test.tsx` and `StackLayout.test.tsx` hold the cases. `pnpm release:check` passed for v0.10.0 and v0.10.1.
- Softov checked each container and its strip in ahpw on 2026-12-04 and 2026-12-05.

## Departures from the plan

- The right sidebar and the panel do not use the `containers` layout.
  They keep their tab strip, and a container there is a tab, as [`20261205-0125`](../20261205-0125-a-container-moves-to-the-right-or-panel/plan.md) chose.
