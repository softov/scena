// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, fireEvent, cleanup, createEvent } from '@testing-library/react';
import { createScena } from '../../src/core/scena.js';
import { ScenaProvider } from '../../src/react/ScenaProvider.js';
import { TabLayout } from '../../src/ui/layout/TabLayout.js';
import { SurfaceArea } from '../../src/react/SurfaceArea.js';
import { waitFor } from '@testing-library/react';
import { RailLayout } from '../../src/ui/layout/RailLayout.js';
import { registerBuiltinLayouts } from '../../src/ui/layout/register.js';
import { canMoveTo, TAB_DRAG_MIME } from '../../src/sdk/tab-drag.js';
import { closeContainer, containerKey, hostOf, hostView, openContainer, placeView, railView, viewItems } from '../../src/ui/layout/merge.js';
import { endArrangeDrag, startRailItemDrag, startViewDrag } from '../../src/sdk/view-drag.js';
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
  scena.surfaces.mount({ surface: 'ahp:folders', key: 'folders:explorer', resource: { component: 'X' }, props: { title: 'Folders' }, policy: { closable: false } });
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
    // An app's container moves rather than closes.
    expect(tab.policy.closable).toBe(false);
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

  it('closes only when every view of its own may close, and closing it closes them where they are', () => {
    const scena = setup();
    registerBuiltinLayouts(scena);
    scena.surfaces.open({ surface: 'sidebar:right', key: 'tools', resource: { component: 'X' }, props: { title: 'Tools' } });
    hostView(scena, 'tools', 'panel:bottom');
    scena.surfaces.mount({ surface: 'ahp:folders', key: 'automation', resource: { component: 'X' }, props: { title: 'Automation' }, policy: { closable: false } });
    hostView(scena, 'automation', 'sidebar:right');
    const tabOf = (container: string) => scena.surfaces.listSurfaces().flatMap((s) => scena.surfaces.listAt(s)).find((m) => m.key === containerKey(container))!;
    const draw = (surface: string) => render(
      <ScenaProvider scena={scena}>
        <TabLayout surface={surface} mounts={scena.surfaces.listAt(surface)} state={{ visible: true }} setState={() => {}} renderMount={() => null} onActivate={() => {}} onClose={() => {}} onReorder={() => {}} />
      </ScenaProvider>,
    ).container;
    expect(tabOf('view:tools').policy.closable).toBe(true);
    expect(draw('panel:bottom').querySelector('.tab-bar__tab .close')).not.toBeNull();
    cleanup();
    // Automation may not close: its tab has no close, and moves home instead.
    expect(draw('sidebar:right').querySelector('.oo-bar__close')).toBeNull();

    scena.surfaces.requestClose(containerKey('view:tools'));
    expect(tabsAt(scena, 'view:tools')).toEqual([]);
    // Where it was hosted is kept, so the view opens there again.
    expect(hostOf(scena, 'view:tools')).toBe('panel:bottom');
  });

  it("closes from its activity item's close in the left sidebar", () => {
    const scena = setup();
    scena.surfaces.open({ surface: 'sidebar:right', key: 'tools', resource: { component: 'X' }, props: { title: 'Tools' } });
    railView(scena, 'tools');
    const { container } = render(
      <ScenaProvider scena={scena}>
        <RailLayout surface="activitybar" mounts={scena.surfaces.listAt('activitybar')} state={{ visible: true }} setState={() => {}} renderMount={(m) => <button type="button">{m.key}</button>} onActivate={() => {}} onClose={() => {}} onReorder={() => {}} />
      </ScenaProvider>,
    );
    expect(container.querySelector('[data-rail-key="sessions:nav"] .oo-bar__close')).toBeNull();
    fireEvent.click(container.querySelector('[data-rail-key="item:view:tools"] .oo-bar__close')!);
    expect(tabsAt(scena, 'view:tools')).toEqual([]);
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
    expect(container.querySelector('.oo-bar__entry .oo-bar__close')).toBeNull();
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

describe('a default place', () => {
  const declare = (scena: ReturnType<typeof createScena>, key: string) =>
    scena.surfaces.mount({ surface: `view:${key}`, key, resource: { component: 'X' }, props: { title: key, icon: 'T' }, policy: { defaultPlace: 'sidebar:right' } });

  it('hosts the container of a view there, with no move kept, and no activity item', () => {
    const scena = setup();
    registerBuiltinLayouts(scena);
    declare(scena, 'tools');
    expect(hostOf(scena, 'view:tools')).toBe('sidebar:right');
    expect(tabsAt(scena, 'sidebar:right')).toEqual([containerKey('view:tools')]);
    expect(scena.layout.get().hosted?.['view:tools']).toBeUndefined();
    expect(viewItems(scena)).toEqual([]);
  });

  it('keeps a move to the left sidebar over the default place, and after a reload', async () => {
    const scena = setup();
    registerBuiltinLayouts(scena);
    declare(scena, 'tools');
    closeContainer(scena, 'view:tools');
    expect(hostOf(scena, 'view:tools')).toBeUndefined();
    expect(scena.layout.get().hosted?.['view:tools']).toBe('sidebar:left');
    expect(tabsAt(scena, 'sidebar:right')).toEqual([]);
    expect(viewItems(scena).map((m) => m.component.section)).toEqual(['view:tools']);

    const saved: ScenaLayout = { surfaces: {}, hosted: { 'view:tools': 'sidebar:left' } };
    const layoutStorage: LayoutStorage = { load: async () => saved, save: async () => {}, clear: async () => {} };
    const again = createScena({ layoutStorage });
    registerBuiltinLayouts(again);
    setup(again);
    declare(again, 'tools');
    await tick();
    expect(tabsAt(again, 'sidebar:right')).toEqual([]);
    expect(viewItems(again).map((m) => m.component.section)).toEqual(['view:tools']);
  });

  it('closes the tab of a container its views left, and opens it when one comes back', async () => {
    const scena = setup();
    registerBuiltinLayouts(scena);
    declare(scena, 'tools');
    placeView(scena, 'tools', 'ahp:folders');
    await tick();
    expect(tabsAt(scena, 'sidebar:right')).toEqual([]);
    hostView(scena, 'tools', 'sidebar:right');
    expect(tabsAt(scena, 'sidebar:right')).toEqual([containerKey('view:tools')]);
  });

  it('a view alone in its container goes to the activity bar from there', () => {
    const scena = setup();
    registerBuiltinLayouts(scena);
    declare(scena, 'tools');
    railView(scena, 'tools');
    expect(hostOf(scena, 'view:tools')).toBeUndefined();
    expect(tabsAt(scena, 'sidebar:right')).toEqual([]);
  });
});

describe('the right bar', () => {
  function arrange() {
    const scena = setup();
    registerBuiltinLayouts(scena);
    for (const key of ['tools', 'files']) {
      scena.surfaces.mount({ surface: `view:${key}`, key, resource: { component: 'X' }, props: { title: key, icon: 'T' }, policy: { defaultPlace: 'sidebar:right' } });
    }
    scena.surfaces.open({ surface: 'sidebar:right', key: 'session', resource: { component: 'X' }, props: { title: 'A session', icon: 'S' } });
    const view = () => (
      <ScenaProvider scena={scena}>
        <TabLayout surface="sidebar:right" mounts={scena.surfaces.listAt('sidebar:right')} state={scena.layout.get().surfaces['sidebar:right'] ?? { visible: true }} setState={() => {}} renderMount={() => null} onActivate={() => {}} onClose={() => {}} onReorder={() => {}} />
      </ScenaProvider>
    );
    const rendered = render(view());
    const entry = (key: string) => rendered.container.querySelector<HTMLElement>(`.oo-bar__entry[data-key="${key}"]`)!;
    // Each entry a 90px wide tab: the middle third is 30..60.
    const drop = (key: string, x: number) => {
      const el = entry(key);
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ top: 0, height: 30, left: 0, width: 90, right: 90, bottom: 30, x: 0, y: 0, toJSON: () => ({}) });
      for (const make of [createEvent.dragOver, createEvent.drop]) {
        const event = make(el, { dataTransfer: transfer() });
        Object.defineProperty(event, 'clientX', { value: x });
        Object.defineProperty(event, 'clientY', { value: 15 });
        fireEvent(el, event);
      }
    };
    return { scena, rendered, entry, drop, rerender: () => rendered.rerender(view()) };
  }

  it('puts the containers after the sessions', () => {
    const { rendered } = arrange();
    const keys = (selector: string) => Array.from(rendered.container.querySelectorAll<HTMLElement>(`${selector} .oo-bar__entry`)).map((el) => el.dataset.key);
    expect(keys('.oo-bar__group:not(.oo-bar__group--secondary)')).toEqual(['session']);
    expect(keys('.oo-bar__group--secondary')).toEqual([containerKey('view:tools'), containerKey('view:files')]);
  });

  it("merges a container's tab dropped on the middle of another container's entry, and the emptied tab leaves", async () => {
    const { scena, drop } = arrange();
    startTabDrag({ key: containerKey('view:files'), surface: 'sidebar:right' });
    drop(containerKey('view:tools'), 45);
    expect(tabsAt(scena, 'view:tools').sort()).toEqual(['files', 'tools']);
    await tick();
    expect(tabsAt(scena, 'sidebar:right')).not.toContain(containerKey('view:files'));
  });

  it('takes no merge on a session', () => {
    const { scena, drop } = arrange();
    startTabDrag({ key: containerKey('view:files'), surface: 'sidebar:right' });
    drop('session', 45);
    expect(tabsAt(scena, 'view:files')).toEqual(['files']);
  });

  it('places a view from the left sidebar before an entry, as a container of its own', () => {
    const { scena, drop } = arrange();
    startViewDrag(transfer(), { key: 'folders:explorer', surface: 'ahp:folders' });
    drop(containerKey('view:tools'), 5);
    expect(hostOf(scena, 'view:folders:explorer')).toBe('sidebar:right');
    const order = scena.layout.get().surfaces['sidebar:right']?.split?.order ?? [];
    expect(order.indexOf(containerKey('view:folders:explorer'))).toBe(order.indexOf(containerKey('view:tools')) - 1);
  });
});

describe('a reload of the right sidebar', () => {
  it('keeps the active tab when a container opens again', () => {
    const scena = setup();
    registerBuiltinLayouts(scena);
    scena.surfaces.open({ surface: 'sidebar:right', key: 'session', resource: { component: 'X' }, props: { title: 'A session' } });
    scena.layout.setSurface('sidebar:right', { ...scena.layout.get().surfaces['sidebar:right'], visible: true, activeContainerKey: 'session' });
    scena.surfaces.mount({ surface: 'view:tools', key: 'tools', resource: { component: 'X' }, props: { title: 'Tools' }, policy: { defaultPlace: 'sidebar:right' } });
    expect(tabsAt(scena, 'sidebar:right')).toContain(containerKey('view:tools'));
    expect(scena.layout.get().surfaces['sidebar:right']?.activeContainerKey).toBe('session');
  });

  it('a container of a view with no title or icon takes those of the container it was declared in', () => {
    const scena = setup();
    registerBuiltinLayouts(scena);
    scena.surfaces.mount({ surface: 'ahp:sessions', key: 'bare', resource: { component: 'X' } });
    hostView(scena, 'bare', 'sidebar:right');
    expect(scena.surfaces.listAt('sidebar:right').find((m) => m.key === containerKey('view:bare'))?.props).toMatchObject({ title: 'Sessions', icon: 'S' });
  });
});

describe("a container's tab over a stack", () => {
  it('is taken by the stack, and the surface around it does not refuse it', async () => {
    const scena = setup();
    registerBuiltinLayouts(scena);
    scena.components.register({ component: 'X', renderer: { kind: 'react', load: async () => ({ default: () => <div>view</div> }) } });
    openContainer(scena, 'ahp:sessions', 'sidebar:right');
    const { container } = render(
      <ScenaProvider scena={scena}>
        <SurfaceArea surface="ahp:folders" layout="stack" />
      </ScenaProvider>,
    );
    await waitFor(() => expect(container.querySelector('.oo-layout--stack')).not.toBeNull(), { timeout: 5000 });
    startTabDrag({ key: containerKey('ahp:sessions'), surface: 'sidebar:right' });
    const data = { ...transfer(), types: [TAB_DRAG_MIME] };
    const stack = container.querySelector('.oo-layout--stack')!;
    fireEvent.dragOver(stack, { dataTransfer: data });
    expect(data.dropEffect).toBe('move');
    fireEvent.drop(stack, { dataTransfer: data });
    expect(tabsAt(scena, 'ahp:folders').sort()).toEqual(['folders:explorer', 'sessions:explorer']);
  });
});


describe("a container's tab dropped on the panel", () => {
  function arrange() {
    const scena = setup();
    registerBuiltinLayouts(scena);
    scena.surfaces.mount({ surface: 'view:tools', key: 'tools', resource: { component: 'X' }, props: { title: 'Tools', icon: 'T' }, policy: { defaultPlace: 'sidebar:right' } });
    scena.surfaces.open({ surface: 'panel:bottom', key: 'log', resource: { component: 'X' }, props: { title: 'Log' } });
    const { container } = render(
      <ScenaProvider scena={scena}>
        <TabLayout surface="panel:bottom" mounts={scena.surfaces.listAt('panel:bottom')} state={{ visible: true }} setState={() => {}} renderMount={() => null} onActivate={() => {}} onClose={() => {}} onReorder={() => {}} />
      </ScenaProvider>,
    );
    const payload = { key: containerKey('view:tools'), surface: 'sidebar:right' };
    startTabDrag(payload);
    const held = new Map([[TAB_DRAG_MIME, JSON.stringify(payload)]]);
    const data = { ...transfer(), types: [TAB_DRAG_MIME], getData: (type: string) => held.get(type) ?? '' };
    return { scena, container, data };
  }

  it('moves the container there, on its body, and it stays after the hosts are brought in line', async () => {
    const { scena, container, data } = arrange();
    expect(tabsAt(scena, 'sidebar:right')).toEqual([containerKey('view:tools')]);
    const body = container.querySelector('.oo-layout--tab > div:last-child')!;
    fireEvent.dragOver(body, { dataTransfer: data });
    fireEvent.drop(body, { dataTransfer: data });
    await tick();
    expect(hostOf(scena, 'view:tools')).toBe('panel:bottom');
    expect(tabsAt(scena, 'panel:bottom')).toEqual(['log', containerKey('view:tools')]);
    expect(tabsAt(scena, 'sidebar:right')).toEqual([]);
  });

  it('moves the container there, before the tab it lands on', async () => {
    const { scena, container, data } = arrange();
    const tab = container.querySelector('.tab-bar__strip > *')!;
    fireEvent.dragOver(tab, { dataTransfer: data });
    fireEvent.drop(tab, { dataTransfer: data });
    await tick();
    expect(hostOf(scena, 'view:tools')).toBe('panel:bottom');
    expect(scena.layout.get().surfaces['panel:bottom']?.split?.order).toEqual([containerKey('view:tools'), 'log']);
    expect(tabsAt(scena, 'sidebar:right')).toEqual([]);
  });
});
