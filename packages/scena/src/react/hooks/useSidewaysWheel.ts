import { type RefObject, useEffect } from 'react';

/**
 * A strip that scrolls sideways takes the mouse wheel: a vertical turn scrolls
 * it left or right. A native listener, not React's `onWheel`, which is
 * passive, so the page around does not scroll instead. A strip that fits, or
 * `off`, leaves the wheel to the page.
 */
export function useSidewaysWheel(ref: RefObject<HTMLElement | null>, off = false): void {
  useEffect(() => {
    const el = ref.current;
    if (!el || off) return undefined;
    const onWheel = (e: WheelEvent): void => {
      if (e.deltaY === 0 || el.scrollWidth <= el.clientWidth) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [ref, off]);
}
