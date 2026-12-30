import { useEffect, useRef } from 'react';
import type { CloseAction } from '../../sdk/mount-surface.js';
import type { Label } from '../../sdk/label.js';
import { useCurrentMountKey } from '../mount-context.js';
import { useScena } from '../ScenaProvider.js';

/** More than Keep open and Close: the guard's own buttons, and the word of Close. */
export interface CloseGuardOptions {
  /** Buttons drawn before Close and Keep open; one that answers true closes the mount. */
  actions?: CloseAction[];
  /** The word of the Close button. */
  closeLabel?: Label;
}

/**
 * Declares the pending work of the mount this renders in. `reason` returns
 * why closing now loses work, or null when nothing is lost. A close a person
 * starts (the tab's x, the card menu, Esc) then asks first. A close from code
 * does not.
 *
 * `reason` and `options` are read when a close is asked for, not when it
 * renders, so they can read the latest state through a closure.
 */
export function useCloseGuard(reason: () => string | null, options?: CloseGuardOptions): void {
  const scena = useScena();
  const key = useCurrentMountKey();
  const latest = useRef(reason);
  latest.current = reason;
  const latestOptions = useRef(options);
  latestOptions.current = options;

  useEffect(() => {
    if (key === null) return;
    const guard = scena.surfaces.guardClose(key, () => {
      const why = latest.current();
      const more = latestOptions.current;
      if (why === null || (more?.actions === undefined && more?.closeLabel === undefined)) return why;
      return { reason: why, ...more };
    });
    return () => guard.dispose();
  }, [scena, key]);
}
