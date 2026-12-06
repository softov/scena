---
title: The right sidebar holds containers - implemented
date: 2026-12-05
refs:
  - git://v0.10.0 - the release that ships it
  - "[code://packages/scena/src/ui/layout/merge.ts](../../../../packages/scena/src/ui/layout/merge.ts)"
  - "[code://packages/scena/src/ui/layout/TabLayout.tsx](../../../../packages/scena/src/ui/layout/TabLayout.tsx)"
  - "[code://packages/scena/src/ui/layout/RailLayout.tsx](../../../../packages/scena/src/ui/layout/RailLayout.tsx)"
  - "[code://packages/scena/src/ui/layout/StackLayout.tsx](../../../../packages/scena/src/ui/layout/StackLayout.tsx)"
  - "[code://packages/scena/src/sdk/mount-surface.ts](../../../../packages/scena/src/sdk/mount-surface.ts)"
  - "[code://packages/scena/src/styles/bar.css](../../../../packages/scena/src/styles/bar.css)"
---

The right sidebar holds containers as the left one does.
Each view there is in a container, so views stack, merge and move with the same drags.
Sessions and pages stay tabs of their own, and a mount with `props.command` is a shortcut on a sidebar's bar.

## What was built

- [`code://packages/scena/src/ui/layout/merge.ts`](../../../../packages/scena/src/ui/layout/merge.ts) - `containerClosable`, `tabClosable` and `closeViews`, and `hostOf` with a view's default place.
  `openTab` keeps the active tab of its place.
  `displayOf` falls back to the container a view was declared in.
- [`code://packages/scena/src/sdk/mount-surface.ts`](../../../../packages/scena/src/sdk/mount-surface.ts) - `policy.defaultPlace` and `MountDisplay.command`.
- [`code://packages/scena/src/ui/layout/TabLayout.tsx`](../../../../packages/scena/src/ui/layout/TabLayout.tsx) - the right bar's drop by thirds, the open on a 500 ms rest, and a shortcut entry that runs its command.
- [`code://packages/scena/src/ui/layout/RailLayout.tsx`](../../../../packages/scena/src/ui/layout/RailLayout.tsx) - a closable container's item has a close, and a tab merges on an item's middle third.
  A click from a portal does not click the item.
- [`code://packages/scena/src/ui/layout/StackLayout.tsx`](../../../../packages/scena/src/ui/layout/StackLayout.tsx) - a stack that takes a drag stops it, so the surface around it cannot refuse it.
- [`code://packages/scena/src/styles/bar.css`](../../../../packages/scena/src/styles/bar.css) - the drop marks, and a tab's badges on its icon at the top or the bottom.
- `ActivityBarItem.tsx` - its menu opens beside its bar entry.

## Verified

- `hosted.test.tsx`, `RailLayout.test.tsx` and `strip.test.tsx` hold the cases. `pnpm release:check` passed for v0.10.0 and v0.10.1, with 564 tests.
- Softov checked the closes, the right bar's merges, F5, the menus and the shortcuts in ahpw on 2026-12-05.

## Departures from the plan

- A default place applies only to the view's own container, `view:<key>`; a view merged into another container does not carry that container to its place.
- `railView` sends a hosted view container home with `closeContainer`, since placing its view there changed nothing.
