import {
  type CSSProperties,
  type ComponentType,
  type ReactNode,
  Suspense,
  memo,
  useEffect,
  useState,
} from 'react';
import type {
  LayoutDefinition,
  LayoutProps,
  SurfaceEdge,
  SurfaceLayoutState,
  SurfacePresentation,
  SurfaceRole,
} from '../sdk/layout.js';
import type { SurfaceName, ResolvedMount } from '../sdk/mount-surface.js';
import type { ComponentNode } from '../sdk/component-graph.js';
import { useScena } from './ScenaProvider.js';
import { useSurfaceLayout } from './hooks/useLayout.js';
import { useMounts } from './hooks/useMounts.js';
import { MountWrapper, ViewMount } from './ViewMount.js';
import { useSurfaceResize, type SurfaceResizeSpec } from './useSurfaceResize.js';
import { SurfaceLoading } from './SurfaceLoading.js';
import { dropHere, judgeDrag } from './surface-drop.js';
import { useFocusedWindow } from './window-focus.js';
import { OwnerDocumentProvider } from './OwnerDocument.js';
import { createPortal } from 'react-dom';
import type { DragEvent as ReactDragEvent } from 'react';

// A mount's view, drawn again only when its key, its node or its data context
// changes. A layout re-renders on every layout write, focus and menu of its
// own; without this, each of those re-rendered every view it holds.
const MountView = memo(function MountView({ mountKey, node, dataContext }: {
  mountKey: string;
  node: ComponentNode;
  dataContext: ResolvedMount['dataContext'];
}) {
  return (
    <MountWrapper mountKey={mountKey} dataContext={dataContext}>
      <div className="oo-mount" data-mount-key={mountKey}>
        <ViewMount node={node} />
      </div>
    </MountWrapper>
  );
});

function renderOneMount(mount: ResolvedMount): ReactNode {
  return <MountView mountKey={mount.key} node={mount.component} dataContext={mount.dataContext} />;
}

// The empty view `surfaces.setEmpty` gave this surface, kept current.
function useEmptyNode(surface: SurfaceName): ComponentNode | undefined {
  const scena = useScena();
  const [node, setNode] = useState(() => scena.surfaces.emptyAt(surface));
  useEffect(() => {
    setNode(scena.surfaces.emptyAt(surface));
    const sub = scena.events.on('scena:surface:empty-changed', (payload) => {
      if ((payload as { surface: SurfaceName }).surface === surface) setNode(scena.surfaces.emptyAt(surface));
    });
    return () => sub.dispose();
  }, [scena, surface]);
  return node;
}

// An empty view is no mount, so it has a key of its own for what reads one.
function renderEmptyNode(surface: SurfaceName, node: ComponentNode): ReactNode {
  return (
    <MountWrapper mountKey={`empty:${surface}`}>
      <div className="oo-surface-empty" data-surface={surface}>
        <ViewMount node={node} />
      </div>
    </MountWrapper>
  );
}

function FallbackLayout({ mounts }: { mounts: ResolvedMount[] }) {
  return (
    <>
      {mounts.map((m) => (
        <div key={m.key} style={{ display: 'contents' }}>
          {renderOneMount(m)}
        </div>
      ))}
    </>
  );
}

export interface SurfaceAreaProps {
  surface: SurfaceName;
  layout?: string;
  style?: CSSProperties;
  className?: string;
  // How this surface occupies space. Positioning lives in styles/surface.css,
  // keyed on the emitted `data-presentation`. Defaults to 'docked', which is
  // the pre-existing behavior — the shell keeps full control via `style`.
  presentation?: SurfacePresentation;
  // Resize this surface by its own edge instead of by a ShellSplitter placed
  // beside it. The two are alternatives, not layers: a shell picks one per
  // surface. Omitted, the surface is not resizable by itself and the shell is
  // free to put a splitter next to it as before.
  resize?: SurfaceResizeSpec;
  // Which edge of itself this surface closes on, and what kind of region it is.
  //
  // The shell supplies both, because only the shell knows its arrangement.
  // They are what lets scena's CSS style a surface it has never heard of: a
  // rule keyed on `.oo-surface--sidebar-left` works for nine names, one keyed
  // on `[data-surface-edge='inline-end']` works for anything a shell places.
  //
  // Omitted, nothing is stamped and no role/edge rule matches — which is the
  // right default, since a shell that has not said where a surface sits should
  // not have scena guessing.
  edge?: SurfaceEdge;
  role?: SurfaceRole;
}

export function SurfaceArea({
  surface,
  layout,
  style,
  className,
  presentation = 'docked',
  resize,
  edge,
  role,
}: SurfaceAreaProps) {
  const scena = useScena();
  // This surface's state only: a write to another surface (a tab click in
  // `main`) re-rendered every surface of the page, and each layout in it.
  const ownState = useSurfaceLayout(surface);
  const mounts = useMounts(surface);
  const emptyNode = useEmptyNode(surface);
  const resizeBinding = useSurfaceResize(surface, presentation, resize);
  const surfaceState: SurfaceLayoutState = ownState ?? { visible: true };
  const layoutId = surfaceState.layout ?? layout ?? 'default';

  const [registryTick, setRegistryTick] = useState(0);
  useEffect(() => {
    const sub = scena.events.on('scena:registry:changed', (payload) => {
      if ((payload as { registry: string }).registry === 'layouts') {
        setRegistryTick((t) => t + 1);
      }
    });
    return () => sub.dispose();
  }, [scena]);
  void registryTick;

  const layoutDef: LayoutDefinition | undefined = scena.layouts.get(layoutId);

  const setSurfaceState: LayoutProps['setState'] = (patch) => {
    scena.layout.setSurface(surface, patch);
  };

  // The surface takes a tab dragged from another surface, anywhere on it, at
  // the end: the layout appends a key it does not know. A layout that places
  // the tab where it fell (a strip index, a group's edge) handles the drop
  // first and stops it. A bar, the activity rail and the overlay are not
  // places for a tab.
  const focusedWindow = useFocusedWindow();
  const takesDrops = role !== 'bar' && role !== 'rail' && role !== 'overlay';
  function onDragOver(e: ReactDragEvent<HTMLDivElement>): void {
    if (!takesDrops) return;
    const judged = judgeDrag(scena, e.dataTransfer.types, surface);
    if (judged === 'pass') return;
    if (judged === 'refuse') {
      e.dataTransfer.dropEffect = 'none';
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }
  function onDrop(e: ReactDragEvent<HTMLDivElement>): void {
    if (!takesDrops) return;
    // At the end of the order a strip or a stack draws; a tab-panel tree
    // appends the key to its focused group by itself.
    const landed = dropHere(scena, e.dataTransfer, surface, (key) => {
      const shown = scena.surfaces.listAt(surface).map((m) => m.key).filter((k) => k !== key);
      const known = (surfaceState.split?.order ?? []).filter((k) => shown.includes(k));
      const order = [...known, ...shown.filter((k) => !known.includes(k)), key];
      return { split: { ...surfaceState.split, order } };
    });
    if (landed) e.preventDefault();
  }

  const layoutProps: LayoutProps = {
    surface,
    mounts,
    state: surfaceState,
    presentation,
    setState: setSurfaceState,
    renderMount: renderOneMount,
    renderEmpty: () => (emptyNode === undefined ? null : renderEmptyNode(surface, emptyNode)),
    onActivate: (key) => scena.surfaces.focus(key),
    onClose: (key, opts) => scena.surfaces.requestClose(key, opts),
    onReorder: (fromIndex, toIndex) => {
      const persistedOrder = surfaceState.split?.order ?? [];
      const orderSet = new Set(persistedOrder);
      const orderedKnown = persistedOrder.filter((k) =>
        mounts.some((m) => m.key === k),
      );
      const newKeys = mounts.filter((m) => !orderSet.has(m.key)).map((m) => m.key);
      const next = [...orderedKnown, ...newKeys];
      const [moved] = next.splice(fromIndex, 1);
      if (moved !== undefined) next.splice(toIndex, 0, moved);
      // Spread the existing split so newer fields like `pinned` survive
      // the write; the prior explicit pick dropped anything not listed.
      scena.layout.setSurface(surface, {
        split: {
          ...(surfaceState.split ?? {}),
          order: next,
        },
      });
    },
  };

  const element = (
    <div
      data-surface={surface}
      data-presentation={presentation}
      data-surface-edge={edge}
      data-surface-role={role}
      className={[
        'oo-surface',
        `oo-surface--${surface.replace(':', '-')}`,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={style}
      {...resizeBinding}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {layoutDef ? (
        (() => {
          // Layout components are lazy (see ui/layout/register.ts) — render
          // inside Suspense so the first use of a strategy can load its chunk.
          const Layout = layoutDef.component as ComponentType<LayoutProps>;
          return (
            <Suspense fallback={<SurfaceLoading />}>
              <Layout {...layoutProps} />
            </Suspense>
          );
        })()
      ) : (
        <FallbackLayout mounts={mounts} />
      )}
    </div>
  );
  // The overlay follows focus: while a window of a tab has it, a palette or a
  // dialog opens there, where the person pressed the key, not in the page.
  if (role === 'overlay' && focusedWindow) {
    return createPortal(
      <OwnerDocumentProvider document={focusedWindow.document}>{element}</OwnerDocumentProvider>,
      focusedWindow.document.body,
    );
  }
  return element;
}
