// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup, createEvent } from '@testing-library/react';
import { createScena } from '../../src/core/scena.js';
import { ScenaProvider } from '../../src/react/ScenaProvider.js';
import { RailLayout } from '../../src/ui/layout/RailLayout.js';
import { createPortal } from 'react-dom';

afterEach(cleanup);

const item = (key: string, extra: Record<string, unknown> = {}) => ({
  key,
  surface: 'activitybar',
  component: { component: 'ActivityBarItem', label: `Label ${key}`, ...extra },
  policy: {},
  openedAt: 0,
});

const rows = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.oo-action-list__row'));
const titles = () => rows().map((row) => row.textContent ?? '');

function setup(state: object = {}) {
  const scena = createScena();
  scena.commands.register({ id: 'test.hideBar', title: 'Hide activity bar', slots: ['rail:context'], run: () => {} });
  const setState = vi.fn();
  const mounts = [item('sessions'), item('folders'), item('agents', { pos: 'bottom' }), item('manage', { pos: 'bottom', hideable: false })];
  const { container } = render(
    <ScenaProvider scena={scena}>
      <RailLayout
        surface="activitybar"
        mounts={mounts as never}
        state={{ visible: true, ...state }}
        setState={setState}
        renderMount={(m) => <button type="button" data-key={m.key}>{m.key}</button>}
        onActivate={() => {}}
        onClose={() => {}}
        onReorder={() => {}}
      />
    </ScenaProvider>,
  );
  return { container, setState };
}

describe('RailLayout menu', () => {
  it('ticks every hideable item, top then bottom, then rail:context', () => {
    const { container } = setup();
    fireEvent.contextMenu(container.querySelector<HTMLElement>('.oo-layout--rail')!);
    const first = titles().slice(0, 3);
    ['Label sessions', 'Label folders', 'Label agents'].forEach((label, i) => expect(first[i]).toContain(label));
    expect(titles().some((t) => t.includes('Label manage'))).toBe(false);
    expect(titles().some((t) => t.includes('Hide activity bar'))).toBe(true);
    expect(rows().slice(0, 3).every((row) => row.dataset.active === 'true')).toBe(true);
  });

  it('opens the same menu from an item', () => {
    const { container } = setup();
    fireEvent.contextMenu(container.querySelector<HTMLElement>('[data-key="folders"]')!);
    expect(titles().some((t) => t.includes('Label sessions'))).toBe(true);
    expect(titles().some((t) => t.includes('Hide activity bar'))).toBe(true);
  });

  it('hides an unticked item, and a tick brings it back', () => {
    const { container, setState } = setup();
    fireEvent.contextMenu(container.querySelector<HTMLElement>('.oo-layout--rail')!);
    fireEvent.click(rows().find((row) => row.textContent?.includes('Label folders'))!);
    expect(setState).toHaveBeenCalledWith({ rail: { hidden: ['folders'] } });
    cleanup();

    const again = setup({ rail: { hidden: ['folders', 'manage'] } });
    expect(again.container.querySelector('[data-key="folders"]')).toBeNull();
    // A mount that may not hide stays, even with its key in the hidden list.
    expect(again.container.querySelector('[data-key="manage"]')).not.toBeNull();
    fireEvent.contextMenu(again.container.querySelector<HTMLElement>('.oo-layout--rail')!);
    const tick = rows().find((row) => row.textContent?.includes('Label folders'))!;
    expect(tick.dataset.active).toBeUndefined();
    fireEvent.click(tick);
    expect(again.setState).toHaveBeenCalledWith({ rail: { hidden: ['manage'] } });
  });
});

describe('RailLayout items shown elsewhere', () => {
  it('draws no item the app shows elsewhere, nor its tick, and keeps the hidden list apart', () => {
    const { container, setState } = setup({ rail: { away: ['folders', 'manage'] } });
    expect(container.querySelector('[data-key="folders"]')).toBeNull();
    // Away is the app's: even an item that may not hide leaves.
    expect(container.querySelector('[data-key="manage"]')).toBeNull();
    expect(container.querySelector('[data-key="sessions"]')).not.toBeNull();
    fireEvent.contextMenu(container.querySelector<HTMLElement>('.oo-layout--rail')!);
    expect(titles().some((t) => t.includes('Label folders'))).toBe(false);
    fireEvent.click(rows().find((row) => row.textContent?.includes('Label sessions'))!);
    expect(setState).toHaveBeenCalledWith({ rail: { away: ['folders', 'manage'], hidden: ['sessions'] } });
  });
});

describe('RailLayout clicks', () => {
  it("a click in an item's menu, drawn in a portal, does not click the item again", () => {
    const clicks: string[] = [];
    const scena = createScena();
    const { container } = render(
      <ScenaProvider scena={scena}>
        <RailLayout
          surface="activitybar"
          mounts={[item('manage')] as never}
          state={{ visible: true }}
          setState={() => {}}
          renderMount={() => (
            <>
              <button type="button" className="oo-activity-item" onClick={() => clicks.push('item')}>M</button>
              {createPortal(<button type="button" data-row="settings">Settings</button>, document.body)}
            </>
          )}
          onActivate={() => {}}
          onClose={() => {}}
          onReorder={() => {}}
        />
      </ScenaProvider>,
    );
    fireEvent.click(document.querySelector('[data-row="settings"]')!);
    expect(clicks).toEqual([]);
    fireEvent.click(container.querySelector('.oo-bar__label')!);
    expect(clicks).toEqual(['item']);
  });
});

describe('RailLayout drags', () => {
  const transfer = () => ({ setData: () => {}, getData: () => '', types: [] as string[], effectAllowed: '', dropEffect: '' });

  function arrange(state: object = {}) {
    const scena = createScena();
    scena.surfaces.mount({ surface: 'ahp:sessions', key: 'sessions:explorer', resource: { component: 'X' } });
    scena.surfaces.mount({ surface: 'ahp:folders', key: 'folders:explorer', resource: { component: 'X' } });
    scena.surfaces.mount({ surface: 'ahp:agents', key: 'agents:explorer', resource: { component: 'X' } });
    const setState = vi.fn();
    const mounts = [
      item('sessions', { section: 'ahp:sessions' }),
      item('folders', { section: 'ahp:folders' }),
      item('agents', { pos: 'bottom', section: 'ahp:agents' }),
      { ...item('manage', { pos: 'bottom', hideable: false }), policy: { movable: false } },
    ];
    const view = () => (
      <ScenaProvider scena={scena}>
        <RailLayout
          surface="activitybar"
          mounts={mounts as never}
          state={{ visible: true, ...state }}
          setState={setState}
          renderMount={(m) => <button type="button" data-key={m.key}>{m.key}</button>}
          onActivate={() => {}}
          onClose={() => {}}
          onReorder={() => {}}
        />
      </ScenaProvider>
    );
    const rendered = render(view());
    // Each item a 40px box, one under the other.
    const boxes = () => Array.from(rendered.container.querySelectorAll<HTMLElement>('[data-rail-key]'));
    boxes().forEach((box, i) => {
      vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({ top: i * 40, height: 40, left: 0, width: 40, right: 40, bottom: i * 40 + 40, x: 0, y: i * 40, toJSON: () => ({}) });
    });
    const box = (key: string) => rendered.container.querySelector<HTMLElement>(`[data-rail-key="${key}"]`)!;
    const drag = (from: string, to: string, y: number) => {
      const data = transfer();
      // Held: a merge takes the dragged item off the rail before its dragend.
      const source = box(from);
      fireEvent.dragStart(source, { dataTransfer: data });
      // jsdom's drag events take no pointer place, so it is set on the event.
      const at = (make: typeof createEvent.dragOver) => {
        const event = make(box(to), { dataTransfer: data });
        Object.defineProperty(event, 'clientY', { value: y });
        Object.defineProperty(event, 'clientX', { value: 20 });
        fireEvent(box(to), event);
      };
      at(createEvent.dragOver);
      at(createEvent.drop);
      fireEvent.dragEnd(source, { dataTransfer: data });
    };
    return { scena, setState, box, drag, rendered, rerender: () => rendered.rerender(view()) };
  }

  it('drops an item before another, and keeps the order', () => {
    const { setState, drag } = arrange();
    // folders is at 40..80; sessions at 0..40; the top third of sessions is "before".
    drag('folders', 'sessions', 5);
    expect(setState).toHaveBeenCalledWith({ rail: { order: ['folders', 'sessions', 'agents', 'manage'], top: [], bottom: [] } });
  });

  it('drops an item into the other group, and keeps its group', () => {
    const { setState, drag } = arrange();
    // agents is the third box, 80..120; dropped after sessions, in the top group.
    drag('agents', 'sessions', 35);
    expect(setState).toHaveBeenCalledWith({ rail: { order: ['sessions', 'agents', 'folders', 'manage'], top: ['agents'], bottom: [] } });
  });

  it('draws the kept order and groups', () => {
    const { rendered } = arrange({ rail: { order: ['folders', 'sessions', 'agents', 'manage'], top: ['agents'] } });
    const keys = (group: string) => Array.from(rendered.container.querySelectorAll<HTMLElement>(`${group} [data-rail-key]`)).map((el) => el.dataset.railKey);
    expect(keys('.oo-bar__group:not(.oo-bar__group--secondary)')).toEqual(['folders', 'sessions', 'agents']);
    expect(keys('.oo-bar__group--secondary')).toEqual(['manage']);
  });

  it('an item that does not move does not drag, and takes no drop after it', () => {
    const { setState, box, drag } = arrange();
    expect(box('manage').draggable).toBe(false);
    // manage is the fourth box, 120..160; its bottom third is "after".
    drag('agents', 'manage', 155);
    expect(setState).not.toHaveBeenCalled();
  });

  it('merges a container when an item drops on the middle of another, and the emptied item leaves', () => {
    const { scena, drag, rendered, rerender } = arrange();
    // folders is 40..80; its middle third is 53..67.
    drag('sessions', 'folders', 60);
    expect(scena.surfaces.listAt('ahp:folders').map((m) => m.key).sort()).toEqual(['folders:explorer', 'sessions:explorer']);
    // The stack draws in its order: its own view first, the merged one after.
    expect(scena.layout.get().surfaces['ahp:folders']?.split?.order).toEqual(['folders:explorer', 'sessions:explorer']);
    rerender();
    expect(rendered.container.querySelector('[data-rail-key="sessions"]')).toBeNull();
  });
});

