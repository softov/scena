import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useState,
} from 'react';
import type { LayoutProps } from '../../sdk/layout.js';
import { useScena } from '../../react/ScenaProvider.js';
import { ContextMenu } from '../menu/ContextMenu.js';
import { orderedPanes, paneTicks } from './pane-ticks.js';
import { HeaderAction } from './HeaderAction.js';
import { endArrangeDrag, startContainerDrag, startViewDrag, type ViewDragPayload } from '../../sdk/view-drag.js';
import type { SurfaceName } from '../../sdk/mount-surface.js';
import type { MountAction } from '../../sdk/mount-surface.js';
import type { BindingPath } from '../../sdk/component-graph.js';
import { resolveLabel } from '../../sdk/label.js';
import { translate } from '../../core/i18n/registry.js';
import { NAMED_GLYPH } from '../display/Icon.js';
import { useI18n } from '../../react/hooks/useI18n.js';

interface LayoutHeaderProps extends Pick<LayoutProps, 'mounts' | 'state' | 'setState'> {
  title: string;
  icon?: ReactNode;
  color?: string;
  // The buttons of a lone view, whose header the strip takes the place of.
  actions?: MountAction[];
  // A lone view, which a drag of the strip moves, as its header would.
  dragView?: ViewDragPayload | undefined;
  // With two or more views, the container a drag of the strip moves.
  dragContainer?: SurfaceName | undefined;
  // onClose: () => void;
  // onReorder: (fromIndex: number, toIndex: number) => void;
}

export function StackHeader({
  // surface,
  mounts,
  state,
  setState,
  title,
  icon,
  color,
  actions = [],
  dragView,
  dragContainer,
  // renderMount,
  // onClose,
  // onReorder,
}: LayoutHeaderProps) {
  const { t } = useI18n();

  const scena = useScena();
  // Every pane, hidden ones too, so a hidden pane stays togglable.
  const allOrdered = orderedPanes(mounts, state.split?.order);
  const hidden = new Set(state.stack?.hidden ?? []);
  // Container [...] menu position. When non-null the overflow menu is open.
  const [overflowMenu, setOverflowMenu] = useState<{ x: number; y: number } | null>(null);

  function setHidden(next: Set<string>): void {
    setState({ stack: { ...state.stack, hidden: [...next] } });
  }

  function openOverflowMenu(e: ReactMouseEvent<HTMLButtonElement>): void {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setOverflowMenu({ x: rect.right, y: rect.bottom + 2 });
  }

  return (
    <>

      <div
        className="oo-stack-container-header"
        data-color={color}
        draggable={dragView !== undefined || dragContainer !== undefined}
        onDragStart={(e) => {
          if (dragView !== undefined) startViewDrag(e.dataTransfer, dragView);
          else if (dragContainer !== undefined) startContainerDrag(e.dataTransfer, { surface: dragContainer });
          else return;
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={endArrangeDrag}
        style={{
          flex: '0 0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 'var(--oo-spacing-xs) var(--oo-spacing-sm)',
          background: 'var(--oo-color-surface)',
          borderBottom: '1px solid var(--oo-color-border)',
          fontSize: 'var(--oo-font-size-xs)',
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          color: 'var(--oo-color-muted)',
          userSelect: 'none',
          minWidth: 0,
          minHeight: 32,
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {icon ? (
            <span className="oo-stack-container-header__icon" aria-hidden>{icon}</span>
          ) : null}
          <span className="oo-stack-container-header__title">{title}</span>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
        {actions.map((a) => (
          <HeaderAction
            key={a.command}
            action={a}
            text={resolveLabel(a.label, { get: (p) => scena.store.get(p as BindingPath), translate })}
            run={(command) => void scena.commands.execute(command)}
          />
        ))}
        <button
          type="button"
          className="oo-stack-container-header__overflow"
          title={t('layout/togglePanes', 'Toggle panes')}
          aria-label={t('layout/togglePanes', 'Toggle panes')}
          onClick={openOverflowMenu}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--oo-color-muted)',
            cursor: 'pointer',
            font: 'inherit',
            padding: '0 4px',
          }}
        >{NAMED_GLYPH.moreHoriz}</button>
        </span>
      </div>
      {overflowMenu ? (
        <ContextMenu
          x={overflowMenu.x}
          y={overflowMenu.y}
          onClose={() => setOverflowMenu(null)}
          spec={{
            footerHints: true,
            groupLabels: false,
            items: paneTicks(scena, allOrdered, hidden, setHidden),
          }}
        />
      ) : null}
    </>
  );
}
