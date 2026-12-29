// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { createElement, type ReactNode } from 'react';
import { renderHook, act } from '@testing-library/react';
import { createScena } from '../../src/core/scena.js';
import { ScenaProvider } from '../../src/react/ScenaProvider.js';
import { useLayout, useLayoutSelector, useSurfaceLayout } from '../../src/react/hooks/useLayout.js';

function wrapperFor(scena: ReturnType<typeof createScena>) {
  return ({ children }: { children: ReactNode }) =>
    createElement(ScenaProvider, { scena, children });
}

describe('useSurfaceLayout', () => {
  it('draws again for a write to its surface, not to another', () => {
    const scena = createScena();
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return useSurfaceLayout('sidebar:left');
    }, { wrapper: wrapperFor(scena) });
    const before = renders;

    act(() => scena.layout.setSurface('main', { activeContainerKey: 'a' }));
    act(() => scena.layout.setSurface('main', { activeContainerKey: 'b' }));
    expect(renders).toBe(before);

    act(() => scena.layout.setSurface('sidebar:left', { size: 300 }));
    expect(renders).toBe(before + 1);
    expect(result.current?.size).toBe(300);
  });
});

describe('useLayoutSelector', () => {
  it('keeps the last value while equal, and draws on a change', () => {
    const scena = createScena();
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return useLayoutSelector((layout) => Object.keys(layout.surfaces).sort(), (a, b) => a.join() === b.join());
    }, { wrapper: wrapperFor(scena) });
    const first = result.current;
    const before = renders;

    act(() => scena.layout.setSurface('main', { activeContainerKey: 'a' }));
    expect(renders).toBe(before);
    expect(result.current).toBe(first);

    act(() => scena.layout.setSurface('extra', { visible: true }));
    expect(result.current).toContain('extra');
  });
});

describe('useLayout', () => {
  it('still draws on every layout write', () => {
    const scena = createScena();
    const { result } = renderHook(() => useLayout(), { wrapper: wrapperFor(scena) });
    act(() => scena.layout.setSurface('main', { activeContainerKey: 'a' }));
    expect(result.current.surfaces.main?.activeContainerKey).toBe('a');
  });
});
