---
title: A sidebar's bar has a position and labels
domain: layout
status: built
priority: medium
created: 2026-12-05
revalidated: 2026-12-05
requires:
  - plans/layout/20261205-0218-views-go-only-where-they-may/plan.md
changes: []
creates: []
refs:
  - file:///github/ahpw/.project/briefs/views-move-between-the-sidebars-and-the-panel.md - the brief, *The activity bar position*
  - "[code://packages/scena/src/ui/layout/TabLayout.tsx](../../../../packages/scena/src/ui/layout/TabLayout.tsx) - the right sidebar's strip"
  - "[code://packages/scena/src/ui/layout/ContainersLayout.tsx](../../../../packages/scena/src/ui/layout/ContainersLayout.tsx) - the left sidebar, which draws the activity bar inside for top and bottom"
  - "[code://packages/scena/src/react/DefaultShell.tsx](../../../../packages/scena/src/react/DefaultShell.tsx) - draws the activity bar beside the left sidebar only when vertical"
  - "[code://packages/scena/src/styles/bar.css](../../../../packages/scena/src/styles/bar.css) - the strip's positions and icon-only tabs"
---

## Goal

Both sidebars' bars act the same, as VS Code's Activity Bar Position and "show labels".
A bar is vertical, at the top or at the bottom, and shows labels or only icons.
The left sidebar's bar is the activity bar; the right sidebar's is its tab strip.

## Answers

| What | Source | Task |
| --- | --- | --- |
| A bar's positions are vertical, top and bottom; vertical is the default, top is a strip like today's tabs, bottom is that strip at the bottom | Softov, 2026-12-05: "default is vertical. top is like current tab. bottom is like top but on bottom" | 01 |
| A bar shows labels or only icons, as a setting of its own | Softov, 2026-12-05: "so yes, both with a label toggle" | 01 |
| `strip.position` and `strip.labels` are a host's layout state; the activity bar keeps its own labels in `rail.labels` | (defaulted: each bar's state where it draws) | 01 |
| At top or bottom, the left sidebar draws the activity bar's items inside as a tab strip, as the right sidebar's tabs: each item a whole clickable tab, the shown container the active tab, a wheel that scrolls it; the shell draws no rail beside it | Softov, 2026-12-05: "when put on top, it does not look like the tab panel", "cant click the label text part", "can't scroll" | 01 |
| A vertical tab strip sits on the right sidebar's outer edge | (defaulted: as an activity bar sits on the outer edge) | 01 |
| In a tab, an activity item's icon sits on the label's line and its badges shrink to the tab's text | Softov, 2026-12-05: "some icons are misaligned. and badged does not fit well" | 01 |
| A vertical bar shows no labels, even with labels on; inline labels may come later | Softov, 2026-12-05: "when vertical. do not show label. even if enabled. or in a future show inline. not bellow" | 01 |
| Beside a vertical strip, the tab body has `min-width: 0`, so a wide page scrolls in it rather than pushing the strip out | Softov, 2026-12-05: "when change to tools and session openned it broken. if gets like full width" | 01 |
| The left sidebar's tab strip ends with a [...] button that opens its menu | Softov, 2026-12-05: "The left one is missing a '...' option when in top/bottom mode" | 01 |
| The left sidebar's tab strip scrolls the open container's tab into view when it changes | Softov, 2026-12-05: "When open a item from another place the title bar does not scroll to the opened one" | 01 |
| An icon-only tab shows its title as a tooltip, keeps its title when it has no icon, and shows its close on hover | (defaulted: no tab becomes blank or loses its close) | 01 |
| An activity item scena draws for a view binds a translated title through `$/t` | Softov, 2026-12-05: "The title tooltip on activity for those dropped is [object Object]" | 01 |

## Tasks

| Task | Status | Depends on |
| --- | --- | --- |
| [01 - A bar sits where its state says](task-01-a-bar-sits-where-its-state-says.md) | done | - |

## Resume state

- **Done so far:** task 01, 2026-12-05. `pnpm typecheck`, `pnpm test` and eslint pass.
- **Next action:** none. Built and shipped in scena v0.10.0, released on 2026-12-05; [implemented.md](implemented.md) says what exists.
- **Open questions:** none.
- **Watch out for:** the rail's `bar` presentation pins it to the window's bottom edge. Inside the sidebar, inline style keeps it in the flow.

## Final verification checklist

- [x] `pnpm typecheck`, `pnpm test` and eslint pass.
- [ ] In ahpw, the activity bar at the top of the left sidebar, then at its bottom, then vertical again.
- [ ] The right sidebar's tabs at the bottom, vertical, and with icons only.
