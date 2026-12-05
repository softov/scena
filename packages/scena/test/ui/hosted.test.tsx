// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { createScena } from '../../src/core/scena.js';
import { ScenaProvider } from '../../src/react/ScenaProvider.js';
import { TabLayout } from '../../src/ui/layout/TabLayout.js';
import { RailLayout } from '../../src/ui/layout/RailLayout.js';
import { registerBuiltinLayouts } from '../../src/ui/layout/register.js';
import { canMoveTo } from '../../src/sdk/tab-drag.js';
import { closeContainer, containerKey, hostOf, hostView, openContainer, viewItems } from '../../src/ui/layout/merge.js';
import { endArrangeDrag, startRailItemDrag } from '../../src/sdk/view-drag.js';
import { endTabDrag, startTabDrag } from '../../src/react/surface-drop.js';
import type { LayoutStorage, ScenaLayout } from '../../src/sdk/layout.js';

afterEach(() => {
  cleanup();
  endArrangeDrag();
  endTabDrag();
});

const tick = () => new Promise<void>((r) => setTimeout(r, 0));
const transfer = () => ({ setData: () => {}, getData: () => '', types: [] as string[], effectAllowed: '', dropEffect: '' });

function setup(scena = createScena()) {
  scena.surfaces.mount({ surface: 'activitybar', key: 'sessions:nav', resource: { component: 'ActivityBarItem', icon: 'S', label: 'Sessions', section: 'ahp:sessions' } });
  scena.surfaces.mount({ surface: 'activitybar', key: 'folders:nav', resource: { component: 'ActivityBarItem', icon: 'F', label: 'Explorer', section: 'ahp:folders' } });
  scena.surfaces.mount({ surface: 'ahp:sessions', key: 'sessions:explorer', resource: { component: 'X' }, props: { title: 'Sessions' } });
  scena.surfaces.mount({ surface: 'ahp:folders', key: 'folders:explorer', resource: { component: 'X' }, props: { title: 'Folders' } });
  scena.layout.setSurface('sidebar:left', { visible: true, layout: 'containers', section: 'ahp:sessions' });
  return scena;
}
const tabsAt = (scena: ReturnType<typeof createScena>, surface: string) => scena.surfaces.listAt(surface).map((m) => m.key);

describe('a hosted container', () => {
  it('opens as a tab that draws it, keeps where it is, and the left sidebar shows the next container', () => {
    const scena = setup();
    openContainer(scena, 'ahp:sessions', 'sidebar:right');
    expect(tabsAt(scena, 'sidebar:right')).toEqual([containerKey('ahp:sessions')]);
    const tab = scena.surfaces.listAt('sidebar:right')[0]!;
    expect(tab.component).toMatchObject({ component: 'ContainerView', surface: 'ahp:sessions' });
    expect(tab.props).toMatchObject({ title: 'Sessions', icon: 'S' });
    expect(tab.policy.closable).toBeUndefined();
    expect(hostOf(scena, 'ahp:sessions')).toBe('sidebar:right');
    expect(scena.layout.get().surfaces['sidebar:left']?.section).toBe('ahp:folders');
    expect(scena.layout.get().surfaces['sidebar:right']?.visible).toBe(true);
  });

  it('moves between the two places, and goes home on close', () => {
    const scena = setup();
    openContainer(scena, 'ahp:sessions', 'sidebar:right');
    openContainer(scena, 'ahp:sessions', 'panel:bottom');
    expect(tabsAt(scena, 'sidebar:right')).toEqual([]);
    expect(tabsAt(scena, 'panel:bottom')).toEqual([containerKey('ahp:sessions')]);
    closeContainer(scena, 'ahp:sessions');
    expect(tabsAt(scena, 'panel:bottom')).toEqual([]);
    expect(hostOf(scena, 'ahp:sessions')).toBeUndefined();
  });

  it('a view made a container of its own comes back to the left sidebar as its own container', () => {
    const scena = setup();
    hostView(scena, 'folders:explorer', 'panel:bottom');
    expect(tabsAt(scena, 'view:folders:explorer')).toEqual(['folders:explorer']);
    expect(tabsAt(scena, 'panel:bottom')).toEqual([containerKey('view:folders:explorer')]);
    closeContainer(scena, 'view:folders:explorer');
    expect(tabsAt(scena, 'panel:bottom')).toEqual([]);
    expect(viewItems(scena).map((m) => m.component.section)).toEqual(['view:folders:explorer']);
  });

  it('opens again after a reload', async () => {
    const saved: ScenaLayout = { surfaces: {}, hosted: { 'ahp:sessions': 'panel:bottom' } };
    const layoutStorage: LayoutStorage = { load: async () => saved, save: async () => {}, clear: async () => {} };
    const scena = createScena({ layoutStorage });
    registerBuiltinLayouts(scena);
    setup(scena);
    await tick();
    expect(tabsAt(scena, 'panel:bottom')).toEqual([containerKey('ahp:sessions')]);
  });

  it('a person closing its tab sends it home: an app container to the left, a view container its view to its own place', () => {
    const scena = setup();
    registerBuiltinLayouts(scena);
    openContainer(scena, 'ahp:sessions', 'sidebar:right');
    scena.surfaces.requestClose(containerKey('ahp:sessions'));
    expect(hostOf(scena, 'ahp:sessions')).toBeUndefined();
    expect(tabsAt(scena, 'ahp:sessions')).toEqual(['sessions:explorer']);

    hostView(scena, 'folders:explorer', 'panel:bottom');
    scena.surfaces.requestClose(containerKey('view:folders:explorer'));
    expect(hostOf(scena, 'view:folders:explorer')).toBeUndefined();
    expect(tabsAt(scena, 'ahp:folders')).toEqual(['folders:explorer']);
  });

  it('waits for its views before it opens again after a reload', async () => {
    const saved: ScenaLayout = { surfaces: {}, hosted: { 'view:late': 'sidebar:right' } };
    const layoutStorage: LayoutStorage = { load: async () => saved, save: async () => {}, clear: async () => {} };
    const scena = createScena({ layoutStorage });
    registerBuiltinLayouts(scena);
    await tick();
    expect(tabsAt(scena, 'sidebar:right')).toEqual([]);
    scena.surfaces.mount({ surface: 'view:late', key: 'late', resource: { component: 'X' }, props: { title: 'Late view', icon: 'L' } });
    expect(tabsAt(scena, 'sidebar:right')).toEqual([containerKey('view:late')]);
    expect(scena.surfaces.listAt('sidebar:right')[0]?.props).toMatchObject({ title: 'Late view', icon: 'L' });
  });

  it('never goes to main', () => {
    const scena = setup();
    openContainer(scena, 'ahp:sessions', 'sidebar:right');
    const tab = scena.surfaces.listAt('sidebar:right')[0]!;
    expect(canMoveTo(tab, 'main')).toBe(false);
    expect(canMoveTo(tab, 'panel:bottom')).toBe(true);
    const { container } = render(
      <ScenaProvider scena={scena}>
        <TabLayout surface="sidebar:right" mounts={[tab]} state={{ visible: true }} setState={() => {}} renderMount={() => null} onActivate={() => {}} onClose={() => {}} onReorder={() => {}} />
      </ScenaProvider>,
    );
    expect(container.querySelector('.oo-bar__entry .oo-bar__close')).not.toBeNull();
  });

  it('an activity item dropped on the panel moves its container there', () => {
    const scena = setup();
    const { container } = render(
      <ScenaProvider scena={scena}>
        <TabLayout surface="panel:bottom" mounts={[]} state={{ visible: true }} setState={() => {}} renderMount={() => null} onActivate={() => {}} onClose={() => {}} onReorder={() => {}} />
      </ScenaProvider>,
    );
    const data = transfer();
    startRailItemDrag(data, { key: 'folders:nav', section: 'ahp:folders' });
    const panel = container.querySelector('.oo-layout--tab')!;
    fireEvent.dragOver(panel, { dataTransfer: data });
    fireEvent.drop(panel, { dataTransfer: data });
    expect(hostOf(scena, 'ahp:folders')).toBe('panel:bottom');
  });

  it("a container's tab dropped on the activity bar goes home, and the bar draws its item again", () => {
    const scena = setup();
    openContainer(scena, 'ahp:sessions', 'sidebar:right');
    const items = () => scena.surfaces.listAt('activitybar');
    const view = () => (
      <ScenaProvider scena={scena}>
        <RailLayout surface="activitybar" mounts={items()} state={{ visible: true }} setState={() => {}} renderMount={(m) => <button type="button">{m.key}</button>} onActivate={() => {}} onClose={() => {}} onReorder={() => {}} />
      </ScenaProvider>
    );
    const { container, rerender } = render(view());
    expect(container.querySelector('[data-rail-key="sessions:nav"]')).toBeNull();
    startTabDrag({ key: containerKey('ahp:sessions'), surface: 'sidebar:right' });
    const rail = container.querySelector('.oo-layout--rail')!;
    fireEvent.dragOver(rail, { dataTransfer: transfer() });
    fireEvent.drop(rail, { dataTransfer: transfer() });
    expect(hostOf(scena, 'ahp:sessions')).toBeUndefined();
    rerender(view());
    expect(container.querySelector('[data-rail-key="sessions:nav"]')).not.toBeNull();
  });
});
