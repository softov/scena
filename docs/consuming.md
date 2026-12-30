# Building an application on Scena

Read [`architecture.md`](architecture.md) first — this assumes its vocabulary.

The worked example throughout is **Advisor**
(`/brb_main/src/service_advisor/packages/web-next`), which is a full
application on this runtime: a dozen resources, an activity bar, a right
sidebar carrying live agent sessions, and a sign-in wall.

## The shape of an app

```
src/
  main.tsx                 mounts <App/>
  App.tsx                  the Scena root, boot-time registration, the wall
  api.ts                   how this app talks to its server
  lib/                     transport and small shared utilities
  shell/                   chrome: titlebar, status bar, activity bar, the shell itself
  resources/<thing>/       one folder per thing the app is about
    data.ts                the data provider
    Explorer.tsx           the list
    Panel.tsx              the detail
    Form.tsx               creating and editing
    commands.ts            every action, registered
    index.ts               registers all of the above as one unit
  themes/
```

A **resource** is the unit of composition, not a route. `resources/tickets/`
owns its provider, its explorer, its panel, its commands, its activity-bar item
and its sidebar mount, and `registerTickets(scena)` returns one disposable that
takes all of it away. Adding a thing the app is about is adding a folder and
one line in `registerShell`.

## Boot order, and why it matters

There are two registration phases and confusing them is the first thing that
goes wrong.

```tsx
export default function App(): ReactElement {
  function onRender(scena: Scena): void {
    // Phase 1 — boot. Nothing here may need a signed-in session.
    registerLayoutCommands(scena);
    registerBuiltins(scena);
    registerBuiltinLayouts(scena);
  }

  return (
    <ScenaRoot options={scenaOptions} onRender={onRender}>
      <PortaBridge>
        <Limen permission="advisor.read" title="Advisor">
          <AppShell />
        </Limen>
      </PortaBridge>
    </ScenaRoot>
  );
}
```

**Phase 1, `onRender`**: the component catalog, the layout strategies, the
layout commands. These are pure registration — no fetching.

**Phase 2, after sign-in**: everything that needs a token. Advisor calls
`registerShell(scena)` in an effect keyed on the session, and disposes it on
sign-out. Registering data providers at boot means a screenful of 401s behind
the wall, because a lazy provider still loads the moment something reads it —
and the wall is not what stops a read.

The options object must have a **stable identity**:

```ts
// Module scope. An inline object re-initializes scena on every App render,
// which clears the store and refetches every list.
const scenaOptions = { layoutStorage, backendFactories, socket };
```

## Data providers

A provider owns a store namespace. The contract is small:

```ts
export const ticketsProvider: DataProviderDefinition = {
  namespace: 'tickets',
  load: 'lazy',
  provider: {
    async load(store, socket) { /* fill $/tickets/*, subscribe to socket */ },
    unload(store) { store.clearNamespace('tickets'); },
    async loadOne(id) { /* one record */ },
  },
};
```

Advisor factors the repeated parts into a `createResourceProvider` helper that
models every list the same way — a `query` path drives a `view` path
(`{ ids, total, loading, error }`) while the records themselves sit at
`byId/<id>`. Explorers, filters and paginators then read `view` and know
nothing about where the data came from. When one route later grows real server
paging, that is a change inside the helper.

Three things are worth copying from it:

**A URL that depends on store state is a function.** A host's sessions have no
URL until a host is picked; `list: (store) => hostId === null ? null : url`
returns `null`, and `null` is "nothing to ask for yet" rather than an error.

**Declare what makes you stale.** `dependsOn: [SELECTED_HOST]` refetches when
the picker moves. `events: ['change']` refetches when the transport says so.

**Coalesce the stream.** A change feed carries one frame per event, and a
busy backend emits them continuously; each one means the same thing to a list
("re-read"). One fetch per burst, trailing edge — per frame it is a list
permanently mid-fetch showing state from several fetches ago.

## Commands, not handlers

Register the action once and let every affordance run it:

```ts
scena.commands.register({
  id: 'session.archive',
  title: 'Archive session',
  slots: ['palette', 'resource:context'],
  when: '$/session/uri',
  async run() { /* ... */ },
});
```

A button then calls `scena.commands.execute('session.archive')`. A pill, a
slash command in a composer, a keybinding and a context-menu row are four ways
into the same registration, and none of them can drift from it. `slots` is what
puts a command into pickers without the picker knowing it exists.

`when` is evaluated against the store, so a command that should not be
available is absent rather than disabled.

## Talking to the store from React

```tsx
const scena = useScena();
const view = useStore<ListView>('$/tickets/view' as BindingPath);
```

`useStore` subscribes to one path. Read the store; do not copy it into
`useState` and edit the copy — the copy is a second answer to a question the
store already answers. Local state is for what has not been committed: the text
in a composer before it is sent, a form before it is submitted.

Publishing *into* the store is how a panel tells commands what it is looking
at:

```tsx
useEffect(() => {
  scena.store.patchMany({ [SESSION_HOST]: host, [SESSION_URI]: uri });
}, [scena, host, uri]);
```

The commands are registered once for the application and read the reference
when they run, which is what lets one registration answer to a button, a typed
`/`, and the palette.

## The mistakes that cost days

**Unstable identities in hooks that memoize on them.** `useChatPicker`
memoizes the active token on the identity of its `prefixes` array, and that
token feeds the picker's host and root frame. An inline `['/']` is a fresh
array every render, so the picker rebuilt itself continuously and threw away
the submenu a click had just opened. Hoist arrays and option objects to module
scope.

**Re-registering commands on every re-render.** Settings that arrive with live
data tempt you into `useEffect(..., [setup])`, and a panel that re-reads on
every backend change then tears down the rows somebody is choosing from. Key
the effect on the *shape* — which settings exist — and read the values from the
store when the command runs.

**A value import of a module that touches Node.** Advisor's `@advisor/core`
root re-exports a config module that reads `node:fs`; a value import from the
browser is a white screen. Types are erased, so `import type` is safe, and
runtime values come from pure subpaths. If your shared package has this shape,
put a test on it — Advisor's `imports.test.ts` fails the build rather than the
page.

**Assuming a surface is visible.** A mount is not a render. `sidebar:right`
can be collapsed, and on a phone the presentation policy may not mount it at
all. Anything that must be seen belongs somewhere that is always mounted, or
behind a command that reveals its surface first.

**Reaching into `core/` for a type.** If a contract is only expressible by
importing a runtime module, the contract has a hole. Fix `sdk/`.

**Declaring your surfaces with `initialLayout`.** It restores saved state and
merges, so it can change one of scena's nine defaults but never remove one — an
app with no sidebar still ends up carrying `sidebar:left` in layout state, in
the store, and in whatever `layoutStorage` persists. `surfaceDefaults` is the
one that replaces, and it is what says *these are my surfaces*.

**Keeping a copy of a mount's surface.** A person can drag a tab to another
surface, and the mount moves with its key, resource and props. A page that
read its surface once, to lay itself out beside something, is then wrong. `surfaces.move` emits `scena:mount:opened` with the new surface; read
it there, or set `policy.movable: false` on a mount that must stay put.

**A shell of its own, and keys in a window.** `DefaultShell` renders
`SurfaceWindows`, which draws the windows a tab opens in. A shell of your own
renders it once, as it renders `CloseConfirm`. The keybindings registry does
not listen for keys; your app does, on its own `window`. A second window gets
its keys on its own `window`, so add the listener on `scena:window:opened` and
take it off on `scena:window:closed`. To reopen the windows' tabs after a
reload, restore the mounts of each surface `isWindowSurface` names, beside
`main`.

**Asking before a close loses work.** A page with work it has not kept calls
`useCloseGuard(() => reason | null)`. A close a person starts then asks *Keep
open* or *Close* in `CloseConfirm`. A page that can keep the work passes
`{ save }` as the second argument, a function that answers true once the work
is kept. The question is then *Save*, *Don't save* or *Keep open*. The dialog
goes away while `save` runs, so `save` can ask its own questions, such as a
name. A `save` that answers false or throws keeps the page open. The words
are `close.save` and `close.discard` in the app's catalog, beside `close.keep`
and `close.close`.

**Making a row draggable onto the surfaces.** A list row, such as a session
in an explorer, calls `startOpenDrag(e.dataTransfer, { key, resource, props })`
from its `dragstart`; `Listable` takes it as `onRowDragStart`. Use the same key
your opener uses, so a row of an open item moves its tab instead of opening a
second one. A click and a drag differ on purpose: a click opens at your
default place and focuses an open item where it is; a drop places it.

**Taking a drop inside a page.** `useDropArea({ accepts, onDrop })` returns
`{ over, props }`; spread `props` on the element and style it by `over`.
`onDrop` gets the dropped thing, and the event stops there, so the tab stays
where it was. In a graph page, `{ component: 'DropArea', accepts: ['UserDetail'],
command: 'my.addRef', args: { ... } }` runs `my.addRef` with `args` and `drop`.

**Sweeping surfaces with a list of names.** A surface is whatever an app mounts
to, so any list written down goes stale the moment somebody adds one. Ask
`surfaces.listSurfaces()`.

**Testing against a linked scena and shipping against an installed one.**
Vitest inlines a linked dependency and externalises one installed from a
registry. scena's components import their own CSS, so with a `link:` override
vite transforms it and everything passes; without one, Node is handed the file
raw and the suite dies on `Unknown file extension ".css"` — in whichever test
first imports a component, which is rarely the one you changed. Name scena in
`test.server.deps.inline` so both resolutions behave the same:

```ts
test: {
  environment: 'jsdom',
  server: { deps: { inline: ['@softov/scena'] } },
}
```

More generally: a link is a development convenience, not the shape you ship. If
you keep one, turn it off and run the suite before you tag anything — Advisor
found this exact break the first time it did, months after the link went in.

## Theming

Everything is a CSS custom property, and the two themes set the same names:

```
--oo-color-canvas   --oo-color-surface   --oo-color-border
--oo-color-text     --oo-color-muted     --oo-color-accent
--oo-color-primary  --oo-color-danger    --oo-color-warning
--oo-color-hover    --oo-color-active    --oo-color-scrim
--oo-font-family    --oo-font-mono       --oo-font-size-sm
--oo-radius-sm      --oo-<surface>-size  --oo-<surface>-visible
```

A theme sets either the `--oo-rgb-*` channels (`--oo-rgb-accent: 91 155 255`) or the resolved `--oo-color-*` tokens (`--oo-color-accent: #586e75`). The resolved tokens are derived from the channels, so setting a channel moves every colour built on it; setting a resolved token moves that colour alone. scena's own styles read the resolved tokens, and derive a tint with relative colour syntax (`rgb(from var(--oo-color-primary) r g b / 0.88)`), so both kinds of theme work.

scena ships six themes beside its default: VS Modern, Solarized, Paper, Coder, Sunset and Forest. Register them before the first `applyTheme()`, so a stored choice resolves:

```ts
import { registerBuiltinThemes } from '@softov/scena/themes';

registerBuiltinThemes();
```

Each is also exported on its own (`solarizedTheme`, `sunsetTheme`, ...) for an app that offers some of them. `paletteTokens()` turns a palette of named roles into the channel tokens, with one colour for all the chrome, which is how Solarized and Forest are written.

Application styles should use them rather than literals, with a fallback where
a token may be absent: `var(--oo-color-success, #6ec46e)`. The surface size and
visibility variables are written by the layout, which is what lets CSS respond
to a collapsed sidebar without JavaScript.
