import { useEffect, useState } from 'react';
import type { ResolvedMount, SurfaceName } from '../../sdk/mount-surface.js';
import { useScena } from '../ScenaProvider.js';

// Two lists of the same mounts, field by field: `listAt` copies each mount, so
// identity says nothing.
function sameMounts(a: ResolvedMount[], b: ResolvedMount[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((m, i) => {
    const n = b[i]!;
    return m.key === n.key && m.surface === n.surface && m.component === n.component && m.props === n.props
      && m.policy === n.policy && m.dataContext === n.dataContext && m.openedAt === n.openedAt;
  });
}

export function useMounts(surface: SurfaceName): ResolvedMount[] {
  const scena = useScena();
  const [mounts, setMounts] = useState<ResolvedMount[]>(() => scena.surfaces.listAt(surface));

  useEffect(() => {
    // A focus changes no list; keeping the same array keeps every surface from
    // re-rendering on each press in a page that focuses its tab.
    const refresh = () => setMounts((cur) => {
      const next = scena.surfaces.listAt(surface);
      return sameMounts(cur, next) ? cur : next;
    });
    refresh();
    const subs = [
      scena.events.on('scena:mount:opened', refresh),
      scena.events.on('scena:mount:closed', refresh),
      scena.events.on('scena:mount:focused', refresh),
    ];
    return () => subs.forEach((s) => s.dispose());
  }, [scena, surface]);

  return mounts;
}
