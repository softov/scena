---
title: A read-only field is locked
domain: forms
status: built
priority: medium
created: 2026-11-30
revalidated: 2026-11-30
requires: []
changes: []
creates: []
refs:
  - git://05f739b - the commit of scena this plan was checked at
  - "[code://packages/scena/src/ui/forms/SchemaForm.tsx#L440-L605](../../../../packages/scena/src/ui/forms/SchemaForm.tsx#L440-L605) - `SchemaControl`, which draws each field by its type and reads no `readOnly`"
  - "[code://packages/scena/src/ui/forms/SchemaForm.tsx#L664-L760](../../../../packages/scena/src/ui/forms/SchemaForm.tsx#L664-L760) - `ArrayControl` and `MapControl`, with their add and remove buttons"
  - "[code://packages/scena/src/ui/forms/schema-walk.ts#L13](../../../../packages/scena/src/ui/forms/schema-walk.ts#L13) - `JsonSchemaField`, which has no `readOnly`"
  - "[code://packages/scena/src/ui/control/TextField.tsx#L85-L125](../../../../packages/scena/src/ui/control/TextField.tsx#L85-L125) - `TextField`, which takes `readOnly` and draws no lock"
  - "[code://packages/scena/src/ui/control/_field-parts.css#L57-L61](../../../../packages/scena/src/ui/control/_field-parts.css#L57-L61) - `.oo-control`, the box the lock sits in"
  - "[code://packages/scena/src/ui/display/Icon.tsx#L96](../../../../packages/scena/src/ui/display/Icon.tsx#L96) - `NAMED_GLYPH.lock`, the glyph to draw"
  - "[code://packages/scena/test/ui/SchemaForm.test.tsx](../../../../packages/scena/test/ui/SchemaForm.test.tsx) - the SchemaForm tests to extend"
  - git://github.com/ahpio/ahpw@488e6b4 - ahpw #157, whose `TextField` draws the lock at the end of a read-only field; the pattern to copy
  - file:///github/ahpw/.project/briefs/plugin-options-follow-the-plugin-grants.md - the ahpw change that needs a locked field
  - https://json-schema.org/draft/2020-12/json-schema-validation#section-9.4 - `readOnly`, the keyword this plan reads
---

## Goal

A SchemaForm field whose schema says `readOnly: true` shows its value, and a person cannot change it.
A text or number field shows a lock at its end, and a checkbox and a choice are disabled.
An object or an array that is read-only makes every field in it read-only.
An AHP host sends `readOnly` on a setting, and ahpw needs it to lock a plugin's options for a person who may only see them.

## Reconnaissance

The files read and the patterns to reuse are the `refs` in the frontmatter, each with its note.

### Searches performed

- `rg -n "readOnly" packages/scena/src` - only `TextField` and `Markdown` read it. `SchemaForm` and `schema-walk.ts` do not.
- `rg -n "disabled" packages/scena/src/ui/control/CheckBox.tsx packages/scena/src/ui/control/ChoicePicker.tsx` - both take `disabled`.
- `rg -n "lock" packages/scena/src/ui/display/Icon.tsx` - `NAMED_GLYPH.lock` exists.

### Runtime path

```
schema field readOnly -> SchemaControl -> TextField readOnly / CheckBox disabled / ChoicePicker disabled -> the person sees a locked field
```

### Gaps

- `JsonSchemaField` has no `readOnly`.
- `SchemaControl`, `ArrayControl`, `MapControl` and `JsonText` draw every field as editable.
- `TextField` sets `readonly` on its input and shows nothing more.

## Answers

| What | Source | Task |
| --- | --- | --- |
| SchemaForm honours `readOnly`, so the fix is in scena and not in a format renderer in ahpw | Softov, 2026-11-29: "SchemaForm honours readOnly (Recommended)" | 01 |
| A read-only text or number field shows `NAMED_GLYPH.lock` at its end, as ahpw's `TextField` draws it | the mockup Softov approved on 2026-11-29, `.scratch/mockups/settings-groups.html` in ahpw | 01 |
| A read-only object, array or map makes each field in it read-only, and shows no add, remove or rename | (defaulted: a locked parent with an editable child is not a locked field) | 01 |
| A read-only field whose value is JSON text shows the text and does not take edits | (defaulted: the same rule for every control) | 01 |
| The form's json view stays editable; the app decides what it saves | (defaulted: the json view is the whole value, as text) | 01 |
| `SchemaForm` takes a `readOnly` prop, so an app can lock a whole form | (defaulted: a nested object passes its lock the same way) | 01 |
| The release that carries this is a patch, 0.9.3, tagged only when Softov says | (defaulted: a pushed `v*` tag publishes) | 01 |

## Proposed architecture

- **Data flow** - `field.readOnly`, or the `readOnly` the parent passes, sets `locked` in `SchemaControl`. `locked` goes to every control and to the nested `SchemaForm`, `ArrayControl`, `MapControl` and `JsonText`.
- **Event flow** - a locked control calls no `onChange`.
- **State flow** - none new.
- **Layer responsibilities** - `ui/forms`: reads `readOnly` and passes the lock. `ui/control`: `TextField` draws the lock.
- **Source-of-truth files** - [`code://packages/scena/src/ui/forms/SchemaForm.tsx`](../../../../packages/scena/src/ui/forms/SchemaForm.tsx)

## Tasks

| Task | Status | Depends on |
| --- | --- | --- |
| [01 - a read-only field is locked](task-01-a-read-only-field-is-locked.md) | done | - |

## Risks and tradeoffs

- ahpw's own `TextField` draws a lock too. ahpw keeps its copy until it uses scena's; the two look the same.
- A host sends `readOnly` on keys such as `workspaceTrust`. Those fields become locked in every app that draws the host's schema. That is the meaning of the keyword.

## Resume state

- **Done so far:** task 01 on 2026-11-30, merged in scena PR #33 and released in v0.9.3. Softov closed the plan on 2026-12-06. [implemented.md](implemented.md) says what was built.
- **Next action:** none.
- **Open questions:** none.
- **Watch out for:** the union picker and a format renderer get the lock too; a format renderer receives `field`, so it reads `field.readOnly` itself.

## Final verification checklist

- [x] A read-only string, number, boolean and enum field shows its value, and a change is not possible.
- [x] A read-only object and a read-only array lock every field in them, with no add or remove.
- [x] A text field shows the lock at its end, in light and dark.
- [x] `pnpm typecheck` and the scena suite pass.
