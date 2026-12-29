import { useCallback, useRef, useSyncExternalStore } from 'react';
import type { ScenaLayout, SurfaceLayoutState } from '../../sdk/layout.js';
import type { SurfaceName } from '../../sdk/mount-surface.js';
import { useScena } from '../ScenaProvider.js';

const EMPTY: ScenaLayout = { surfaces: {} };

/**
 * The whole layout. The component draws again on every layout write, of any
 * surface: a tab click in `main` included. A component that reads one surface
 * reads it with `useSurfaceLayout`, and one that reads a value derived from a
 * few with `useLayoutSelector`.
 */
export function useLayout(): ScenaLayout {
  return useLayoutSelector(whole);
}

function whole(layout: ScenaLayout): ScenaLayout {
  return layout;
}

/**
 * A value read from the layout. The component draws again only when that
 * value changes, by `equal` (`Object.is` when omitted). A layout write keeps
 * the state of every surface it did not touch, so a selector that returns one
 * surface's state, or a primitive, needs no `equal` of its own.
 */
export function useLayoutSelector<T>(
  select: (layout: ScenaLayout) => T,
  equal: (a: T, b: T) => boolean = Object.is,
): T {
  const scena = useScena();
  const last = useRef<{ layout: ScenaLayout; select: (layout: ScenaLayout) => T; value: T } | null>(null);

  const subscribe = useCallback(
    (onChange: () => void) => {
      const sub = scena.layout.subscribe(() => onChange());
      return () => sub.dispose();
    },
    [scena],
  );
  // The value of the last read, kept while what it selects is equal, so a
  // write elsewhere in the layout is no change to this component.
  const read = (layout: ScenaLayout): T => {
    const prev = last.current;
    if (prev !== null && prev.layout === layout && prev.select === select) return prev.value;
    const next = select(layout);
    const value = prev !== null && equal(prev.value, next) ? prev.value : next;
    last.current = { layout, select, value };
    return value;
  };
  return useSyncExternalStore(
    subscribe,
    () => read(scena.layout.get()),
    () => read(EMPTY),
  );
}

/**
 * One surface's layout state, or undefined when the layout has none for it.
 * The component draws again only when that surface's state changes, not when
 * another surface's does.
 */
export function useSurfaceLayout(surface: SurfaceName): SurfaceLayoutState | undefined {
  return useLayoutSelector((layout) => layout.surfaces[surface]);
}
