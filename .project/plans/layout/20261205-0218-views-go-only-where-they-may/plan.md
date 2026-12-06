---
title: Views go only where they may, and tabs move into containers
domain: layout
status: built
priority: medium
created: 2026-12-05
revalidated: 2026-12-05
requires:
  - plans/layout/20261205-0125-a-container-moves-to-the-right-or-panel/plan.md
changes: []
creates: []
refs:
  - git://f48959d - the commit of scena this plan was checked at, with the container plans uncommitted on top
  - file:///github/ahpw/.project/briefs/views-move-between-the-sidebars-and-the-panel.md - the brief this plan finishes for the left sidebar, the right sidebar and the panel
  - "[code://packages/scena/src/sdk/tab-drag.ts#L53-L64](../../../../packages/scena/src/sdk/tab-drag.ts#L53-L64) - `canMoveTo`, which reads `policy.places` by surface name"
  - "[code://packages/scena/src/ui/layout/StackLayout.tsx](../../../../packages/scena/src/ui/layout/StackLayout.tsx) - a container's drops"
  - "[code://packages/scena/src/ui/layout/RailLayout.tsx](../../../../packages/scena/src/ui/layout/RailLayout.tsx) - the activity bar's drops and items"
  - "[code://packages/scena/src/ui/layout/TabLayout.tsx#L24-L32](../../../../packages/scena/src/ui/layout/TabLayout.tsx#L24-L32) - the strip's menus; a right-click on the empty strip opens none"
  - "[code://packages/scena/src/ui/layout/merge.ts](../../../../packages/scena/src/ui/layout/merge.ts) - the moves"
---

## Goal

Each view goes only to the places its policy lists, and a view inside a container is in the place that hosts the container.
A tab of the right sidebar or the panel drops into a container on the left, or onto the activity bar.
A view dropped on the activity bar alone gets an activity item of its own.
The strips of the right sidebar and the panel open a menu on a right-click, and a container's tab offers "Move to".

## Reconnaissance

The files read and the patterns to reuse are the `refs` in the frontmatter, each with its note.

### Searches performed

- `rg -n "TAB_DRAG_MIME|currentTabDrag" packages/scena/src/ui/layout/StackLayout.tsx` - nothing: a container takes no tab.
- In ahpw, a right sidebar view is a declared mount on `sidebar:right`, so `surfaces.place` can move it into a container.

### Gaps

- `policy.places` names surfaces, but a view in a container sits on the container's surface, not on a place.
- `Not found: an activity item for a container no app item opens - searched section in RailLayout.tsx.`

## Answers

| What | Source | Task |
| --- | --- | --- |
| A view's place is its surface, or, in a container, the container's host; a window counts as `main` | (defaulted: `places` names the four places a person sees) | 01 |
| Every move checks the moved view's `places`: a drag over a refusing place shows no drop | Softov, 2026-12-05: "some can be on main and on the others surfaces. while some can only be on main. and others can only be on right or left sidebars" | 01 |
| A container's tab dropped into a container merges it there; a view's tab dropped there joins it | Softov, 2026-12-05: "I cannot drag from right to left inside another view" | 02 |
| A view's tab dropped on the activity bar becomes a container `view:<key>` with an activity item drawn from the view's title and icon | Softov, 2026-12-05: "The views shown on sidebar right I cannot drag then to activity menu" | 02 |
| A right-click on the empty part of a tab strip opens the strip's menu, `tab-group:context` | Softov, 2026-12-05: "right sidebar is missing the context menu" | 03 |
| A container's tab menu holds "Move to" the other places that take it | Softov, 2026-12-03: the brief's \"Move to\" row | 03 |
| A container brought back to the left sidebar stays a container there; a lone view's container gets scena's item | (defaulted: "Move to left sidebar" keeps the container as the person made it; "Reset location" sends a view home) | 02, 03 |
| A container takes its drops before its content, so a tree that takes file drops does not swallow a view | Softov, 2026-12-05: "It show the drop line. but does not drop" | 02 |
| A drop into a container shows a tinted half of the view it lands by, as a tab group does, in place of a line | Softov, 2026-12-05: "its possible to instead a line a \"overlay\" mostly like vscode or when dropping on tab group?" | 02 |
| A right-click anywhere on the tab bar but a tab, its [...] button included, opens the strip's menu | Softov, 2026-12-05: "if its on the '...' area it does not" | 03 |

## Tasks

| Task | Status | Depends on |
| --- | --- | --- |
| [01 - A view goes only where it may](task-01-a-view-goes-only-where-it-may.md) | done | - |
| [02 - A tab moves into a container](task-02-a-tab-moves-into-a-container.md) | done | 01 |
| [03 - A strip has its menu](task-03-a-strip-has-its-menu.md) | done | - |

## Risks and tradeoffs

- An activity item that scena draws for `view:<key>` has no badges: an app's item has them, a view's has none.

## Resume state

- **Done so far:** the three tasks, 2026-12-05. `pnpm typecheck`, `pnpm test` and eslint pass.
- **Next action:** none. Built and shipped in scena v0.10.0, released on 2026-12-05; [implemented.md](implemented.md) says what exists.
- **Open questions:** none.
- **Watch out for:** a right sidebar view in ahpw is mounted again when its setting changes; `placed` must still apply.

## Final verification checklist

- [x] `pnpm typecheck`, `pnpm test` and eslint pass.
- [ ] In ahpw, the Sessions tab on the right drops into the Explorer on the left.
- [ ] Changes dragged from the right sidebar onto the activity bar gets an item there.
- [ ] Sessions cannot be dropped on `main`; Changes can.
- [ ] A right-click on the right sidebar's strip opens its menu.
