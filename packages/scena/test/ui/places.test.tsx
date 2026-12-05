// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { createScena } from '../../src/core/scena.js';
import { ScenaProvider } from '../../src/react/ScenaProvider.js';
import { StackLayout } from '../../src/ui/layout/StackLayout.js';
import { TabLayout } from '../../src/ui/layout/TabLayout.js';
import { RailLayout } from '../../src/ui/layout/RailLayout.js';
import { canMoveTo } from '../../src/sdk/tab-drag.js';
import { containerKey, hostOf, mayGo, openContainer, placeOfSurface, viewItems } from '../../src/ui/layout/merge.js';
import { endTabDrag, startTabDrag } from '../../src/react/surface-drop.js';
import { endArrangeDrag } from '../../src/sdk/view-drag.js';

afterEach(() => {
  cleanup();
  endTabDrag();
  endArrangeDrag();
});

const transfer = () => ({ setData: () => {}, getData: () => '', types: [] as string[], effectAllowed: '', dropEffect: '' });
const LISTS = ['sidebar:left', 'sidebar:right', 'panel:bottom'];
const noop = () => {};

function setup() {
  const scena = createScena();
  scena.surfaces.mount({ surface: 'activitybar', key: 'sessions:nav', resource: { component: 'ActivityBarItem', icon: 'S', label: 'Sessions', section: 'ahp:sessions' } });
  scena.surfaces.mount({ surface: 'activitybar', key: 'folders:nav', resource: { component: 'ActivityBarItem', icon: 'F', label: 'Explorer', section: 'ahp:folders' } });
  scena.surfaces.mount({ surface: 'ahp:sessions', key: 'sessions:explorer', resource: { component: 'X' }, props: { title: 'Sessions' }, policy: { places: LISTS } });
  scena.surfaces.mount({ surface: 'ahp:folders', key: 'folders:explorer', resource: { component: 'X' }, props: { title: 'Folders' }, policy: { places: LISTS } });
  scena.surfaces.mount({ surface: 'sidebar:right', key: 'changes:explorer', resource: { component: 'X' }, props: { title: 'Changes', icon: 'C' } });
  scena.layout.setSurface('sidebar:left', { visible: true, layout: 'containers', section: 'ahp:folders' });
  return scena;
}
const keysAt = (scena: ReturnType<typeof createScena>, surface: string) => scena.surfaces.listAt(surface).map((m) => m.key).sort();

describe('places', () => {
  it('names the place of a surface: a host, a window as main, a container by its host', () => {
    const scena = setup();
    expect(placeOfSurface(scena, 'panel:bottom')).toBe('panel:bottom');
    expect(placeOfSurface(scena, 'window:2')).toBe('main');
    expect(placeOfSurface(scena, 'ahp:sessions')).toBe('sidebar:left');
    openContainer(scena, 'ahp:sessions', 'sidebar:right');
    expect(placeOfSurface(scena, 'ahp:sessions')).toBe('sidebar:right');
  });

  it('a list may go to the sidebars and the panel, never main; a view with no places goes anywhere', () => {
    const scena = setup();
    expect(mayGo(scena, 'sessions:explorer', 'panel:bottom')).toBe(true);
    expect(mayGo(scena, 'sessions:explorer', 'main')).toBe(false);
    expect(mayGo(scena, 'changes:explorer', 'main')).toBe(true);
    expect(canMoveTo({ surface: 'main', policy: { places: ['main', 'sidebar:right'] } }, 'window:1')).toBe(true);
    expect(canMoveTo({ surface: 'main', policy: { places: ['main', 'sidebar:right'] } }, 'panel:bottom')).toBe(false);
  });
});

describe('a tab moves into a container', () => {
  const stackOf = (scena: ReturnType<typeof createScena>, surface: string) => (
    <StackLayout surface={surface} mounts={scena.surfaces.listAt(surface)} state={{ visible: true }} setState={noop} renderMount={(m) => <p>{m.key}</p>} onActivate={noop} onClose={noop} onReorder={noop} />
  );

  it("a container's tab dropped on a container merges there, and leaves its place", () => {
    const scena = setup();
    openContainer(scena, 'ahp:sessions', 'sidebar:right');
    const { container } = render(<ScenaProvider scena={scena}>{stackOf(scena, 'ahp:folders')}</ScenaProvider>);
    startTabDrag({ key: containerKey('ahp:sessions'), surface: 'sidebar:right' });
    const stack = container.querySelector('.oo-layout--stack')!;
    fireEvent.dragOver(stack, { dataTransfer: transfer() });
    fireEvent.drop(stack, { dataTransfer: transfer() });
    expect(keysAt(scena, 'ahp:folders')).toEqual(['folders:explorer', 'sessions:explorer']);
    expect(hostOf(scena, 'ahp:sessions')).toBeUndefined();
    expect(keysAt(scena, 'sidebar:right')).toEqual(['changes:explorer']);
  });

  it("a right sidebar view's tab dropped on a container joins it", () => {
    const scena = setup();
    const { container } = render(<ScenaProvider scena={scena}>{stackOf(scena, 'ahp:folders')}</ScenaProvider>);
    startTabDrag({ key: 'changes:explorer', surface: 'sidebar:right' });
    const stack = container.querySelector('.oo-layout--stack')!;
    fireEvent.dragOver(stack, { dataTransfer: transfer() });
    fireEvent.drop(stack, { dataTransfer: transfer() });
    expect(keysAt(scena, 'ahp:folders')).toEqual(['changes:explorer', 'folders:explorer']);
  });

  it("a right sidebar view's tab dropped on the activity bar gets an item there", () => {
    const scena = setup();
    const view = () => (
      <ScenaProvider scena={scena}>
        <RailLayout surface="activitybar" mounts={scena.surfaces.listAt('activitybar')} state={{ visible: true }} setState={noop} renderMount={(m) => <button type="button">{m.key}</button>} onActivate={noop} onClose={noop} onReorder={noop} />
      </ScenaProvider>
    );
    const { container, rerender } = render(view());
    startTabDrag({ key: 'changes:explorer', surface: 'sidebar:right' });
    const rail = container.querySelector('.oo-layout--rail')!;
    fireEvent.dragOver(rail, { dataTransfer: transfer() });
    fireEvent.drop(rail, { dataTransfer: transfer() });
    expect(keysAt(scena, 'view:changes:explorer')).toEqual(['changes:explorer']);
    expect(viewItems(scena)[0]?.component).toMatchObject({ section: 'view:changes:explorer', icon: 'C', label: 'Changes' });
    rerender(view());
    expect(container.querySelector('[data-rail-key="item:view:changes:explorer"]')).not.toBeNull();
  });
});

describe('an item scena draws for a view', () => {
  it('binds a translated title, so its tooltip reads text', () => {
    const scena = setup();
    scena.surfaces.mount({ surface: 'view:session:mcp', key: 'session:mcp', resource: { component: 'X' }, props: { title: { t: 'sessions/mcp/tab' }, icon: 'M' } });
    expect(viewItems(scena).find((m) => m.component.section === 'view:session:mcp')?.component.label).toEqual({ path: '$/t/sessions/mcp/tab' });
  });
});

describe('a drop into a container with content that takes drops', () => {
  it('takes the view first, as a tree that stops its own drops would swallow it', () => {
    const scena = setup();
    const { container } = render(
      <ScenaProvider scena={scena}>
        <StackLayout
          surface="ahp:folders"
          mounts={scena.surfaces.listAt('ahp:folders')}
          state={{ visible: true }}
          setState={noop}
          renderMount={() => <div data-testid="tree" onDrop={(e) => { e.preventDefault(); e.stopPropagation(); }}>tree</div>}
          onActivate={noop}
          onClose={noop}
          onReorder={noop}
        />
      </ScenaProvider>,
    );
    startTabDrag({ key: 'changes:explorer', surface: 'sidebar:right' });
    const tree = container.querySelector('[data-testid="tree"]')!;
    fireEvent.dragOver(tree, { dataTransfer: transfer() });
    fireEvent.drop(tree, { dataTransfer: transfer() });
    expect(keysAt(scena, 'ahp:folders')).toEqual(['changes:explorer', 'folders:explorer']);
  });
});

describe('the strip menus', () => {
  it('a right-click on the empty strip opens tab-group:context', () => {
    const scena = setup();
    scena.commands.register({ id: 'test.hide', title: 'Hide right sidebar', slots: ['tab-group:context'], run: noop });
    const { container } = render(
      <ScenaProvider scena={scena}>
        <TabLayout surface="sidebar:right" mounts={scena.surfaces.listAt('sidebar:right')} state={{ visible: true }} setState={noop} renderMount={() => null} onActivate={noop} onClose={noop} onReorder={noop} />
      </ScenaProvider>,
    );
    fireEvent.contextMenu(container.querySelector('.tab-bar__strip')!);
    const rows = Array.from(document.querySelectorAll('.oo-action-list__row')).map((row) => row.textContent ?? '');
    expect(rows.some((row) => row.includes('Hide right sidebar'))).toBe(true);
  });

  it("a container's tab offers Move to the other places, and the row moves it", () => {
    const scena = setup();
    openContainer(scena, 'ahp:sessions', 'sidebar:right');
    const { container } = render(
      <ScenaProvider scena={scena}>
        <TabLayout surface="sidebar:right" mounts={scena.surfaces.listAt('sidebar:right')} state={{ visible: true }} setState={noop} renderMount={() => null} onActivate={noop} onClose={noop} onReorder={noop} />
      </ScenaProvider>,
    );
    const tab = Array.from(container.querySelectorAll<HTMLElement>('.tab-bar__tab')).find((el) => el.textContent?.includes('Sessions'))!;
    fireEvent.contextMenu(tab);
    const rows = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.oo-action-list__row'));
    const titles = rows().map((row) => row.textContent ?? '');
    expect(titles.some((t) => t.includes('Move to left sidebar'))).toBe(true);
    expect(titles.some((t) => t.includes('Move to panel'))).toBe(true);
    expect(titles.some((t) => t.includes('Move to right sidebar'))).toBe(false);
    fireEvent.click(rows().find((row) => row.textContent?.includes('Move to panel'))!);
    expect(hostOf(scena, 'ahp:sessions')).toBe('panel:bottom');
  });
});
