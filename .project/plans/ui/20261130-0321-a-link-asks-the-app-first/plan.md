---
title: A link asks the app before it opens
domain: ui
status: active
priority: medium
created: 2026-11-30
revalidated: 2026-11-30
requires: []
changes: []
creates: []
refs:
  - git://e21e02b - the commit of scena this plan was checked at
  - "[code://packages/scena/src/ui/display/Markdown.tsx#L495-L498](../../../../packages/scena/src/ui/display/Markdown.tsx#L495-L498) - `WEB_LINK` and `linkKind`: a web link opens in a new tab with no hook"
  - "[code://packages/scena/src/ui/navigation/Link.tsx](../../../../packages/scena/src/ui/navigation/Link.tsx) - `Link`, which opens a web link in a new tab with no hook"
  - "[code://packages/scena/src/core/builtins.ts#L162-L176](../../../../packages/scena/src/core/builtins.ts#L162-L176) - the `openUrl` command, which calls `window.open` with no hook"
  - "[code://packages/scena/src/core/controls/command.ts#L152-L171](../../../../packages/scena/src/core/controls/command.ts#L152-L171) - a second `openUrl` replaces the first, and its dispose deletes the command; so the hook is not a command override"
  - "[code://packages/scena/src/react/ScenaProvider.tsx](../../../../packages/scena/src/react/ScenaProvider.tsx) - `useScena`, which throws outside a provider"
  - git://github.com/ahpio/ahpw@shell/20261130-0215-removing-or-opening-a-site-asks-first - ahpw #165, which asks before a site opens and catches scena's links with a document listener
---

## Goal

An app gives scena one gate that runs before scena opens a link outside the page.
The gate can show something first, such as a question, and says whether the link opens.
A Markdown link, a `Link` and the `openUrl` command all go through it.

## Reconnaissance

The files read and the patterns to reuse are the `refs` in the frontmatter, each with its note.

### Searches performed

- `rg -n "window.open|_blank" packages/scena/src` - `Markdown`, `Link` and the `openUrl` builtin open links; the rest open scena's own windows.
- `rg -n "useScena" packages/scena/src/ui` - some ui components already read the Scena instance.

### Runtime path

```
click on a web link -> Markdown / Link -> scena.links.open(url) -> the app's gate -> window.open
openUrl command -> scena.links.open(url) -> the app's gate -> window.open
```

### Gaps

- Scena has no hook before a link opens.
- `useScena` throws outside a provider, and `Markdown` is drawn outside one too.

## Answers

| What | Source | Task |
| --- | --- | --- |
| One gate per app, on the Scena instance; Markdown, `Link` and `openUrl` call it | Softov, 2026-11-30: "One gate per app (Recommended)" | 01 |
| scena holds only the hook; the question and the trusted sites stay in the app | Softov, 2026-11-30: "Only the hook (Recommended)" | 01 |
| The hook ships in scena 0.9.3 with the read-only lock, on Softov's word | Softov, 2026-11-30: "Yes, release 0.9.3" | - |
| A second gate replaces the first; its dispose removes it only while it is the gate | (defaulted: one gate per app) | 01 |
| The gate gets every outside link; the app decides which ones to ask about | (defaulted: scena holds only the hook) | 01 |
| A plain click and a middle click both go through the gate | (defaulted: both leave the page, as ahpw #165 catches both) | 01 |
| Outside a provider, a link opens as today | (defaulted: no Scena instance, no gate) | 01 |

## Proposed architecture

- **Data flow** - `scena.links.setGate(gate)` keeps one gate. `scena.links.open(url, target)` awaits the gate, then calls `window.open` with `noopener,noreferrer`.
- **Event flow** - `Markdown` listens for `click` and `auxclick` on its root and sends a web link to `scena.links.open`. `Link` does the same on its anchor.
- **State flow** - none.
- **Layer responsibilities** - `sdk`: the `LinksAPI` type. `core/controls`: `createLinks`. `react`: `useOptionalScena`. `ui`: `Markdown` and `Link` call it.
- **Source-of-truth files** - `packages/scena/src/core/controls/links.ts`

## Tasks

| Task | Status | Depends on |
| --- | --- | --- |
| [01 - a link asks the app first](task-01-a-link-asks-the-app-first.md) | done | - |

## Risks and tradeoffs

- A gate that asks opens the tab after the answer. A browser lets the tab open, because the answer is a click of its own.
- ahpw #165 has a document listener that sees a link first. ahpw moves to the gate in a later ahpw change, after scena 0.9.3.

## Resume state

- **Done so far:** task 01 on 2026-11-30. [implemented.md](implemented.md) says what was built.
- **Next action:** Softov reviews the PR, then the 0.9.3 release on his word.
- **Open questions:** none.
- **Watch out for:** a link that a parent handler already prevented is left alone.

## Final verification checklist

- [x] With a gate that says no, a Markdown link, a `Link` and `openUrl` open nothing.
- [x] With a gate that says yes, each opens in a new tab.
- [x] Without a gate, and outside a provider, links open as before.
- [x] `pnpm typecheck`, `pnpm lint` and the scena suite pass.
