import type { Scena } from '../../sdk/scena.js';
import type { PickerAction } from '../../sdk/host.js';
import { translate } from '../../core/i18n/registry.js';
import type { MountDisplay, ResolvedMount, SurfaceName } from '../../sdk/mount-surface.js';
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

const RAIL = 'activitybar';
// The command an activity item's click runs to show its container; an app registers it.
const OPEN_SECTION = 'sidebar.activate';

export const containerKey = (container: SurfaceName): string => `container:${container}`;

// The reason scena closes a container's tab itself, to move it; any other close
// is a person's, which sends the container home.
const MOVE = 'container:move';

// A person closed a container's tab: it goes home. A container of an app's goes
// back to the left sidebar; a container of one view sends its view back to the
// surface its code declared.
export function closedByPerson(scena: Scena, key: string, reason: string | undefined): void {
  if (reason === MOVE) return;
  const container = key.startsWith('container:') ? key.slice('container:'.length) : undefined;
  if (container === undefined || hostOf(scena, container) === undefined) return;
  setHosted(scena, container, undefined);
  if (!container.startsWith('view:')) return;
  for (const view of scena.surfaces.listAt(container)) {
    const home = scena.surfaces.homeOf(view.key);
    if (home !== undefined) placeView(scena, view.key, home);
  }
}

// The place a container is hosted in, outside the left sidebar; undefined in it.
export function hostOf(scena: Scena, container: SurfaceName): SurfaceName | undefined {
  return scena.layout.get().hosted?.[container];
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
  const title = strip?.title ?? first?.props?.title;
  const icon = strip?.icon ?? first?.props?.icon;
  return { ...(title === undefined ? {} : { title }), ...(icon === undefined ? {} : { icon }) };
}

function setHosted(scena: Scena, container: SurfaceName, host: SurfaceName | undefined): void {
  const current = scena.layout.get();
  const hosted = { ...(current.hosted ?? {}) };
  if (host === undefined) delete hosted[container];
  else hosted[container] = host;
  scena.layout.set({ ...current, hosted });
}

// Opens the tab of `container` on `host`, with no focus or show.
function openTab(scena: Scena, container: SurfaceName, host: SurfaceName): void {
  const key = containerKey(container);
  const at = scena.surfaces.listSurfaces().find((s) => scena.surfaces.listAt(s).some((m) => m.key === key));
  if (at !== undefined && at !== host) scena.surfaces.close(key, { reason: MOVE });
  if (at === host) return;
  scena.surfaces.open({
    surface: host,
    key,
    resource: { component: 'ContainerView', surface: container },
    props: displayOf(scena, container),
    policy: { places: CONTAINER_HOSTS },
  });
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
  openTab(scena, container, host);
  setHosted(scena, container, host);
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

// Opens the tab of each hosted container that has none, as after a reload.
export function reopenHosted(scena: Scena): void {
  for (const [container, host] of Object.entries(scena.layout.get().hosted ?? {})) {
    const key = containerKey(container);
    // Not before its views exist: an app mounts them after the saved layout
    // loads, and the tab takes its title and icon from them.
    if (scena.surfaces.listAt(container).length === 0) continue;
    if (scena.surfaces.listSurfaces().some((s) => scena.surfaces.listAt(s).some((m) => m.key === key))) continue;
    openTab(scena, container, host);
  }
}

// ----- Where a view may go -----
// `policy.places` lists the places a view may go to: `main`, `sidebar:left`,
// `sidebar:right`, `panel:bottom`. A view in a container is in the place that
// hosts the container; a window counts as `main`.

const LEFT = 'sidebar:left';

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
