---
title: A container moves to the right sidebar or the panel - implemented
date: 2026-12-05
refs:
  - git://v0.10.0 - the release that ships it
  - "[code://packages/scena/src/ui/layout/merge.ts](../../../../packages/scena/src/ui/layout/merge.ts)"
  - "[code://packages/scena/src/ui/layout/ContainerView.tsx](../../../../packages/scena/src/ui/layout/ContainerView.tsx)"
  - "[code://packages/scena/src/ui/layout/host-drops.ts](../../../../packages/scena/src/ui/layout/host-drops.ts)"
  - "[code://packages/scena/src/sdk/mount-surface.ts](../../../../packages/scena/src/sdk/mount-surface.ts)"
---

A person drags a container from the left sidebar to the right sidebar or the panel, and back.
There it is a tab of that place's strip, which draws the container, and it never goes to `main`.
A view dragged there alone becomes a container of its own.

## What was built

- [`code://packages/scena/src/ui/layout/merge.ts`](../../../../packages/scena/src/ui/layout/merge.ts) - `hosted` in the saved layout, `openContainer`, `closeContainer`, `hostView` and `reopenHosted`, which opens each hosted tab again once its container has a view.
- [`code://packages/scena/src/ui/layout/ContainerView.tsx`](../../../../packages/scena/src/ui/layout/ContainerView.tsx) - the tab's component, which draws the container.
- [`code://packages/scena/src/ui/layout/host-drops.ts`](../../../../packages/scena/src/ui/layout/host-drops.ts) - an activity item, a strip or a view header dropped on the right sidebar or the panel.
- [`code://packages/scena/src/sdk/mount-surface.ts`](../../../../packages/scena/src/sdk/mount-surface.ts) - `policy.places`; a tab layout draws no close for `closable: false`.

## Verified

- `hosted.test.tsx` holds the cases. `pnpm release:check` passed for v0.10.0 and v0.10.1.
- Softov checked the moves and F5 in ahpw on 2026-12-05.

## Departures from the plan

- A container's tab closes only when its views may, as [`20261205-0913`](../20261205-0913-the-right-sidebar-holds-containers/plan.md) chose; an app's container moves instead.
- `openContainer` writes `hosted` before it opens the tab, so `reopenHosted` does not close the new tab as hosted elsewhere.

## Left for later

- An icon-only strip on the panel - see [deferred.md](deferred.md).
