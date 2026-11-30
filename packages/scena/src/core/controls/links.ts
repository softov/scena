import type { LinkGate, LinksAPI } from '../../sdk/links.js';
import { disposableFrom } from '../../sdk/disposable.js';

/** The links API: one gate, and `open`, which asks it before `window.open`. */
export function createLinks(): LinksAPI {
  let gate: LinkGate | null = null;
  return {
    setGate(next) {
      gate = next;
      return disposableFrom(() => {
        if (gate === next) gate = null;
      });
    },
    async open(url, target = '_blank') {
      const asked = gate;
      if (asked !== null && !(await asked(url))) return false;
      if (typeof window === 'undefined') return false;
      window.open(url, target, 'noopener,noreferrer');
      return true;
    },
  };
}
