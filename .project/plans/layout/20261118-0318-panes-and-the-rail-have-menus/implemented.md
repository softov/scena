---
title: Panes and the activity bar have their own menus - implemented
date: 2026-12-06
refs:
  - git://f48959d - the commit that built both tasks, with the container surface
  - git://4072ccb - main at v0.10.3; the menus shipped first in v0.10.0
  - "[code://packages/scena/src/ui/layout/pane-ticks.ts](../../../../packages/scena/src/ui/layout/pane-ticks.ts) - `paneTicks`, `hidePaneRow` and `orderedPanes`, which the three stack menus share"
  - "[code://packages/scena/src/ui/layout/StackLayout.tsx](../../../../packages/scena/src/ui/layout/StackLayout.tsx) - the pane menu in `pane:context` and the background menu in `surface:context`"
  - "[code://packages/scena/src/ui/layout/StackHeader.tsx](../../../../packages/scena/src/ui/layout/StackHeader.tsx) - the `...` menu, which takes its rows from `paneTicks`"
  - "[code://packages/scena/src/ui/layout/RailLayout.tsx](../../../../packages/scena/src/ui/layout/RailLayout.tsx) - the activity bar's menu in `rail:context`, and its hidden items"
  - "[code://packages/scena/src/sdk/layout.ts](../../../../packages/scena/src/sdk/layout.ts) - `rail.hidden` in `SurfaceLayoutState`"
---

A right-click shows the menu of the innermost layer under the pointer, as VS Code does.
A pane's header and its empty body offer to hide that pane and tick every pane.
A stack's background and its title strip tick every pane ahead of the surface's commands.
The activity bar ticks every item an app lets hide, and an unticked item leaves the bar and stays out after a reload.
An app adds its rows to each menu through `pane:context`, `surface:context` and `rail:context`.

## What was built

- [`code://packages/scena/src/ui/layout/pane-ticks.ts`](../../../../packages/scena/src/ui/layout/pane-ticks.ts) - the tick rows and the "Hide '<pane>'" row, written once; the last pane that shows cannot hide.
- [`code://packages/scena/src/ui/layout/StackLayout.tsx`](../../../../packages/scena/src/ui/layout/StackLayout.tsx) - the pane menu and the background menu, each layer stopping the right-click it takes.
- [`code://packages/scena/src/ui/layout/StackHeader.tsx`](../../../../packages/scena/src/ui/layout/StackHeader.tsx) - the `...` menu on the same rows.
- [`code://packages/scena/src/ui/layout/RailLayout.tsx`](../../../../packages/scena/src/ui/layout/RailLayout.tsx) - the rail's menu, `rail.hidden`, and `hideable: false` for an item that never hides.
- [`code://packages/scena/test/ui/StackLayout.test.tsx`](../../../../packages/scena/test/ui/StackLayout.test.tsx) and [`code://packages/scena/test/ui/RailLayout.test.tsx`](../../../../packages/scena/test/ui/RailLayout.test.tsx) - the menus, the ticks and the hidden items.

## Verified

- `pnpm typecheck`, `pnpm test` and eslint pass; the test files above cover both menus and the rail's ticks.
- Softov checked both menus in ahpw with `AHPW_SCENA` on 2026-12-04, with the five changes of that day.
- The menus shipped in v0.10.0, and ahpw runs on them through v0.10.3; its plan `shell/20261118-0318-the-sidebar-and-rail-menus-hold-layout` fills the slots.

## Departures from the plan

- The plan built no row that moves a sidebar, a bar or a view, as its *Answers* say.
- Those rows came with the containers plans of 2026-12-04 and 2026-12-05.
- A pane's empty body opens the pane menu too, and a right-click menu grows to the window's height, as Softov asked on 2026-12-04.
- A pane ends with an empty strip only when its mount says `policy.endSpace: true`.
- A strip on every pane had cut the end of the session list.
- A tree with no branch draws no twisty slot.

## Left for later

- None.
