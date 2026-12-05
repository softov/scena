---
title: A view names its default place
status: done
depends: []
layer: "scena sdk, ui/layout"
refs:
  - "[code://packages/scena/src/sdk/mount-surface.ts](../../../../packages/scena/src/sdk/mount-surface.ts) - `MountPolicy`"
  - "[code://packages/scena/src/ui/layout/merge.ts](../../../../packages/scena/src/ui/layout/merge.ts) - `hostOf`, `setHosted`, `reopenHosted`, `viewItems`"
---

## Objective

A view declared in its own container, `view:<key>`, opens in the place its `policy.defaultPlace` names, until a person moves the container.

## Files

- `UPDATE: packages/scena/src/sdk/mount-surface.ts` - `MountPolicy.defaultPlace`.
- `UPDATE: packages/scena/src/ui/layout/merge.ts` - `hostOf` falls back to the default place; a move to the left writes `sidebar:left` when a default place exists; `reopenHosted` opens default containers and closes empty tabs.
- `UPDATE: packages/scena/test/ui/hosted.test.tsx` - tests for the default place, a move away from it, a reload and an empty tab.

## Steps

1. Add `defaultPlace` to `MountPolicy`, with a comment on what it does.
2. Make `hostOf` read `hosted`, then the default place of the container's first view.
3. Treat `sidebar:left` in `hosted` as no host.
4. Write `sidebar:left` in `setHosted` when the container has a default place.
5. Make `reopenHosted` open the tab of each container with a default place.
6. Close a container's tab with the move reason when its container has no views.

## Validation

- `pnpm test` passes, with the new tests.
- `tsc --noEmit` passes.

## Resume

Done 2026-12-05.
