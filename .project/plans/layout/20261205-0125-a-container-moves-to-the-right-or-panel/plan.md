---
title: A container moves to the right sidebar or the panel
domain: layout
status: built
priority: medium
created: 2026-12-05
revalidated: 2026-12-05
requires:
  - plans/layout/20261204-0956-views-and-activity-items-move/plan.md
changes: []
creates: []
refs:
  - git://f48959d - the commit of scena this plan was checked at, with the drag plan uncommitted on top
  - file:///github/ahpw/.project/briefs/views-move-between-the-sidebars-and-the-panel.md - the brief, *The right sidebar and the panel hold containers*
  - "[code://packages/scena/src/ui/layout/TabLayout.tsx](../../../../packages/scena/src/ui/layout/TabLayout.tsx) - the strip of the right sidebar and the panel: one tab per mount"
  - "[code://packages/scena/src/ui/layout/TabPanelLayout.tsx#L694-L810](../../../../packages/scena/src/ui/layout/TabPanelLayout.tsx#L694-L810) - `TabTitle`, which draws a close button whatever `policy.closable` says"
  - "[code://packages/scena/src/sdk/tab-drag.ts#L57-L63](../../../../packages/scena/src/sdk/tab-drag.ts#L57-L63) - `canMoveTo`, which only reads `policy.movable`"
  - "[code://packages/scena/src/react/surface-drop.ts#L109-L143](../../../../packages/scena/src/react/surface-drop.ts#L109-L143) - `judgeDrag`, which decides whether a surface takes a dragged tab"
  - "[code://packages/scena/src/ui/layout/ContainersLayout.tsx](../../../../packages/scena/src/ui/layout/ContainersLayout.tsx) - how a host draws a container today"
  - "[code://packages/scena/src/ui/layout/RailLayout.tsx](../../../../packages/scena/src/ui/layout/RailLayout.tsx) - the activity bar and its drops"
  - "[code://packages/scena/src/ui/register.ts#L26-L37](../../../../packages/scena/src/ui/register.ts#L26-L37) - `registerBuiltins`, where a built-in component registers"
  - https://code.visualstudio.com/docs/configure/custom-layout - views and containers move to the Secondary Side Bar and the Panel
---

## Goal

A person drags a container from the left sidebar to the right sidebar or the bottom panel, and back.
There it is one more entry in the strip that already holds that place's tabs, as VS Code's Secondary Side Bar and Panel hold containers.
A container's entry draws the container, cannot close, and never goes to `main`.
A view dragged there alone becomes a container of its own.

## Reconnaissance

The files read and the patterns to reuse are the `refs` in the frontmatter, each with its note.

### Searches performed

- `rg -n "closable" packages/scena/src/ui/layout/TabLayout.tsx packages/scena/src/ui/layout/TabPanelLayout.tsx` - nothing: every unpinned tab draws a close button.
- `rg -n "canMoveTo" packages/scena/src` - a tab moves to any surface unless `policy.movable` is `false`.
- In ahpw, the right sidebar and the panel use the `tab` layout: one tab per session, per terminal, and per fixed view. Softov chose on 2026-12-04 that each session and each terminal is its own entry, which these tabs already are.

### Runtime path

```
drag item or strip -> drop on sidebar:right -> openContainer(c, sidebar:right) -> tab container:c { ContainerView } -> hosted[c] -> activity item leaves the bar
drag tab container:c -> drop on the activity bar -> closeContainer(c) -> hosted[c] removed -> item comes back
```

### Gaps

- `Not found: a component that draws a surface inside a tab - searched SurfaceArea in ui/ components.`
- `Not found: a policy for the surfaces a mount may go to - searched places, accepts in sdk/mount-surface.ts.`

## Answers

| What | Source | Task |
| --- | --- | --- |
| A container on the right sidebar or the panel is a tab of that place's strip, whose component, `ContainerView`, draws the container | (defaulted: the strip already holds one tab per session and terminal, as Softov chose on 2026-12-04) | 01 |
| A container's tab has a close button; a person's close sends the container home: an app's container to the left sidebar, a view's container its view to its declared surface | Softov, 2026-12-05: "now I cannot close some panels on the sidebar" | 02 |
| A hosted container's tab opens only once its container has a view, so it takes their title and icon | Softov, 2026-12-05: "some does not have title anymore" | 01 |
| The tab's key is `container:<surface>`; its title and icon come from the container's activity item, else its strip title, else its first view | (defaulted: the names a person already sees for it) | 01 |
| Where a container is hosted outside the left sidebar is kept in the saved layout, as `hosted`, and its tab opens again on load | (defaulted: `placed` keeps a view's move the same way) | 01 |
| An activity item whose container is hosted elsewhere leaves the bar; a left sidebar that showed it shows the next item's container | (defaulted: one container shows in one place) | 01 |
| A tab whose policy says `closable: false` draws no close button; a container's tab does not say it | (defaulted: `TabLayout` ignored the policy) | 02 |
| `policy.places` lists the surfaces a mount may go to; a container's tab takes the right sidebar and the panel, never `main` | Softov, 2026-12-04: "refuse on main for now, leave it flexible" | 02 |
| A container's tab dropped on the activity bar goes home to the left sidebar | (defaulted: the way back, as a view dropped on the bar goes home) | 02 |
| An activity item or a container's title strip dropped on the right sidebar or the panel moves the container there | Softov, 2026-12-04: "I also wanted to drag from left to right sidebar and to footer one" | 03 |
| A view's header dropped there becomes a container of its own, named `view:<key>`, holding that view | Softov, 2026-12-03: "the same shortcut, or the panel header, I can drag and drop on the right sidebar, and it became a panel there" | 03 |
| The strip keeps today's tabs, with icon and title; an icon-only strip is a later setting | (defaulted: no change to the look of sessions and terminals) | - |
| A container of one view, `view:<key>`, sends its view home when it closes | (defaulted: it has no activity item to come back to) | 01 |
| A container's strip dropped on another container merges, as its activity item does | (defaulted: the strip stands for the container) | 03 |

## Proposed architecture

- **Data flow** - the saved layout gains `hosted: Record<container, host>`. A host's strip holds a tab `container:<c>` for each container it hosts.
- **Event flow** - the two places and the activity bar read the item, view and container drags. A container's tab drags as any tab.
- **State flow** - `hosted` decides where a container shows. `placed` still decides which container a view is in.
- **Layer responsibilities** - scena: `ContainerView`, `hosted`, the drops, `places` · an app: nothing new beyond keeping its own tabs off the container tabs.
- **Source-of-truth files** - [`code://packages/scena/src/ui/layout/merge.ts`](../../../../packages/scena/src/ui/layout/merge.ts)

## Tasks

| Task | Status | Depends on |
| --- | --- | --- |
| [01 - A container opens as a tab](task-01-a-container-opens-as-a-tab.md) | done | - |
| [02 - A container tab stays out of main](task-02-a-container-tab-stays-out-of-main.md) | done | 01 |
| [03 - Drops move a container to a place](task-03-drops-move-a-container.md) | done | 01 |

## Risks and tradeoffs

- An app that keeps its own tabs, as ahpw's `keepTabs` does, would open a container's tab twice. ahpw's plan leaves `container:` keys out.
- A container's views are mounted once, in the container's surface; only one place draws it at a time.

## Resume state

- **Done so far:** the three tasks, 2026-12-05. `pnpm typecheck`, `pnpm test` and eslint pass.
- **Next action:** none. Built and shipped in scena v0.10.0, released on 2026-12-05; [implemented.md](implemented.md) says what exists.
- **Open questions:** none.
- **Watch out for:** a container moved away from the left sidebar must not stay drawn there too.

## Final verification checklist

- [x] `pnpm typecheck`, `pnpm test` and eslint pass.
- [ ] In ahpw, Sessions dragged to the right sidebar shows there as a tab, with no close button, and its item leaves the bar.
- [ ] The Sessions tab dragged onto the activity bar goes back, and its item comes back.
- [ ] The Explorer dragged to the panel shows there; F5 keeps it there.
- [ ] A view's header dragged to the right sidebar becomes a container of its own.
