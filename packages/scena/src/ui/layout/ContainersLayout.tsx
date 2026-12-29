import type { ReactNode } from 'react';
import type { LayoutProps } from '../../sdk/layout.js';
import { SurfaceArea } from '../../react/SurfaceArea.js';
import { useLayoutSelector } from '../../react/hooks/useLayout.js';
import { RailAsTabs } from './rail-tabs.js';

// A host of containers, as VS Code's side bar is. A container is a surface of
// its own that holds views as a stack; the host draws the one its `section`
// names, so an activity item shows a container by naming it. The host's own
// mounts are not drawn: a host holds containers, not views.
//
// With `strip.position` at `top` or `bottom`, the host draws the activity
// bar's items there, as a strip, as VS Code's Activity Bar Position does; the
// shell then draws no rail beside it. A hidden activity bar stays hidden.
const IN_FLOW = { position: 'static', height: 'auto', zIndex: 'auto', width: '100%' } as const;

export function ContainersLayout({ state, renderEmpty }: LayoutProps) {
  const activitybarHidden = useLayoutSelector((layout) => layout.surfaces.activitybar?.visible === false);
  const section = state.section;
  const position = state.strip?.position ?? 'vertical';
  const railShown = position !== 'vertical' && !activitybarHidden;
  const bar = railShown ? (
    <div className="oo-containers__bar" data-position={position} style={{ flex: '0 0 auto' }}>
      {/* Horizontal, as the narrow screen's bar draws it, but in the sidebar's flow, not pinned to the window's bottom edge. */}
      <RailAsTabs.Provider value={{ position: position === 'bottom' ? 'bottom' : 'top' }}>
        <SurfaceArea surface="activitybar" layout="rail" role="rail" presentation="bar" style={IN_FLOW} />
      </RailAsTabs.Provider>
    </div>
  ) : null;
  const body = section === undefined || section === ''
    ? ((renderEmpty?.() ?? null) as ReactNode)
    : <SurfaceArea surface={section} layout="stack" style={{ flex: 1, minHeight: 0, overflow: 'hidden' }} />;
  if (bar === null && (section === undefined || section === '')) return body;
  return (
    <div
      className="oo-layout oo-layout--containers"
      style={{ height: '100%', width: '100%', display: 'flex', flexDirection: position === 'bottom' ? 'column-reverse' : 'column', minHeight: 0 }}
    >
      {bar}
      {body}
    </div>
  );
}
