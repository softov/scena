---
title: A read-only field is locked
status: done
depends: []
layer: "ui/forms, ui/control"
refs:
  - "[code://packages/scena/src/ui/forms/SchemaForm.tsx#L440-L605](../../../../packages/scena/src/ui/forms/SchemaForm.tsx#L440-L605) - `SchemaControl`, where the lock is read"
  - "[code://packages/scena/src/ui/control/TextField.tsx#L85-L125](../../../../packages/scena/src/ui/control/TextField.tsx#L85-L125) - where the lock is drawn"
---

## Objective

A field whose schema says `readOnly: true`, or whose parent is read-only, shows its value and takes no change.
A text or number field shows a lock at its end.

## Files

- `UPDATE: packages/scena/src/ui/forms/schema-walk.ts:13` - add `readOnly?: boolean` to `JsonSchemaField`.
- `UPDATE: packages/scena/src/ui/forms/SchemaForm.tsx` - add `readOnly` to `SchemaFormProps`, and pass the lock through `SchemaControl`, `ArrayControl`, `MapControl` and `JsonText`.
- `UPDATE: packages/scena/src/ui/control/TextField.tsx:85-125` - draw `NAMED_GLYPH.lock` at the end of the box when `readOnly` is true.
- `UPDATE: packages/scena/src/ui/control/_field-parts.css` - add `.oo-control__lock` and the end padding of a read-only input and textarea, as ahpw's `TextField.css` has them.
- `UPDATE: packages/scena/test/ui/SchemaForm.test.tsx` - add the read-only cases.

## Steps

1. Add `readOnly?: boolean` to `JsonSchemaField` in `schema-walk.ts`.
2. Add `readOnly?: boolean` to `SchemaFormProps`, and pass it to each `SchemaControl` the form draws.
3. In `SchemaControl`, set `locked` to `readOnly === true || field.readOnly === true`.
4. Pass `readOnly={locked}` to `TextField`, and `disabled={locked}` to `CheckBox` and `ChoicePicker`.
5. Pass `locked` to the nested `SchemaForm`, to `ArrayControl`, to `MapControl` and to the union's `SchemaControl`.
6. In `ArrayControl` and `MapControl`, hide the add, remove and rename controls when locked, and pass the lock to each item.
7. In `JsonText`, set the text box to read-only when locked.
8. In `TextField`, draw `<span className="oo-control__lock" aria-hidden="true">{NAMED_GLYPH.lock}</span>` after the input when `readOnly` is true.
9. Copy `.oo-control__lock` and the read-only end padding from ahpw's `src/ui/control/TextField.css` into `_field-parts.css`.
10. Add the tests that *Validation* lists.

## Validation

- `packages/scena/test/ui/SchemaForm.test.tsx`, a `read-only` describe:
  - A read-only string field has a `readonly` input and the lock, and typing calls no `onChange`.
  - A read-only boolean is a disabled checkbox, and a read-only enum is a disabled picker.
  - A read-only object locks its fields, and a read-only array shows no add or remove button.
  - `SchemaForm` with `readOnly` locks every field.
  - A field without `readOnly` stays editable.
- Run `pnpm typecheck` and `pnpm test` in `packages/scena`. Expect both to pass.
- In the playground, look at a read-only field in light and dark, at 1280 and 760.

## Resume

Done on 2026-11-30.
`SchemaForm` also drops a change to a locked field, so a change event from a locked control does nothing.
A locked JSON text is a plain read-only box, because the JSON editor takes no lock.
A locked select is disabled and looks like an open one, because scena has no disabled style for a select.

