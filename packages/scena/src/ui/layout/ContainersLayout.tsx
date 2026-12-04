import type { ReactNode } from 'react';
import type { LayoutProps } from '../../sdk/layout.js';
import { SurfaceArea } from '../../react/SurfaceArea.js';

// A host of containers, as VS Code's side bar is. A container is a surface of
// its own that holds views as a stack; the host draws the one its `section`
// names, so an activity item shows a container by naming it. The host's own
// mounts are not drawn: a host holds containers, not views.
export function ContainersLayout({ state, renderEmpty }: LayoutProps) {
  const section = state.section;
  if (section === undefined || section === '') return (renderEmpty?.() ?? null) as ReactNode;
  return (
    <div className="oo-layout oo-layout--containers" style={{ height: '100%', width: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <SurfaceArea surface={section} layout="stack" style={{ flex: 1, minHeight: 0, overflow: 'hidden' }} />
    </div>
  );
}
