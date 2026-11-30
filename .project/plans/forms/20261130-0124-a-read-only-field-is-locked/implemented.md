---
title: A read-only field is locked - implemented
---

## What exists now

- `JsonSchemaField.readOnly` and `SchemaFormProps.readOnly`.
- `SchemaForm` passes the lock of a field, or of the whole form, to the nested `SchemaForm`, `SchemaControl`, `ArrayControl`, `MapControl` and `JsonText`.
- A locked text or number field is a read-only input with `NAMED_GLYPH.lock` at its end.
- A locked checkbox, choice or union picker is disabled.
- A locked array or map has no add, remove or rename.
- A locked field offers no reset in its field menu, and `SchemaForm` drops any change to it.
- A format renderer gets `field.readOnly` set when the lock comes from a parent.
- `.oo-control__lock` and the end padding of a read-only input are in `_field-parts.css`.

## Verified

- `pnpm typecheck`, `pnpm lint` and `pnpm test` pass, 475 tests.
- `test/ui/SchemaForm.test.tsx` has a `read-only` describe with five cases.
- A form rendered from the build shows the lock in light and dark, at 1280 and 760.

## Departures from the plan

- `SchemaForm` drops a change to a locked field. The plan did not say it; jsdom fires a change on a read-only input, and a real browser does not.
- A locked JSON text is a plain read-only box, not the app's JSON editor, because `JsonEditorProps` has no lock.
