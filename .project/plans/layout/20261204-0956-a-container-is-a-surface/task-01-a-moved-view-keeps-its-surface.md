---
title: A moved view keeps its surface
status: done
depends: []
layer: "scena sdk, core"
refs:
  - "[code://packages/scena/src/core/graph/mount-surface.ts#L96-L129](../../../../packages/scena/src/core/graph/mount-surface.ts#L96-L129) - `mount`, which reads `decl.surface`"
  - "[code://packages/scena/src/core/graph/mount-surface.ts#L326-L341](../../../../packages/scena/src/core/graph/mount-surface.ts#L326-L341) - `move`"
  - "[code://packages/scena/src/core/scena.ts#L43-L60](../../../../packages/scena/src/core/scena.ts#L43-L60) - the registry is made before the layout API, so the two are joined after both exist"
---

## Objective

A declared mount that `surfaces.place` moves stays on its new surface after a reload.
`surfaces.move` keeps nothing, as today.
`surfaces.homeOf(key)` returns the surface its code declared.

## Files

- `UPDATE: packages/scena/src/sdk/layout.ts:169-171` - `ScenaLayout` gains `placed?: Record<string, SurfaceName>`.
- `UPDATE: packages/scena/src/sdk/mount-surface.ts:190-195` - `MountSurfaceRegistry` gains `place(key, surface)` and `homeOf(key)`.
- `UPDATE: packages/scena/src/core/graph/mount-surface.ts:96-129` - `mount` puts a declared mount on its `placed` surface.
- `UPDATE: packages/scena/src/core/graph/mount-surface.ts:326-341` - `place`, which moves a declared mount and reports it.
- `UPDATE: packages/scena/src/core/scena.ts:43-60` - joins the registry to the layout: `placed` in, moves out.
- `CREATE: packages/scena/test/core/placed.test.ts` - tests for a kept move.

## Steps

1. Add `placed?: Record<string, SurfaceName>` to `ScenaLayout`, with a comment: the surface a person moved a declared mount to.
2. Give the registry an internal `setPlaced(placed)`, which keeps the map and moves each declared mount whose surface differs.
3. Make `mount` use `placed[decl.key]` as the surface, and `decl.surface` when `placed` has no entry.
4. Write `place(key, surface)`, which calls `move` and reports the key and the new surface to an internal `onPlace` listener.
5. Pass `undefined` to the listener when the new surface is the declared one.
6. In `core/scena.ts`, call `setPlaced` with the layout's `placed`, and again on each layout change.
7. In `core/scena.ts`, write each reported move into `placed` with `layout.patch`, and remove the key for `undefined`.
8. Add `homeOf(key)` to the registry, returning `decl.surface` for a declared mount and `undefined` otherwise.
9. Leave a mount opened by `surfaces.open` out of `placed`: an app keeps its tabs, as ahpw's `keepTabs` does.

## Validation

- In `test/core/placed.test.ts`, `place` writes `placed`, and `move` does not.
- A `place` home removes the key, and `homeOf` returns the declared surface.
- A layout that loads after the mount moves it to its `placed` surface.
- A mount that code declares after `placed` loads starts on its `placed` surface.
- `pnpm typecheck` and `pnpm test` pass.

## Resume
