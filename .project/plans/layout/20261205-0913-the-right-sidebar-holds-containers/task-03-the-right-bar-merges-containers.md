---
title: The right bar merges containers
status: done
depends:
  - task-02-a-view-names-its-default-place.md
layer: "scena ui/layout"
refs:
  - "[code://packages/scena/src/ui/layout/RailLayout.tsx](../../../../packages/scena/src/ui/layout/RailLayout.tsx) - `landing`, `HOVER_OPEN_MS`: the drop by thirds and the open on rest"
  - "[code://packages/scena/src/ui/layout/TabLayout.tsx](../../../../packages/scena/src/ui/layout/TabLayout.tsx) - `barEntry` and the tab drops"
---

## Objective

On a sidebar's bar drawn by `TabLayout`, a container's entry takes merges, and a drag that rests on it opens it.

## Files

- `UPDATE: packages/scena/src/ui/layout/merge.ts` - a container's tab carries `group: 'secondary'`.
- `UPDATE: packages/scena/src/ui/layout/TabLayout.tsx` - drop zones by thirds on a container's entry, and the open on rest.
- `UPDATE: packages/scena/src/ui/layout/RailLayout.tsx` - the shared landing code moves out, if `TabLayout` needs it too.
- `UPDATE: packages/scena/test/ui/hosted.test.tsx` - tests for a merge on the right bar and a drop beside an entry.

## Steps

1. Give a container's tab the secondary group in `openTab`.
2. Share the landing and the open on rest of `RailLayout` with `TabLayout`.
3. Merge a dragged container, activity item or view into the entry under its middle third.
4. Place a dragged view or container as a new entry before or after an entry under its outer thirds.
5. Refuse a merge on a session's or a page's entry.
6. Open a container's entry after a drag rests on it for 500 ms.

## Validation

- `pnpm test` passes, with the new tests.
- In ahpw, a view dropped on the middle of another view's entry stacks with it.

## Resume

Done 2026-12-05.
