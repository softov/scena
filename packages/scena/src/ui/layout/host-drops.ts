import { type DragEvent as ReactDragEvent, useState } from 'react';
import type { SurfaceName } from '../../sdk/mount-surface.js';
import { useScena } from '../../react/ScenaProvider.js';
import {
  currentContainerDrag,
  currentRailItemDrag,
  currentViewDrag,
  endArrangeDrag,
} from '../../sdk/view-drag.js';
import { CONTAINER_HOSTS, containerMayGo, hostView, mayGo, openContainer } from './merge.js';

// What a place that hosts containers, the right sidebar or the panel, takes:
// an activity item or a container's title strip moves the container here, as a
// tab of the strip; a view's header becomes a container of its own here.
export function useHostDrops(surface: SurfaceName): {
  over: boolean;
  props: {
    onDragOver: (e: ReactDragEvent<HTMLDivElement>) => void;
    onDragLeave: (e: ReactDragEvent<HTMLDivElement>) => void;
    onDrop: (e: ReactDragEvent<HTMLDivElement>) => void;
  };
} {
  const scena = useScena();
  const [over, setOver] = useState(false);
  const hosts = CONTAINER_HOSTS.includes(surface);

  // The container a drop would bring here, or the view, or nothing.
  function arriving(): { container: SurfaceName } | { view: string } | null {
    if (!hosts) return null;
    const from = currentRailItemDrag()?.section ?? currentContainerDrag()?.surface;
    if (from !== undefined) return containerMayGo(scena, from, surface) ? { container: from } : null;
    const view = currentViewDrag();
    if (view) return mayGo(scena, view.key, surface) ? { view: view.key } : null;
    return null;
  }

  return {
    over,
    props: {
      onDragOver: (e) => {
        if (arriving() === null) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'move';
        if (!over) setOver(true);
      },
      onDragLeave: (e) => {
        const next = e.relatedTarget;
        if (next instanceof Node && e.currentTarget.contains(next)) return;
        setOver(false);
      },
      onDrop: (e) => {
        const what = arriving();
        setOver(false);
        if (what === null) return;
        e.preventDefault();
        e.stopPropagation();
        if ('container' in what) openContainer(scena, what.container, surface);
        else hostView(scena, what.view, surface);
        endArrangeDrag();
      },
    },
  };
}
