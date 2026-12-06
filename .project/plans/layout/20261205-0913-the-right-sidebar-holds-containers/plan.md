---
title: The right sidebar holds containers
domain: layout
status: built
priority: medium
created: 2026-12-05
revalidated: 2026-12-05
requires:
  - plans/layout/20261205-0720-one-bar-draws-both-sidebars/plan.md
changes: []
creates: []
refs:
  - git://6556773 - the commit of scena this plan was checked at
  - "[code://packages/scena/src/ui/layout/merge.ts](../../../../packages/scena/src/ui/layout/merge.ts) - hosted containers, their tabs, moves and closes"
  - "[code://packages/scena/src/ui/layout/TabLayout.tsx](../../../../packages/scena/src/ui/layout/TabLayout.tsx) - the right sidebar's bar and its drops"
  - "[code://packages/scena/src/ui/layout/RailLayout.tsx](../../../../packages/scena/src/ui/layout/RailLayout.tsx) - the drop by thirds and the open on rest to copy"
  - "[code://packages/scena/src/ui/layout/host-drops.ts](../../../../packages/scena/src/ui/layout/host-drops.ts) - what a host of containers takes"
---

## Goal

The right sidebar holds containers as the left one does.
Each view there is in a container, so views stack, merge and move with the same drags as on the left.
Sessions and pages stay tabs of their own.
This is the scena part of step 2 in the brief *Views and their containers move between the sidebars and the panel*, in ahpw.

## Answers

| What | Source | Task |
| --- | --- | --- |
| A container may close only when it is a `view:<key>` container and all its views may close; closing it closes its views | Softov, 2026-12-05: "a closable panel, like tools. moved from right to left. on left it does not show the x", "a not closable. like automation, when moved to right show the x" | 01 |
| An app's container, or one holding a view that may not close, has no close; it moves instead | (defaulted: as VS Code's view containers) | 01 |
| A closed container keeps where it is hosted, so its view opens there again | (defaulted: a view remembers its place, as in VS Code) | 01 |
| An activity item of a closable container shows the floating close | Softov, 2026-12-05, as the first row | 01 |
| A view declares the place of its container until a person moves it, with `policy.defaultPlace` | (defaulted: no container is made and placed at each load, so no race with the saved layout) | 02 |
| A container moved to the left sidebar from its default place is kept there, as `hosted` names `sidebar:left` | (defaulted: the default place would bring it back otherwise) | 02 |
| A container's tab whose container has no views closes; it opens again when a view comes back | (defaulted: an empty tab draws nothing) | 02 |
| A container's tab sits in the bar's secondary group, after sessions and pages | Softov, 2026-12-05: chose "A" | 03 |
| On the right bar, a drop on the middle third of a container's entry merges into it; before or after places a new container there | (defaulted: as the activity bar's drop by thirds) | 03 |
| A drag that rests on a container's entry for 500 ms opens it, so the drop can land on its body | Softov, 2026-12-04, as on the activity bar | 03 |
| A session or a page takes no merge | (defaulted: a page is not a container) | 03 |
| A tab that opens for a reload or as its views come keeps the active tab of its place | Softov, 2026-12-05: "sidebar right does not remember what was open when F5" | 04 |
| A stack that takes a drag stops it, so the surface around it cannot refuse a container's tab | Softov, 2026-12-05: "I cannot drag a panel on sidebar right on inside another" | 04 |
| A right sidebar or panel tab on an activity item opens its container on rest, and merges on the item's middle third | Softov, 2026-12-05: "I cannot get it from activity bar right and drag inside a panel on sidebar left" | 04 |
| An item's menu opens beside its bar entry, and a click in the menu does not click the item again | Softov, 2026-12-05: "menu for settings now opens 0/0", "open settings but menu kept open" | 04 |
| A container of a view with no title or icon takes those of the container the view was declared in | Softov, 2026-12-05: "Automation ... lost the icon" | 04 |
| A mount with `props.command` is a shortcut on a sidebar's bar: its entry runs the command, and it is never the open entry, with no close and no page | Softov, 2026-12-05: "I could not drag it to the right activity bar" | 05 |
| A view dropped on the activity bar, whose own container is hosted elsewhere, becomes a container of its own in the left sidebar | (defaulted: its home is not the left sidebar) | 02 |

## Tasks

| Task | Status | Depends on |
| --- | --- | --- |
| [01 - A container closes when its views may](task-01-a-container-closes-when-views-may.md) | done | - |
| [02 - A view names its default place](task-02-a-view-names-its-default-place.md) | done | - |
| [03 - The right bar merges containers](task-03-the-right-bar-merges-containers.md) | done | 02 |
| [04 - Fixes from the first check](task-04-fixes-from-the-first-check.md) | done | 03 |
| [05 - A bar entry can be a shortcut](task-05-a-bar-entry-can-be-a-shortcut.md) | done | 03 |

## Resume state

- **Done so far:** the five tasks, 2026-12-05. `pnpm test`, `tsc --noEmit` and eslint pass. `hostOf` and `containerKey` are exported from `@softov/scena/ui`. A view with no `into` drop on the activity bar becomes a container of its own there when its home is hosted elsewhere.
- **Next action:** none. Built and shipped in scena v0.10.0, released on 2026-12-05; [implemented.md](implemented.md) says what exists.
- **Open questions:** none.
- **Watch out for:** jsdom applies no `dropEffect`, so a test reads it to see a refusal. The saved layout loads after an app's first mounts; a default place is read, never written, until a person moves the container.

## Final verification checklist

- [x] `pnpm typecheck` and `pnpm test` pass after task 01.
- [ ] In ahpw, Tools moved to the left shows a close on its activity item; Automation moved to the right shows none.
- [ ] In ahpw, two views on the right stack into one entry with a drop on its middle.
- [ ] After F5, each view is where a person left it.
