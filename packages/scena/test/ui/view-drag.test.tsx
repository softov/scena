// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup, createEvent, screen } from '@testing-library/react';
import { createScena } from '../../src/core/scena.js';
import { ScenaProvider } from '../../src/react/ScenaProvider.js';
import { StackLayout } from '../../src/ui/layout/StackLayout.js';
import { RailLayout } from '../../src/ui/layout/RailLayout.js';
import { endArrangeDrag } from '../../src/sdk/view-drag.js';

afterEach(() => {
  cleanup();
  endArrangeDrag();
});

const transfer = () => ({ setData: () => {}, getData: () => '', types: [] as string[], effectAllowed: '', dropEffect: '' });
const fire = (el: Element, make: typeof createEvent.dragOver, data: object, y = 20) => {
  const event = make(el, { dataTransfer: data });
  Object.defineProperty(event, 'clientY', { value: y });
  Object.defineProperty(event, 'clientX', { value: 20 });
  fireEvent(el, event);
};

function setup(before?: (scena: ReturnType<typeof createScena>) => void) {
  const scena = createScena();
  scena.surfaces.mount({ surface: 'ahp:sessions', key: 'sessions:explorer', resource: { component: 'X' }, props: { title: 'Sessions' } });
  scena.surfaces.mount({ surface: 'ahp:sessions', key: 'sessions:tasks', resource: { component: 'X' }, props: { title: 'Tasks' } });
  scena.surfaces.mount({ surface: 'ahp:folders', key: 'folders:explorer', resource: { component: 'X' }, props: { title: 'Folders' } });
  before?.(scena);
  const stack = (surface: string) => (
    <StackLayout
      surface={surface}
      mounts={scena.surfaces.listAt(surface) as never}
      state={scena.layout.get().surfaces[surface] ?? { visible: true }}
      setState={(patch) => scena.layout.setSurface(surface, patch)}
      renderMount={(m) => <p>{m.key}</p>}
      onActivate={() => {}}
      onClose={() => {}}
      onReorder={() => {}}
    />
  );
  const railMounts = [
    { key: 'sessions', surface: 'activitybar', component: { component: 'ActivityBarItem', label: 'Sessions', section: 'ahp:sessions' }, policy: {}, openedAt: 0 },
    { key: 'folders', surface: 'activitybar', component: { component: 'ActivityBarItem', label: 'Explorer', section: 'ahp:folders' }, policy: {}, openedAt: 0 },
  ];
  const { container } = render(
    <ScenaProvider scena={scena}>
      <div data-testid="sessions">{stack('ahp:sessions')}</div>
      <div data-testid="folders">{stack('ahp:folders')}</div>
      <RailLayout
        surface="activitybar"
        mounts={railMounts as never}
        state={{ visible: true }}
        setState={() => {}}
        renderMount={(m) => <button type="button">{m.key}</button>}
        onActivate={() => {}}
        onClose={() => {}}
        onReorder={() => {}}
      />
    </ScenaProvider>,
  );
  for (const [i, box] of Array.from(container.querySelectorAll<HTMLElement>('[data-rail-key]')).entries()) {
    vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({ top: i * 40, height: 40, left: 0, width: 40, right: 40, bottom: i * 40 + 40, x: 0, y: i * 40, toJSON: () => ({}) });
  }
  const header = (title: string) => Array.from(container.querySelectorAll<HTMLElement>('.oo-stack-header')).find((h) => h.textContent?.includes(title))!;
  const surfaceOf = (key: string) => ['ahp:sessions', 'ahp:folders'].find((s) => scena.surfaces.listAt(s).some((m) => m.key === key));
  return { scena, container, header, surfaceOf };
}

describe('a view drag', () => {
  it('moves a view whose header drops on another container', () => {
    const { header, surfaceOf } = setup();
    const data = transfer();
    fireEvent.dragStart(header('Tasks'), { dataTransfer: data });
    const target = screen.getByTestId('folders').querySelector('.oo-layout--stack')!;
    fire(target, createEvent.dragOver, data);
    fire(target, createEvent.drop, data);
    expect(surfaceOf('sessions:tasks')).toBe('ahp:folders');
  });

  it('moves a view into the container of the activity item it drops on', () => {
    const { container, header, surfaceOf } = setup();
    const data = transfer();
    fireEvent.dragStart(header('Tasks'), { dataTransfer: data });
    // The Explorer item is 40..80; its middle third is 53..67.
    const explorer = container.querySelector('[data-rail-key="folders"]')!;
    fire(explorer, createEvent.dragOver, data, 60);
    fire(explorer, createEvent.drop, data, 60);
    expect(surfaceOf('sessions:tasks')).toBe('ahp:folders');
  });

  it('sends a view home when its header drops on the rest of the activity bar', () => {
    const { container, header, surfaceOf } = setup((scena) => scena.surfaces.place('sessions:tasks', 'ahp:folders'));
    expect(surfaceOf('sessions:tasks')).toBe('ahp:folders');
    const data = transfer();
    fireEvent.dragStart(header('Tasks'), { dataTransfer: data });
    const rail = container.querySelector('.oo-layout--rail')!;
    fire(rail, createEvent.dragOver, data, 300);
    fire(rail, createEvent.drop, data, 300);
    expect(surfaceOf('sessions:tasks')).toBe('ahp:sessions');
  });

  it('offers "Reset location" for a view away from home, which sends it back, and none at home', () => {
    const { header, surfaceOf } = setup((scena) => scena.surfaces.place('sessions:tasks', 'ahp:folders'));
    const resetRow = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.oo-action-list__row')).find((row) => row.textContent?.includes('Reset location'));
    fireEvent.contextMenu(header('Folders'));
    expect(resetRow()).toBeUndefined();
    cleanup();
    const again = setup((scena) => scena.surfaces.place('sessions:tasks', 'ahp:folders'));
    fireEvent.contextMenu(again.header('Tasks'));
    expect(resetRow()).toBeDefined();
    fireEvent.click(resetRow()!);
    expect(again.surfaceOf('sessions:tasks')).toBe('ahp:sessions');
    void surfaceOf;
  });

  it('lands a view between the views of the container, where the pointer is', () => {
    const again = setup((s) => {
      s.surfaces.mount({ surface: 'ahp:folders', key: 'folders:open-editors', resource: { component: 'X' }, props: { title: 'Open' } });
      s.layout.setSurface('ahp:folders', { visible: true, split: { order: ['folders:open-editors', 'folders:explorer'] } });
    });
    const data = transfer();
    fireEvent.dragStart(again.header('Tasks'), { dataTransfer: data });
    // The Folders pane, 100..200: its top half lands the view before it.
    const folders = screen.getByTestId('folders').querySelector<HTMLElement>('[data-pane-key="folders:explorer"]')!;
    vi.spyOn(folders, 'getBoundingClientRect').mockReturnValue({ top: 100, height: 100, left: 0, width: 200, right: 200, bottom: 200, x: 0, y: 100, toJSON: () => ({}) });
    fire(folders, createEvent.dragOver, data, 120);
    // The top half of the Folders pane is tinted, as a tab group shows a drop.
    const preview = folders.querySelector<HTMLElement>('.oo-tab-panel-drop-preview');
    expect(preview?.style.top).toBe('0px');
    expect(preview?.style.height).toBe('50%');
    fire(folders, createEvent.drop, data, 120);
    expect(again.scena.layout.get().surfaces['ahp:folders']?.split?.order).toEqual(['folders:open-editors', 'sessions:tasks', 'folders:explorer']);
  });

  it('opens the container of an activity item a drag rests on', () => {
    vi.useFakeTimers();
    try {
      const { scena, container, header } = setup();
      const activate = vi.fn();
      scena.commands.register({ id: 'sidebar.activate', title: 'Activate', run: (_ctx, args) => activate(args) });
      const data = transfer();
      fireEvent.dragStart(header('Tasks'), { dataTransfer: data });
      const explorer = container.querySelector('[data-rail-key="folders"]')!;
      fire(explorer, createEvent.dragOver, data, 45);
      expect(activate).not.toHaveBeenCalled();
      vi.advanceTimersByTime(600);
      expect(activate).toHaveBeenCalledWith({ section: 'ahp:folders' });
    } finally {
      vi.useRealTimers();
    }
  });
});
