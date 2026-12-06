---
title: Views and activity items move by a drag - implemented
date: 2026-12-05
refs:
  - git://v0.10.0 - the release that ships it
  - "[code://packages/scena/src/ui/layout/RailLayout.tsx](../../../../packages/scena/src/ui/layout/RailLayout.tsx)"
  - "[code://packages/scena/src/ui/layout/merge.ts](../../../../packages/scena/src/ui/layout/merge.ts)"
  - "[code://packages/scena/src/sdk/view-drag.ts](../../../../packages/scena/src/sdk/view-drag.ts)"
  - "[code://packages/scena/src/ui/layout/pane-ticks.ts](../../../../packages/scena/src/ui/layout/pane-ticks.ts)"
---

A person drags an activity item along the bar and into the other group, or onto another item to merge its container there.
A view's header drags into another container, or onto the activity bar to go home, and its menu offers "Reset location".

## What was built

- [`code://packages/scena/src/ui/layout/RailLayout.tsx`](../../../../packages/scena/src/ui/layout/RailLayout.tsx) - the rail's drag, its `order`, `top` and `bottom` state, the drop by thirds, and the open on a half-second rest.
- [`code://packages/scena/src/ui/layout/merge.ts`](../../../../packages/scena/src/ui/layout/merge.ts) - `placeView`, `mergeContainer` and `emptied`: an emptied item leaves the bar, and its sidebar shows where the views went.
- [`code://packages/scena/src/sdk/view-drag.ts`](../../../../packages/scena/src/sdk/view-drag.ts) - the view and rail item drag types.
- [`code://packages/scena/src/ui/layout/pane-ticks.ts`](../../../../packages/scena/src/ui/layout/pane-ticks.ts) - "Reset location" while a view is away from home.

## Verified

- `RailLayout.test.tsx`, `merge.test.tsx` and `view-drag.test.tsx` hold the cases. `pnpm release:check` passed for v0.10.0 and v0.10.1.
- Softov checked the drags, the merges and "Reset location" in ahpw on 2026-12-04 and 2026-12-05.

## Departures from the plan

- None.

## Left for later

- A drag on a touch screen - see [deferred.md](deferred.md).
