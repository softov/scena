// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup, waitFor, fireEvent } from '@testing-library/react';
import { createScena } from '../../src/core/scena.js';
import { ScenaProvider } from '../../src/react/ScenaProvider.js';
import { SurfaceArea } from '../../src/react/SurfaceArea.js';
import { TabLayout } from '../../src/ui/layout/TabLayout.js';
import { RailLayout } from '../../src/ui/layout/RailLayout.js';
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

  it('sits on top with titles by default', () => {
    const container = draw(undefined);
    const root = container.querySelector<HTMLElement>('.oo-layout--tab')!;
    expect(root.style.flexDirection).toBe('column');
    expect(container.querySelector('.tab-bar')?.getAttribute('data-position')).toBe('top');
    expect(container.querySelector('.tab-bar')?.hasAttribute('data-labels')).toBe(false);
  });

  it('sits at the bottom, or vertical on the right sidebar outer edge', () => {
    expect(draw({ position: 'bottom' }).querySelector<HTMLElement>('.oo-layout--tab')!.style.flexDirection).toBe('column-reverse');
    cleanup();
    const vertical = draw({ position: 'vertical' });
    expect(vertical.querySelector<HTMLElement>('.oo-layout--tab')!.style.flexDirection).toBe('row-reverse');
    expect(vertical.querySelector('.tab-bar')?.getAttribute('data-position')).toBe('vertical');
  });

  it('without labels marks the strip, and a tab with no icon keeps its title', () => {
    const container = draw({ labels: false });
    expect(container.querySelector('.tab-bar')?.getAttribute('data-labels')).toBe('false');
    const iconless = Array.from(container.querySelectorAll<HTMLElement>('.tab-bar__tab')).map((tab) => tab.dataset.iconless);
    expect(iconless).toEqual([undefined, 'true']);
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
    expect(container.querySelector('.oo-layout--rail')?.getAttribute('data-orientation')).toBe('horizontal');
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
    await waitFor(() => expect(container.querySelectorAll('.oo-rail--tabs .tab-bar__tab .oo-activity-item').length).toBe(2), { timeout: 5000 });
    const tabs = Array.from(container.querySelectorAll<HTMLElement>('.oo-rail--tabs .tab-bar__tab'));
    expect(tabs.map((tab) => tab.querySelector('.tab__label')?.textContent)).toEqual(['Sessions', 'Explorer']);
    expect(tabs.map((tab) => tab.dataset.active)).toEqual(['true', 'false']);
    fireEvent.click(tabs[1]!.querySelector('.tab__label')!);
    expect(clicked).toEqual(['ahp:folders']);
  });

  it('draws no activity bar inside when vertical', async () => {
    const container = setup('vertical');
    await waitFor(() => expect(container.textContent).toContain('item'), { timeout: 5000 });
    expect(container.querySelector('.oo-containers__bar')).toBeNull();
  });
});

describe('rail labels', () => {
  it('shows each item label beside its icon in a horizontal bar when asked, and never in a vertical rail', () => {
    const mounts = [{ key: 'a', surface: 'activitybar', component: { component: 'X', label: 'Sessions' }, policy: {}, openedAt: 0 }];
    const draw = (labels: boolean, presentation: 'bar' | 'docked') => render(
      <ScenaProvider scena={createScena()}>
        <RailLayout surface="activitybar" presentation={presentation} mounts={mounts as never} state={{ visible: true, rail: { labels } }} setState={noop} renderMount={() => <button type="button">S</button>} onActivate={noop} onClose={noop} onReorder={noop} />
      </ScenaProvider>,
    ).container;
    expect(draw(true, 'bar').querySelector('.oo-rail__label')?.textContent).toBe('Sessions');
    cleanup();
    expect(draw(false, 'bar').querySelector('.oo-rail__label')).toBeNull();
    cleanup();
    expect(draw(true, 'docked').querySelector('.oo-rail__label')).toBeNull();
  });
});
