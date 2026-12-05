import type { Scena } from '../../sdk/scena.js';
import type { PickerAction } from '../../sdk/host.js';
import { translate } from '../../core/i18n/registry.js';
import { FOCUSED_MOUNT_PATH, type MountDisplay, type ResolvedMount, type SurfaceName } from '../../sdk/mount-surface.js';
import type { BindingPath } from '../../sdk/component-graph.js';
import { orderedPanes } from './pane-ticks.js';

// The moves that arrange containers. Each goes through `surfaces.place`, so a
// view stays where a person put it after a reload.

// Puts views in `to`'s order before the view `before`, or at the end without one.
function insertOrder(scena: Scena, to: SurfaceName, keys: string[], before: string | null): void {
  const state = scena.layout.get().surfaces[to];
  const shown = scena.surfaces.listAt(to).map((m) => m.key);
  const kept = (state?.split?.order ?? []).filter((k) => shown.includes(k) && !keys.includes(k));
  const order = [...kept, ...shown.filter((k) => !kept.includes(k) && !keys.includes(k))];
  const at = before === null ? -1 : order.indexOf(before);
  order.splice(at === -1 ? order.length : at, 0, ...keys);
  scena.layout.setSurface(to, { ...state, split: { ...state?.split, order } });
}

// A host that showed `from`, now empty, shows `to`: the views it showed are there.
function follow(scena: Scena, from: SurfaceName, to: SurfaceName): void {
  if (scena.surfaces.listAt(from).length > 0) return;
  for (const [host, state] of Object.entries(scena.layout.get().surfaces)) {
    if (state?.section === from) scena.layout.setSurface(host, { ...state, section: to });
  }
}

// Moves one view to `to`, before the view `before`, or at the end.
export function placeView(scena: Scena, key: string, to: SurfaceName, before: string | null = null): void {
  const from = scena.surfaces.listSurfaces().find((s) => scena.surfaces.listAt(s).some((m) => m.key === key));
  if (from === to) return;
  scena.surfaces.place(key, to);
  insertOrder(scena, to, [key], before);
  if (from !== undefined) follow(scena, from, to);
}

// Moves every view of `from` to `to`, in `from`'s order, before the view
// `before`, or at the end.
export function mergeContainer(scena: Scena, from: SurfaceName, to: SurfaceName, before: string | null = null): void {
  if (from === to) return;
  const views = orderedPanes(scena.surfaces.listAt(from), scena.layout.get().surfaces[from]?.split?.order);
  if (views.length === 0) return;
  for (const view of views) scena.surfaces.place(view.key, to);
  insertOrder(scena, to, views.map((v) => v.key), before);
  follow(scena, from, to);
}

// Whether a person moved every view out of `section`, so its activity item has
// nothing to open. A section no view was ever declared in is not a container,
// and its item stays.
export function emptied(scena: Scena, section: SurfaceName): boolean {
  if (scena.surfaces.listAt(section).length > 0) return false;
  return Object.keys(scena.layout.get().placed ?? {}).some((key) => scena.surfaces.homeOf(key) === section);
}

// ----- Containers outside the left sidebar -----
// A container moved to the right sidebar or the panel is a tab of that place's
// strip, `container:<c>`, whose `ContainerView` draws it. `layout.hosted` keeps
// where it is, so it opens there again after a reload.

// The places that host containers as tabs.
export const CONTAINER_HOSTS: SurfaceName[] = ['sidebar:right', 'panel:bottom'];

const LEFT = 'sidebar:left';

const RAIL = 'activitybar';
// The command an activity item's click runs to show its container; an app registers it.
const OPEN_SECTION = 'sidebar.activate';

export const containerKey = (container: SurfaceName): string => `container:${container}`;

// The reason scena closes a container's tab itself, to move it; any other close
// is a person's, which sends the container home.
const MOVE = 'container:move';

// Whether a person may close `container`: one scena made for views a person
// moved, `view:<key>`, whose views may all close. Closing it closes its views,
// as their own tabs' close did where they were. An app's container, or one
// holding a view that may not close, has no close; it moves instead.
export function containerClosable(scena: Scena, container: SurfaceName): boolean {
  if (!container.startsWith('view:')) return false;
  const views = scena.surfaces.listAt(container);
  return views.length > 0 && views.every((view) => view.policy.closable !== false);
}

// Whether a tab shows a close: its policy's, and for a container's tab, the
// container's now, as a view that merges in may change it.
export function tabClosable(scena: Scena, m: ResolvedMount): boolean {
  const container = containerOfTab(m.key);
  return container === undefined ? m.policy.closable !== false : containerClosable(scena, container);
}

// Closes every view of `container`. It keeps where it is hosted, so a view
// that opens again comes back to the same place. A host of containers that
// showed it shows the next one.
export function closeViews(scena: Scena, container: SurfaceName): void {
  for (const view of scena.surfaces.listAt(container)) scena.surfaces.requestClose(view.key);
  if (scena.surfaces.listAt(container).length === 0) leaveHosts(scena, container);
}

// A person closed a container's tab. One that may close closes its views. Any
// other goes home: a container of an app's goes back to the left sidebar; a
// container of one view sends its view back to the surface its code declared.
export function closedByPerson(scena: Scena, key: string, reason: string | undefined): void {
  if (reason === MOVE) return;
  const container = key.startsWith('container:') ? key.slice('container:'.length) : undefined;
  if (container === undefined || hostOf(scena, container) === undefined) return;
  if (containerClosable(scena, container)) {
    closeViews(scena, container);
    return;
  }
  setHosted(scena, container, undefined);
  if (!container.startsWith('view:')) return;
  for (const view of scena.surfaces.listAt(container)) {
    const home = scena.surfaces.homeOf(view.key);
    if (home !== undefined) placeView(scena, view.key, home);
  }
}

// The place the view of a `view:<key>` container declares for it, until a
// person moves it. Only that view's: one merged into another container does
// not carry the container away.
function defaultPlaceOf(scena: Scena, container: SurfaceName): SurfaceName | undefined {
  const place = scena.surfaces.listAt(container).find((view) => `view:${view.key}` === container)?.policy.defaultPlace;
  return place !== undefined && CONTAINER_HOSTS.includes(place) ? place : undefined;
}

// The place a container is hosted in, outside the left sidebar; undefined in
// it. A person's move is kept in `hosted`, where `sidebar:left` overrides a
// default place; without one, the default place of its views.
export function hostOf(scena: Scena, container: SurfaceName): SurfaceName | undefined {
  const kept = scena.layout.get().hosted?.[container];
  if (kept === LEFT) return undefined;
  return kept ?? defaultPlaceOf(scena, container);
}

const literal = (value: unknown): string | undefined => (typeof value === 'string' && value !== '' ? value : undefined);

// The rail's item that opens `container`, if any.
function itemOf(scena: Scena, container: SurfaceName): ResolvedMount | undefined {
  return scena.surfaces.listAt(RAIL).find((m) => m.component.section === container);
}

// The title and icon a person already knows the container by: its activity
// item's, its strip's, or its first view's.
function displayOf(scena: Scena, container: SurfaceName): MountDisplay {
  const item = itemOf(scena, container);
  if (item !== undefined) {
    const icon = literal(item.component.icon);
    const label = item.component.label as MountDisplay['title'];
    return { ...(label === undefined ? {} : { title: label }), ...(icon === undefined ? {} : { icon }) };
  }
  const strip = scena.layout.get().surfaces[container]?.stack?.container;
  const first = orderedPanes(scena.surfaces.listAt(container), scena.layout.get().surfaces[container]?.split?.order)[0];
  let title = strip?.title ?? first?.props?.title;
  let icon = strip?.icon ?? first?.props?.icon;
  // A view with no title or icon of its own, such as a list its section
  // titles, takes them from the container its code declared it in.
  const home = first === undefined ? undefined : scena.surfaces.homeOf(first.key);
  if ((title === undefined || icon === undefined) && home !== undefined && home !== container) {
    const declared = displayOf(scena, home);
    title ??= declared.title;
    icon ??= declared.icon;
  }
  return { ...(title === undefined ? {} : { title }), ...(icon === undefined ? {} : { icon }) };
}

function setHosted(scena: Scena, container: SurfaceName, host: SurfaceName | undefined): void {
  const current = scena.layout.get();
  const hosted = { ...(current.hosted ?? {}) };
  // Back in the left sidebar: kept as such when its default place is elsewhere.
  if (host === undefined && defaultPlaceOf(scena, container) !== undefined) hosted[container] = LEFT;
  else if (host === undefined) delete hosted[container];
  else hosted[container] = host;
  scena.layout.set({ ...current, hosted });
}

// Opens the tab of `container` on `host`, with no focus or show.
function openTab(scena: Scena, container: SurfaceName, host: SurfaceName): void {
  const key = containerKey(container);
  const at = scena.surfaces.listSurfaces().find((s) => scena.surfaces.listAt(s).some((m) => m.key === key));
  if (at !== undefined && at !== host) scena.surfaces.close(key, { reason: MOVE });
  if (at === host) return;
  // An open takes the focus, and the focus makes a tab active. A tab opened
  // for a reload, or as its views come, must not take the place of the tab
  // that was active; a person's move makes its own tab active after.
  const active = scena.layout.get().surfaces[host]?.activeContainerKey;
  const focused = scena.store.get(FOCUSED_MOUNT_PATH as BindingPath);
  scena.surfaces.open({
    surface: host,
    key,
    resource: { component: 'ContainerView', surface: container },
    // On the bar, after the sessions and pages, which are the main group.
    props: { ...displayOf(scena, container), group: 'secondary' },
    policy: { places: CONTAINER_HOSTS, closable: containerClosable(scena, container) },
  });
  if (active === undefined || active === key) return;
  scena.layout.setSurface(host, { ...scena.layout.get().surfaces[host], activeContainerKey: active });
  scena.store.set(FOCUSED_MOUNT_PATH as BindingPath, focused);
}

// A host of containers that showed `container` shows the next activity item's
// container that is still drawn there, or hides when there is none.
function leaveHosts(scena: Scena, container: SurfaceName): void {
  for (const [surface, state] of Object.entries(scena.layout.get().surfaces)) {
    if (state?.layout !== 'containers' || state.section !== container) continue;
    const next = scena.surfaces.listAt(RAIL)
      .map((m) => literal(m.component.section))
      .find((s) => s !== undefined && s !== container && hostOf(scena, s) === undefined && !emptied(scena, s));
    scena.layout.setSurface(surface, { ...state, ...(next === undefined ? { visible: false } : { section: next }) });
  }
}

// Moves `container` to `host` as a tab of its strip, shows the host and focuses the tab.
export function openContainer(scena: Scena, container: SurfaceName, host: SurfaceName): void {
  // Hosted first: a tab opened before would be closed as hosted elsewhere.
  setHosted(scena, container, host);
  openTab(scena, container, host);
  leaveHosts(scena, container);
  const state = scena.layout.get().surfaces[host];
  scena.layout.setSurface(host, { ...state, visible: true, activeContainerKey: containerKey(container) });
  scena.surfaces.focus(containerKey(container));
}

// Sends `container` back to the left sidebar, and shows it there. A container
// of one view, `view:<key>`, has no app item there; scena draws one.
export function closeContainer(scena: Scena, container: SurfaceName): void {
  scena.surfaces.close(containerKey(container), { reason: MOVE });
  setHosted(scena, container, undefined);
  if (scena.commands.get(OPEN_SECTION)) void scena.commands.execute(OPEN_SECTION, { section: container });
}

// Makes a container of one view, `view:<key>`, and opens it on `host`.
export function hostView(scena: Scena, key: string, host: SurfaceName): void {
  const container = `view:${key}`;
  placeView(scena, key, container);
  openContainer(scena, container, host);
}

// Brings each container's tab in line with where it is hosted, as after a
// reload: a hosted container with views and no tab there gets one, and a tab
// whose container is empty or hosted elsewhere closes. A closed tab keeps
// where its container is hosted, so it opens again when its views come back.
export function reopenHosted(scena: Scena): void {
  for (const host of CONTAINER_HOSTS) {
    for (const tab of scena.surfaces.listAt(host)) {
      const container = containerOfTab(tab.key);
      if (container === undefined) continue;
      if (scena.surfaces.listAt(container).length === 0 || hostOf(scena, container) !== host) scena.surfaces.close(tab.key, { reason: MOVE });
    }
  }
  const containers = new Set([
    ...Object.keys(scena.layout.get().hosted ?? {}),
    ...scena.surfaces.listSurfaces().filter((s) => defaultPlaceOf(scena, s) !== undefined),
  ]);
  for (const container of containers) {
    const host = hostOf(scena, container);
    // Not before its views exist: an app mounts them after the saved layout
    // loads, and the tab takes its title and icon from them.
    if (host === undefined || scena.surfaces.listAt(container).length === 0) continue;
    if (scena.surfaces.listAt(host).some((m) => m.key === containerKey(container))) continue;
    openTab(scena, container, host);
  }
}

// ----- Where a view may go -----
// `policy.places` lists the places a view may go to: `main`, `sidebar:left`,
// `sidebar:right`, `panel:bottom`. A view in a container is in the place that
// hosts the container; a window counts as `main`.

// The place a surface is in.
export function placeOfSurface(scena: Scena, surface: SurfaceName): SurfaceName {
  if (surface === 'main' || surface === LEFT || CONTAINER_HOSTS.includes(surface)) return surface;
  if (surface.startsWith('window:')) return 'main';
  return hostOf(scena, surface) ?? LEFT;
}

function mountOf(scena: Scena, key: string): ResolvedMount | undefined {
  for (const surface of scena.surfaces.listSurfaces()) {
    const found = scena.surfaces.listAt(surface).find((m) => m.key === key);
    if (found !== undefined) return found;
  }
  return undefined;
}

// Whether the view `key` may go to `surface`, by the place it is in.
export function mayGo(scena: Scena, key: string, surface: SurfaceName): boolean {
  const places = mountOf(scena, key)?.policy.places;
  return places === undefined || places.includes(placeOfSurface(scena, surface));
}

// Whether every view of `container` may go to `surface`.
export function containerMayGo(scena: Scena, container: SurfaceName, surface: SurfaceName): boolean {
  return scena.surfaces.listAt(container).every((view) => mayGo(scena, view.key, surface));
}

// Takes `container`'s tab off its place and forgets where it was hosted, as
// when it merges into another container.
export function unhost(scena: Scena, container: SurfaceName): void {
  scena.surfaces.close(containerKey(container), { reason: MOVE });
  if (hostOf(scena, container) !== undefined) setHosted(scena, container, undefined);
}

// The container a tab's key draws, for `container:<c>`.
export function containerOfTab(key: string): SurfaceName | undefined {
  return key.startsWith('container:') ? key.slice('container:'.length) : undefined;
}

// Makes a container of one view, `view:<key>`, in the left sidebar, and shows it.
export function railView(scena: Scena, key: string): void {
  const container = `view:${key}`;
  placeView(scena, key, container);
  // Its container may be hosted already, by a move or by its default place.
  if (hostOf(scena, container) !== undefined) {
    closeContainer(scena, container);
    return;
  }
  if (scena.commands.get(OPEN_SECTION)) void scena.commands.execute(OPEN_SECTION, { section: container });
}

// A title as an activity item's `label` takes it: a node binds a translated
// title through the `$/t` scope, which follows the language.
function asBinding(title: NonNullable<MountDisplay['title']>): unknown {
  if (typeof title === 'object' && title !== null && 't' in title) return { path: `$/t/${title.t}` };
  return title;
}

// The activity items scena draws for containers no app item opens: a view a
// person put on the activity bar alone. Each has the view's title and icon.
export function viewItems(scena: Scena): ResolvedMount[] {
  return scena.surfaces.listSurfaces()
    .filter((s) => s.startsWith('view:') && hostOf(scena, s) === undefined && itemOf(scena, s) === undefined)
    .map((s) => {
      const display = displayOf(scena, s);
      return {
        key: `item:${s}`,
        surface: RAIL,
        component: {
          component: 'ActivityBarItem',
          section: s,
          args: { toggle: true },
          ...(display.icon === undefined ? {} : { icon: display.icon }),
          ...(display.title === undefined ? {} : { label: asBinding(display.title) }),
        },
        policy: {},
        openedAt: Number.MAX_SAFE_INTEGER,
      } as ResolvedMount;
    });
}

// "Move to" each other place that takes every view of `container`: the left
// sidebar, the right sidebar and the panel.
export function moveToRows(scena: Scena, container: SurfaceName): PickerAction[] {
  const here = hostOf(scena, container) ?? LEFT;
  const rows: { place: SurfaceName; key: string; title: string }[] = [
    { place: LEFT, key: 'layout/moveToLeft', title: 'Move to left sidebar' },
    { place: 'sidebar:right', key: 'layout/moveToRight', title: 'Move to right sidebar' },
    { place: 'panel:bottom', key: 'layout/moveToPanel', title: 'Move to panel' },
  ];
  return rows
    .filter((row) => row.place !== here && containerMayGo(scena, container, row.place))
    .map((row) => ({
      title: translate(row.key, row.title),
      group: 'layout:move',
      onSelect: (h) => {
        if (row.place === LEFT) closeContainer(scena, container);
        else openContainer(scena, container, row.place);
        h.closeMenu();
      },
    }));
}
