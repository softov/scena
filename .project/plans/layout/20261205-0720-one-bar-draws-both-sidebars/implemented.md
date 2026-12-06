---
title: One bar draws both sidebars - implemented
date: 2026-12-05
refs:
  - git://v0.10.0 - the release that ships it
  - "[code://packages/scena/src/ui/layout/Bar.tsx](../../../../packages/scena/src/ui/layout/Bar.tsx)"
  - "[code://packages/scena/src/ui/layout/RailLayout.tsx](../../../../packages/scena/src/ui/layout/RailLayout.tsx)"
  - "[code://packages/scena/src/ui/layout/TabLayout.tsx](../../../../packages/scena/src/ui/layout/TabLayout.tsx)"
  - "[code://packages/scena/src/styles/bar.css](../../../../packages/scena/src/styles/bar.css)"
---

The activity bar and the right sidebar's strip are one `Bar` component, drawn the same way and at the same size on both sides.
It has a main and a secondary group, a [...] button, and a close that floats on an entry's inner side on hover.

## What was built

- [`code://packages/scena/src/ui/layout/Bar.tsx`](../../../../packages/scena/src/ui/layout/Bar.tsx) - the bar's entries, groups, marks and [...] button, vertical or as a tab strip.
- [`code://packages/scena/src/ui/layout/RailLayout.tsx`](../../../../packages/scena/src/ui/layout/RailLayout.tsx) - the activity bar draws its items through `Bar`.
- [`code://packages/scena/src/ui/layout/TabLayout.tsx`](../../../../packages/scena/src/ui/layout/TabLayout.tsx) - a sidebar's strip draws through `Bar`; `props.group: 'secondary'` puts a mount in the secondary group; `main` and the panel keep their own strip.
- [`code://packages/scena/src/styles/bar.css`](../../../../packages/scena/src/styles/bar.css) - the bar's look, with no fill or edge line of its own.

## Verified

- `strip.test.tsx` and `RailLayout.test.tsx` hold the cases. `pnpm release:check` passed for v0.10.0 and v0.10.1.
- Softov checked both bars in ahpw on 2026-12-05: "1 its working".

## Departures from the plan

- None.
