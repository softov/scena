---
title: A bar entry can be a shortcut
status: done
depends:
  - task-03-the-right-bar-merges-containers.md
layer: "scena sdk, ui/layout"
refs:
  - "[code://packages/scena/src/ui/layout/TabLayout.tsx](../../../../packages/scena/src/ui/layout/TabLayout.tsx) - `barEntry` and the pages it draws"
---

## Objective

A mount whose props name a `command` is a shortcut on a sidebar's bar, as the plan's *Answers* set.

## Files

- `UPDATE: packages/scena/src/sdk/mount-surface.ts` - `MountDisplay.command`.
- `UPDATE: packages/scena/src/ui/layout/TabLayout.tsx` - a shortcut's entry runs its command; it is never active, has no close and no page.
- `UPDATE: packages/scena/test/ui/strip.test.tsx` - a test of a shortcut's entry.

## Steps

1. Add `command` to `MountDisplay`.
2. Leave the shortcuts out of the pages that `TabLayout` draws and makes active.
3. Run the command on a click on a shortcut's entry.

## Validation

- `pnpm test` passes.

## Resume

Done 2026-12-05.
