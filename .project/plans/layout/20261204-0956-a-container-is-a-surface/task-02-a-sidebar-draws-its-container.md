---
title: A sidebar draws its container
status: done
depends: []
layer: "scena ui/layout"
refs:
  - "[code://packages/scena/src/react/SurfaceArea.tsx#L106](../../../../packages/scena/src/react/SurfaceArea.tsx#L106) - draws a surface with its layout"
  - "[code://packages/scena/src/ui/layout/register.ts#L25-L39](../../../../packages/scena/src/ui/layout/register.ts#L25-L39) - where the layout registers"
---

## Objective

A surface whose layout is `containers` draws the surface that its `section` names, as a stack.
A section that names no surface with a mount draws the host's empty node.

## Files

- `CREATE: packages/scena/src/ui/layout/ContainersLayout.tsx` - the `containers` layout.
- `UPDATE: packages/scena/src/ui/layout/register.ts:25-39` - registers `containers` for `sidebar:left`, `sidebar:right` and `panel:bottom`.
- `CREATE: packages/scena/test/ui/ContainersLayout.test.tsx` - tests for the layout.

## Steps

1. Write `ContainersLayout`, which reads `state.section` from its `LayoutProps`.
2. Draw `<SurfaceArea surface={section} layout="stack" />` filling the host, with no resize and no edge.
3. Draw `renderEmpty` when `section` is unset.
4. Register it as `{ id: 'containers', title: 'Containers' }` for the three hosts.
5. Leave the host's own mounts undrawn, with a comment: a host holds containers, not views.

## Validation

- In `test/ui/ContainersLayout.test.tsx`, the views of the named container draw.
- A change of `section` draws the other container.
- No section draws the empty node.
- `pnpm typecheck` and `pnpm test` pass.

## Resume
