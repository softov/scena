import { useEffect, useRef } from 'react';
import { useCurrentMountKey } from '../mount-context.js';
import { useScena } from '../ScenaProvider.js';

/** What a guarded mount can do with its work before it closes. */
export interface CloseGuardOptions {
  /**
   * Keeps the work: true when it is kept, false when it is not. With it, the
   * close asks Save, Don't save or Keep open, and Save closes the mount once
   * this answers true.
   */
  save?: () => Promise<boolean> | boolean;
}

/**
 * Declares the pending work of the mount this renders in. `reason` returns
 * why closing now loses work, or null when nothing is lost. A close a person
 * starts (the tab's x, the card menu, Esc) then asks first. A close from code
 * does not.
 *
 * `reason` and `options.save` are read when a close is asked for, not when it
 * renders, so they can read the latest state through a closure.
 */
export function useCloseGuard(reason: () => string | null, options?: CloseGuardOptions): void {
  const scena = useScena();
  const key = useCurrentMountKey();
  const latest = useRef(reason);
  latest.current = reason;
  const latestSave = useRef(options?.save);
  latestSave.current = options?.save;

  useEffect(() => {
    if (key === null) return;
    const guard = scena.surfaces.guardClose(key, () => {
      const why = latest.current();
      if (why === null) return null;
      const save = latestSave.current;
      return save === undefined ? why : { reason: why, save: () => save() };
    });
    return () => guard.dispose();
  }, [scena, key]);
}
