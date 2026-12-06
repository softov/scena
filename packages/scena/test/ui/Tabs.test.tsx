// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Tabs } from '../../src/ui/navigation/Tabs.js';

describe('Tabs', () => {
  afterEach(cleanup);

  it('opens on defaultValue and tells onChange the key of the tab chosen', () => {
    const onChange = vi.fn();
    render(
      <Tabs
        tabs={[{ key: 'host', title: 'Host', child: 'host panel' }, { key: 'ui', title: 'Interface', child: 'ui panel' }]}
        defaultValue="ui"
        onChange={onChange}
      />,
    );
    expect(screen.getByRole('tabpanel').textContent).toBe('ui panel');
    fireEvent.click(screen.getByRole('tab', { name: 'Host' }));
    expect(onChange).toHaveBeenCalledWith('host');
    expect(screen.getByRole('tabpanel').textContent).toBe('host panel');
  });
});

describe('Tabs wheel', () => {
  function strip(scrollWidth: number) {
    const { container } = render(<Tabs tabs={[{ title: 'A', child: 'a' }, { title: 'B', child: 'b' }]} />);
    const el = container.querySelector<HTMLElement>('.oo-tabs__strip')!;
    Object.defineProperty(el, 'scrollWidth', { value: scrollWidth });
    Object.defineProperty(el, 'clientWidth', { value: 100 });
    return el;
  }
  const wheel = (el: HTMLElement) => {
    const event = new WheelEvent('wheel', { deltaY: 40, bubbles: true, cancelable: true });
    el.dispatchEvent(event);
    return event;
  };

  it('scrolls a strip wider than its place sideways, and not the page', () => {
    const el = strip(500);
    expect(wheel(el).defaultPrevented).toBe(true);
    expect(el.scrollLeft).toBe(40);
  });

  it('leaves the wheel to the page when the strip fits', () => {
    const el = strip(100);
    expect(wheel(el).defaultPrevented).toBe(false);
    expect(el.scrollLeft).toBe(0);
  });
});
