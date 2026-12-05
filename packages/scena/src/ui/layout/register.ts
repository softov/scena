import { lazy } from 'react';
import type { Scena } from '../../sdk/scena.js';
import type { Disposable } from '../../sdk/disposable.js';
import { combineDisposables } from '../../sdk/disposable.js';
import { closedByPerson, reopenHosted } from './merge.js';

// Layout components are React.lazy so registering them pulls no layout code at
// boot — each surface render strategy (and the heavy SpatialLayout/Campus) only
// loads when a surface first uses it. SurfaceArea renders them inside <Suspense>.
const TabLayout = lazy(() => import('./TabLayout.js').then((m) => ({ default: m.TabLayout })));
const TabPanelLayout = lazy(() => import('./TabPanelLayout.js').then((m) => ({ default: m.TabPanelLayout })));
const SingleLayout = lazy(() => import('./SingleLayout.js').then((m) => ({ default: m.SingleLayout })));
const SplitLayout = lazy(() => import('./SplitLayout.js').then((m) => ({ default: m.SplitLayout })));
const StackLayout = lazy(() => import('./StackLayout.js').then((m) => ({ default: m.StackLayout })));
const SpatialLayout = lazy(() => import('./SpatialLayout.js').then((m) => ({ default: m.SpatialLayout })));
const RailLayout = lazy(() => import('./RailLayout.js').then((m) => ({ default: m.RailLayout })));
const InlineLayout = lazy(() => import('./InlineLayout.js').then((m) => ({ default: m.InlineLayout })));
const BarLayout = lazy(() => import('./BarLayout.js').then((m) => ({ default: m.BarLayout })));
const FloatingLayout = lazy(() => import('./FloatingLayout.js').then((m) => ({ default: m.FloatingLayout })));
const ContainersLayout = lazy(() => import('./ContainersLayout.js').then((m) => ({ default: m.ContainersLayout })));

// Registers all built-in surface render strategies. Call once at app boot,
// typically right after createScena.
//
// Surfaces fall back to a sensible default layout if no `appliesTo` match —
// see SurfaceArea's `defaultLayoutFor()` for the mapping.
export function registerBuiltinLayouts(scena: Scena): Disposable {
  // A container a person moved to the right sidebar or the panel opens there
  // again once the saved layout has loaded, and whenever it is missing.
  reopenHosted(scena);
  const hosted = scena.layout.subscribe(() => reopenHosted(scena));
  // A view that mounts after the layout loaded lets its container's tab open.
  const mounted = scena.events.on('scena:mount:opened', () => reopenHosted(scena));
  // A container's tab that a person closes goes home rather than away.
  const closed = scena.events.on('scena:mount:closed', (payload) => {
    const { key, reason } = payload as { key: string; reason?: string };
    closedByPerson(scena, key, reason);
  });
  return combineDisposables(
    hosted,
    mounted,
    closed,
    scena.layouts.register({ id: 'tab', title: 'Tabs', component: TabLayout, appliesTo: ['main', 'panel:bottom'] }),
    scena.layouts.register({ id: 'tab-panel', title: 'Tab Groups', component: TabPanelLayout, appliesTo: ['main', 'panel:bottom'] }),
    scena.layouts.register({ id: 'single', title: 'Single', component: SingleLayout, appliesTo: ['main', 'sidebar:left', 'sidebar:right', 'panel:bottom', 'detached'] }),
    // alias for 'single' — the docs refer to single-mount main as 'page'.
    scena.layouts.register({ id: 'page', title: 'Page', component: SingleLayout, appliesTo: ['main'] }),
    scena.layouts.register({ id: 'split', title: 'Split', component: SplitLayout, appliesTo: ['main', 'sidebar:right'] }),
    scena.layouts.register({ id: 'stack', title: 'Stack', component: StackLayout, appliesTo: ['sidebar:right', 'sidebar:left', 'main'] }),
    scena.layouts.register({ id: 'spatial', title: 'Spatial', component: SpatialLayout, appliesTo: ['main'] }),
    scena.layouts.register({ id: 'rail', title: 'Rail', component: RailLayout, appliesTo: ['activitybar'] }),
    scena.layouts.register({ id: 'inline', title: 'Inline', component: InlineLayout, appliesTo: ['statusbar', 'titlebar'] }),
    scena.layouts.register({ id: 'bar', title: 'Bar (left / center / right)', component: BarLayout, appliesTo: ['titlebar', 'statusbar'] }),
    scena.layouts.register({ id: 'floating', title: 'Floating', component: FloatingLayout, appliesTo: ['overlay'] }),
    // A sidebar or the panel that draws the container its `section` names.
    scena.layouts.register({ id: 'containers', title: 'Containers', component: ContainersLayout, appliesTo: ['sidebar:left', 'sidebar:right', 'panel:bottom'] }),
  );
}
