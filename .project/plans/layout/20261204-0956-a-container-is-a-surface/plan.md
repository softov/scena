---
title: A container is a surface
domain: layout
status: active
priority: medium
created: 2026-12-04
revalidated: 2026-12-04
requires:
  - plans/layout/20261118-0318-panes-and-the-rail-have-menus/plan.md
changes: []
creates: []
refs:
  - git://67d3109 - the commit of scena this plan was checked at, with the branch `layout/20261118-0318-panes-and-the-rail-have-menus` on top
  - file:///github/ahpw/.project/briefs/views-move-between-the-sidebars-and-the-panel.md - the brief this plan builds the base of
  - "[code://packages/scena/src/core/graph/mount-surface.ts#L96-L129](../../../../packages/scena/src/core/graph/mount-surface.ts#L96-L129) - `mount`, which puts a declared mount on `decl.surface`"
  - "[code://packages/scena/src/core/graph/mount-surface.ts#L326-L341](../../../../packages/scena/src/core/graph/mount-surface.ts#L326-L341) - `move`, which changes a mount's surface and keeps nothing"
  - "[code://packages/scena/src/sdk/layout.ts#L169-L171](../../../../packages/scena/src/sdk/layout.ts#L169-L171) - `ScenaLayout`, the saved layout, with `surfaces` only"
  - "[code://packages/scena/src/core/controls/layout.ts#L77-L230](../../../../packages/scena/src/core/controls/layout.ts#L77-L230) - the layout API; a saved layout loads after the first mounts"
  - "[code://packages/scena/src/react/SurfaceArea.tsx#L106](../../../../packages/scena/src/react/SurfaceArea.tsx#L106) - `SurfaceArea`, which draws any surface where it is placed"
  - "[code://packages/scena/src/ui/layout/register.ts#L25-L39](../../../../packages/scena/src/ui/layout/register.ts#L25-L39) - the built-in layouts, the place a new one registers"
  - "[code://packages/scena/src/ui/layout/StackLayout.tsx](../../../../packages/scena/src/ui/layout/StackLayout.tsx) - the stack, with its title strip and a header per pane"
  - "[code://packages/scena/src/ui/layout/StackHeader.tsx](../../../../packages/scena/src/ui/layout/StackHeader.tsx) - the title strip, which says `Details` when no title is set"
  - "[code://packages/scena/src/ui/layout/SingleLayout.tsx#L8-L35](../../../../packages/scena/src/ui/layout/SingleLayout.tsx#L8-L35) - a lone mount with its title and buttons in a header: the look of a container with one view"
  - "[code://packages/scena/src/react/DefaultShell.tsx#L162-L175](../../../../packages/scena/src/react/DefaultShell.tsx#L162-L175) - the left sidebar, drawn with the `stack` layout unless its state names another"
  - https://code.visualstudio.com/docs/configure/custom-layout - VS Code's view containers, the reference
---

## Goal

A container is a scena surface that holds views as a stack.
A sidebar draws the container that its `section` names, so an activity item shows a container by naming it.
A view that a person moves to another container stays there after a reload.
Every container draws its title strip.
A container with one view draws that view under the strip with no header of its own, as VS Code does.
This is the base of ahpw's brief on moving views; the drags come in [`layout/20261204-0956-views-and-activity-items-move`](../20261204-0956-views-and-activity-items-move/plan.md).

## Reconnaissance

The files read and the patterns to reuse are the `refs` in the frontmatter, each with its note.

### Searches performed

- `rg -n "function move" packages/scena/src/core/graph/mount-surface.ts` - `move` sets `m.surface` and emits close and open; nothing keeps it.
- `rg -n "surfaces.move" packages/scena/src` - a tab drag, a tab window and a session restore call `move`.
- `rg -n "SurfaceArea" packages/scena/src/react` - `DefaultShell` and `SurfaceWindows` draw surfaces with it; a window surface is drawn inside another page.
- `rg -n "section" packages/scena/src/sdk/layout.ts` - `section` is one string per surface, read by `ActivityBarItem` to mark the active item.

### Runtime path

```
ActivityBarItem click -> sidebar.activate (app) -> sidebar:left section = <container> -> containers layout -> SurfaceArea(<container>) -> StackLayout -> views
place(view, container) -> layout.placed[view] -> after reload: mount() puts the view on placed[view]
```

### Gaps

- `Not found: a saved surface for a declared mount - searched placed, moved in sdk/layout.ts and core/graph/mount-surface.ts.`
- `Not found: a layout that draws another surface - searched SurfaceArea in ui/layout.`
- A stack with no `stack.container.title` says `Details`, a word no app chose.

## Answers

| What | Source | Task |
| --- | --- | --- |
| A container is a scena surface, drawn as a stack; a view is a mount on its container's surface | Softov, 2026-12-04: chose "Each container a surface" | 01, 02 |
| A move of a declared mount is kept in the saved layout, as `placed`, by mount key, and applied again when the saved layout loads | (defaulted: the saved layout loads after the code mounts its views, so a move applied once would be lost) | 01 |
| Only `surfaces.place(key, surface)` keeps a move; `surfaces.move` keeps nothing, as today | (defaulted: a tab drag calls `move` on ahpw's right sidebar views, whose place a setting owns) | 01 |
| A move back to the declared surface removes the key from `placed` | (defaulted: `placed` holds only what a person changed) | 01 |
| `surfaces.homeOf(key)` returns a declared mount's surface in code | (defaulted: the drag home and "Reset location" in the next plan need it) | 01 |
| A new layout, `containers`, draws the surface that `state.section` names, with `SurfaceArea` and the `stack` layout | (defaulted: `section` already names what a sidebar shows, and `ActivityBarItem` already reads it) | 02 |
| The `containers` layout applies to `sidebar:left`, `sidebar:right` and `panel:bottom` | (defaulted: the brief moves containers to all three places) | 02 |
| A container draws its title strip always; with one view, the view has no header, and its buttons sit on the strip | Softov, 2026-12-04: chose "Always a strip, as VS Code" | 03 |
| A strip with no `stack.container.title` shows the title of its first view | (defaulted: no word that no app chose) | 03 |
| A lone view never shows folded, and fills its container, even with `fitContent` | (defaulted: it has no header to unfold it, and nothing shares its container) | 03 |
| "Close all" closes only a mount that may close, and does not show when none may | Softov, 2026-12-04: "close all does close but cannot reoppen" | 02 |
| A layout switch in a surface menu shows only for a layout whose `appliesTo` holds the surface, so a container offers none | Softov, 2026-12-04: "It show options to change the layout" | 02 |

## Proposed architecture

- **Data flow** - the saved layout gains `placed: Record<mountKey, surface>`. `mount` reads it, and `place` writes it.
- **Event flow** - a layout change that alters `placed` moves each declared mount whose surface differs, with the existing close and open events.
- **State flow** - a sidebar keeps `section`, now the name of a container surface. Each container keeps its own `stack` state: title, hidden views, sizes, order.
- **Layer responsibilities** - scena: containers, `placed`, the `containers` layout, the strip · an app: which containers exist, their titles, and `sidebar.activate`.
- **Source-of-truth files** - [`code://packages/scena/src/sdk/layout.ts`](../../../../packages/scena/src/sdk/layout.ts), [`code://packages/scena/src/core/graph/mount-surface.ts`](../../../../packages/scena/src/core/graph/mount-surface.ts)

```
sidebar:left (layout: containers, section: "ahp:folders")
+---------------------------+
| EXPLORER              ... |   <- strip of the container surface "ahp:folders"
| v OPEN EDITORS            |
|   ...                     |
| v FOLDERS                 |
|   ...                     |
+---------------------------+
```

## Tasks

| Task | Status | Depends on |
| --- | --- | --- |
| [01 - A moved view keeps its surface](task-01-a-moved-view-keeps-its-surface.md) | done | - |
| [02 - A sidebar draws its container](task-02-a-sidebar-draws-its-container.md) | done | - |
| [03 - A container always has its strip](task-03-a-container-always-has-its-strip.md) | done | - |

## Risks and tradeoffs

- A container that is not shown has its views closed. A view loses its scroll and open folders on a switch, as ahpw's sections do today.
- `placed` keeps a key whose mount no longer exists, such as a plugin section that went away. It is applied again if the mount comes back, as VS Code does.
- An app that sets `layout: 'stack'` on a sidebar keeps the old behaviour; only a sidebar set to `containers` changes.

## Resume state

- **Done so far:** the three tasks, on the branch `layout/20261118-0318-panes-and-the-rail-have-menus`, 2026-12-04. `pnpm typecheck`, `pnpm test` and eslint pass.
- **Next action:** build ahpw's [`shell/20261204-0956-sections-become-containers`](file:///github/ahpw/.project/plans/shell/20261204-0956-sections-become-containers/plan.md), then check this plan in ahpw.
- **Open questions:** none.
- **Watch out for:** a saved layout loads after the first mounts. Test `placed` with a layout that loads late, not only one passed at creation.

## Final verification checklist

- [x] `pnpm typecheck`, `pnpm test` and eslint pass.
- [ ] In ahpw, each activity item opens its container, with its strip, as before.
- [ ] A view moved by `surfaces.place` is in its new container after F5.
