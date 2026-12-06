---
title: One bar draws both sidebars
domain: layout
status: built
priority: medium
created: 2026-12-05
revalidated: 2026-12-05
requires:
  - plans/layout/20261205-0359-a-sidebar-bar-has-a-position/plan.md
changes: []
creates: []
refs:
  - git://d25ed61 - the commit of scena this plan was checked at
  - "[code://packages/scena/src/ui/layout/RailLayout.tsx](../../../../packages/scena/src/ui/layout/RailLayout.tsx) - the left sidebar's bar: a rail, or a tab strip at top or bottom"
  - "[code://packages/scena/src/ui/layout/TabLayout.tsx](../../../../packages/scena/src/ui/layout/TabLayout.tsx) - the right sidebar's bar: a tab strip, vertical or not"
  - "[code://packages/scena/src/styles/bar.css](../../../../packages/scena/src/styles/bar.css) - the two bars' styles"
---

## Goal

The left sidebar's activity bar and the right sidebar's strip are one component, drawn the same way, at the same size.
Vertical, it is a column of icons, each closable entry with a close button that floats on its inner side on hover.
At the top or the bottom, it is a tab strip.
It has two groups, main and secondary, a [...] button and the same menus on both sides.
The next step, the right sidebar as a host of containers, builds on it.

## Answers

| What | Source | Task |
| --- | --- | --- |
| One `Bar` component draws both sidebars' bars, in each position | Softov, 2026-12-05: "Maybe the activity bar is just the same thing as the title bar converted", "its more like a normalization for both" | 01, 02, 03 |
| Vertical: a column of icons at the activity bar's size on both sides, no labels | Softov, 2026-12-05: "I liked the way the title bar was converted onto a activity bar for the right case. also the icon size" | 01 |
| A closable entry's close floats on hover on its inner side: left of the icon on the right sidebar, right of it on the left | Softov, 2026-12-05: "The close for instance could be a X that show floating on the left. and when on the left activity floating on the right" | 01 |
| Two groups, main at the start and secondary at the end, on both sides | Softov, 2026-12-05: "with two sections. top and bottom or main and secondary" | 01 |
| On the right, sessions and pages are in the main group and a session's views in the secondary | Softov, 2026-12-05: chose "A" | 03 |
| A mount names its group with `props.group: 'secondary'`; unset is main | (defaulted: the rail's `pos: 'bottom'` stays for the activity bar's own items) | 03 |
| The active entry's mark is on the bar's outer edge when vertical, and under or over the tab otherwise | (defaulted: as the activity bar and the tab strip mark it) | 01 |
| A tab with no icon shows its title's first letter in the bar | (defaulted: a column still shows every entry) | 03 |
| `main` and the panel keep their own tab strip; only a sidebar's strip is the shared bar | (defaulted: the normalization is of the two sidebars) | 03 |
| The bar has no fill and no edge line of its own; a theme styles `.oo-bar` to add them. Its [...] button is centred, full width under a column | Softov, 2026-12-05: "oo-bar background can be removed and added style only if theme wanted", "the '...' icon is miss aligned" | 01 |

## Tasks

| Task | Status | Depends on |
| --- | --- | --- |
| [01 - The bar draws entries](task-01-the-bar-draws-entries.md) | done | - |
| [02 - The activity bar is a bar](task-02-the-activity-bar-is-a-bar.md) | done | 01 |
| [03 - A sidebar strip is a bar](task-03-a-sidebar-strip-is-a-bar.md) | done | 01 |

## Resume state

- **Done so far:** the three tasks, 2026-12-05. `pnpm typecheck`, `pnpm test` and eslint pass.
- **Next action:** none. Built and shipped in scena v0.10.0, released on 2026-12-05; [implemented.md](implemented.md) says what exists.
- **Open questions:** none.
- **Watch out for:** an activity item draws its own icon and badges. In an entry it takes no box, so it lines up as a tab's icon does.

## Final verification checklist

- [x] `pnpm typecheck`, `pnpm test` and eslint pass.
- [x] In ahpw, both sidebars vertical show the same icon column, size and marks.
- [x] Both at the top show the same tab strip.
- [x] A right sidebar session shows its close on hover, to the left of its icon.
