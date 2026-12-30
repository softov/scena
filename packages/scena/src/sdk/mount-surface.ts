import type { Disposable } from './disposable.js';
import type {
  CheckedNode,
  ComponentNode,
  ComponentProps,
  DataBinding,
  OpenedComponent,
} from './component-graph.js';
import type { WhenClause } from './when.js';
import type { ResourceColor } from './colors.js';
import type { Label } from './label.js';

/**
 * Where something mounts.
 *
 * The nine below are the ones scena's own DefaultShell renders and the ones
 * `layout` seeds defaults for — they are a convention, not the set. An app
 * mounts to whatever names its shell draws: a second status bar, an
 * `alert:top` band, four sidebars, or no sidebar at all.
 *
 * The runtime never had an opinion here — mounts, layout state and store paths
 * are all keyed by the string — but this type used to say otherwise, which made
 * the contract narrower than the thing it described. The `(string & {})` arm
 * keeps editor completion for the nine while admitting any other name.
 *
 * Consequence for anything that sweeps surfaces: ask
 * `surfaces.listSurfaces()`. A list of names written here cannot know what an
 * app defined.
 */
export type SurfaceName =
  | 'titlebar'
  | 'activitybar'
  | 'sidebar:left'
  | 'sidebar:right'
  | 'main'
  | 'panel:bottom'
  | 'statusbar'
  | 'overlay'
  | 'detached'
  | (string & {});

// A mount target: either an inline ComponentNode (which may be a full page
// tree) or a DataBinding whose value is a ComponentNode (late-resolved
// against the store).
export type MountTarget = ComponentNode | DataBinding;

export type EditTier = 'basic' | 'content' | 'binding' | 'structure' | 'schema';

export interface MountPolicy {
  editable?: boolean;
  editTier?: EditTier;
  persistent?: boolean;
  transient?: boolean;
  customizable?: boolean;
  // false: a layout draws no close for it. A pane an app declares for a section
  // (an explorer's Open Editors) is part of the section, not a page to close.
  closable?: boolean;
  // false: the mount stays on its surface. A tab layout on another surface
  // refuses its drag, and it opens in no other place. Unset is movable.
  movable?: boolean;
  // true: a stack pane takes the height of its content, up to half the stack,
  // instead of an equal share (an Open Editors list with one row). A divider
  // drag gives it a size of its own like any pane.
  fitContent?: boolean;
  // true: a stack pane ends with an empty strip under its body, so a full list
  // still leaves room to right-click for the pane's menu. Unset, it has none:
  // a view that fills its body and scrolls itself must not lose that height.
  endSpace?: boolean;
  // The surfaces that take this mount, by a drag or a move; unset takes any.
  // A container's tab takes the places that host containers, never `main`.
  places?: SurfaceName[];
  // A view declared in its own container, `view:<key>`: the place that hosts
  // the container until a person moves it, such as `sidebar:right`. Read, never
  // written: a person's move is kept in the layout's `hosted`.
  defaultPlace?: SurfaceName;
}

// Display metadata for a mount — used by layouts (TabLayout, TabPanelLayout,
// StackLayout) to render the tab / section header. Per-mount so two
// instances of the same component can show different names ("Chat A" vs
// "Chat B"); falls through to `ComponentDefinition.props` when omitted,
// and finally to the raw `key` when neither is set.
export interface MountDisplay {
  // string | { path } | { t } — section/tab headers resolve it (the `{ t }`
  // form re-translates on locale switch). See types/label.ts.
  title?: Label;
  icon?: string;
  color?: ResourceColor;
  // Header actions for the section/tab header: `[icon Title] [actions…] [⋯]`.
  // Each runs a registered command. `when` is reserved (not yet evaluated).
  actions?: MountAction[];
  // The group of a sidebar's bar the mount's entry sits in: `main` at the
  // start, the default, or `secondary` at the end.
  group?: 'main' | 'secondary';
  // A shortcut on a sidebar's bar: its entry runs this command on a click,
  // and it has no page, so it is never the open entry and has no close.
  command?: string;
}

// A button in a section header - e.g. an explorer's "New" / "Refresh".
export interface MountAction {
  command: string;
  label?: Label; // string | { path } | { t }
  icon?: string;
  // Shown only while it holds; watched, so the button comes and goes with the store.
  when?: WhenClause;
  // Drawn pressed while it holds (a toggle: "Show archived"). Watched like `when`.
  active?: WhenClause;
  // Drawn busy and disabled while it holds (a reload in flight). Watched like `when`.
  busy?: WhenClause;
  // A command slot: a press opens its commands as a menu under the button
  // instead of running `command` (a "Group by" choice). `command` still names
  // the action where a menu cannot open, such as the header's [⋯] list.
  menu?: string;
}

export interface MountDeclaration<TResource extends MountTarget = MountTarget> {
  surface: SurfaceName;
  key: string;
  when?: WhenClause;
  resource: TResource;
  props?: MountDisplay;
  policy?: MountPolicy;
  // Absolute data-context root for `/...` relative paths inside this mount's
  // component tree. Bindings without `$/` are joined against this prefix.
  dataContext?: `$/${string}`;
}

export interface ResolvedMount {
  key: string;
  surface: SurfaceName;
  component: ComponentNode;
  // Already merged: mount.props ?? component.props ?? undefined.
  // Layouts read `mount.props?.title ?? mount.key` for the strip.
  props?: MountDisplay;
  policy: MountPolicy;
  dataContext?: `$/${string}`;
  openedAt: number;
}

export interface MountHandle {
  key: string;
  surface: SurfaceName;
  close(opts?: { reason?: string }): void;
  focus(): void;
}

export interface MountSurfaceRegistry {
  // `T & CheckedNode<T>` rather than plain `MountTarget`: T is inferred from
  // the resource that was written, and then checked against what its
  // component declared. A component nobody declared props for makes
  // `CheckedNode<T>` equal to T, which is no constraint at all - so this is
  // additive and every existing mount still compiles.
  mount<T extends MountTarget>(decl: MountDeclaration<T & CheckedNode<T>>): Disposable;
  // Opens a mount, or focuses it when its key is already open. `surface` is
  // where a first open goes: an open mount stays where it is, wherever a
  // person moved it, and the returned handle names that surface. A closed
  // key opens at `surface` again. To move an open mount, call `move`.
  open<T extends MountTarget>(opts: {
    surface: SurfaceName;
    key: string;
    resource: T & CheckedNode<T>;
    props?: MountDisplay;
    policy?: MountPolicy;
    dataContext?: `$/${string}`;
  }): MountHandle;
  /*
   * `extraProps` is what actually becomes the mounted component's props -
   * `openResource` spreads it into the node beside `resourceId` and nothing
   * else - and it was `Record<string, unknown>`, so a misspelled key was
   * carried into the tree and dropped in silence.
   *
   * When the kind has been indexed in `ResourceOpeners` and its component's
   * props declared in `ComponentProps`, it is checked against those. Neither
   * declared, and this is the signature it has always had. `resourceId` is
   * omitted because the call names it in its own field, and two ways to set
   * one thing is how they come to disagree.
   */
  openResource<K extends string>(
    kind: K,
    args?: [OpenedComponent<K>] extends [never]
      ? OpenResourceArgs
      : Omit<OpenResourceArgs, 'extraProps'> & {
          extraProps?: Omit<ComponentProps[OpenedComponent<K>], 'resourceId'>;
        },
  ): MountHandle | null;
  // Closes at once. This is the close for code: nothing is asked.
  close(key: string, opts?: { reason?: string }): void;
  /*
   * The close a person starts: the tab's x, the card menu, Esc. A mount with
   * pending work declares it with `guardClose`. When a guard gives a reason,
   * the close waits for an answer (`closeAsked`, then `answerClose`).
   * Without a reason, it is `close`.
   */
  requestClose(key: string, opts?: { reason?: string }): void;
  // `guard` returns why closing now loses work, or null when nothing is lost.
  // A guard that offers more than Keep open and Close answers a `CloseGuardAnswer`.
  guardClose(key: string, guard: () => string | CloseGuardAnswer | null): Disposable;
  // The close that waits for an answer, or null. It is null while an action runs.
  closeAsked(): CloseAsk | null;
  // true closes the asked mount, false keeps it open.
  answerClose(close: boolean): void;
  /*
   * Runs the asked mount's action at `index`, one of its guard's `actions`.
   * The question goes away while it runs, so the action can ask its own. An
   * action that answers true closes the mount; false, or a throw, keeps it
   * open. The next close in the queue is asked once the action is done.
   */
  runCloseAction(index: number): Promise<void>;
  focus(key: string): void;
  listAt(surface: SurfaceName): ResolvedMount[];
  // Surfaces that currently hold a visible mount, ordered by first mount.
  // Sweep with this rather than with a list of names — an app defines its
  // own surfaces, so a hardcoded list skips whatever it predates.
  listSurfaces(): SurfaceName[];
  move(opts: { key: string; toSurface: SurfaceName; fromSurface?: SurfaceName }): void;
  // Moves a mount as `move` does, and keeps the move of a declared mount in the
  // layout's `placed`, so it holds after a reload. A place on the declared
  // surface removes the kept move. `move` keeps nothing.
  place(key: string, surface: SurfaceName): void;
  // The surface a declared mount's code names; undefined for an opened mount.
  homeOf(key: string): SurfaceName | undefined;
  /*
   * What a surface shows while it holds no mount: an app's start page in
   * `main`, as an editor's watermark. The surface's layout renders it where
   * its mounts would be, so the layout's own strip and buttons stay.
   * With none set, an empty surface shows nothing: scena has no words of its
   * own to put there. Disposing restores what was set before.
   */
  setEmpty(surface: SurfaceName, node: ComponentNode): Disposable;
  // The node `setEmpty` gave `surface`, or undefined.
  emptyAt(surface: SurfaceName): ComponentNode | undefined;
}

// A close that waits for an answer: the mount, and what closing it loses.
export interface CloseAsk {
  key: string;
  title?: Label;
  reason: string;
  // The guard's own buttons, drawn before Close and Keep open.
  actions?: CloseActionLook[];
  // The word of the Close button, when the guard names it.
  closeLabel?: Label;
}

// How a guard's button looks.
export interface CloseActionLook {
  label: Label;
  variant?: 'primary' | 'danger';
}

// A button a guard adds to its close question. scena draws it and runs it;
// what it does is the app's.
export interface CloseAction extends CloseActionLook {
  // true closes the mount; false, or a throw, keeps it open.
  run: () => Promise<boolean> | boolean;
}

// What a close guard answers when it gives more than a reason.
export interface CloseGuardAnswer {
  // Why closing now loses work, as a guard's string says it.
  reason: string;
  actions?: CloseAction[];
  closeLabel?: Label;
}

export interface OpenResourceOptions {
  surface?: SurfaceName;          // default: opens.preferredSurface ?? 'main'
  mountKey?: string;              // default: `${kind}:${resourceId}`
  title?: Label;                  // default: opens.title; else undefined → layout shows mount.key
  dataContext?: `$/${string}`;    // default: `$/<opens.namespace>/byId/<id>` (record root for relative paths)
  focus?: boolean;                // default: true (surfaces.open already focuses)
}

export interface OpenResourceArgs {
  resourceId?: string;            // falls back to $/resource/id (menu-driven opens)
  options?: OpenResourceOptions;
  extraProps?: Record<string, unknown>;  // merged into the mounted component's props
}

// The key of the mount that has focus, on whatever surface; unset once it
// closes. A tab strip draws its tab title actions (`view/title`) only when its
// active tab is this one: those commands decide by app state that follows
// focus, such as `$/resource/kind`.
export const FOCUSED_MOUNT_PATH = '$/focus/key';
