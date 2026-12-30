export { Scena } from './Scena.js';
export { ScenaProvider, useOptionalScena, useScena } from './ScenaProvider.js';
// The ring a surface shows while its component loads.
export { SurfaceLoading } from './SurfaceLoading.js';
export { DefaultShell } from './DefaultShell.js';
// The question a guarded close asks. DefaultShell renders one; a shell of its own renders it once too.
export { CloseConfirm } from './CloseConfirm.js';
export { ViewMount, MountWrapper } from './ViewMount.js';
export { ShellSplitter } from './ShellSplitter.js';
export { SurfaceArea } from './SurfaceArea.js';
export type { SurfaceAreaProps } from './SurfaceArea.js';
// The two resize models. `ShellSplitter` is an element the shell places between
// surfaces; `useSurfaceResize` (reached through SurfaceArea's `resize` prop, or
// directly for a custom surface component) puts the grip on the surface's own
// edge. A shell picks one per surface.
export { useSurfaceResize } from './useSurfaceResize.js';
export type { SurfaceResizeSpec, SurfaceResizeBinding } from './useSurfaceResize.js';
export {
  MountContext,
  DataContextContext,
  WriteContext,
  useCurrentMountKey,
  useDataContext,
  useWriteBack,
} from './mount-context.js';

export { useStore, useStoreSetter } from './hooks/useStore.js';
export { useI18n } from './hooks/useI18n.js';
export type { UseI18nResult } from './hooks/useI18n.js';
export { useLabel } from './hooks/useLabel.js';
export { OwnerDocumentProvider, useOwnerDocument } from './OwnerDocument.js';
export { SurfaceWindows, closeWindowSurface, listSurfaceWindows } from './SurfaceWindows.js';
export { FOCUSED_WINDOW_PATH, useFocusedWindow } from './window-focus.js';
export type { SurfaceWindowsProps } from './SurfaceWindows.js';
export { BlockedWindows } from './BlockedWindows.js';
export type { BlockedWindowsProps } from './BlockedWindows.js';
export { mirrorStyles } from './window-styles.js';
export { startOpenDrag, endOpenDrag, useDropArea, describeDrop } from './surface-drop.js';
export type { DropArea, DropAreaOptions } from './surface-drop.js';
export type { OwnerDocument } from './OwnerDocument.js';
export { Translate, Translate as T } from './Translate.js';
export type { TranslateProps } from './Translate.js';
export { useCommand } from './hooks/useCommand.js';
export { useLayout, useLayoutSelector, useSurfaceLayout } from './hooks/useLayout.js';
export { useMounts } from './hooks/useMounts.js';
// A mount declares its pending work, so a close a person starts asks first.
export { useCloseGuard, type CloseGuardOptions } from './hooks/useCloseGuard.js';
export { useSidewaysWheel } from './hooks/useSidewaysWheel.js';
export { useSurfacePresentation } from './hooks/useSurfacePresentation.js';
