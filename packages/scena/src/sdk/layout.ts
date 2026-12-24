import type { WindowBounds } from './window-surface.js';
import type { Disposable } from './disposable.js';
import type { SurfaceName, ResolvedMount } from './mount-surface.js';
import type { ReactiveStore } from './reactive-store.js';

// ----- Layout state -----

export interface SpatialBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type SpatialArrangement = 'cascade' | 'grid' | 'manual';

export interface SpatialViewport {
  scale: number;
  panX: number;
  panY: number;
}

// `tab-panel` layout uses a recursive binary tree. A leaf holds an ordered
// list of mount keys (one tab strip); a split holds two children with a
// resizable divider between them. Direction `row` puts children side by
// side (vertical divider); `column` stacks them (horizontal divider).
//
// The tree is the only source of truth for tab-panel — there is no flat
// fallback. Stable leaf ids let drag-drop address a target without
// threading paths through React props.
export type TabPanelNode = TabPanelLeaf | TabPanelSplit;

export interface TabPanelLeaf {
  kind: 'leaf';
  id: string;
  tabs: string[];
  activeKey?: string;
  // The group's tabs in the order they were last active, most recent first.
  // When the active tab leaves, the one before it comes back, not `tabs[0]`.
  // Absent on trees saved before it existed; `activateTab` starts it.
  recent?: string[];
}

export type TabPanelDirection = 'row' | 'column';

export interface TabPanelSplit {
  kind: 'split';
  direction: TabPanelDirection;
  // First child's share of the split (0..1). Default 0.5.
  ratio?: number;
  first: TabPanelNode;
  second: TabPanelNode;
}

// How a surface occupies space in the shell — a separate axis from whether it
// is visible. A floating sidebar is still open and still reachable; it has just
// stopped competing with `main` for width.
//
//   docked   — flex child, consumes width/height, splitter applies (the default)
//   floating — lifted out of flow over `main`, consumes nothing, splitter moot
//   sheet    — floating from an edge; what `panel:bottom` becomes when narrow
//   bar      — pinned to the cross edge; what `activitybar` becomes when narrow
//
// Deliberately NOT part of SurfaceLayoutState: that interface is persisted
// through LayoutStorage, and presentation is derived from the environment. A
// phone session must not teach a desktop that the sidebar floats.
export type SurfacePresentation = 'docked' | 'floating' | 'sheet' | 'bar';

/**
 * Which edge of itself a surface closes on — the one facing `main`.
 *
 * Stamped by the shell, because only the shell knows its own arrangement: the
 * same surface is `inline-end` in one app and `inline-start` in another, and a
 * surface scena has never heard of has no name to look up.
 *
 * Logical rather than physical, so chrome flips under `dir="rtl"` without the
 * shell restating it.
 *
 * This exists so scena's own CSS can stop matching surface NAMES. Rules keyed
 * on `.oo-surface--sidebar-left` work only for the nine and silently skip
 * whatever an app defined; rules keyed on `[data-surface-edge]` work for
 * anything the shell places.
 */
export type SurfaceEdge = 'inline-start' | 'inline-end' | 'block-start' | 'block-end';

/**
 * What kind of region a surface is, for styling that is about the kind rather
 * than the identity — a bar's buttons are small and quiet whether that bar is
 * the title bar, the status bar, or an app's own `alert:top`.
 *
 * Also stamped by the shell. scena's CSS matches this; an APP's CSS is free to
 * match `data-surface` by name, because an app does know its own surfaces.
 */
export type SurfaceRole = 'bar' | 'rail' | 'panel' | 'main' | 'overlay';

export interface SurfaceLayoutState {
  visible: boolean;
  size?: number;
  side?: 'left' | 'right' | 'top' | 'bottom';
  // Built-in layout ids:
  //   'tab' | 'split' | 'single' (alias 'page') | 'spatial' |
  //   'stack' | 'rail' | 'inline' | 'floating' | 'tab-panel' (v0.1).
  // Plugins may register additional ids (gated by permissions.registerLayouts).
  layout?: string;
  activeContainerKey?: string;
  // Active "section" for surfaces that swap between when-gated mounts by a
  // single selector (today: sidebar:left's explorer sections). Layout state so
  // it persists via LayoutStorage like visible/size; read from the mirror at
  // `$/layout/surfaces/<surface>/section`, written via layout.setSurface.
  section?: string;
  split?: {
    ratios?: number[];
    order?: string[];
    collapsed?: string[];
    // Mount keys the user has pinned. Layouts that respect pinning swap the
    // × close affordance for a pin icon (clicking unpins).
    pinned?: string[];
  };
  // Set: the surface is drawn in a browser window of its own, at this place
  // and size (see window-surface.ts). A window surface is named `window:<id>`.
  window?: WindowBounds;
  // false: the surface takes no dropped tab or row, as a sidebar that holds an
  // app's own sections. A drop area inside it still takes its drops.
  drops?: boolean;
  // `tab-panel` layout state. Recursive binary tree; see TabPanelNode.
  tabPanel?: {
    tree: TabPanelNode;
  };
  // SpatialLayout state. `arrangement` controls how new mounts are placed
  // (and how layout-switching re-arranges existing ones in cascade/grid mode).
  // `bounds` holds the per-mount geometry; in `manual` arrangement it's the
  // source of truth, in cascade/grid it's recomputed each render and may be
  // overwritten on user drag (which auto-switches to manual).
  // `selectedKey` is the focused mount in spatial mode — single-select for v0.
  // The selected mount renders with an accent border and is brought to front.
  spatial?: {
    arrangement?: SpatialArrangement;
    bounds?: Record<string, SpatialBounds>;
    selectedKey?: string;
    // Viewport transform applied to the cards container.
    //   scale — 1.0 = world pixel == screen pixel; range clamped to [0.1, 4]
    //   panX, panY — translate in screen pixels applied AFTER scale
    //                (transform: translate(panX, panY) scale(s)).
    // Default is { scale: 1, panX: 0, panY: 0 }. "Fit to view" computes from
    // the union of `bounds`; ctrl+wheel zooms around the cursor.
    viewport?: SpatialViewport;
  };
  // StackLayout state. `container` adds an optional surface-level title
  // strip above the stacked sections (the VS-Code "ViewContainer" pattern:
  // EXPLORER bar with a `[...]` toggle menu listing each pane). `hidden`
  // is the set of mount keys the user has toggled off via that menu.
  stack?: {
    container?: {
      title?: string;
      icon?: string;
      // Plain string keeps this type free of UI-package imports; runtime
      // resolution treats it as an color.
      color?: string;
    };
    hidden?: string[];
    // Pane heights in px by mount key, written by a divider drag. Read as
    // weights, so the panes keep their proportions when the surface resizes.
    sizes?: Record<string, number>;
  };
  // RailLayout state. `hidden` is the set of mount keys a person unticked in
  // the activity bar's menu; the rail leaves them out. A mount whose root node
  // says `hideable: false` gets no tick and never hides.
  // Where a host's strip sits and whether it shows titles, as VS Code's
  // Activity Bar Position and "show labels". On a tab layout: `top` (the
  // default), `bottom`, or `vertical` along the outer edge. On a host of
  // containers, the left sidebar: `vertical` keeps the activity bar beside it;
  // `top` and `bottom` draw the activity bar's items as a strip inside it.
  strip?: {
    position?: 'top' | 'bottom' | 'vertical';
    labels?: boolean;
  };
  rail?: {
    // Whether each item shows its label beside its icon.
    labels?: boolean;
    hidden?: string[];
    // The items an app shows somewhere else, such as a floating button: not
    // drawn and not in the menu's ticks, apart from the items a person hides.
    away?: string[];
    // Every item key in the order a person left them by a drag. A key that is
    // missing keeps its mount-order place.
    order?: string[];
    // The keys a person dragged into the top or the bottom group, against the
    // group their `pos` names.
    top?: string[];
    bottom?: string[];
  };
}

export interface ScenaLayout {
  surfaces: Partial<Record<SurfaceName, SurfaceLayoutState>>;
  // The surface a person moved a declared mount to, by mount key, through
  // `surfaces.place`. A key leaves when its mount goes back to the surface its
  // code declared. Applied again whenever the layout loads or changes.
  placed?: Record<string, SurfaceName>;
  // The place a person moved a container to, outside the left sidebar, by
  // container: a tab of that place's strip draws it. Opened again on load.
  hosted?: Record<string, SurfaceName>;
}

export type DeepPartial<T> = T extends object
  ? { [K in keyof T]?: DeepPartial<T[K]> }
  : T;

export interface SetSurfaceOptions {
  // A frame of a continuous gesture (a splitter drag, a spatial pan) rather
  // than a settled value.
  //
  // Subscribers and `scena:layout:changed` still fire, because they are what
  // moves the pixels. What is skipped is everything only a settled value needs:
  // mirroring into the reactive store, which wakes every `useStore` in the app,
  // and persisting, which serialises the whole layout. Both happen on the next
  // non-transient call, so the gesture ends by committing once.
  transient?: boolean;
}

export interface LayoutAPI {
  get(): ScenaLayout;
  set(layout: ScenaLayout): void;
  patch(patch: DeepPartial<ScenaLayout>): void;
  setSurface(
    surface: SurfaceName,
    state: Partial<SurfaceLayoutState>,
    opts?: SetSurfaceOptions,
  ): void;
  subscribe(fn: (layout: ScenaLayout) => void): Disposable;
}

export interface LayoutStorage {
  load(): Promise<ScenaLayout | null>;
  save(layout: ScenaLayout): Promise<void>;
  clear(): Promise<void>;
}

// ----- LayoutRegistry (surface render strategies) -----

export interface LayoutLifecycleContext {
  surface: SurfaceName;
  mounts: ResolvedMount[];
  store: ReactiveStore;
  previousLayoutId?: string;
}

export interface LayoutProps {
  surface: SurfaceName;
  mounts: ResolvedMount[];
  state: SurfaceLayoutState;
  // How the hosting surface occupies space. A layout whose own axis depends on
  // it — RailLayout stacks vertically when docked, horizontally as a `bar` —
  // reads this instead of hard-coding a direction. Optional so third-party
  // layouts written before presentation existed keep compiling; absent means
  // 'docked'.
  presentation?: SurfacePresentation;
  setState(patch: Partial<SurfaceLayoutState>): void;
  renderMount(mount: ResolvedMount): unknown;
  // What the surface shows with no mount, from `surfaces.setEmpty`, or null.
  // Optional so layouts and tests written before it keep compiling; a layout
  // with no mounts renders `renderEmpty?.() ?? null`.
  renderEmpty?(): unknown;
  onActivate(key: string): void;
  onClose(key: string, opts?: { reason?: string }): void;
  onReorder(fromIndex: number, toIndex: number): void;
}

export interface LayoutDefinition {
  id: string;
  title: string;
  // React component; concrete type provided by @softov/scena/react.
  component: unknown;
  appliesTo?: SurfaceName[];
  icon?: string;
  onActivate?(ctx: LayoutLifecycleContext): void;
  onDeactivate?(ctx: LayoutLifecycleContext): void;
}

export interface LayoutRegistry {
  register(layout: LayoutDefinition): Disposable;
  unregister(id: string): void;
  get(id: string): LayoutDefinition | undefined;
  list(): LayoutDefinition[];
}
