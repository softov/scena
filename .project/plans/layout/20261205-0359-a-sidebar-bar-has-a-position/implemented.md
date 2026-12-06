---
title: A sidebar's bar has a position and labels - implemented
date: 2026-12-05
refs:
  - git://v0.10.0 - the release that ships it
  - "[code://packages/scena/src/sdk/layout.ts](../../../../packages/scena/src/sdk/layout.ts)"
  - "[code://packages/scena/src/ui/layout/RailLayout.tsx](../../../../packages/scena/src/ui/layout/RailLayout.tsx)"
  - "[code://packages/scena/src/ui/layout/rail-tabs.ts](../../../../packages/scena/src/ui/layout/rail-tabs.ts)"
  - "[code://packages/scena/src/ui/layout/TabLayout.tsx](../../../../packages/scena/src/ui/layout/TabLayout.tsx)"
---

Each sidebar's bar is vertical, at the top or at the bottom, and shows labels or icons only, as VS Code's Activity Bar Position.

## What was built

- [`code://packages/scena/src/sdk/layout.ts`](../../../../packages/scena/src/sdk/layout.ts) - `strip.position` and `strip.labels` on a host, and `rail.labels` on the activity bar.
- [`code://packages/scena/src/ui/layout/RailLayout.tsx`](../../../../packages/scena/src/ui/layout/RailLayout.tsx) and [`code://packages/scena/src/ui/layout/rail-tabs.ts`](../../../../packages/scena/src/ui/layout/rail-tabs.ts) - at the top or the bottom, the left sidebar draws the activity items as a tab strip.
  The strip scrolls to the open container and ends with a [...] button.
- [`code://packages/scena/src/ui/layout/TabLayout.tsx`](../../../../packages/scena/src/ui/layout/TabLayout.tsx) - the right sidebar's strip in the three positions; a vertical strip sits on the outer edge, and the body beside it has `min-width: 0`.
- An activity item scena draws for a view binds its translated title through `$/t`.

## Verified

- `RailLayout.test.tsx` and `strip.test.tsx` hold the cases. `pnpm release:check` passed for v0.10.0 and v0.10.1.
- Softov checked both bars in each position in ahpw on 2026-12-05.

## Departures from the plan

- The two bars became one `Bar` component afterwards, in [`20261205-0720`](../20261205-0720-one-bar-draws-both-sidebars/plan.md).

## Left for later

- Labels inline beside a vertical bar's icons - see [deferred.md](deferred.md).
