import { createContext, useContext, type ReactNode } from 'react';
import type { Scena } from '../sdk/scena.js';

const ScenaContext = createContext<Scena | null>(null);

export interface ScenaProviderProps {
  scena: Scena;
  children: ReactNode;
}

export function ScenaProvider({ scena, children }: ScenaProviderProps) {
  return <ScenaContext.Provider value={scena}>{children}</ScenaContext.Provider>;
}

/** The Scena instance, or `null` outside a provider, for a component that also draws without one. */
export function useOptionalScena(): Scena | null {
  return useContext(ScenaContext);
}

export function useScena(): Scena {
  const ctx = useContext(ScenaContext);
  if (!ctx) {
    throw new Error('useScena must be used inside <ScenaProvider> or <Scena>');
  }
  return ctx;
}
