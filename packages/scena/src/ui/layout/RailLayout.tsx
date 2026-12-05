import {
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { LayoutProps } from '../../sdk/layout.js';
import type { ResolvedMount } from '../../sdk/mount-surface.js';
import type { PickerAction } from '../../sdk/host.js';
import type { BindingPath } from '../../sdk/component-graph.js';
import type { Label } from '../../sdk/label.js';
import { resolveLabel } from '../../sdk/label.js';
import { translate } from '../../core/i18n/registry.js';
import { useScena } from '../../react/ScenaProvider.js';
import { ContextMenu } from '../menu/ContextMenu.js';
import { toggled } from './pane-ticks.js';
import { RailAsTabs } from './rail-tabs.js';
import { NAMED_GLYPH } from '../display/Icon.js';
import { closeContainer, containerMayGo, emptied, hostOf, mayGo, mergeContainer, placeView, railView, viewItems } from './merge.js';
import { currentTabDrag, endTabDrag } from '../../react/surface-drop.js';
import {
  currentRailItemDrag,
  currentViewDrag,
  endArrangeDrag,
  startRailItemDrag,
} from '../../sdk/view-drag.js';

// Icon rail with two groups (top + bottom). The second group sticks to the far
// end via an auto margin; mount order within each group is preserved.
//
// Axis follows the hosting surface's presentation: a docked activitybar is a
// vertical rail, and the same surface presented as a `bar` (pinned to the
// bottom edge when the viewport is narrow) lays out horizontally. Both the
// flex direction AND which margin does the pushing have to flip together —
// margin-top: auto does nothing in a row.
//
// Mounts declare placement via a literal-string `pos` prop on the root node
// (`pos: 'bottom'`). Anything else (including undefined) counts as top.
//
// A right-click anywhere on the rail opens its menu: a tick per item, then the
// `rail:context` slot. An unticked item goes in `state.rail.hidden` and leaves
// the rail. A root node with a literal `hideable: false` gets no tick.
//
// An item drags along the rail and into the other group; `state.rail.order`,
// `top` and `bottom` keep where a person left it. A mount whose policy says
// `movable: false` does not drag, and takes no drop after it. Dropped on the
// middle of another item, an item merges its container into that item's, and
// an item whose container a person emptied leaves the rail. A view dropped on
// an item's middle joins that container; dropped elsewhere on the rail it goes
// back to the container its code declared.

function isLiteralString(v: unknown): v is string {
  return typeof v === 'string';
}

function posOf(mount: ResolvedMount): 'top' | 'bottom' {
  const pos = mount.component.pos;
  if (isLiteralString(pos) && pos === 'bottom') return 'bottom';
  return 'top';
}

function hideableOf(mount: ResolvedMount): boolean {
  return mount.component.hideable !== false;
}

function sectionOf(mount: ResolvedMount): string | undefined {
  const section = mount.component.section;
  return isLiteralString(section) && section !== '' ? section : undefined;
}

const movableOf = (mount: ResolvedMount): boolean => mount.policy.movable !== false;

const TICKS_GROUP = 'layout:rail';

// The key of a container's tab on the right sidebar or the panel.
const CONTAINER_PREFIX = 'container:';

// The command an item's click runs to show its container; an app registers it.
const OPEN_SECTION = 'sidebar.activate';
// How long a drag rests on an item before its container opens.
const HOVER_OPEN_MS = 500;

type Group = 'top' | 'bottom';
type Zone = 'before' | 'after' | 'into' | 'end' | 'home';
interface DropAt {
  key: string | null;
  group: Group;
  zone: Zone;
}

// The keys in `order` take, among themselves, the places they hold in mount
// order; a key `order` lacks keeps its own place.
function sortGroup(group: ResolvedMount[], order: readonly string[]): ResolvedMount[] {
  const rank = new Map(order.map((key, i) => [key, i]));
  const ranked = group.filter((m) => rank.has(m.key)).sort((a, b) => rank.get(a.key)! - rank.get(b.key)!);
  let next = 0;
  return group.map((m) => (rank.has(m.key) ? ranked[next++]! : m));
}

// Redraws the rail when a mount opens, closes or moves anywhere, so an item
// whose container was emptied or filled again leaves or comes back.
function useMountChanges(): void {
  const scena = useScena();
  const [, setTick] = useState(0);
  useEffect(() => {
    const bump = (): void => setTick((t) => t + 1);
    const opened = scena.events.on('scena:mount:opened', bump);
    const closed = scena.events.on('scena:mount:closed', bump);
    return () => {
      opened.dispose();
      closed.dispose();
    };
  }, [scena]);
}

export function RailLayout({ surface, mounts, state, setState, renderMount, presentation }: LayoutProps) {
  const scena = useScena();
  useMountChanges();
  // Inside the left sidebar, at its top or bottom: a tab strip, not a rail.
  const asTabs = useContext(RailAsTabs);
  // Vertical wheel scrolls the strip sideways, as a tab strip does. A native
  // listener, so it can stop the page from scrolling instead.
  const stripRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = stripRef.current;
    if (!el) return undefined;
    const onWheel = (e: WheelEvent): void => {
      if (e.deltaY === 0) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [asTabs]);
  // The open item's tab scrolls into the strip's view when it changes, as a
  // tab strip brings its active tab in; the strip alone scrolls.
  const shownSection = scena.layout.get().surfaces['sidebar:left']?.section;
  useEffect(() => {
    const strip = stripRef.current;
    const tab = strip?.querySelector<HTMLElement>('.tab-bar__tab[data-active="true"]');
    if (!strip || !tab) return;
    const box = strip.getBoundingClientRect();
    const at = tab.getBoundingClientRect();
    if (at.left < box.left) strip.scrollLeft -= box.left - at.left;
    else if (at.right > box.right) strip.scrollLeft += at.right - box.right;
  }, [asTabs, shownSection]);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [dropAt, setDropAt] = useState<DropAt | null>(null);
  const hidden = new Set(state.rail?.hidden ?? []);
  const toTop = new Set(state.rail?.top ?? []);
  const toBottom = new Set(state.rail?.bottom ?? []);
  const groupOf = (m: ResolvedMount): Group => (toBottom.has(m.key) ? 'bottom' : toTop.has(m.key) ? 'top' : posOf(m));

  // A container a person emptied has nothing to open, and one moved to the
  // right sidebar or the panel shows there, so neither item is drawn.
  const live = [...mounts, ...viewItems(scena)].filter((m) => {
    const section = sectionOf(m);
    return section === undefined || (!emptied(scena, section) && hostOf(scena, section) === undefined);
  });

  // Every item, hidden ones too, so the menu can tick a hidden one back.
  const order = state.rail?.order ?? [];
  const allTop = sortGroup(live.filter((m) => groupOf(m) === 'top'), order);
  const allBottom = sortGroup(live.filter((m) => groupOf(m) === 'bottom'), order);
  const shows = (m: ResolvedMount): boolean => !hideableOf(m) || !hidden.has(m.key);
  const top = allTop.filter(shows);
  const bottom = allBottom.filter(shows);
  const byKey = new Map(live.map((m) => [m.key, m]));

  function onContextMenu(e: ReactMouseEvent<HTMLDivElement>): void {
    e.preventDefault();
    e.stopPropagation();
    setMenu({ x: e.clientX, y: e.clientY });
  }

  function ticks(): PickerAction[] {
    const ctx = { get: (path: string) => scena.store.get(path as BindingPath), translate };
    return [...allTop, ...allBottom].filter(hideableOf).map((m) => {
      const label = resolveLabel(m.component.label as Label | undefined, ctx);
      return {
        title: label === '' ? m.key : label,
        icon: isLiteralString(m.component.icon) ? m.component.icon : undefined,
        group: TICKS_GROUP,
        active: !hidden.has(m.key),
        onSelect: (h) => {
          setState({ rail: { ...state.rail, hidden: [...toggled(hidden, m.key)] } });
          h.closeMenu();
        },
      };
    });
  }

  const horizontal = presentation === 'bar';
  const direction = horizontal ? 'row' : 'column';
  // An item's label beside its icon, as `rail.labels` asks; a vertical rail
  // shows none, since a label under or beside each icon breaks the column.
  const labels = state.rail?.labels === true && horizontal;
  const labelOf = (m: ResolvedMount): string =>
    resolveLabel(m.component.label as Label | undefined, { get: (path) => scena.store.get(path as BindingPath), translate });
  const pushEnd = horizontal ? { marginLeft: 'auto' } : { marginTop: 'auto' };

  // Where a drag over the rail would land, from the item under the pointer and
  // the third of it the pointer is in; null when it would land nowhere.
  function landing(e: ReactDragEvent<HTMLDivElement>): DropAt | null {
    const item = currentRailItemDrag();
    const view = currentViewDrag();
    const target = e.target instanceof Element ? e.target : null;
    const wrap = target?.closest<HTMLElement>('[data-rail-key]') ?? null;
    const over = wrap ? byKey.get(wrap.dataset.railKey ?? '') : undefined;
    if (view) {
      const section = over ? sectionOf(over) : undefined;
      if (over && section !== undefined && middle(e, wrap!)) {
        return mayGo(scena, view.key, section) ? { key: over.key, group: groupOf(over), zone: 'into' } : null;
      }
      return { key: null, group: 'top', zone: 'home' };
    }
    if (!item) return null;
    if (!over || !wrap) {
      const group: Group = target?.closest('.oo-rail__bottom') ? 'bottom' : 'top';
      return { key: null, group, zone: 'end' };
    }
    if (over.key === item.key) return null;
    const section = sectionOf(over);
    if (middle(e, wrap) && section !== undefined && item.section !== undefined && section !== item.section) {
      return containerMayGo(scena, item.section, section) ? { key: over.key, group: groupOf(over), zone: 'into' } : null;
    }
    const zone: Zone = half(e, wrap) ? 'before' : 'after';
    if (zone === 'after' && !movableOf(over)) return null;
    return { key: over.key, group: groupOf(over), zone };
  }

  function along(e: ReactDragEvent<HTMLDivElement>, el: HTMLElement): number {
    const rect = el.getBoundingClientRect();
    const size = horizontal ? rect.width : rect.height;
    if (size <= 0) return 0.5;
    return ((horizontal ? e.clientX - rect.left : e.clientY - rect.top) / size);
  }
  const middle = (e: ReactDragEvent<HTMLDivElement>, el: HTMLElement): boolean => {
    const at = along(e, el);
    return at > 1 / 3 && at < 2 / 3;
  };
  const half = (e: ReactDragEvent<HTMLDivElement>, el: HTMLElement): boolean => along(e, el) < 0.5;

  // A drag that rests on an item opens its container, as in VS Code, so the
  // drop can land between that container's views. The app opens it, through
  // the command an item's click runs.
  const hover = useRef<{ key: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  function stopHover(): void {
    if (hover.current) clearTimeout(hover.current.timer);
    hover.current = null;
  }
  useEffect(() => stopHover, []);
  function hoverOpen(e: ReactDragEvent<HTMLDivElement>): void {
    const wrap = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-rail-key]') : null;
    const over = wrap ? byKey.get(wrap.dataset.railKey ?? '') : undefined;
    const section = over ? sectionOf(over) : undefined;
    if (!over || section === undefined || over.key === currentRailItemDrag()?.key) {
      stopHover();
      return;
    }
    if (hover.current?.key === over.key) return;
    stopHover();
    hover.current = {
      key: over.key,
      timer: setTimeout(() => {
        hover.current = null;
        if (scena.commands.get(OPEN_SECTION)) void scena.commands.execute(OPEN_SECTION, { section });
      }, HOVER_OPEN_MS),
    };
  }

  // A container's tab dragged from the right sidebar or the panel goes home.
  const homeTab = (): string | undefined => {
    const key = currentTabDrag()?.key;
    return key?.startsWith(CONTAINER_PREFIX) ? key.slice(CONTAINER_PREFIX.length) : undefined;
  };
  // A declared view's tab, such as one of the right sidebar's own views,
  // becomes a container of its own here, when the left sidebar may hold it.
  const viewTab = (): string | undefined => {
    const tab = currentTabDrag();
    if (!tab || tab.key.startsWith(CONTAINER_PREFIX) || scena.surfaces.homeOf(tab.key) === undefined) return undefined;
    return mayGo(scena, tab.key, 'sidebar:left') ? tab.key : undefined;
  };

  function onDragOver(e: ReactDragEvent<HTMLDivElement>): void {
    if (homeTab() !== undefined || viewTab() !== undefined) {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'move';
      return;
    }
    if (!currentRailItemDrag() && !currentViewDrag()) return;
    hoverOpen(e);
    const at = landing(e);
    if (at === null) {
      e.dataTransfer.dropEffect = 'none';
      if (dropAt !== null) setDropAt(null);
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dropAt?.key !== at.key || dropAt.zone !== at.zone || dropAt.group !== at.group) setDropAt(at);
  }

  function onDragLeave(e: ReactDragEvent<HTMLDivElement>): void {
    const next = e.relatedTarget;
    if (next instanceof Node && e.currentTarget.contains(next)) return;
    stopHover();
    setDropAt(null);
  }

  // The new order of every item, with `key` put where the drop landed.
  function reorder(key: string, at: DropAt): void {
    const all = [...allTop, ...allBottom].map((m) => m.key).filter((k) => k !== key);
    let index: number;
    if (at.zone === 'end') {
      const group = (at.group === 'top' ? allTop : allBottom).filter((m) => m.key !== key);
      // At the end of the group, before the items there that do not move.
      let end = group.length;
      while (end > 0 && !movableOf(group[end - 1]!)) end -= 1;
      const before = group[end];
      index = before ? all.indexOf(before.key) : at.group === 'top' ? allTop.filter((m) => m.key !== key).length : all.length;
    } else {
      const target = all.indexOf(at.key!);
      index = at.zone === 'before' ? target : target + 1;
    }
    all.splice(index, 0, key);
    const mount = byKey.get(key);
    const natural = mount ? posOf(mount) : 'top';
    const nextTop = new Set(toTop);
    const nextBottom = new Set(toBottom);
    nextTop.delete(key);
    nextBottom.delete(key);
    if (at.group !== natural) (at.group === 'top' ? nextTop : nextBottom).add(key);
    setState({ rail: { ...state.rail, order: all, top: [...nextTop], bottom: [...nextBottom] } });
  }

  function onDrop(e: ReactDragEvent<HTMLDivElement>): void {
    const home = homeTab();
    const alone = viewTab();
    if (home !== undefined || alone !== undefined) {
      e.preventDefault();
      e.stopPropagation();
      if (home !== undefined) closeContainer(scena, home);
      else railView(scena, alone!);
      endTabDrag();
      return;
    }
    const item = currentRailItemDrag();
    const view = currentViewDrag();
    const at = landing(e);
    stopHover();
    setDropAt(null);
    if (at === null || (!item && !view)) return;
    e.preventDefault();
    e.stopPropagation();
    const over = at.key === null ? undefined : byKey.get(at.key);
    if (view) {
      const to = at.zone === 'into' && over ? sectionOf(over) : scena.surfaces.homeOf(view.key);
      if (to !== undefined) placeView(scena, view.key, to);
    } else if (item) {
      const to = over ? sectionOf(over) : undefined;
      if (at.zone === 'into' && item.section !== undefined && to !== undefined) mergeContainer(scena, item.section, to);
      else reorder(item.key, at);
    }
    endArrangeDrag();
  }

  // The mark of where a drop would land: a line before or after an item, or a ring around it.
  function dropStyle(key: string): CSSProperties | undefined {
    if (dropAt?.key !== key) return undefined;
    const line = 'var(--oo-color-accent)';
    if (dropAt.zone === 'into') return { outline: `2px solid ${line}`, outlineOffset: -2, borderRadius: 6 };
    if (dropAt.zone === 'before') return { boxShadow: horizontal ? `inset 2px 0 0 ${line}` : `inset 0 2px 0 ${line}` };
    if (dropAt.zone === 'after') return { boxShadow: horizontal ? `inset -2px 0 0 ${line}` : `inset 0 -2px 0 ${line}` };
    return undefined;
  }

  function item(m: ResolvedMount): ReactNode {
    const movable = movableOf(m);
    const section = sectionOf(m);
    return (
      <div
        key={m.key}
        data-rail-key={m.key}
        data-drop={dropAt?.key === m.key ? dropAt.zone : undefined}
        draggable={movable}
        onDragStart={movable ? (e) => {
          startRailItemDrag(e.dataTransfer, { key: m.key, ...(section === undefined ? {} : { section }) });
          e.dataTransfer.effectAllowed = 'move';
        } : undefined}
        onDragEnd={() => {
          endArrangeDrag();
          stopHover();
          setDropAt(null);
        }}
        style={{ display: 'flex', flexDirection: direction, alignItems: 'center', ...dropStyle(m.key) }}
      >
        {renderMount(m) as ReactNode}
        {labels ? <span className="oo-rail__label">{labelOf(m)}</span> : null}
      </div>
    );
  }

  // The item the left sidebar shows now, marked as the active tab.
  const left = scena.layout.get().surfaces['sidebar:left'];
  const activeSection = left?.visible === false ? undefined : left?.section;

  function tab(m: ResolvedMount): ReactNode {
    const movable = movableOf(m);
    const section = sectionOf(m);
    const label = labelOf(m);
    return (
      <div
        key={m.key}
        data-rail-key={m.key}
        data-drop={dropAt?.key === m.key ? dropAt.zone : undefined}
        className="tab-bar__tab oo-rail__tab"
        data-active={section !== undefined && section === activeSection}
        title={label}
        draggable={movable}
        onDragStart={movable ? (e) => {
          startRailItemDrag(e.dataTransfer, { key: m.key, ...(section === undefined ? {} : { section }) });
          e.dataTransfer.effectAllowed = 'move';
        } : undefined}
        onDragEnd={() => {
          endArrangeDrag();
          stopHover();
          setDropAt(null);
        }}
        // The whole tab clicks: its label does what its icon does.
        onClick={(e) => {
          if (e.target instanceof Element && e.target.closest('.oo-activity-item')) return;
          e.currentTarget.querySelector<HTMLElement>('.oo-activity-item')?.click();
        }}
        style={dropStyle(m.key)}
      >
        {renderMount(m) as ReactNode}
        <span className="tab__label">{label}</span>
      </div>
    );
  }

  const menuNode = menu ? (
    <ContextMenu
      x={menu.x}
      y={menu.y}
      onClose={() => setMenu(null)}
      spec={{ query: { slot: 'rail:context' }, extraItems: ticks(), groupLabels: false, footerHints: true }}
      context={{ '$/surface/name': surface }}
    />
  ) : null;

  if (asTabs !== null) {
    return (
      <div
        className="oo-layout oo-layout--rail oo-rail--tabs tab-bar"
        data-orientation="horizontal"
        data-position={asTabs.position}
        data-labels={state.rail?.labels === true ? undefined : 'false'}
        onContextMenu={onContextMenu}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        <div className="tab-bar__strip" ref={stripRef}>
          {top.map(tab)}
          {bottom.map(tab)}
        </div>
        <div className="tab-bar__extras">
          <button
            type="button"
            className="tab-bar__more"
            title={translate('layout/groupActions', 'Group actions')}
            aria-label={translate('layout/groupActions', 'Group actions')}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setMenu({ x: rect.right, y: rect.bottom + 2 });
            }}
          >{NAMED_GLYPH.moreHoriz}</button>
        </div>
        {menuNode}
      </div>
    );
  }

  return (
    <div
      className="oo-layout oo-layout--rail"
      data-orientation={horizontal ? 'horizontal' : 'vertical'}
      onContextMenu={onContextMenu}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      style={{
        display: 'flex',
        flexDirection: direction,
        height: horizontal ? undefined : '100%',
        width: horizontal ? '100%' : undefined,
        alignItems: horizontal ? 'center' : undefined,
      }}
    >
      <div
        className="oo-rail__top"
        style={{ display: 'flex', flexDirection: direction }}
      >
        {top.map(item)}
      </div>
      <div
        className="oo-rail__bottom"
        style={{ display: 'flex', flexDirection: direction, ...pushEnd }}
      >
        {bottom.map(item)}
      </div>
      {menuNode}
    </div>
  );
}
