import { type MouseEvent as ReactMouseEvent, type ReactNode, useState } from 'react';
import type { LayoutProps } from '../../sdk/layout.js';
import type { ResolvedMount } from '../../sdk/mount-surface.js';
import type { PickerAction } from '../../sdk/host.js';
import type { BindingPath } from '../../sdk/component-graph.js';
import type { Label } from '../../sdk/label.js';
import { resolveLabel } from '../../sdk/label.js';
import { translate } from '../../core/i18n/registry.js';
import { useScena } from '../../react/ScenaProvider.js';
import { ContextMenu } from '../menu/ContextMenu.js';
import { toggled } from './pane-ticks.js';

// Icon rail with two groups (top + bottom). The second group sticks to the far
// end via an auto margin; mount order within each group is preserved.
//
// Axis follows the hosting surface's presentation: a docked activitybar is a
// vertical rail, and the same surface presented as a `bar` (pinned to the
// bottom edge when the viewport is narrow) lays out horizontally. Both the
// flex direction AND which margin does the pushing have to flip together —
// margin-top: auto does nothing in a row.
//
// Mounts declare placement via a literal-string `pos` prop on the root node
// (`pos: 'bottom'`). Anything else (including undefined) counts as top.
//
// A right-click anywhere on the rail opens its menu: a tick per item, then the
// `rail:context` slot. An unticked item goes in `state.rail.hidden` and leaves
// the rail. A root node with a literal `hideable: false` gets no tick.

function isLiteralString(v: unknown): v is string {
  return typeof v === 'string';
}

function posOf(mount: ResolvedMount): 'top' | 'bottom' {
  const pos = mount.component.pos;
  if (isLiteralString(pos) && pos === 'bottom') return 'bottom';
  return 'top';
}

function hideableOf(mount: ResolvedMount): boolean {
  return mount.component.hideable !== false;
}

const TICKS_GROUP = 'layout:rail';

export function RailLayout({ surface, mounts, state, setState, renderMount, presentation }: LayoutProps) {
  const scena = useScena();
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const hidden = new Set(state.rail?.hidden ?? []);

  // Every item, hidden ones too, so the menu can tick a hidden one back.
  const allTop: ResolvedMount[] = [];
  const allBottom: ResolvedMount[] = [];
  for (const m of mounts) {
    (posOf(m) === 'bottom' ? allBottom : allTop).push(m);
  }
  const shows = (m: ResolvedMount): boolean => !hideableOf(m) || !hidden.has(m.key);
  const top = allTop.filter(shows);
  const bottom = allBottom.filter(shows);

  function onContextMenu(e: ReactMouseEvent<HTMLDivElement>): void {
    e.preventDefault();
    e.stopPropagation();
    setMenu({ x: e.clientX, y: e.clientY });
  }

  function ticks(): PickerAction[] {
    const ctx = { get: (path: string) => scena.store.get(path as BindingPath), translate };
    return [...allTop, ...allBottom].filter(hideableOf).map((m) => {
      const label = resolveLabel(m.component.label as Label | undefined, ctx);
      return {
        title: label === '' ? m.key : label,
        icon: isLiteralString(m.component.icon) ? m.component.icon : undefined,
        group: TICKS_GROUP,
        active: !hidden.has(m.key),
        onSelect: (h) => {
          setState({ rail: { ...state.rail, hidden: [...toggled(hidden, m.key)] } });
          h.closeMenu();
        },
      };
    });
  }

  const horizontal = presentation === 'bar';
  const direction = horizontal ? 'row' : 'column';
  const pushEnd = horizontal ? { marginLeft: 'auto' } : { marginTop: 'auto' };

  return (
    <div
      className="oo-layout oo-layout--rail"
      data-orientation={horizontal ? 'horizontal' : 'vertical'}
      onContextMenu={onContextMenu}
      style={{
        display: 'flex',
        flexDirection: direction,
        height: horizontal ? undefined : '100%',
        width: horizontal ? '100%' : undefined,
        alignItems: horizontal ? 'center' : undefined,
      }}
    >
      <div
        className="oo-rail__top"
        style={{ display: 'flex', flexDirection: direction }}
      >
        {top.map((m) => (
          <div key={m.key} style={{ display: 'contents' }}>
            {renderMount(m) as ReactNode}
          </div>
        ))}
      </div>
      <div
        className="oo-rail__bottom"
        style={{ display: 'flex', flexDirection: direction, ...pushEnd }}
      >
        {bottom.map((m) => (
          <div key={m.key} style={{ display: 'contents' }}>
            {renderMount(m) as ReactNode}
          </div>
        ))}
      </div>
      {menu ? (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          spec={{ query: { slot: 'rail:context' }, extraItems: ticks(), groupLabels: false, footerHints: true }}
          context={{ '$/surface/name': surface }}
        />
      ) : null}
    </div>
  );
}
