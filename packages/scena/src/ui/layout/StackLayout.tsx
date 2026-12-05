import {
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  Fragment,
  useRef,
  useState,
} from 'react';
import type { LayoutProps } from '../../sdk/layout.js';
import { useScena } from '../../react/ScenaProvider.js';
import { ContextMenu } from '../menu/ContextMenu.js';
import { StackHeader } from './StackHeader.js';
import { hidePaneRow, orderedPanes, paneTicks, resetLocationRow } from './pane-ticks.js';
import { DropPreview } from './TabPanelLayout.js';
import { containerMayGo, containerOfTab, mayGo, mergeContainer, placeView, unhost } from './merge.js';
import { currentTabDrag, endTabDrag } from '../../react/surface-drop.js';
import { currentContainerDrag, currentRailItemDrag, currentViewDrag, endArrangeDrag, startViewDrag } from '../../sdk/view-drag.js';
import { MountTitle, resolveMountTitle } from './MountTitle.js';
import { NAMED_GLYPH } from '../display/Icon.js';
import { Divisor } from '../display/Divisor.js';
import { useI18n } from '../../react/hooks/useI18n.js';
import { HeaderAction } from './HeaderAction.js';
import { resolveLabel } from '../../sdk/label.js';
import { translate } from '../../core/i18n/registry.js';
import type { BindingPath } from '../../sdk/component-graph.js';

// Vertical stack of mounts, each with a header that toggles collapsed.
// Headers are draggable for reorder (HTML5 DnD). Used primarily for
// sidebar:right multi-section panels.

const DRAG_MIME = 'application/x-scena-stack-index';
// The least a divider drag leaves a pane: its header and a row or so.
const MIN_PANE_PX = 48;

export function StackLayout({
  surface,
  mounts,
  state,
  setState,
  renderMount,
  renderEmpty,
  onClose,
  onReorder,
}: LayoutProps) {
  const { t } = useI18n();
  const scena = useScena();
  // `allOrdered` is every mount in display order. `orderedMounts` is what
  // we actually render after applying the user's hide toggles (state.stack.hidden).
  // The menus tick `allOrdered`, so a hidden mount remains togglable.
  const allOrdered = orderedPanes(mounts, state.split?.order);
  const hidden = new Set(state.stack?.hidden ?? []);
  const orderedMounts = allOrdered.filter((m) => !hidden.has(m.key));
  const container = state.stack?.container;

  function setHidden(next: Set<string>): void {
    setState({ stack: { ...state.stack, hidden: [...next] } });
  }

  const collapsed = new Set(state.split?.collapsed ?? []);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef(new Map<string, HTMLDivElement>());

  // Sized once a divider was dragged with every open pane showing. A pane
  // opened or shown since has no size, and the stack falls back to shares.
  const open = orderedMounts.filter((m) => !collapsed.has(m.key));
  const sizes = state.stack?.sizes ?? {};
  const sized = open.length > 0 && open.every((m) => (sizes[m.key] ?? 0) > 0);

  // A divider between `upper` and `lower` was dropped at `ratio` of the stack.
  // Every open pane keeps the height it shows now; the two either side split
  // their joint height at the cursor.
  function onDividerCommit(ratio: number, upper: string, lower: string): void {
    const box = containerRef.current?.getBoundingClientRect();
    const top = sectionRefs.current.get(upper)?.getBoundingClientRect();
    const bottom = sectionRefs.current.get(lower)?.getBoundingClientRect();
    if (!box || !top || !bottom) return;
    const next: Record<string, number> = { ...sizes };
    for (const m of open) {
      const height = sectionRefs.current.get(m.key)?.getBoundingClientRect().height ?? 0;
      next[m.key] = Math.max(height, MIN_PANE_PX);
    }
    const joint = top.height + bottom.height;
    if (joint < 2 * MIN_PANE_PX) return;
    const cursor = box.top + ratio * box.height;
    const upperHeight = Math.min(Math.max(cursor - top.top, MIN_PANE_PX), joint - MIN_PANE_PX);
    next[upper] = upperHeight;
    next[lower] = joint - upperHeight;
    setState({ stack: { ...state.stack, sizes: next } });
  }

  function paneFlex(mount: (typeof mounts)[number], isCollapsed: boolean): CSSProperties {
    if (isCollapsed) return { flex: '0 0 auto' };
    if (sized) return { flex: `${sizes[mount.key]} 1 0px` };
    if (mount.policy.fitContent) return { flex: '0 1 auto', maxHeight: '50%' };
    return { flex: '1 1 0px' };
  }

  function toggleCollapsed(key: string): void {
    const next = new Set(collapsed);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setState({
      split: {
        order: state.split?.order,
        ratios: state.split?.ratios,
        collapsed: [...next],
      },
    });
  }

  function onHeaderDragStart(e: ReactDragEvent<HTMLDivElement>, idx: number, key: string) {
    e.dataTransfer.setData(DRAG_MIME, String(idx));
    // Also a view, which another container or the activity bar takes.
    startViewDrag(e.dataTransfer, { key, surface });
    e.dataTransfer.effectAllowed = 'move';
  }

  // ----- A view or an activity item dropped on this container -----
  // A view from another container moves here; an activity item merges its
  // container into this one. Either lands between the views, where the
  // pointer is: before the view whose top half it is over, after one whose
  // bottom half. A view of this stack reorders by its header.
  // `before` is the view the arrivals go before; null is the end.
  const [arriveAt, setArriveAt] = useState<{ before: string | null } | null>(null);
  function arriving(): 'view' | 'item' | 'tab-container' | 'tab-view' | null {
    // A tab of the right sidebar or the panel: a container merges here, a
    // declared view joins. A page, such as a session, is not a view.
    const tab = currentTabDrag();
    if (tab && tab.surface !== surface) {
      const container = containerOfTab(tab.key);
      if (container !== undefined) return container !== surface && containerMayGo(scena, container, surface) ? 'tab-container' : null;
      return scena.surfaces.homeOf(tab.key) !== undefined && mayGo(scena, tab.key, surface) ? 'tab-view' : null;
    }
    const view = currentViewDrag();
    if (view && view.surface !== surface) return mayGo(scena, view.key, surface) ? 'view' : null;
    const item = currentRailItemDrag();
    const from = item?.section ?? currentContainerDrag()?.surface;
    if (from !== undefined && from !== surface) return containerMayGo(scena, from, surface) ? 'item' : null;
    return null;
  }
  function landing(e: ReactDragEvent<HTMLDivElement>): { before: string | null } {
    const target = e.target instanceof Element ? e.target : null;
    const pane = target?.closest<HTMLElement>('[data-pane-key]');
    if (!pane) {
      // Over the title strip: first; anywhere else on the stack: last.
      const onStrip = target?.closest('.oo-stack-container-header') != null;
      return { before: onStrip ? (orderedMounts[0]?.key ?? null) : null };
    }
    const key = pane.dataset.paneKey ?? '';
    const rect = pane.getBoundingClientRect();
    if (e.clientY < rect.top + rect.height / 2) return { before: key };
    const at = orderedMounts.findIndex((m) => m.key === key);
    return { before: orderedMounts[at + 1]?.key ?? null };
  }
  function onArrangeDragOver(e: ReactDragEvent<HTMLDivElement>): void {
    if (arriving() === null) return;
    e.preventDefault();
    // The surface around the stack judges a tab by its own policy, and a
    // container's tab goes to no surface but a host: its "none" would win.
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    const at = landing(e);
    if (arriveAt?.before !== at.before || arriveAt === null) setArriveAt(at);
  }
  function onArrangeDragLeave(e: ReactDragEvent<HTMLDivElement>): void {
    const next = e.relatedTarget;
    if (next instanceof Node && e.currentTarget.contains(next)) return;
    setArriveAt(null);
  }
  function onArrangeDrop(e: ReactDragEvent<HTMLDivElement>): void {
    const kind = arriving();
    setArriveAt(null);
    if (kind === null) return;
    e.preventDefault();
    e.stopPropagation();
    const { before } = landing(e);
    const view = currentViewDrag();
    const item = currentRailItemDrag();
    if (kind === 'view' && view) placeView(scena, view.key, surface, before);
    const from = item?.section ?? currentContainerDrag()?.surface;
    if (kind === 'item' && from !== undefined) mergeContainer(scena, from, surface, before);
    const tab = currentTabDrag();
    if (kind === 'tab-container' && tab) {
      const container = containerOfTab(tab.key)!;
      mergeContainer(scena, container, surface, before);
      unhost(scena, container);
    }
    if (kind === 'tab-view' && tab) placeView(scena, tab.key, surface, before);
    endArrangeDrag();
    endTabDrag();
  }
  // Where arrivals would land, as a tab group shows a drop: the half of a view
  // they go before or after, under a tinted overlay.
  function arrivalZone(key: string, idx: number): 'top' | 'bottom' | null {
    if (arriveAt === null) return null;
    if (arriveAt.before === key) return 'top';
    if (arriveAt.before === null && idx === orderedMounts.length - 1) return 'bottom';
    if (orderedMounts[idx + 1]?.key === arriveAt.before && arriveAt.before !== null) return 'bottom';
    return null;
  }

  // A header reorders only its own stack's views; a view from another stack
  // passes on to the stack's own drop, which places it.
  const fromHere = (): boolean => {
    const view = currentViewDrag();
    return view === null || view.surface === surface;
  };
  function onHeaderDragOver(e: ReactDragEvent<HTMLDivElement>, idx: number) {
    if (!e.dataTransfer.types.includes(DRAG_MIME) || !fromHere()) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverIdx(idx);
  }
  function onHeaderDragLeave() {
    setDragOverIdx(null);
  }
  function onHeaderDrop(e: ReactDragEvent<HTMLDivElement>, toIdx: number) {
    if (!e.dataTransfer.types.includes(DRAG_MIME) || !fromHere()) return;
    e.preventDefault();
    const fromIdx = Number(e.dataTransfer.getData(DRAG_MIME));
    setDragOverIdx(null);
    if (Number.isFinite(fromIdx) && fromIdx !== toIdx) {
      onReorder(fromIdx, toIdx);
    }
  }

  // ----- Context menu state -----
  // A pane header right-click opens the pane's menu: "Hide '<pane>'", the
  // pane ticks, then `pane:context`. A pane is not a tab, so no tab command
  // shows. The background right-click opens the ticks, then `surface:context`.
  const [sectionMenu, setSectionMenu] = useState<{ x: number; y: number; key: string; idx: number } | null>(null);
  const [bgMenu, setBgMenu] = useState<{ x: number; y: number } | null>(null);

  function onSectionContextMenu(
    e: ReactMouseEvent<HTMLDivElement>,
    key: string,
    idx: number,
  ): void {
    e.preventDefault();
    e.stopPropagation();
    setSectionMenu({ x: e.clientX, y: e.clientY, key, idx });
  }
  // A pane body's right-click that nothing inside took opens the pane menu,
  // so its empty area has one too. A text field keeps the browser's menu.
  function onBodyContextMenu(e: ReactMouseEvent<HTMLDivElement>, key: string, idx: number): void {
    if (e.defaultPrevented) return;
    if (e.target instanceof Element && e.target.closest('input, textarea, [contenteditable]:not([contenteditable="false"])')) return;
    onSectionContextMenu(e, key, idx);
  }
  // The stack itself, or its title strip, as VS Code's container title does.
  function onBgContextMenu(e: ReactMouseEvent<HTMLDivElement>): void {
    const onStrip = e.target instanceof Element && e.target.closest('.oo-stack-container-header') !== null;
    if (e.target !== e.currentTarget && !onStrip) return;
    e.preventDefault();
    setBgMenu({ x: e.clientX, y: e.clientY });
  }

  const baseContext = {
    '$/surface/name': surface,
    '$/surface/layoutId': 'stack',
    '$/surface/mountCount': mounts.length,
    '$/surface/closedHistory': 0,
    '$/tab/canSplit': false,
    '$/tab/canMove': mounts.length > 1,
    '$/group/canClose': false,
    '$/group/canMaximize': false,
  };

  // A lone view draws under the strip with no header of its own, as in VS Code;
  // its buttons sit on the strip.
  const lone = orderedMounts.length === 1 ? orderedMounts[0] : undefined;

  const paneMenuMount = sectionMenu ? allOrdered.find((m) => m.key === sectionMenu.key) : undefined;

  const containerStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: 0,
  };

  if (orderedMounts.length === 0) return (renderEmpty?.() ?? null) as ReactNode;

  return (
    <div
      ref={containerRef}
      className="oo-layout oo-layout--stack"
      data-drop={arriveAt === null ? undefined : 'into'}
      style={containerStyle}
      onContextMenu={onBgContextMenu}
      onDragOver={onArrangeDragOver}
      onDragLeave={onArrangeDragLeave}
      // Before the content: a tree that takes its own drops must not swallow a view.
      onDropCapture={onArrangeDrop}
    >
      <StackHeader
        title={container?.title ?? (orderedMounts[0] ? resolveMountTitle(scena, orderedMounts[0]) : '')}
        icon={container?.icon}
        color={container?.color}
        actions={lone ? (lone.props?.actions ?? scena.components.get(lone.component.component)?.props?.actions ?? []) : []}
        mounts={mounts}
        state={state}
        setState={setState}
        // A lone view has no header, so its container's strip drags it.
        dragView={lone ? { key: lone.key, surface } : undefined}
        dragContainer={lone ? undefined : surface}
      />

      {orderedMounts.map((mount, idx) => {
        // A lone view has no header to unfold it, so it never shows folded.
        const isCollapsed = !lone && collapsed.has(mount.key);
        // Per-field merge: mount.props ?? component.props ?? key.
        const compProps = scena.components.get(mount.component.component)?.props;
        const color = mount.props?.color ?? compProps?.color;
        // A pane's buttons, as a section header draws them: mount.props ?? component.props.
        const actions = mount.props?.actions ?? compProps?.actions ?? [];
        // A divider only between two open panes; the line under a folded one stays a border.
        const below = orderedMounts[idx + 1];
        const divided = !isCollapsed && below !== undefined && !collapsed.has(below.key);
        const fits = !lone && !sized && !isCollapsed && mount.policy.fitContent === true;
        return (
          <Fragment key={mount.key}>
            <div
              ref={(el) => {
                if (el) sectionRefs.current.set(mount.key, el);
                else sectionRefs.current.delete(mount.key);
              }}
              className="oo-stack-section"
              data-pane-key={mount.key}
              data-collapsed={isCollapsed}
              data-drag-over={dragOverIdx === idx}
              data-color={color}
              style={{
                ...(lone ? { flex: '1 1 0px' } : paneFlex(mount, isCollapsed)),
                minHeight: 0,
                display: 'flex',
                flexDirection: 'column',
                borderBottom: divided ? undefined : '1px solid var(--oo-color-border)',
                position: 'relative',
              }}
            >
              {(() => {
                const zone = arrivalZone(mount.key, idx);
                return zone === null ? null : <DropPreview zone={zone} />;
              })()}
              {lone ? null : (
              <div
                className="oo-stack-header"
                draggable
                onDragStart={(e) => onHeaderDragStart(e, idx, mount.key)}
                onDragEnd={endArrangeDrag}
                onDragOver={(e) => onHeaderDragOver(e, idx)}
                onDragLeave={onHeaderDragLeave}
                onDrop={(e) => onHeaderDrop(e, idx)}
                onClick={() => toggleCollapsed(mount.key)}
                onContextMenu={(e) => onSectionContextMenu(e, mount.key, idx)}
                style={{
                  cursor: 'grab',
                  padding:
                    'var(--oo-spacing-xs) var(--oo-spacing-sm)',
                  background: 'var(--oo-color-surface)',
                  fontSize: 'var(--oo-font-size-xs)',
                  textTransform: 'uppercase',
                  color: 'var(--oo-color-muted)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  userSelect: 'none',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span aria-hidden>{isCollapsed ? '▶' : '▼'}</span>
                  <MountTitle
                    mount={mount}
                    fallback={mount.key}
                    iconClassName="oo-stack-section__icon"
                    titleClassName="oo-stack-section__title"
                  />
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                  {actions.length > 0 ? (
                    // Its own clicks: a button press must not also fold the pane.
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }} onClick={(e) => e.stopPropagation()}>
                      {actions.map((a) => (
                        <HeaderAction
                          key={a.command}
                          action={a}
                          text={resolveLabel(a.label, { get: (p) => scena.store.get(p as BindingPath), translate })}
                          run={(command) => void scena.commands.execute(command)}
                        />
                      ))}
                    </span>
                  ) : null}
                  {mount.policy.closable === false ? null : (
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        onClose(mount.key);
                      }}
                      title={t('common/close', 'Close')}
                      style={{ cursor: 'pointer' }}
                    >
                      {NAMED_GLYPH.closePanel}
                    </span>
                  )}
                </span>
              </div>
              )}
              {!isCollapsed ? (
                // A pane sized to its content grows with it; the others fill their share.
                <div
                  style={{ flex: fits ? '1 1 auto' : 1, overflow: 'auto', minHeight: 0 }}
                  onContextMenu={(e) => onBodyContextMenu(e, mount.key, idx)}
                >
                  {renderMount(mount) as ReactNode}
                </div>
              ) : null}
              {!isCollapsed && mount.policy.endSpace === true ? (
                // Under the body, not in it: a view that scrolls itself fills its
                // body, and a strip inside would make the body scroll as well.
                <div
                  className="oo-stack-section__end"
                  aria-hidden
                  style={{ flex: '0 0 var(--oo-spacing-lg)' }}
                  onContextMenu={(e) => onSectionContextMenu(e, mount.key, idx)}
                />
              ) : null}
            </div>
            {divided ? (
              <Divisor
                direction="col"
                containerRef={containerRef}
                min={0}
                max={1}
                onCommit={(ratio) => onDividerCommit(ratio, mount.key, below.key)}
              />
            ) : null}
          </Fragment>
        );
      })}

      {sectionMenu && paneMenuMount ? (
        <ContextMenu
          x={sectionMenu.x}
          y={sectionMenu.y}
          onClose={() => setSectionMenu(null)}
          spec={{
            query: { slot: 'pane:context' },
            extraItems: [
              hidePaneRow(scena, paneMenuMount, hidden, setHidden, orderedMounts.length),
              ...resetLocationRow(scena, paneMenuMount),
              ...paneTicks(scena, allOrdered, hidden, setHidden),
            ],
            groupLabels: false,
            footerHints: true,
          }}
          context={{
            '$/surface/name': surface,
            '$/surface/layoutId': 'stack',
            '$/pane/key': sectionMenu.key,
            '$/pane/index': sectionMenu.idx,
          }}
        />
      ) : null}

      {bgMenu ? (
        <ContextMenu
          x={bgMenu.x}
          y={bgMenu.y}
          onClose={() => setBgMenu(null)}
          spec={{
            query: { slot: 'surface:context' },
            extraItems: paneTicks(scena, allOrdered, hidden, setHidden),
            groupLabels: false,
            footerHints: true,
          }}
          context={baseContext}
        />
      ) : null}
    </div>
  );
}
