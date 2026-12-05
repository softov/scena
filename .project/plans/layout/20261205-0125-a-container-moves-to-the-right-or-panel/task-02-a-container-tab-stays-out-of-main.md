---
title: A container tab stays out of main
status: done
depends: [task-01-a-container-opens-as-a-tab.md]
layer: "scena sdk, ui/layout, react"
refs:
  - "[code://packages/scena/src/sdk/tab-drag.ts#L57-L63](../../../../packages/scena/src/sdk/tab-drag.ts#L57-L63) - `canMoveTo`"
  - "[code://packages/scena/src/ui/layout/TabPanelLayout.tsx#L694-L810](../../../../packages/scena/src/ui/layout/TabPanelLayout.tsx#L694-L810) - `TabTitle` and its close button"
---

## Objective

A container's tab has no close button, moves only between the places that host containers, and goes home when dropped on the activity bar.

## Files

- `UPDATE: packages/scena/src/sdk/mount-surface.ts` - `MountPolicy` gains `places?: SurfaceName[]`.
- `UPDATE: packages/scena/src/sdk/tab-drag.ts:57-63` - `canMoveTo` reads `places`.
- `UPDATE: packages/scena/src/ui/layout/TabPanelLayout.tsx:694-810` - `TabTitle` draws no close button for `closable: false`.
- `UPDATE: packages/scena/src/ui/layout/TabLayout.tsx` - passes the policy to `TabTitle`.
- `UPDATE: packages/scena/src/ui/layout/RailLayout.tsx` - takes a container's tab drag and calls `closeContainer`.
- `UPDATE: packages/scena/test/ui/hosted.test.tsx` - tests for the three rules.

## Steps

1. Add `places` to `MountPolicy`, with a comment: the surfaces that take the mount; unset takes any.
2. Make `canMoveTo` refuse a surface that `places` lacks.
3. Make `TabTitle` draw no close button when the mount's policy says `closable: false`.
4. Pass the mount's policy from `TabLayout` and `TabPanelLayout` to `TabTitle`.
5. Make the rail take a tab drag whose key starts with `container:`, and call `closeContainer` on the drop.

## Validation

- In `test/ui/hosted.test.tsx`, a container's tab draws no close button.
- `canMoveTo` refuses `main` for a container's tab, and takes the panel.
- A container's tab dropped on the rail goes home.
- `pnpm typecheck` and `pnpm test` pass.

## Resume
