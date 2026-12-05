// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup, waitFor, fireEvent } from '@testing-library/react';
import { createScena } from '../../src/core/scena.js';
import { ScenaProvider } from '../../src/react/ScenaProvider.js';
import { SurfaceArea } from '../../src/react/SurfaceArea.js';
import { TabLayout } from '../../src/ui/layout/TabLayout.js';
import { RailLayout } from '../../src/ui/layout/RailLayout.js';
import { RailAsTabs } from '../../src/ui/layout/rail-tabs.js';
import { registerBuiltinLayouts } from '../../src/ui/layout/register.js';

afterEach(cleanup);
const noop = () => {};

describe('a tab strip', () => {
  const tabs = [
    { key: 'a', surface: 'sidebar:right', component: { component: 'X' }, props: { title: 'Changes', icon: 'C' }, policy: {}, openedAt: 0 },
    { key: 'b', surface: 'sidebar:right', component: { component: 'X' }, props: { title: 'No icon' }, policy: {}, openedAt: 1 },
  ];
  const draw = (strip: object | undefined) => render(
    <ScenaProvider scena={createScena()}>
      <TabLayout surface="sidebar:right" mounts={tabs as never} state={{ visible: true, ...(strip === undefined ? {} : { strip }) }} setState={noop} renderMount={() => null} onActivate={noop} onClose={noop} onReorder={noop} />
    </ScenaProvider>,
  ).container;

  it('sits on top with titles by default, as the shared bar', () => {
    const container = draw(undefined);
    const root = container.querySelector<HTMLElement>('.oo-layout--tab')!;
    expect(root.style.flexDirection).toBe('column');
    expect(container.querySelector('.oo-bar')?.getAttribute('data-orientation')).toBe('top');
    expect(container.querySelector('.oo-bar')?.getAttribute('data-side')).toBe('right');
    expect(container.querySelector('.oo-bar')?.hasAttribute('data-labels')).toBe(false);
  });

  it('sits at the bottom, or vertical on the right sidebar outer edge, with no labels', () => {
    expect(draw({ position: 'bottom' }).querySelector<HTMLElement>('.oo-layout--tab')!.style.flexDirection).toBe('column-reverse');
    cleanup();
    const vertical = draw({ position: 'vertical' });
    expect(vertical.querySelector<HTMLElement>('.oo-layout--tab')!.style.flexDirection).toBe('row-reverse');
    expect(vertical.querySelector('.oo-bar')?.getAttribute('data-orientation')).toBe('vertical');
    expect(vertical.querySelector('.oo-bar')?.getAttribute('data-labels')).toBe('false');
  });

  it('without labels marks the bar, and a tab with no icon shows its first letter', () => {
    const container = draw({ labels: false });
    expect(container.querySelector('.oo-bar')?.getAttribute('data-labels')).toBe('false');
    const icons = Array.from(container.querySelectorAll<HTMLElement>('.oo-bar__entry .oo-bar__icon')).map((icon) => icon.textContent);
    expect(icons).toEqual(['C', 'N']);
  });

  it('puts a mount whose group is secondary at the end', () => {
    const scena = createScena();
    const mounts = [
      { key: 'view', surface: 'sidebar:right', component: { component: 'X' }, props: { title: 'Changes', icon: 'C', group: 'secondary' }, policy: {}, openedAt: 0 },
      { key: 'page', surface: 'sidebar:right', component: { component: 'X' }, props: { title: 'A session', icon: 'S' }, policy: {}, openedAt: 1 },
    ];
    const { container } = render(
      <ScenaProvider scena={scena}>
        <TabLayout surface="sidebar:right" mounts={mounts as never} state={{ visible: true }} setState={noop} renderMount={() => null} onActivate={noop} onClose={noop} onReorder={noop} />
      </ScenaProvider>,
    );
    const keys = (selector: string) => Array.from(container.querySelectorAll<HTMLElement>(`${selector} .oo-bar__entry`)).map((el) => el.dataset.key);
    expect(keys('.oo-bar__group:not(.oo-bar__group--secondary)')).toEqual(['page']);
    expect(keys('.oo-bar__group--secondary')).toEqual(['view']);
  });
});

describe('a shortcut on a sidebar bar', () => {
  it('runs its command on a click, is never the open entry, and has no close and no page', () => {
    const scena = createScena();
    const ran: string[] = [];
    scena.commands.register({ id: 'test.new', title: 'New', run: () => { ran.push('new'); } });
    const activated: string[] = [];
    const mounts = [
      { key: 'page', surface: 'sidebar:right', component: { component: 'X' }, props: { title: 'A session', icon: 'S' }, policy: {}, openedAt: 0 },
      { key: 'shortcut:new', surface: 'sidebar:right', component: { component: 'X' }, props: { title: 'New session', icon: '+', command: 'test.new' }, policy: {}, openedAt: 1 },
    ];
    const { container } = render(
      <ScenaProvider scena={scena}>
        <TabLayout surface="sidebar:right" mounts={mounts as never} state={{ visible: true }} setState={noop} renderMount={(m) => <div data-page={m.key} />} onActivate={(key) => activated.push(key)} onClose={noop} onReorder={noop} />
      </ScenaProvider>,
    );
    const entry = container.querySelector<HTMLElement>('.oo-bar__entry[data-key="shortcut:new"]')!;
    expect(entry.dataset.active).toBe('false');
    expect(container.querySelector<HTMLElement>('.oo-bar__entry[data-key="page"]')!.dataset.active).toBe('true');
    expect(entry.querySelector('.oo-bar__close')).toBeNull();
    expect(container.querySelector('[data-page="shortcut:new"]')).toBeNull();
    fireEvent.click(entry);
    expect(ran).toEqual(['new']);
    expect(activated).toEqual([]);
  });
});

describe('the left sidebar strip', () => {
  function setup(position: 'vertical' | 'top' | 'bottom') {
    const scena = createScena();
    registerBuiltinLayouts(scena);
    scena.components.register({ component: 'Item', renderer: { kind: 'react', load: async () => ({ default: () => <button type="button">item</button> }) } });
    scena.surfaces.mount({ surface: 'activitybar', key: 'sessions:nav', resource: { component: 'Item', label: 'Sessions', section: 'ahp:sessions' } });
    scena.surfaces.mount({ surface: 'ahp:sessions', key: 'sessions:explorer', resource: { component: 'Item' } });
    scena.layout.setSurface('sidebar:left', { visible: true, layout: 'containers', section: 'ahp:sessions', strip: { position } });
    return render(
      <ScenaProvider scena={scena}>
        <SurfaceArea surface="sidebar:left" layout="containers" />
      </ScenaProvider>,
    ).container;
  }

  it('draws the activity bar inside, at the top, as a horizontal strip in its flow', async () => {
    const container = setup('top');
    await waitFor(() => expect(container.querySelector('.oo-containers__bar .oo-layout--rail')).not.toBeNull(), { timeout: 5000 });
    expect(container.querySelector('.oo-layout--rail')?.getAttribute('data-orientation')).toBe('top');
    expect(container.querySelector<HTMLElement>('.oo-layout--containers')!.style.flexDirection).toBe('column');
  });

  it('draws the items as tabs: a click on the label clicks the item, and the shown container is the active tab', async () => {
    const scena = createScena();
    registerBuiltinLayouts(scena);
    const clicked: string[] = [];
    scena.components.register({ component: 'Item', renderer: { kind: 'react', load: async () => ({ default: ({ section }: { section: string }) => <button type="button" className="oo-activity-item" onClick={() => clicked.push(section)}>i</button> }) } });
    scena.surfaces.mount({ surface: 'activitybar', key: 'sessions:nav', resource: { component: 'Item', label: 'Sessions', section: 'ahp:sessions' } });
    scena.surfaces.mount({ surface: 'activitybar', key: 'folders:nav', resource: { component: 'Item', label: 'Explorer', section: 'ahp:folders' } });
    scena.surfaces.mount({ surface: 'ahp:sessions', key: 'sessions:explorer', resource: { component: 'Item' } });
    scena.layout.setSurface('activitybar', { visible: true, rail: { labels: true } });
    scena.layout.setSurface('sidebar:left', { visible: true, layout: 'containers', section: 'ahp:sessions', strip: { position: 'top' } });
    const { container } = render(
      <ScenaProvider scena={scena}>
        <SurfaceArea surface="sidebar:left" layout="containers" />
      </ScenaProvider>,
    );
    await waitFor(() => expect(container.querySelectorAll('.oo-bar .oo-bar__entry .oo-activity-item').length).toBe(2), { timeout: 5000 });
    const tabs = Array.from(container.querySelectorAll<HTMLElement>('.oo-bar .oo-bar__entry'));
    expect(tabs.map((tab) => tab.querySelector('.oo-bar__label')?.textContent)).toEqual(['Sessions', 'Explorer']);
    expect(tabs.map((tab) => tab.dataset.active)).toEqual(['true', 'false']);
    fireEvent.click(tabs[1]!.querySelector('.oo-bar__label')!);
    expect(clicked).toEqual(['ahp:folders']);
  });

  it('draws no activity bar inside when vertical', async () => {
    const container = setup('vertical');
    await waitFor(() => expect(container.textContent).toContain('item'), { timeout: 5000 });
    expect(container.querySelector('.oo-containers__bar')).toBeNull();
  });
});

describe('rail labels', () => {
  it('shows labels only as a strip inside the left sidebar, when asked; never as a column', () => {
    const mounts = [{ key: 'a', surface: 'activitybar', component: { component: 'X', label: 'Sessions' }, policy: {}, openedAt: 0 }];
    const draw = (labels: boolean, inside: boolean) => {
      const rail = <RailLayout surface="activitybar" presentation={inside ? 'bar' : 'docked'} mounts={mounts as never} state={{ visible: true, rail: { labels } }} setState={noop} renderMount={() => <button type="button">S</button>} onActivate={noop} onClose={noop} onReorder={noop} />;
      return render(
        <ScenaProvider scena={createScena()}>
          {inside ? <RailAsTabs.Provider value={{ position: 'top' }}>{rail}</RailAsTabs.Provider> : rail}
        </ScenaProvider>,
      ).container.querySelector('.oo-bar')!;
    };
    expect(draw(true, true).hasAttribute('data-labels')).toBe(false);
    cleanup();
    expect(draw(false, true).getAttribute('data-labels')).toBe('false');
    cleanup();
    expect(draw(true, false).getAttribute('data-labels')).toBe('false');
  });
});
