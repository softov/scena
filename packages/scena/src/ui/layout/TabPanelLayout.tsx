import {
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import type {
  LayoutProps,
  TabPanelLeaf,
  TabPanelNode,
  TabPanelSplit,
} from '../../sdk/layout.js';
import type { ResolvedMount } from '../../sdk/mount-surface.js';
import {
  activateTab,
  collectLeaves,
  mapLeaves,
  placeTab,
  reconcile,
  replaceSplit,
  splitAt,
  treesEqual,
  type TabPanelDropZone,
} from '../../sdk/tab-panel.js';
import { type TabDragPayload, writeTabDrag } from '../../sdk/tab-drag.js';
import { dropHere, endTabDrag, judgeDrag, startTabDrag } from '../../react/surface-drop.js';
import { droppedAt, endedOutside, openTabWindow } from '../../runtime/open-tab-window.js';
import { useScena } from '../../react/ScenaProvider.js';
import { tabClosable } from './merge.js';
import { viewsArriving } from './host-drops.js';
import { endArrangeDrag } from '../../sdk/view-drag.js';
import { useOwnerDocument } from '../../react/OwnerDocument.js';
import { ContextMenu } from '../menu/ContextMenu.js';
import { Divisor } from '../display/Divisor.js';
import { resolveColorRgb } from '../../sdk/colors.js';
import { NAMED_GLYPH } from '../display/Icon.js';
import { useStoreLabel } from '../../react/hooks/useStoreLabel.js';
import { useI18n } from '../../react/hooks/useI18n.js';
import { useStore } from '../../react/hooks/useStore.js';
import { FOCUSED_MOUNT_PATH } from '../../sdk/mount-surface.js';
import type { BindingPath } from '../../sdk/component-graph.js';
import { mountStyle } from './mount-style.js';
import { useSidewaysWheel } from '../../react/hooks/useSidewaysWheel.js';

// Multi-group tabs. Recursive binary tree: a leaf is one Tab strip; a split
// holds two children with a draggable divider. Drag a tab onto another
// leaf's 5 zones to either join (center) or split (top/right/bottom/left).
// Each leaf has a top-right [...] menu for group-level actions.

const DRAG_MIME = 'application/x-scena-tab-panel';
const EDGE_THRESHOLD = 0.2;
const MIN_RATIO = 0.05;

// ----- Components -----

type DropZone = TabPanelDropZone;

interface DragPayload {
  sourceLeafId: string;
  tabKey: string;
}

interface TabPanelContext {
  surface: string;
  mounts: ResolvedMount[];
  renderMount: (m: ResolvedMount) => unknown;
  // The surface's empty view, shown when the surface holds no tab at all.
  renderEmpty?: () => unknown;
  onActivate: (key: string) => void;
  onClose: (key: string) => void;
  commit: (tree: TabPanelNode) => void;
  tree: TabPanelNode;
  leafCount: number;
  // Surface-wide pinned tab keys. Layouts read this to swap × for a pin
  // icon on pinned tabs; the right-click context-injection uses it so
  // tab.pin / tab.unpin gate correctly.
  pinned: Set<string>;
}

// Renders one leaf: tab strip + group menu + active mount + drop overlay.
function GroupPanel({ leaf, ctx }: { leaf: TabPanelLeaf; ctx: TabPanelContext }) {
  const { t } = useI18n();
  const scena = useScena();
  const { window: ownerWin } = useOwnerDocument();
  const activeKey = leaf.activeKey ?? leaf.tabs[0];
  // The tab title actions follow focus, as on a `tab` strip: only the group
  // whose active tab has focus draws them.
  const focused = useStore<string | null>(FOCUSED_MOUNT_PATH as BindingPath);
  const titleEntries = activeKey !== undefined && activeKey === focused
    ? scena.commands.list({ slot: 'view/title', enabled: true })
    : [];
  // The surface's own buttons (`surface/title`), judged by this group's active
  // tab, as a `tab` strip judges them by its own: each group draws them.
  const activeComponent = ctx.mounts.find((m) => m.key === activeKey)?.component.component;
  const stripContext = {
    '$/surface/name': ctx.surface,
    '$/tab/key': activeKey,
    '$/tab/component': typeof activeComponent === 'string' ? activeComponent : undefined,
  };
  const surfaceEntries = scena.commands
    .list({ slot: 'surface/title' })
    .filter((cmd) => cmd.when === undefined || scena.when.evaluate(cmd.when, stripContext));
  const runStrip = (id: string): void => {
    scena.store.set('$/surface/name', ctx.surface);
    scena.store.set('$/tab/key', activeKey);
    void scena.commands.execute(id);
  };
  // const activeMount = ctx.mounts.find((m) => m.key === activeKey);

  const [dragOverTab, setDragOverTab] = useState<number | null>(null);
  const [zone, setZone] = useState<DropZone | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);

  // The wheel scrolls the leaf's tab strip sideways.
  useSidewaysWheel(tabsRef);

  // Drop-preview cleanup. Two HTML5 DnD quirks bite here:
  //   1) `dragleave` fires when the cursor enters a CHILD of the body
  //      (the child becomes the new target), but we only want to clear when
  //      the cursor actually leaves the body's bounds.
  //   2) When the user releases the mouse OR the drag ends on a different
  //      element entirely, no `dragleave` may fire on this body at all —
  //      so its `zone` state would persist across drags.
  // The window listeners below guarantee zone clears on every drag end/drop
  // regardless of where it happened. They listen in the capture phase: a drop
  // area inside the page stops the drop it takes, and a bubbling listener
  // would never hear it.
  useEffect(() => {
    const clearAll = (): void => {
      setZone(null);
      setDragOverTab(null);
    };
    ownerWin.addEventListener('dragend', clearAll, true);
    ownerWin.addEventListener('drop', clearAll, true);
    return () => {
      ownerWin.removeEventListener('dragend', clearAll, true);
      ownerWin.removeEventListener('drop', clearAll, true);
    };
  }, [ownerWin]);

  function setLeafActive(key: string) {
    const next = mapLeaves(ctx.tree, (l) =>
      l.id === leaf.id ? activateTab(l, key) : l,
    );
    if (next) ctx.commit(next);
    ctx.onActivate(key);
  }

  // ----- Tab DnD source -----
  function onTabDragStart(e: ReactDragEvent<HTMLDivElement>, tabKey: string) {
    const payload: DragPayload = { sourceLeafId: leaf.id, tabKey };
    e.dataTransfer.setData(DRAG_MIME, JSON.stringify(payload));
    const shared: TabDragPayload = { surface: ctx.surface, key: tabKey, leafId: leaf.id };
    writeTabDrag(e.dataTransfer, shared);
    startTabDrag(shared);
    // A surface moves the tab; a drop area links it, with a copy effect.
    e.dataTransfer.effectAllowed = 'copyMove';
  }

  // A tab dropped outside the browser window, where no surface took it, opens
  // in a window of its own at the drop point.
  function onTabDragEnd(e: ReactDragEvent<HTMLDivElement>, tabKey: string) {
    endTabDrag();
    if (!endedOutside(ownerWin, e)) return;
    openTabWindow(scena, tabKey, droppedAt(ownerWin, e.screenX, e.screenY));
  }

  // ----- Tab-strip drop (reorder within strip OR move into this leaf) -----
  // A tab from this surface carries the layout's own type; a tab from
  // another surface carries the shared one, and may be refused by its policy.
  // A refused drag gets `dropEffect: none` and no preventDefault, so the
  // browser shows it cannot land and no drop fires.
  function takesDrag(e: ReactDragEvent<HTMLDivElement>): boolean {
    // A view, or the views of a container, that may come here.
    if (viewsArriving(scena, ctx.surface) !== null) return true;
    const judged = judgeDrag(scena, e.dataTransfer.types, ctx.surface);
    if (judged === 'take') return true;
    if (judged === 'refuse') {
      e.dataTransfer.dropEffect = 'none';
      return false;
    }
    return e.dataTransfer.types.includes(DRAG_MIME);
  }

  function onTabStripDragOver(
    e: ReactDragEvent<HTMLDivElement>,
    idx: number,
  ) {
    if (!takesDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    setDragOverTab(idx);
  }
  function onTabStripDragLeave() {
    setDragOverTab(null);
  }
  function onTabStripDrop(
    e: ReactDragEvent<HTMLDivElement>,
    toIdx: number,
  ) {
    if (!takesDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    setDragOverTab(null);
    if (takeViews((tree, key) => placeTab(tree, key, leaf.id, toIdx))) return;
    // A tab from another surface, or a list row: placed at this index.
    const landed = dropHere(scena, e.dataTransfer, ctx.surface, (key) => {
      const tree = placeTab(ctx.tree, key, leaf.id, toIdx);
      return tree ? { tabPanel: { tree } } : null;
    });
    if (landed) return;
    const payload = readPayload(e);
    if (!payload) return;
    insertTab(ctx, payload, leaf.id, toIdx);
  }

  // Brings the views a drag carries here as tabs: the first where `first`
  // puts it, the others after it in its group. False when it carries none.
  function takeViews(first: (tree: TabPanelNode, key: string) => TabPanelNode | null): boolean {
    const views = viewsArriving(scena, ctx.surface);
    if (views === null || views.length === 0) return false;
    endArrangeDrag();
    endTabDrag();
    for (const key of views) scena.surfaces.place(key, ctx.surface);
    const [head, ...rest] = views as [string, ...string[]];
    let tree = first(scena.layout.get().surfaces[ctx.surface]?.tabPanel?.tree ?? ctx.tree, head);
    if (tree === null) return true;
    for (const key of rest) {
      const leaves: TabPanelLeaf[] = [];
      collectLeaves(tree, leaves);
      const group = leaves.find((one) => one.tabs.includes(head));
      if (group !== undefined) tree = placeTab(tree, key, group.id, group.tabs.length) ?? tree;
    }
    scena.layout.setSurface(ctx.surface, { tabPanel: { tree } });
    scena.surfaces.focus(head);
    return true;
  }

  // ----- Body 5-zone drop -----
  function computeZone(e: ReactDragEvent<HTMLDivElement>): DropZone | null {
    const el = bodyRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    if (y < EDGE_THRESHOLD) return 'top';
    if (y > 1 - EDGE_THRESHOLD) return 'bottom';
    if (x < EDGE_THRESHOLD) return 'left';
    if (x > 1 - EDGE_THRESHOLD) return 'right';
    return 'center';
  }
  function onBodyDragOver(e: ReactDragEvent<HTMLDivElement>) {
    if (!takesDrag(e)) {
      setZone(null);
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setZone(computeZone(e));
  }
  function onBodyDragLeave(e: ReactDragEvent<HTMLDivElement>) {
    // Clear only when the cursor leaves the body entirely. `relatedTarget`
    // is the element being entered (if any) — if it's inside the body we're
    // still inside; only clear when it's outside or null (left the window).
    const next = e.relatedTarget as Node | null;
    if (!next || !(e.currentTarget as Node).contains(next)) {
      setZone(null);
    }
  }
  function onBodyDrop(e: ReactDragEvent<HTMLDivElement>) {
    if (!takesDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    const z = computeZone(e);
    setZone(null);
    if (z !== null && takeViews((tree, key) => (z === 'center' ? placeTab(tree, key, leaf.id, leaf.tabs.length) : splitAt(tree, key, leaf.id, z)))) return;
    // A tab from another surface, or a list row: joins or splits the group.
    const landed = z !== null && dropHere(scena, e.dataTransfer, ctx.surface, (key) => {
      const tree = z === 'center'
        ? placeTab(ctx.tree, key, leaf.id, leaf.tabs.length)
        : splitAt(ctx.tree, key, leaf.id, z);
      return tree ? { tabPanel: { tree } } : null;
    });
    if (landed) return;
    const payload = readPayload(e);
    if (!payload || !z) return;
    if (z === 'center') {
      insertTab(ctx, payload, leaf.id, leaf.tabs.length);
    } else {
      splitLeafOnDrop(ctx, payload, leaf.id, z);
    }
  }

  // ----- [...] group menu -----
  // Items come from the `tab-group:context` slot. Layout-commands.ts (group.*)
  // owns the actions; this menu just opens the picker with the right
  // capability paths injected so the commands target this leaf.
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  function openGroupMenu(e: ReactMouseEvent<HTMLButtonElement>) {
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLButtonElement).getBoundingClientRect();
    setMenu({ x: rect.right - 4, y: rect.bottom + 2 });
  }
  function closeMenu() {
    setMenu(null);
  }

  // ----- Per-tab context menu (right-click on tab) -----
  const [tabMenu, setTabMenu] = useState<{
    x: number;
    y: number;
    tabKey: string;
    tabIdx: number;
  } | null>(null);
  function openTabMenu(
    e: ReactMouseEvent<HTMLDivElement>,
    tabKey: string,
    tabIdx: number,
  ) {
    e.preventDefault();
    setTabMenu({ x: e.clientX, y: e.clientY, tabKey, tabIdx });
  }
  function closeTabMenu() {
    setTabMenu(null);
  }

  // Host-contributed rows for the right-clicked tab (e.g. explorer's "Open
  // with <viewer>" alternates). Empty for tabs no host claims.
  const tabMenuMount = tabMenu
    ? ctx.mounts.find((m) => m.key === tabMenu.tabKey)
    : undefined;
  const tabMenuExtra = tabMenuMount
    ? scena.mountMenus.collect('tab:context', tabMenuMount)
    : undefined;

  return (
    <div
      className="oo-tab-panel-group"
      data-leaf-id={leaf.id}
      style={{
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <div className="tab-bar">
        <div className="tab-bar__strip" ref={tabsRef}>
          {leaf.tabs.map((key, ti) => {
            const m = ctx.mounts.find((mm) => mm.key === key);
            return <TabTitle
              key={key}
              resourceKey={key}
              idx={ti}
              m={m}
              isActive={key === activeKey}
              isPinned={ctx.pinned.has(key)}
              dragOverTab={dragOverTab}
              onDragStart={(e) => onTabDragStart(e, key)}
              onDragEnd={(e) => onTabDragEnd(e, key)}
              onDragOver={(e) => onTabStripDragOver(e, ti)}
              onDragLeave={onTabStripDragLeave}
              onDrop={(e) => onTabStripDrop(e, ti)}
              onClick={() => setLeafActive(key)}
              onContextMenu={(e) => openTabMenu(e, key, ti)}
              onClose={() => ctx.onClose(key)}
              onUnpin={(e) => {
                e.stopPropagation();
                scena.store.set('$/tab/key', key);
                scena.store.set('$/surface/name', ctx.surface);
                void scena.commands.execute('tab.unpin');
              }}
            />;
          })}
        </div>
        <div className="tab-bar__extras">
          {titleEntries.map((cmd) => {
            const label = String(typeof cmd.title === 'function' ? cmd.title() : cmd.title);
            return (
              <button key={cmd.id} onClick={() => void scena.commands.execute(cmd.id)} title={label}>
                {cmd.icon ? `${cmd.icon} ` : ''}
                {label}
              </button>
            );
          })}
          {surfaceEntries.map((cmd) => {
            const label = String(typeof cmd.title === 'function' ? cmd.title() : cmd.title);
            return (
              <button key={`surface:${cmd.id}`} onClick={() => runStrip(cmd.id)} title={label} aria-label={label}>
                {cmd.icon ?? label}
              </button>
            );
          })}
          <button
            className="tab-bar__more"
            title={t('layout/groupActions', 'Group actions')}
            aria-label={t('layout/groupActions', 'Group actions')}
            onClick={openGroupMenu}
          >{NAMED_GLYPH.moreHoriz}</button>
        </div>
      </div>

      <div
        ref={bodyRef}
        // A drop area inside the page takes the drag and stops it, so the body
        // never hears it leave: drop the preview as the drag reaches the area.
        onDragOverCapture={(e) => {
          if ((e.target as Element | null)?.closest?.('[data-scena-drop-area]')) setZone(null);
        }}
        onDragOver={onBodyDragOver}
        onDragLeave={onBodyDragLeave}
        onDrop={onBodyDrop}
        style={{
          flex: 1,
          minHeight: 0,
          position: 'relative',
          overflow: 'auto',
        }}
      >
        {leaf.tabs.length === 0 ? (
          // No tab anywhere: the surface's empty view. An empty group beside
          // others is one a split made on purpose, and waits for a tab.
          ctx.mounts.length === 0 ? (
            (ctx.renderEmpty?.() ?? null) as ReactNode
          ) : (
            <div style={{ padding: 24, color: 'var(--oo-color-muted)' }}>
              Empty group. Drag a tab here.
            </div>
          )
        ) : (
          // Keep every tab in the group mounted; show only the active one.
          // Rendering just the active mount unmounts the rest, losing state.
          leaf.tabs.map((key) => {
            const m = ctx.mounts.find((mm) => mm.key === key);
            if (!m) return null;
            return (
              <div
                key={key}
                className="oo-layout__mount"
                data-active={key === activeKey || undefined}
                inert={key !== activeKey}
                style={mountStyle(key === activeKey, { position: 'absolute', inset: 0, overflow: 'auto' })}
              >
                {ctx.renderMount(m) as ReactNode}
              </div>
            );
          })
        )}
        {zone ? <DropPreview zone={zone} /> : null}
      </div>

      {menu ? (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={closeMenu}
          spec={{ query: { slot: 'tab-group:context' }, footerHints: true }}
          context={{
            '$/surface/name': ctx.surface,
            '$/surface/layoutId': 'tab-panel',
            '$/surface/mountCount': ctx.mounts.length,
            '$/surface/closedHistory': 0,
            '$/group/key': leaf.id,
            '$/group/tabCount': leaf.tabs.length,
            '$/group/canClose': true,
            '$/group/canMaximize': false,
            '$/tab/canSplit': true,
            '$/tab/canMove': ctx.leafCount > 1,
          }}
        />
      ) : null}

      {tabMenu ? (
        <ContextMenu
          x={tabMenu.x}
          y={tabMenu.y}
          onClose={closeTabMenu}
          spec={{ query: { slot: 'tab:context' }, extraItems: tabMenuExtra, footerHints: true }}
          context={{
            '$/surface/name': ctx.surface,
            '$/surface/layoutId': 'tab-panel',
            '$/surface/mountCount': ctx.mounts.length,
            '$/surface/closedHistory': 0,
            '$/group/key': leaf.id,
            '$/group/tabCount': leaf.tabs.length,
            '$/group/canClose': true,
            '$/tab/key': tabMenu.tabKey,
            '$/tab/index': tabMenu.tabIdx,
            '$/tab/leafId': leaf.id,
            '$/tab/isActive': tabMenu.tabKey === activeKey,
            '$/tab/isPinned': ctx.pinned.has(tabMenu.tabKey),
            '$/tab/movable': ctx.mounts.find((m) => m.key === tabMenu.tabKey)?.policy.movable !== false,
            '$/tab/canSplit': true,
            '$/tab/canMove': ctx.leafCount > 1,
          }}
        />
      ) : null}
    </div>
  );
}

/** Where a drop would land in a group: its whole body, or the half of an edge. The `tab` layout draws the centre one. */
export function DropPreview({ zone }: { zone: DropZone }) {
  const base: CSSProperties = {
    position: 'absolute',
    pointerEvents: 'none',
    background: 'rgba(59,130,246,0.12)',
    border: '2px solid rgba(59,130,246,0.6)',
    boxSizing: 'border-box',
    zIndex: 5,
    transition: 'all 80ms ease-out',
  };
  const style: CSSProperties = (() => {
    switch (zone) {
      case 'center':
        return { ...base, inset: 0 };
      case 'top':
        return { ...base, top: 0, left: 0, right: 0, height: '50%' };
      case 'bottom':
        return { ...base, bottom: 0, left: 0, right: 0, height: '50%' };
      case 'left':
        return { ...base, top: 0, bottom: 0, left: 0, width: '50%' };
      case 'right':
        return { ...base, top: 0, bottom: 0, right: 0, width: '50%' };
    }
  })();
  return <div className="oo-tab-panel-drop-preview" style={style} />;
}

function readPayload(e: ReactDragEvent<HTMLDivElement>): DragPayload | null {
  const raw = e.dataTransfer.getData(DRAG_MIME);
  if (!raw) return null;
  try {
    const obj = JSON.parse(raw) as DragPayload;
    if (typeof obj.sourceLeafId !== 'string' || typeof obj.tabKey !== 'string') {
      return null;
    }
    return obj;
  } catch {
    return null;
  }
}


function insertTab(
  ctx: TabPanelContext,
  payload: DragPayload,
  targetLeafId: string,
  insertIdx: number,
): void {
  const next = placeTab(ctx.tree, payload.tabKey, targetLeafId, insertIdx);
  if (!next) return;
  ctx.commit(next);
  ctx.onActivate(payload.tabKey);
}

function splitLeafOnDrop(
  ctx: TabPanelContext,
  payload: DragPayload,
  targetLeafId: string,
  zone: Exclude<DropZone, 'center'>,
): void {
  const next = splitAt(ctx.tree, payload.tabKey, targetLeafId, zone);
  // Unchanged: the only tab of a leaf dropped on its own edge.
  if (next === ctx.tree) return;
  ctx.commit(next);
  ctx.onActivate(payload.tabKey);
}

// Recursive node renderer with shared container ref for divider math.
function NodeRender({
  node,
  ctx,
}: {
  node: TabPanelNode;
  ctx: TabPanelContext;
}): ReactNode {
  if (node.kind === 'leaf') {
    return <GroupPanel leaf={node} ctx={ctx} />;
  }
  return <SplitRender node={node} ctx={ctx} />;
}

function SplitRender({
  node,
  ctx,
}: {
  node: TabPanelSplit;
  ctx: TabPanelContext;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const ratio = node.ratio ?? 0.5;

  function onDividerCommit(newRatio: number) {
    const next = replaceSplit(
      ctx.tree,
      (s) => s === node,
      { ratio: newRatio },
    );
    ctx.commit(next);
  }

  const horizontal = node.direction === 'row';
  return (
    <div
      ref={containerRef}
      className="oo-tab-panel-split"
      data-direction={node.direction}
      style={{
        display: 'flex',
        flexDirection: horizontal ? 'row' : 'column',
        flex: 1,
        minWidth: 0,
        minHeight: 0,
      }}
    >
      <div style={{ flex: ratio, minWidth: 0, minHeight: 0, display: 'flex' }}>
        <NodeRender node={node.first} ctx={ctx} />
      </div>
      <Divisor
        direction={node.direction === 'row' ? 'row' : 'col'}
        containerRef={containerRef}
        min={MIN_RATIO}
        max={1 - MIN_RATIO}
        onCommit={onDividerCommit}
      />
      <div
        style={{ flex: 1 - ratio, minWidth: 0, minHeight: 0, display: 'flex' }}
      >
        <NodeRender node={node.second} ctx={ctx} />
      </div>
    </div>
  );
}

// ----- Public component -----

export function TabPanelLayout({
  surface,
  mounts,
  state,
  setState,
  renderMount,
  renderEmpty,
  onActivate,
  onClose,
}: LayoutProps) {
  const mountKeys = mounts.map((m) => m.key);
  const { tree } = reconcile(
    state.tabPanel?.tree,
    mountKeys,
    state.activeContainerKey,
  );

  // Persist the reconciled tree so `state.tabPanel.tree` always equals what's
  // rendered. reconcile() appends just-opened mounts ("orphans") and prunes
  // closed ones at render time only; without writing that back, the raw
  // persisted tree drifts from the view. Every tab.*/group.* context command
  // resolves its target tabs from the raw tree (layout-commands.ts), so on a
  // drifted tree "Close others" / "Close to the right" act on a stale, partial
  // set — e.g. open three tabs, right-click the middle, Close others, and the
  // just-opened tabs survive. reconcile is idempotent, so this converges in one
  // extra render (treesEqual stops the commit once raw == rendered).
  useEffect(() => {
    if (!treesEqual(state.tabPanel?.tree, tree)) {
      setState({ tabPanel: { tree } });
    }
  });

  // Total leaf count drives the `$/tab/canMove` capability — `move to group`
  // only makes sense when there's somewhere to move to.
  const leaves: TabPanelLeaf[] = [];
  collectLeaves(tree, leaves);

  const ctx: TabPanelContext = {
    surface,
    mounts,
    renderMount,
    renderEmpty,
    onActivate,
    onClose,
    tree,
    commit: (next) => setState({ tabPanel: { tree: next } }),
    leafCount: leaves.length,
    pinned: new Set(state.split?.pinned ?? []),
  };

  return (
    <div
      className="oo-layout oo-layout--tab-panel"
      style={{
        display: 'flex',
        height: '100%',
        minHeight: 0,
      }}
    >
      <NodeRender node={tree} ctx={ctx} />
    </div>
  );
}


export function TabTitle({
  m,
  resourceKey,
  isActive,
  dragOverTab,
  idx,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  onClick,
  onContextMenu,
  onClose,
  onUnpin,
  isPinned
}: {
  m: ResolvedMount | undefined;
  resourceKey: string;
  idx: number;
  isActive: boolean;
  dragOverTab: number | null;
  isPinned: boolean;
  onDragStart: (e: ReactDragEvent<HTMLDivElement>) => void;
  onDragEnd?: (e: ReactDragEvent<HTMLDivElement>) => void;
  onDragOver: (e: ReactDragEvent<HTMLDivElement>) => void;
  onDragLeave: (e: ReactDragEvent<HTMLDivElement>) => void;
  onDrop: (e: ReactDragEvent<HTMLDivElement>) => void;
  onClick: (e: ReactMouseEvent<HTMLDivElement>) => void;
  onContextMenu: (e: ReactMouseEvent<HTMLDivElement>) => void;
  onClose: (e: ReactMouseEvent<HTMLElement>) => void;
  onUnpin: (e: ReactMouseEvent<HTMLElement>) => void;
}) {
  const { t } = useI18n();
  const scena = useScena();

  // Per-field merge: mount.props ?? component.props ?? key.
  const compProps = m
    ? scena.components.get(m.component.component)?.props
    : undefined;
  const title = useStoreLabel(m?.props?.title ?? compProps?.title, '', m?.dataContext) || resourceKey;
  const icon = m?.props?.icon ?? compProps?.icon;
  const color = m?.props?.color ?? compProps?.color;
  // A tab that becomes active scrolls into the strip's view; one in view already leaves the strip where it is.
  // An IntersectionObserver tells, after the browser's own layout, whether the
  // tab is cut off and by how much, with both boxes measured: nothing here reads
  // the layout, so the click that activated the tab forces none. The strip
  // alone scrolls, by the part cut off. Without the observer, as in jsdom, the
  // strip stays where it is.
  const tabRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isActive) return;
    const tab = tabRef.current;
    const strip = tab?.parentElement;
    const View = tab?.ownerDocument.defaultView;
    if (!tab || !strip || !View || typeof View.IntersectionObserver !== 'function') return;
    const watch = new View.IntersectionObserver((entries) => {
      watch.disconnect();
      const entry = entries[entries.length - 1];
      const view = entry?.rootBounds;
      if (!entry || !view || entry.intersectionRatio >= 1) return;
      const box = entry.boundingClientRect;
      const left = box.left < view.left ? box.left - view.left : box.right > view.right ? Math.min(box.right - view.right, box.left - view.left) : 0;
      const top = box.top < view.top ? box.top - view.top : box.bottom > view.bottom ? Math.min(box.bottom - view.bottom, box.top - view.top) : 0;
      if ((left !== 0 || top !== 0) && typeof strip.scrollBy === 'function') strip.scrollBy({ left, top });
    }, { root: strip, threshold: 1 });
    watch.observe(tab);
    return () => watch.disconnect();
  }, [isActive]);
  return (
    <div
      ref={tabRef}
      className="tab-bar__tab"
      data-active={isActive}
      data-drag-over={dragOverTab === idx ? 'true' : undefined}
      data-color={color}
      data-pinned={isPinned || undefined}
      data-iconless={icon ? undefined : 'true'}
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={onClick}
      onContextMenu={onContextMenu}
      title={title}
      style={{
        ...(color ? { '--tab-color': resolveColorRgb(color) } as CSSProperties : {})
      }}
    >
      {icon ? <span className="tab__icon" aria-hidden>{icon}</span> : null}
      <span className="tab__label">{title}</span>
      {isPinned ? (
        <span
          className="pin"
          onClick={(e) => {
            e.stopPropagation();
            onUnpin(e);
          }}
          title={t('tabs/unpin', 'Unpin tab')}
        >
          {NAMED_GLYPH.pin}
        </span>
      ) : !m || !tabClosable(scena, m) ? null : (
        <span
          className="close"
          onClick={(e) => {
            e.stopPropagation();
            onClose(e);
          }}
          title={t('common/close', 'Close')}
        >
          {NAMED_GLYPH.closePanel}
        </span>
      )}
    </div>
  );
}