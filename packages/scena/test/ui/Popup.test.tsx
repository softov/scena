// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Popup } from '../../src/ui/overlay/Popup.js';

describe('Popup', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('moves back inside the window when it grows after mount', () => {
    let grow: () => void = () => undefined;
    vi.stubGlobal('ResizeObserver', class {
      constructor(fn: () => void) { grow = fn; }
      observe() {}
      disconnect() {}
    });
    let height = 40;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ width: 200, height } as DOMRect));
    Object.assign(window, { innerWidth: 800, innerHeight: 600 });

    render(<Popup x={700} y={500}>rows</Popup>);
    const popup = document.querySelector('.oo-popup') as HTMLElement;
    expect([popup.style.left, popup.style.top]).toEqual(['596px', '500px']);

    height = 300;
    act(() => grow());
    expect(popup.style.top).toBe('296px');
  });

  it('draws in the body, out of a parent that makes its own stacking context', () => {
    const { container } = render(<div style={{ position: 'sticky', zIndex: 1 }}><Popup x={10} y={10}>rows</Popup></div>);
    const popup = document.querySelector('.oo-popup') as HTMLElement;
    expect(popup.parentElement).toBe(document.body);
    expect(container.querySelector('.oo-popup')).toBeNull();
  });

  it('keeps a right click in it from the tree that rendered it, and from the browser outside a text field', () => {
    const onParentMenu = vi.fn();
    render(
      <div onContextMenu={onParentMenu}>
        <Popup x={10} y={10}><button type="button">row</button><input aria-label="field" /></Popup>
      </div>,
    );
    const onRow = fireEvent.contextMenu(screen.getByRole('button', { name: 'row' }));
    const onField = fireEvent.contextMenu(screen.getByRole('textbox', { name: 'field' }));
    expect(onParentMenu).not.toHaveBeenCalled();
    // fireEvent returns false when the default was prevented.
    expect(onRow).toBe(false);
    expect(onField).toBe(true);
  });

  it('closes on a pointer down outside it, and not on one inside it', () => {
    const onClose = vi.fn();
    render(<Popup x={10} y={10} onClose={onClose}><button type="button">row</button></Popup>);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'row' }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on a pointer down inside an element that stops propagation', () => {
    const onClose = vi.fn();
    render(
      <>
        <Popup x={10} y={10} onClose={onClose}>rows</Popup>
        <div data-testid="stops" onPointerDown={(event) => event.stopPropagation()}>composer</div>
      </>,
    );
    fireEvent.pointerDown(screen.getByTestId('stops'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when a textarea outside it takes focus', () => {
    const onClose = vi.fn();
    render(
      <>
        <Popup x={10} y={10} onClose={onClose}>rows</Popup>
        <textarea aria-label="composer" />
      </>,
    );
    fireEvent.focusIn(screen.getByLabelText('composer'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the person types outside it', () => {
    const onClose = vi.fn();
    render(
      <>
        <Popup x={10} y={10} onClose={onClose}>rows</Popup>
        <textarea aria-label="composer" />
      </>,
    );
    fireEvent.keyDown(screen.getByLabelText('composer'), { key: 'h' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape, though a handler below stops the key', () => {
    const onClose = vi.fn();
    render(
      <>
        <Popup x={10} y={10} onClose={onClose}>rows</Popup>
        <div data-testid="stops" tabIndex={0} onKeyDown={(event) => event.stopPropagation()}>page</div>
      </>,
    );
    fireEvent.keyDown(screen.getByTestId('stops'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the window loses focus', () => {
    const onClose = vi.fn();
    render(<Popup x={10} y={10} onClose={onClose}>rows</Popup>);
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps the focus that the opening right click moves onto its row', () => {
    render(<RightClickMenu />);
    const row = screen.getByTestId('row');
    fireEvent.contextMenu(row);
    expect(document.querySelector('.oo-popup')).not.toBeNull();
    fireEvent.focusIn(row);
    expect(document.querySelector('.oo-popup')).not.toBeNull();
  });

  it('leaves a press on the button that opened it to that button, so it toggles', () => {
    render(<ToggleMenu />);
    const opener = screen.getByRole('button', { name: 'menu' });

    fireEvent.click(opener);
    expect(document.querySelector('.oo-popup')).not.toBeNull();

    fireEvent.pointerDown(opener);
    expect(document.querySelector('.oo-popup')).not.toBeNull();

    fireEvent.click(opener);
    expect(document.querySelector('.oo-popup')).toBeNull();
  });
});

function ToggleMenu() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        menu
      </button>
      {open ? <Popup x={10} y={10} onClose={() => setOpen(false)}><span>rows</span></Popup> : null}
    </>
  );
}

function RightClickMenu() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div data-testid="row" onContextMenu={(event) => { event.preventDefault(); setOpen(true); }}>row</div>
      {open ? <Popup x={10} y={10} onClose={() => setOpen(false)}><span>rows</span></Popup> : null}
    </>
  );
}
