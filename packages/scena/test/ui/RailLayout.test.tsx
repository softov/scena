// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { createScena } from '../../src/core/scena.js';
import { ScenaProvider } from '../../src/react/ScenaProvider.js';
import { RailLayout } from '../../src/ui/layout/RailLayout.js';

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
