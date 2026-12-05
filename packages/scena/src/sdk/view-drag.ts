import type { SurfaceName } from './mount-surface.js';

// The drags that arrange containers, as VS Code's views and activity items
// move. A browser hides `dataTransfer` data until the drop, so the layout that
// starts a drag also records it here, where a layout under the pointer reads it
// during `dragover` to show where it would land. Cleared on `dragend`.

// A view's header: the view and the container it is in.
export const VIEW_DRAG_MIME = 'application/x-scena-view';
// An activity item: its mount key, and the container it opens, if any.
export const RAIL_ITEM_MIME = 'application/x-scena-rail-item';
// A container's title strip, with two or more views: the container.
export const CONTAINER_DRAG_MIME = 'application/x-scena-container';

export interface ViewDragPayload {
  key: string;
  surface: SurfaceName;
}

export interface RailItemDragPayload {
  key: string;
  section?: string;
}

export interface ContainerDragPayload {
  surface: SurfaceName;
}

let view: ViewDragPayload | null = null;
let railItem: RailItemDragPayload | null = null;
let container: ContainerDragPayload | null = null;

export function startViewDrag(to: { setData(format: string, data: string): void }, payload: ViewDragPayload): void {
  to.setData(VIEW_DRAG_MIME, JSON.stringify(payload));
  view = payload;
}

export function startRailItemDrag(to: { setData(format: string, data: string): void }, payload: RailItemDragPayload): void {
  to.setData(RAIL_ITEM_MIME, JSON.stringify(payload));
  railItem = payload;
}

export function startContainerDrag(to: { setData(format: string, data: string): void }, payload: ContainerDragPayload): void {
  to.setData(CONTAINER_DRAG_MIME, JSON.stringify(payload));
  container = payload;
}

export function currentContainerDrag(): ContainerDragPayload | null {
  return container;
}

export function currentViewDrag(): ViewDragPayload | null {
  return view;
}

export function currentRailItemDrag(): RailItemDragPayload | null {
  return railItem;
}

export function endArrangeDrag(): void {
  view = null;
  railItem = null;
  container = null;
}
