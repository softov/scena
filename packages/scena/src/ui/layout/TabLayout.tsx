import {
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { LayoutProps } from '../../sdk/layout.js';
import { useScena } from '../../react/ScenaProvider.js';
import { ContextMenu } from '../menu/ContextMenu.js';
import { NAMED_GLYPH } from '../display/Icon.js';
import { DropPreview, TabTitle } from './TabPanelLayout.js';
import { readTabDrag, type TabDragPayload, writeTabDrag } from '../../sdk/tab-drag.js';
import { currentTabDrag, dropHere, endTabDrag, judgeDrag, startTabDrag } from '../../react/surface-drop.js';
import { droppedAt, endedOutside, openTabWindow } from '../../runtime/open-tab-window.js';
import { useOwnerDocument } from '../../react/OwnerDocument.js';
import { useI18n } from '../../react/hooks/useI18n.js';
import { useStore } from '../../react/hooks/useStore.js';
import { FOCUSED_MOUNT_PATH } from '../../sdk/mount-surface.js';
import type { BindingPath } from '../../sdk/component-graph.js';
import { mountStyle } from './mount-style.js';
import { useHostDrops } from './host-drops.js';
import { Bar, type BarEntry } from './Bar.js';
import { resolveMountTitle, useMountTitle } from './MountTitle.js';
import type { ResolvedMount } from '../../sdk/mount-surface.js';
import { CONTAINER_HOSTS, containerKey, containerMayGo, containerOfTab, hostOf, hostView, mayGo, mergeContainer, moveToRows, openContainer, placeView, tabClosable, unhost } from './merge.js';
import { currentContainerDrag, currentRailItemDrag, currentViewDrag, endArrangeDrag } from '../../sdk/view-drag.js';
import { useSidewaysWheel } from '../../react/hooks/useSidewaysWheel.js';

// Tab strip + active mount. Tabs are draggable for reorder (HTML5 DnD).
// Right-click on a tab opens slot `tab:context`. The [...] trailing button
// opens slot `tab-group:context`. Right-click on the strip empty area opens
// slot `surface:context`. The `view/title` slot still renders as inline
// action buttons next to the strip for the active mount. The `surface/title`
// slot renders as buttons on every strip, empty or not, each shown where its
// `when` holds with `$/surface/name` set to the strip's surface and
// `$/tab/key` / `$/tab/component` to its active tab; a command with an icon
// shows the icon alone. A click sets `$/surface/name` and `$/tab/key` in the
// store, as the tab menu does, before the command runs.

const DRAG_MIME = 'application/x-scena-tab-index';
// How long a drag rests on a container's entry before it opens.
const REST_OPEN_MS = 500;

// The body's direction for each strip position. A vertical strip sits on the
// surface's outer edge: the right sidebar's right, any other surface's left.
const STRIP_DIRECTION: Record<'top' | 'bottom' | 'vertical', (surface: string) => CSSProperties['flexDirection']> = {
  top: () => 'column',
  bottom: () => 'column-reverse',
  vertical: (surface) => (surface === 'sidebar:right' ? 'row-reverse' : 'row'),
};

export function TabLayout({
  surface,
  mounts,
  state,
  renderMount,
  renderEmpty,
  onActivate,
  onClose,
  onReorder,
}: LayoutProps) {
  const { t } = useI18n();
  const scena = useScena();
  // A container, or a view, dragged here from the left sidebar.
  const hostDrops = useHostDrops(surface);
  // Where the strip sits and whether its tabs show titles.
  const position = state.strip?.position ?? 'top';
  // A vertical strip shows icons only: titles would break its column.
  const labels = state.strip?.labels !== false && position !== 'vertical';
  const { window: ownerWin } = useOwnerDocument();
  const persistedOrder = state.split?.order ?? [];
  const orderSet = new Set(persistedOrder);
  const orderedKnown = persistedOrder
    .map((k) => mounts.find((m) => m.key === k))
    .filter((m): m is (typeof mounts)[number] => Boolean(m));
  const newMounts = mounts.filter((m) => !orderSet.has(m.key));
  const orderedMounts = [...orderedKnown, ...newMounts];
  // A shortcut runs a command and has no page: it is never the open entry.
  const pages = orderedMounts.filter((m) => m.props?.command === undefined);

  const active =
    pages.find((m) => m.key === state.activeContainerKey) ??
    pages[pages.length - 1];

  // Pinned tab keys — render a pin icon instead of × for these. Click on
  // the pin runs `tab.unpin` to flip the state back.
  const pinned = new Set(state.split?.pinned ?? []);

  // The tab title actions follow focus: they decide by app state that the
  // focused tab sets, so only the strip whose active tab has focus draws them.
  const focused = useStore<string | null>(FOCUSED_MOUNT_PATH as BindingPath);
  const titleEntries = active && active.key === focused
    ? scena.commands.list({ slot: 'view/title', enabled: true })
    : [];
  // This surface's own buttons, shown on an empty strip too. A command's
  // `when` reads `$/surface/name` to keep to the surfaces it belongs on, and
  // `$/tab/key` / `$/tab/component` to keep to the active tab's kind.
  const activeComponent = active?.component.component;
  const stripContext = {
    '$/surface/name': surface,
    '$/tab/key': active?.key,
    '$/tab/component': typeof activeComponent === 'string' ? activeComponent : undefined,
  };
  const surfaceEntries = scena.commands
    .list({ slot: 'surface/title' })
    .filter((cmd) => cmd.when === undefined || scena.when.evaluate(cmd.when, stripContext));
  const runStrip = (id: string): void => {
    scena.store.set('$/surface/name', surface);
    scena.store.set('$/tab/key', active?.key);
    void scena.commands.execute(id);
  };
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  // A tab from another surface, or a list row, over the page: it lands at the
  // end of the strip, and the page shows the box a tab group's centre shows.
  const [bodyOver, setBodyOver] = useState(false);
  // A drop or a drag end anywhere ends the box, in the capture phase, so a
  // drop area inside the page that stops its drop still ends it.
  useEffect(() => {
    const clear = (): void => {
      setBodyOver(false);
      setDragOverIdx(null);
    };
    ownerWin.addEventListener('dragend', clear, true);
    ownerWin.addEventListener('drop', clear, true);
    return () => {
      ownerWin.removeEventListener('dragend', clear, true);
      ownerWin.removeEventListener('drop', clear, true);
    };
  }, [ownerWin]);

  // Per-tab context menu state. The capability paths injected via
  // ContextMenu.context drive which commands show up in the picker.
  const [tabMenu, setTabMenu] = useState<{
    x: number;
    y: number;
    tabKey: string;
    tabIdx: number;
  } | null>(null);
  const [groupMenu, setGroupMenu] = useState<{ x: number; y: number } | null>(null);
  const [bgMenu, setBgMenu] = useState<{ x: number; y: number } | null>(null);

  // The wheel scrolls the tab strip sideways.
  const tabsRef = useRef<HTMLDivElement>(null);
  useSidewaysWheel(tabsRef);

  function onTabContextMenu(
    e: ReactMouseEvent<HTMLDivElement>,
    tabKey: string,
    tabIdx: number,
  ): void {
    e.preventDefault();
    e.stopPropagation();
    setTabMenu({ x: e.clientX, y: e.clientY, tabKey, tabIdx });
  }
  function openGroupMenu(e: ReactMouseEvent<HTMLButtonElement>): void {
    const rect = e.currentTarget.getBoundingClientRect();
    setGroupMenu({ x: rect.right, y: rect.bottom + 2 });
  }
  function onBgContextMenu(e: ReactMouseEvent<HTMLDivElement>): void {
    // Only fire when the click really is on the empty body, not on a card.
    if (e.target !== e.currentTarget) return;
    e.preventDefault();
    setBgMenu({ x: e.clientX, y: e.clientY });
  }

  function onTabDragStart(e: ReactDragEvent<HTMLDivElement>, idx: number) {
    e.dataTransfer.setData(DRAG_MIME, String(idx));
    const key = orderedMounts[idx]?.key;
    if (key !== undefined) {
      const shared: TabDragPayload = { surface, key };
      writeTabDrag(e.dataTransfer, shared);
      startTabDrag(shared);
    }
    // A surface moves the tab; a drop area links it, with a copy effect.
    e.dataTransfer.effectAllowed = 'copyMove';
  }
  // A tab from this strip carries the index type; a tab from another surface
  // carries the shared one, and may be refused by its policy. A refused drag
  // gets `dropEffect: none` and no preventDefault, so no drop fires.
  function takesDrag(e: ReactDragEvent<HTMLDivElement>): boolean {
    const judged = judgeDrag(scena, e.dataTransfer.types, surface);
    if (judged === 'take') return true;
    if (judged === 'refuse') {
      e.dataTransfer.dropEffect = 'none';
      return false;
    }
    return e.dataTransfer.types.includes(DRAG_MIME);
  }

  // Lands a tab from another surface, or a list row, at `toIdx` of this
  // strip. False for a drop from this strip, which the index reorder handles.
  // A container's tab from another host moves its container here, so where
  // it is hosted follows; moved as a plain tab, the hosts would close it. A
  // view's tab from main comes back as a container of its own.
  function takeForeign(e: ReactDragEvent<HTMLDivElement>, toIdx: number): boolean {
    const orderWith = (key: string): string[] => {
      const order = orderedMounts.map((m) => m.key).filter((k) => k !== key);
      order.splice(Math.max(0, Math.min(toIdx, order.length)), 0, key);
      return order;
    };
    const tab = readTabDrag(e.dataTransfer);
    const foreign = tab !== null && tab.surface !== surface && CONTAINER_HOSTS.includes(surface) ? tab.key : undefined;
    // A view declared in a container, as a tab of main: a container of its own here.
    const home = foreign === undefined ? undefined : scena.surfaces.homeOf(foreign);
    const declared = foreign !== undefined && containerOfTab(foreign) === undefined && home !== undefined
      && home !== 'main' && !home.startsWith('window:') && !CONTAINER_HOSTS.includes(home);
    const container = foreign === undefined ? undefined : containerOfTab(foreign) ?? (declared ? `view:${foreign}` : undefined);
    if (container !== undefined && foreign !== undefined) {
      if (declared) hostView(scena, foreign, surface);
      else openContainer(scena, container, surface);
      const now = scena.layout.get().surfaces[surface];
      scena.layout.setSurface(surface, { ...now, split: { ...now?.split, order: orderWith(containerKey(container)) } });
      endTabDrag();
      return true;
    }
    return dropHere(scena, e.dataTransfer, surface, (key) => ({ split: { ...state.split, order: orderWith(key) } }));
  }

  // A tab dropped outside the browser window, where no surface took it, opens
  // in a window of its own at the drop point.
  function onTabDragEnd(e: ReactDragEvent<HTMLDivElement>, tabKey: string) {
    endTabDrag();
    if (!endedOutside(ownerWin, e)) return;
    openTabWindow(scena, tabKey, droppedAt(ownerWin, e.screenX, e.screenY));
  }

  function onTabDragOver(e: ReactDragEvent<HTMLDivElement>, idx: number) {
    if (!takesDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    setDragOverIdx(idx);
  }
  function onTabDragLeave() {
    setDragOverIdx(null);
  }
  function onTabDrop(e: ReactDragEvent<HTMLDivElement>, toIdx: number) {
    if (!takesDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    setDragOverIdx(null);
    if (takeForeign(e, toIdx)) return;
    const fromIdx = Number(e.dataTransfer.getData(DRAG_MIME));
    setDragOverIdx(null);
    if (Number.isFinite(fromIdx) && fromIdx !== toIdx) {
      onReorder(fromIdx, toIdx);
    }
  }

  function onBodyDragOver(e: ReactDragEvent<HTMLDivElement>) {
    if (judgeDrag(scena, e.dataTransfer.types, surface) !== 'take') return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    setBodyOver(true);
  }
  function onBodyDragLeave(e: ReactDragEvent<HTMLDivElement>) {
    const next = e.relatedTarget as Node | null;
    if (!next || !(e.currentTarget as Node).contains(next)) setBodyOver(false);
  }
  function onBodyDrop(e: ReactDragEvent<HTMLDivElement>) {
    setBodyOver(false);
    if (judgeDrag(scena, e.dataTransfer.types, surface) !== 'take') return;
    if (!takeForeign(e, orderedMounts.length)) return;
    e.preventDefault();
    e.stopPropagation();
  }

  // Capability paths shared by every menu opened from this layout. The
  // per-menu builder adds the mount-specific overrides on top.
  const baseContext = {
    '$/tab/canSplit': false,
    '$/tab/canMove': false,
    '$/group/canClose': false,
    '$/group/canMaximize': false,
    '$/surface/name': surface,
    '$/surface/layoutId': 'tab',
    '$/surface/mountCount': mounts.length,
    '$/surface/closedHistory': 0,
  };

  // Host-contributed rows for the right-clicked tab (e.g. explorer's "Open
  // with <viewer>" alternates). Empty for tabs no host claims.
  const tabMenuMount = tabMenu
    ? orderedMounts.find((m) => m.key === tabMenu.tabKey)
    : undefined;
  const tabMenuContainer = tabMenuMount ? containerOfTab(tabMenuMount.key) : undefined;
  const tabMenuExtra = tabMenuMount
    ? [
      // A container's tab moves to the other places that take its views.
      ...(tabMenuContainer === undefined ? [] : moveToRows(scena, tabMenuContainer)),
      ...scena.mountMenus.collect('tab:context', tabMenuMount),
    ]
    : undefined;

  // A sidebar's strip is the bar both sidebars share; main and the panel keep theirs.
  const asBar = surface.startsWith('sidebar:');
  const stripButtons = (
    <>
          {titleEntries.map((cmd, i) => {
            const label = typeof cmd.title === 'function' ? cmd.title() : cmd.title;
            return (
              <button
                key={i}
                onClick={() => scena.commands.execute(cmd.id)}
                title={String(label)}
              >
                {cmd.icon ? `${cmd.icon} ` : ''}
                {String(label)}
              </button>
            );
          })}
          {surfaceEntries.map((cmd) => {
            const label = String(typeof cmd.title === 'function' ? cmd.title() : cmd.title);
            return (
              <button
                key={cmd.id}
                onClick={() => runStrip(cmd.id)}
                title={label}
                aria-label={label}
              >
                {cmd.icon ?? label}
              </button>
            );
          })}
    </>
  );
  // ----- Containers on a host's bar -----
  // On the right sidebar or the panel, a container's entry takes a container,
  // an activity item or a view: on its middle third it merges into that
  // container; before or after it, the arrival is a new entry there. A drag
  // that rests on a container's entry opens it, so the drop can land between
  // its views. A session's or a page's entry takes no merge.
  const hosts = CONTAINER_HOSTS.includes(surface);
  const [arrival, setArrival] = useState<{ key: string; zone: 'before' | 'after' | 'into' } | null>(null);
  const rest = useRef<{ key: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  const stopRest = (): void => {
    if (rest.current) clearTimeout(rest.current.timer);
    rest.current = null;
  };
  useEffect(() => stopRest, []);

  // What a drag brings: a container from elsewhere, or a view.
  function arriving(): { container: string } | { view: string } | null {
    if (!hosts) return null;
    const tab = currentTabDrag()?.key;
    const fromTab = tab === undefined ? undefined : containerOfTab(tab);
    const container = fromTab ?? currentRailItemDrag()?.section ?? currentContainerDrag()?.surface;
    if (container !== undefined) return { container };
    const view = currentViewDrag();
    return view ? { view: view.key } : null;
  }

  // Where a drag over the entry `m` lands, by the third of it under the pointer.
  function arrivalAt(e: ReactDragEvent<HTMLDivElement>, m: ResolvedMount): { zone: 'before' | 'after' | 'into'; what: { container: string } | { view: string } } | null {
    const what = arriving();
    if (what === null) return null;
    const rect = e.currentTarget.getBoundingClientRect();
    const vertical = position === 'vertical';
    const size = vertical ? rect.height : rect.width;
    const at = size <= 0 ? 0.5 : ((vertical ? e.clientY - rect.top : e.clientX - rect.left) / size);
    const target = containerOfTab(m.key);
    const self = 'container' in what && what.container === target;
    if (at > 1 / 3 && at < 2 / 3 && target !== undefined && !self) {
      const may = 'container' in what ? containerMayGo(scena, what.container, target) : mayGo(scena, what.view, target);
      return may ? { zone: 'into', what } : null;
    }
    // A tab of this strip reorders as a tab does.
    if (currentTabDrag()?.surface === surface) return null;
    const may = 'container' in what ? containerMayGo(scena, what.container, surface) : mayGo(scena, what.view, surface);
    return may ? { zone: at < 0.5 ? 'before' : 'after', what } : null;
  }

  function onEntryDragOver(e: ReactDragEvent<HTMLDivElement>, m: ResolvedMount, idx: number): void {
    const landed = arrivalAt(e, m);
    if (landed === null) {
      stopRest();
      if (arrival !== null) setArrival(null);
      onTabDragOver(e, idx);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (arrival?.key !== m.key || arrival.zone !== landed.zone) setArrival({ key: m.key, zone: landed.zone });
    if (containerOfTab(m.key) === undefined || m === active || rest.current?.key === m.key) return;
    stopRest();
    rest.current = { key: m.key, timer: setTimeout(() => { rest.current = null; onActivate(m.key); }, REST_OPEN_MS) };
  }

  function onEntryDrop(e: ReactDragEvent<HTMLDivElement>, m: ResolvedMount, idx: number): void {
    const landed = arrivalAt(e, m);
    stopRest();
    setArrival(null);
    if (landed === null) {
      onTabDrop(e, idx);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const { zone, what } = landed;
    const target = containerOfTab(m.key);
    if (zone === 'into' && target !== undefined) {
      if ('container' in what) {
        mergeContainer(scena, what.container, target);
        if (hostOf(scena, what.container) !== undefined) unhost(scena, what.container);
      } else placeView(scena, what.view, target);
      onActivate(m.key);
    } else {
      const container = 'container' in what ? what.container : `view:${what.view}`;
      if ('container' in what) openContainer(scena, what.container, surface);
      else hostView(scena, what.view, surface);
      const key = `container:${container}`;
      const order = orderedMounts.map((one) => one.key).filter((k) => k !== key);
      order.splice(zone === 'before' ? idx : idx + 1, 0, key);
      const now = scena.layout.get().surfaces[surface];
      scena.layout.setSurface(surface, { ...now, split: { ...now?.split, order } });
    }
    endArrangeDrag();
    endTabDrag();
  }

  function barEntry(m: ResolvedMount, idx: number): BarEntry {
    const icon = m.props?.icon ?? scena.components.get(m.component.component)?.props?.icon;
    const title = resolveMountTitle(scena, m);
    const command = m.props?.command;
    const closable = command === undefined && !pinned.has(m.key) && tabClosable(scena, m);
    return {
      key: m.key,
      active: m === active,
      label: title,
      labelNode: <MountTitleText mount={m} />,
      // With no icon, its title's first letter stands in, so a column still shows it.
      content: icon ?? <span className="oo-bar__letter">{title.slice(0, 1).toUpperCase()}</span>,
      secondary: m.props?.group === 'secondary',
      onClick: () => {
        if (command === undefined) onActivate(m.key);
        else void scena.commands.execute(command);
      },
      ...(closable ? { onClose: () => onClose(m.key) } : {}),
      props: {
        draggable: true,
        'data-key': m.key,
        'data-drag-over': dragOverIdx === idx ? 'true' : undefined,
        'data-drop': arrival?.key === m.key ? arrival.zone : undefined,
        onDragStart: (e) => onTabDragStart(e, idx),
        onDragEnd: (e) => {
          stopRest();
          setArrival(null);
          onTabDragEnd(e, m.key);
        },
        onDragOver: (e) => onEntryDragOver(e, m, idx),
        onDragLeave: () => {
          setArrival(null);
          onTabDragLeave();
        },
        onDrop: (e) => onEntryDrop(e, m, idx),
        onContextMenu: (e) => onTabContextMenu(e, m.key, idx),
      },
    };
  }

  return (
    <div
      className="oo-layout oo-layout--tab"
      data-strip={position}
      style={{ display: 'flex', flexDirection: STRIP_DIRECTION[position](surface), height: '100%' }}
      {...hostDrops.props}
    >
      {asBar ? (
        <Bar
          entries={orderedMounts.map(barEntry)}
          orientation={position}
          side={surface === 'sidebar:left' ? 'left' : 'right'}
          labels={labels}
          rootProps={{
            // Anywhere on the bar but an entry opens the strip's menu, as [...] does.
            onContextMenu: (e) => {
              e.preventDefault();
              setGroupMenu({ x: e.clientX, y: e.clientY });
            },
            'data-drop': hostDrops.over ? 'into' : undefined,
            ...(hostDrops.over ? { style: { boxShadow: 'inset 0 -2px 0 var(--oo-color-accent)' } } : {}),
          }}
          extras={stripButtons}
          onMore={openGroupMenu}
        />
      ) : (
      <div
        className="tab-bar"
        data-position={position}
        data-labels={labels ? undefined : 'false'}
        // Anywhere on the bar but a tab, its buttons and [...] included, opens
        // the strip's menu, as the [...] button does; a tab stops its own first.
        onContextMenu={(e) => {
          e.preventDefault();
          setGroupMenu({ x: e.clientX, y: e.clientY });
        }}
        data-drop={hostDrops.over ? 'into' : undefined}
        style={hostDrops.over ? { boxShadow: 'inset 0 -2px 0 var(--oo-color-accent)' } : undefined}
      >
        <div className="tab-bar__strip" ref={tabsRef}>
          {orderedMounts.map((m, idx) => {
            // Per-field merge: mount.props wins where defined; otherwise
            // fall through to the component's registered default
            // (ComponentDefinition.props); finally to the raw key.
            const isPinned = pinned.has(m.key);
            return (
              <TabTitle
                key={m.key}
                resourceKey={m.key}
                m={m}
                idx={idx}
                isPinned={isPinned}
                isActive={m === active}
                dragOverTab={dragOverIdx}
                onDragStart={(e) => onTabDragStart(e, idx)}
                onDragEnd={(e) => onTabDragEnd(e, m.key)}
                onDragOver={(e) => onTabDragOver(e, idx)}
                onDragLeave={onTabDragLeave}
                onDrop={(e) => onTabDrop(e, idx)}
                onClick={() => onActivate(m.key)}
                onContextMenu={(e) => onTabContextMenu(e, m.key, idx)}
                onClose={(e) => {
                  e.stopPropagation();
                  onClose(m.key);
                }}
                onUnpin={(e) => {
                  e.stopPropagation();
                  scena.store.set('$/tab/key', m.key);
                  scena.store.set('$/surface/name', surface);
                  void scena.commands.execute('tab.unpin');
                }}
              />
            );
          })}
        </div>
        <div className="tab-bar__extras">
          {stripButtons}
          <button
            className="tab-bar__more"
            title={t('layout/groupActions', 'Group actions')}
            aria-label={t('layout/groupActions', 'Group actions')}
            onClick={openGroupMenu}
          >{NAMED_GLYPH.moreHoriz}</button>
        </div>
      </div>
      )}
      <div
        // minWidth: beside a vertical strip, a wide page must not push the strip out.
        style={{ flex: 1, minHeight: 0, minWidth: 0, position: 'relative' }}
        onContextMenu={onBgContextMenu}
        // A drop area inside the page takes the drag and stops it: drop the
        // box as the drag reaches the area.
        onDragOverCapture={(e) => {
          if ((e.target as Element | null)?.closest?.('[data-scena-drop-area]')) setBodyOver(false);
        }}
        onDragOver={onBodyDragOver}
        onDragLeave={onBodyDragLeave}
        onDrop={onBodyDrop}
      >
        {bodyOver ? <DropPreview zone="center" /> : null}
        {pages.length === 0 ? (
          (renderEmpty?.() ?? null) as ReactNode
        ) : (
          // Keep every mount mounted (state/scroll survive tab switches) and
          // show only the active one. Conditionally rendering just the active
          // mount unmounts the others, losing their React state.
          pages.map((m) => (
            <div
              key={m.key}
              className="oo-layout__mount"
              data-active={m === active || undefined}
              inert={m !== active}
              style={mountStyle(m === active, { height: '100%', overflow: 'auto' })}
            >
              {renderMount(m) as ReactNode}
            </div>
          ))
        )}
      </div>

      {tabMenu ? (
        <ContextMenu
          x={tabMenu.x}
          y={tabMenu.y}
          onClose={() => setTabMenu(null)}
          spec={{ query: { slot: 'tab:context' }, extraItems: tabMenuExtra, groupLabels: false, footerHints: true }}
          context={{
            ...baseContext,
            '$/tab/key': tabMenu.tabKey,
            '$/tab/index': tabMenu.tabIdx,
            '$/tab/isActive': tabMenu.tabKey === active?.key,
            '$/tab/isPinned': pinned.has(tabMenu.tabKey),
            '$/tab/movable': mounts.find((m) => m.key === tabMenu.tabKey)?.policy.movable !== false,
            '$/group/tabCount': orderedMounts.length,
          }}
        />
      ) : null}

      {groupMenu ? (
        <ContextMenu
          x={groupMenu.x}
          y={groupMenu.y}
          onClose={() => setGroupMenu(null)}
          spec={{ query: { slot: 'tab-group:context' }, footerHints: true }}
          context={{
            ...baseContext,
            '$/group/tabCount': orderedMounts.length,
          }}
        />
      ) : null}

      {bgMenu ? (
        <ContextMenu
          x={bgMenu.x}
          y={bgMenu.y}
          onClose={() => setBgMenu(null)}
          spec={{ query: { slot: 'surface:context' }, footerHints: true }}
          context={baseContext}
        />
      ) : null}
    </div>
  );
}

// A tab's title, kept current as its binding changes, as a tab draws it.
function MountTitleText({ mount }: { mount: ResolvedMount }) {
  return <>{useMountTitle(mount, mount.key)}</>;
}
