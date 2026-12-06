---
title: Views and activity items move by a drag
domain: layout
status: built
priority: medium
created: 2026-12-04
revalidated: 2026-12-04
requires:
  - plans/layout/20261204-0956-a-container-is-a-surface/plan.md
changes: []
creates: []
refs:
  - git://67d3109 - the commit of scena this plan was checked at, with the branch `layout/20261118-0318-panes-and-the-rail-have-menus` on top
  - file:///github/ahpw/.project/briefs/views-move-between-the-sidebars-and-the-panel.md - the brief, *Moves*
  - "[code://packages/scena/src/ui/layout/RailLayout.tsx](../../../../packages/scena/src/ui/layout/RailLayout.tsx) - the activity bar, with its ticks and no drag"
  - "[code://packages/scena/src/ui/navigation/ActivityBarItem.tsx#L97-L151](../../../../packages/scena/src/ui/navigation/ActivityBarItem.tsx#L97-L151) - an item names its container in `section`"
  - "[code://packages/scena/src/ui/layout/StackLayout.tsx](../../../../packages/scena/src/ui/layout/StackLayout.tsx) - a pane header drags only inside its stack today"
  - "[code://packages/scena/src/ui/layout/pane-ticks.ts](../../../../packages/scena/src/ui/layout/pane-ticks.ts) - the rows of a pane menu, where \"Reset location\" joins"
  - "[code://packages/scena/src/sdk/tab-drag.ts#L11-L62](../../../../packages/scena/src/sdk/tab-drag.ts#L11-L62) - the tab drag payload and `policy.movable`, the pattern for a view drag"
  - https://code.visualstudio.com/docs/configure/custom-layout - a view dropped on an activity item joins its container
---

## Goal

A person arranges the activity bar and the containers by a drag, as in VS Code.
An activity item drags along the bar, and into the other group.
An activity item dropped on another item, or on another container, merges its views into that container, and its item leaves the bar.
A view's header drags into another container, or onto the activity bar to go back to its own container.
The view's menu offers "Reset location" too.

## Reconnaissance

The files read and the patterns to reuse are the `refs` in the frontmatter, each with its note.

### Searches performed

- `rg -n "draggable|onDrag" packages/scena/src/ui/layout/RailLayout.tsx packages/scena/src/ui/navigation/ActivityBarItem.tsx` - nothing: the rail has no drag.
- `rg -n "DRAG_MIME" packages/scena/src/ui/layout/StackLayout.tsx` - `application/x-scena-stack-index`, an index inside one stack.

### Runtime path

```
drag item A onto item B -> rail drop -> place every view of container A in container B -> placed -> item A has no view, leaves the bar
drag view header onto rail -> place view at homeOf(view) -> its container has a view again -> its item comes back
```

### Gaps

- `Not found: an order or a group kept for the rail - searched order, pos in RailLayout.tsx and sdk/layout.ts.`
- `Not found: a drag type for a view - searched x-scena- in sdk/tab-drag.ts and ui/layout.`

## Answers

| What | Source | Task |
| --- | --- | --- |
| An activity item drags into the other group; the rail keeps its order and its group | Softov, 2026-12-04: chose "Yes, across groups" | 01 |
| A mount with `policy.movable: false` does not drag, and no item drops after it in its group; ahpw's Manage drags | Softov, 2026-12-04: "manage does not drag but I wanted it to drag also" | 01 |
| A drag that rests half a second on an activity item opens its container, through `sidebar.activate` | Softov, 2026-12-04: "while drag and mouse over. it opens the view" | 01 |
| A dropped view or item lands between the container's views, where the pointer is, with a line there | Softov, 2026-12-04: "I can fit the dragging one onto the panel" | 02, 03 |
| A drop on the middle of an item merges; a drop near its edge reorders | (defaulted: VS Code's drop on an icon and between icons) | 01, 02 |
| A merge moves every view of the dragged item's container to the target container, after its own views | (defaulted: the target keeps its order, and the new views join at the end) | 02 |
| An activity item whose container has no view leaves the bar; it comes back with a view | Softov, 2026-12-03: the brief's *Moves* | 02 |
| A view dragged onto the activity bar goes back to `homeOf(view)`; the pane menu has "Reset location" while the view is away from home | Softov, 2026-12-04: chose "Drag to bar + menu row" | 03 |
| A view header carries its own drag type, which a tab layout refuses | (defaulted: a view is not a tab; `main` refuses a view, as the brief says) | 03 |
| "Move to" in a view's menu waits for the plan that moves containers to the right sidebar and the panel | (defaulted: it lists the places, which that plan adds) | - |
| An activity item whose container a person emptied leaves the bar; an item whose section was never a container stays | (defaulted: an app whose sections are not containers keeps its items) | 02 |
| A sidebar that showed an emptied container shows the container its views went to | (defaulted: the sidebar would show nothing) | 02 |
| A lone view drags by its container's title strip | (defaulted: it has no header of its own) | 03 |

## Proposed architecture

- **Data flow** - the rail state gains `order` and `bottom`. A move of a view goes through `surfaces.place`, which keeps it in `placed`.
- **Event flow** - the rail and the stack set and read `application/x-scena-view` and `application/x-scena-rail-item` on the browser's drag and drop.
- **State flow** - `rail.order` holds every item key in the order a person left them. `rail.bottom` holds the keys a person moved to the bottom group, and `rail.top` those moved to the top.
- **Layer responsibilities** - scena: the drags, the merge, the rail state, "Reset location" · an app: nothing new beyond its strings.
- **Source-of-truth files** - [`code://packages/scena/src/ui/layout/RailLayout.tsx`](../../../../packages/scena/src/ui/layout/RailLayout.tsx)

## Tasks

| Task | Status | Depends on |
| --- | --- | --- |
| [01 - The rail reorders by a drag](task-01-the-rail-reorders-by-a-drag.md) | done | - |
| [02 - An item merges its container](task-02-an-item-merges-its-container.md) | done | 01 |
| [03 - A view drags between containers](task-03-a-view-drags-between-containers.md) | done | - |

## Risks and tradeoffs

- A merge hides an item with badges, such as Sessions with its unread count. The views keep their own badges; the brief's ticks bring the item back only with a view.
- A drag on a touch screen: scena's drags are the browser's drag and drop, which a phone does not start. The small screen waits for its own study, as the brief says.

## Resume state

- **Done so far:** the three tasks, 2026-12-04. `pnpm typecheck`, `pnpm test` and eslint pass.
- **Next action:** none. Built and shipped in scena v0.10.0, released on 2026-12-05; [implemented.md](implemented.md) says what exists.
- **Open questions:** none.
- **Watch out for:** the rail's items are an app's components; the drag handlers sit on the rail's wrapper of each item, not in `ActivityBarItem`.

## Final verification checklist

- [x] `pnpm typecheck`, `pnpm test` and eslint pass.
- [x] In ahpw, Agents drags to the top group and stays there after F5.
- [ ] Sessions dropped on the Explorer item shows under the Explorer, and its item leaves the bar.
- [ ] The Sessions header dropped on the activity bar brings Sessions back to its own container, with its item.
- [ ] "Reset location" in the Sessions menu does the same.
