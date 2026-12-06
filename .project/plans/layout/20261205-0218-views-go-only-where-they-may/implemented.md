---
title: Views go only where they may, and tabs move into containers - implemented
date: 2026-12-05
refs:
  - git://v0.10.0 - the release that ships it
  - "[code://packages/scena/src/ui/layout/merge.ts](../../../../packages/scena/src/ui/layout/merge.ts)"
  - "[code://packages/scena/src/ui/layout/StackLayout.tsx](../../../../packages/scena/src/ui/layout/StackLayout.tsx)"
  - "[code://packages/scena/src/ui/layout/RailLayout.tsx](../../../../packages/scena/src/ui/layout/RailLayout.tsx)"
  - "[code://packages/scena/src/ui/layout/TabLayout.tsx](../../../../packages/scena/src/ui/layout/TabLayout.tsx)"
---

A view goes only to the places its `policy.places` lists, and a view in a container is in the place that hosts the container.
A tab of the right sidebar or the panel drops into a container on the left or onto the activity bar.
The strips of those places have their menu.

## What was built

- [`code://packages/scena/src/ui/layout/merge.ts`](../../../../packages/scena/src/ui/layout/merge.ts) - `placeOfSurface`, `mayGo` and `containerMayGo`, which every drop reads; `moveToRows`, the "Move to" rows of a container's tab.
- [`code://packages/scena/src/ui/layout/StackLayout.tsx`](../../../../packages/scena/src/ui/layout/StackLayout.tsx) - a container takes a tab before its content does, and shows a tinted half of the view it lands by.
- [`code://packages/scena/src/ui/layout/RailLayout.tsx`](../../../../packages/scena/src/ui/layout/RailLayout.tsx) - a view's tab dropped on the activity bar becomes a container `view:<key>`, with an item from the view's title and icon.
- [`code://packages/scena/src/ui/layout/TabLayout.tsx`](../../../../packages/scena/src/ui/layout/TabLayout.tsx) - a right-click anywhere on the tab bar but a tab opens `tab-group:context`.

## Verified

- `places.test.tsx`, `StackLayout.test.tsx` and `TabLayout.test.tsx` hold the cases. `pnpm release:check` passed for v0.10.0 and v0.10.1.
- Softov checked the places, the drops and the strip menu in ahpw on 2026-12-05.

## Departures from the plan

- None.
