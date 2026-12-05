// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { createScena } from '../../src/core/scena.js';
import { ScenaProvider } from '../../src/react/ScenaProvider.js';
import { StackLayout } from '../../src/ui/layout/StackLayout.js';

afterEach(cleanup);

describe('StackLayout pane header', () => {
  it("draws a pane's actions, and a press runs the command without folding the pane", () => {
    const scena = createScena();
    const run = vi.fn();
    scena.commands.register({ id: 'folders.reload', title: 'Refresh', run });
    const setState = vi.fn();
    const pane = {
      key: 'folders:explorer',
      surface: 'sidebar:left',
      component: { component: 'FolderExplorer' },
      props: { title: 'Folders', actions: [{ command: 'folders.reload', icon: 'R', label: 'Refresh' }] },
      policy: {},
      openedAt: 0,
    };

    render(
      <ScenaProvider scena={scena}>
        <StackLayout
          surface="sidebar:left"
          mounts={[pane] as never}
          state={{ visible: true }}
          setState={setState}
          renderMount={() => <p>tree</p>}
          onActivate={() => {}}
          onClose={() => {}}
          onReorder={() => {}}
        />
      </ScenaProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(run).toHaveBeenCalled();
    // A fold writes the collapsed set through setState; the press must not.
    expect(setState).not.toHaveBeenCalled();
    expect(screen.getByText('tree')).toBeTruthy();
  });

  it('draws no close for a pane whose policy says it is not closable', () => {
    const scena = createScena();
    const pane = (key: string, closable?: boolean) => ({
      key,
      surface: 'sidebar:left',
      component: { component: 'X' },
      props: { title: key },
      policy: closable === undefined ? {} : { closable },
      openedAt: 0,
    });
    const { container } = render(
      <ScenaProvider scena={scena}>
        <StackLayout
          surface="sidebar:left"
          mounts={[pane('kept', false), pane('page')] as never}
          state={{ visible: true }}
          setState={() => {}}
          renderMount={() => null}
          onActivate={() => {}}
          onClose={() => {}}
          onReorder={() => {}}
        />
      </ScenaProvider>,
    );
    const headers = Array.from(container.querySelectorAll<HTMLElement>('.oo-stack-header'));
    const closes = (header: HTMLElement) => header.querySelectorAll('[title="Close"]').length;
    expect(closes(headers[0]!)).toBe(0);
    expect(closes(headers[1]!)).toBe(1);
  });

  it('sizes a fitContent pane to its content until a divider is dragged', () => {
    const scena = createScena();
    const pane = (key: string, policy: object) => ({
      key,
      surface: 'sidebar:left',
      component: { component: 'X' },
      props: { title: key },
      policy,
      openedAt: 0,
    });
    const setState = vi.fn();
    const view = (state: object) => (
      <ScenaProvider scena={scena}>
        <StackLayout
          surface="sidebar:left"
          mounts={[pane('open', { fitContent: true }), pane('tree', {})] as never}
          state={{ visible: true, ...state }}
          setState={setState}
          renderMount={() => null}
          onActivate={() => {}}
          onClose={() => {}}
          onReorder={() => {}}
        />
      </ScenaProvider>
    );
    const { container, rerender } = render(view({}));
    const sections = () => Array.from(container.querySelectorAll<HTMLElement>('.oo-stack-section'));
    expect(sections()[0]!.style.flex).toBe('0 1 auto');
    expect(sections()[0]!.style.maxHeight).toBe('50%');
    expect(sections()[1]!.style.flex).toBe('1 1 0px');

    // The stack is 400px from y=0: the panes show 100px and 300px; a drop at 40% gives 160/240.
    const rect = (top: number, height: number) => ({ top, height, bottom: top + height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) });
    vi.spyOn(container.querySelector<HTMLElement>('.oo-layout--stack')!, 'getBoundingClientRect').mockReturnValue(rect(0, 400));
    vi.spyOn(sections()[0]!, 'getBoundingClientRect').mockReturnValue(rect(0, 100));
    vi.spyOn(sections()[1]!, 'getBoundingClientRect').mockReturnValue(rect(100, 300));
    const divisor = container.querySelector<HTMLElement>('.oo-divisor')!;
    divisor.setPointerCapture = () => {};
    divisor.releasePointerCapture = () => {};
    fireEvent.pointerDown(divisor, { pointerId: 1 });
    fireEvent.pointerMove(divisor, { pointerId: 1, clientY: 160 });
    fireEvent.pointerUp(divisor, { pointerId: 1 });
    expect(setState).toHaveBeenCalledWith({ stack: { sizes: { open: 160, tree: 240 } } });

    rerender(view({ stack: { sizes: { open: 160, tree: 240 } } }));
    expect(sections()[0]!.style.flex).toBe('160 1 0px');
    expect(sections()[0]!.style.maxHeight).toBe('');
    expect(sections()[1]!.style.flex).toBe('240 1 0px');
  });
});

describe('StackLayout menus', () => {
  const pane = (key: string) => ({
    key,
    surface: 'sidebar:left',
    component: { component: 'X' },
    props: { title: key },
    policy: {},
    openedAt: 0,
  });
  const rows = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.oo-action-list__row'));
  const titles = () => rows().map((row) => row.textContent ?? '');

  function setup(state: object = {}) {
    const scena = createScena();
    scena.commands.register({ id: 'test.closeAll', title: 'Close all', slots: ['surface:context'], run: () => {} });
    scena.commands.register({ id: 'test.closeTab', title: 'Close tab', slots: ['tab:context'], run: () => {} });
    scena.commands.register({ id: 'test.paneRow', title: 'Pane row', slots: ['pane:context'], run: () => {} });
    const setState = vi.fn();
    const { container } = render(
      <ScenaProvider scena={scena}>
        <StackLayout
          surface="sidebar:left"
          mounts={[pane('Outline'), pane('Folders')] as never}
          state={{ visible: true, ...state }}
          setState={setState}
          renderMount={(m) => <p data-testid={`body-${m.key}`} onContextMenu={(e) => e.preventDefault()}>body</p>}
          onActivate={() => {}}
          onClose={() => {}}
          onReorder={() => {}}
        />
      </ScenaProvider>,
    );
    return { container, setState };
  }

  it('opens the pane menu on a header: the hide row, a tick per pane, then pane:context, and no tab command', () => {
    const { container } = setup();
    const header = container.querySelectorAll<HTMLElement>('.oo-stack-header')[0]!;
    fireEvent.contextMenu(header);
    expect(titles().some((t) => t.includes("Hide 'Outline'"))).toBe(true);
    expect(titles().filter((t) => t.includes('Outline')).length).toBe(2);
    expect(titles().some((t) => t.includes('Folders'))).toBe(true);
    expect(titles().some((t) => t.includes('Pane row'))).toBe(true);
    expect(titles().some((t) => t.includes('Close tab'))).toBe(false);
    // The hide row, the ticks and the slot each sit in their own group.
    expect(document.querySelectorAll('.oo-action-list__divider').length).toBe(2);
  });

  it('hides the pane from its hide row', () => {
    const { container, setState } = setup();
    fireEvent.contextMenu(container.querySelectorAll<HTMLElement>('.oo-stack-header')[0]!);
    fireEvent.click(rows().find((row) => row.textContent?.includes("Hide 'Outline'"))!);
    expect(setState).toHaveBeenCalledWith({ stack: { hidden: ['Outline'] } });
  });

  it('leaves a hidden pane out, and its tick brings it back', () => {
    const { container, setState } = setup({ stack: { hidden: ['Outline'] } });
    // One pane left: it draws under the strip, with no header of its own.
    expect(container.querySelectorAll('.oo-stack-header').length).toBe(0);
    fireEvent.contextMenu(screen.getByTestId('body-Folders').parentElement!);
    const tick = rows().find((row) => row.textContent?.includes('Outline') && !row.textContent.includes('Hide'))!;
    expect(tick.dataset.active).toBeUndefined();
    fireEvent.click(tick);
    expect(setState).toHaveBeenCalledWith({ stack: { hidden: [] } });
  });

  it('keeps the last shown pane: its hide row and its tick are disabled', () => {
    setup({ stack: { hidden: ['Outline'] } });
    fireEvent.contextMenu(screen.getByTestId('body-Folders').parentElement!);
    expect(rows().find((row) => row.textContent?.includes("Hide 'Folders'"))!.disabled).toBe(true);
    expect(rows().find((row) => row.textContent?.includes('Folders') && !row.textContent.includes('Hide'))!.disabled).toBe(true);
  });

  it('opens the ticks and surface:context on the background', () => {
    const { container } = setup();
    fireEvent.contextMenu(container.querySelector<HTMLElement>('.oo-layout--stack')!);
    expect(titles().some((t) => t.includes('Outline'))).toBe(true);
    expect(titles().some((t) => t.includes('Close all'))).toBe(true);
    expect(titles().some((t) => t.includes('Hide'))).toBe(false);
  });

  it('opens the pane menu from the empty area of a pane body, and leaves a text field alone', () => {
    const scena = createScena();
    render(
      <ScenaProvider scena={scena}>
        <StackLayout
          surface="sidebar:left"
          mounts={[pane('Outline'), pane('Folders')] as never}
          state={{ visible: true }}
          setState={() => {}}
          renderMount={(m) => (
            <div data-testid={`empty-${m.key}`}>
              <input data-testid={`field-${m.key}`} />
            </div>
          )}
          onActivate={() => {}}
          onClose={() => {}}
          onReorder={() => {}}
        />
      </ScenaProvider>,
    );
    fireEvent.contextMenu(screen.getByTestId('field-Folders'));
    expect(rows().length).toBe(0);
    fireEvent.contextMenu(screen.getByTestId('empty-Folders'));
    expect(titles().some((t) => t.includes("Hide 'Folders'"))).toBe(true);
  });

  it('ends a pane with an empty strip that opens the pane menu only when it says endSpace: true', () => {
    const scena = createScena();
    const { container } = render(
      <ScenaProvider scena={scena}>
        <StackLayout
          surface="sidebar:left"
          mounts={[{ ...pane('Outline'), policy: { endSpace: true } }, pane('Folders')] as never}
          state={{ visible: true }}
          setState={() => {}}
          renderMount={() => <p>rows</p>}
          onActivate={() => {}}
          onClose={() => {}}
          onReorder={() => {}}
        />
      </ScenaProvider>,
    );
    const strips = container.querySelectorAll<HTMLElement>('.oo-stack-section__end');
    expect(strips.length).toBe(1);
    // Beside the scrolling body, not in it, so a view that scrolls itself does not scroll twice.
    expect(strips[0]!.parentElement?.classList.contains('oo-stack-section')).toBe(true);
    fireEvent.contextMenu(strips[0]!);
    expect(titles().some((t) => t.includes("Hide 'Outline'"))).toBe(true);
  });

  it('opens the background menu from the title strip', () => {
    const { container } = setup();
    fireEvent.contextMenu(container.querySelector<HTMLElement>('.oo-stack-container-header__title')!);
    expect(titles().some((t) => t.includes('Close all'))).toBe(true);
    expect(titles().some((t) => t.includes('Hide'))).toBe(false);
  });

  it('draws a lone view with no header, its buttons on the strip, and its title as the strip title', async () => {
    const scena = createScena();
    const run = vi.fn();
    scena.commands.register({ id: 'sessions.reload', title: 'Reload', run });
    const { container } = render(
      <ScenaProvider scena={scena}>
        <StackLayout
          surface="ahp:sessions"
          mounts={[{ ...pane('Sessions'), policy: { fitContent: true }, props: { title: 'Sessions', actions: [{ command: 'sessions.reload', icon: 'R', label: 'Reload' }] } }] as never}
          state={{ visible: true, split: { collapsed: ['Sessions'] } }}
          setState={() => {}}
          renderMount={() => <p>rows</p>}
          onActivate={() => {}}
          onClose={() => {}}
          onReorder={() => {}}
        />
      </ScenaProvider>,
    );
    expect(container.querySelectorAll('.oo-stack-header').length).toBe(0);
    expect(container.querySelector('.oo-stack-container-header__title')?.textContent).toBe('Sessions');
    // Folded before it was alone, it still shows: nothing could unfold it.
    expect(screen.getByText('rows')).toBeTruthy();
    expect(container.querySelector<HTMLElement>('.oo-stack-section')!.style.flex).toBe('1 1 0px');
    fireEvent.click(container.querySelector('.oo-stack-container-header')!.querySelector<HTMLElement>('button[aria-label="Reload"], button[title="Reload"]')!);
    expect(run).toHaveBeenCalled();
  });

  it('opens no stack menu from a pane body with its own menu', () => {
    setup();
    fireEvent.contextMenu(screen.getByTestId('body-Outline'));
    expect(rows().length).toBe(0);
  });
});
