import { createContext } from 'react';

// Set by a host of containers whose bar sits at its top or bottom: the
// activity bar it draws there lays its items out as a tab strip, as the right
// sidebar's tabs, rather than as a rail of icons.
export const RailAsTabs = createContext<{ position: 'top' | 'bottom' } | null>(null);
