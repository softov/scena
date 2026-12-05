import type { Scena } from '../../sdk/scena.js';
import type { PickerAction } from '../../sdk/host.js';
import type { ResolvedMount } from '../../sdk/mount-surface.js';
import { translate } from '../../core/i18n/registry.js';
import { resolveMountTitle } from './MountTitle.js';
import { placeView } from './merge.js';

// The rows a stack's menus share: one tick per pane, and "Hide '<pane>'".
// Each group gets its own key, so the menu draws a divider between the hide
// row, the ticks and the slot's commands. The menus turn group labels off.

export const HIDE_GROUP = 'layout:hide';
export const TICKS_GROUP = 'layout:panes';

// Every pane in display order: the kept order, then the panes opened since.
export function orderedPanes(mounts: ResolvedMount[], order: readonly string[] | undefined): ResolvedMount[] {
  const known = (order ?? [])
    .map((key) => mounts.find((m) => m.key === key))
    .filter((m): m is ResolvedMount => m !== undefined);
  const seen = new Set(order ?? []);
  return [...known, ...mounts.filter((m) => !seen.has(m.key))];
}

// Toggle `key` in a hidden set, as a new set.
export function toggled(hidden: ReadonlySet<string>, key: string): Set<string> {
  const next = new Set(hidden);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
}

// One tick per pane, ticked while it shows. The last pane that shows cannot be
// unticked: a stack with no pane draws no strip, and so no menu to bring one back.
export function paneTicks(
  scena: Scena,
  ordered: ResolvedMount[],
  hidden: ReadonlySet<string>,
  setHidden: (next: Set<string>) => void,
): PickerAction[] {
  const shown = ordered.filter((m) => !hidden.has(m.key)).length;
  return ordered.map((m) => {
    // Per-field merge with the component's registered default.
    const cp = scena.components.get(m.component.component)?.props;
    const visible = !hidden.has(m.key);
    return {
      title: resolveMountTitle(scena, m),
      icon: m.props?.icon ?? cp?.icon,
      color: m.props?.color ?? cp?.color,
      group: TICKS_GROUP,
      active: visible,
      disabled: visible && shown <= 1,
      onSelect: (h) => {
        setHidden(toggled(hidden, m.key));
        h.closeMenu();
      },
    };
  });
}

// "Hide '<pane>'", the first row of a pane header's menu.
export function hidePaneRow(
  scena: Scena,
  mount: ResolvedMount,
  hidden: ReadonlySet<string>,
  setHidden: (next: Set<string>) => void,
  shown: number,
): PickerAction {
  return {
    title: translate('layout/hidePane', { title: resolveMountTitle(scena, mount), fallback: "Hide '{title}'" }),
    group: HIDE_GROUP,
    disabled: shown <= 1,
    onSelect: (h) => {
      const next = new Set(hidden);
      next.add(mount.key);
      setHidden(next);
      h.closeMenu();
    },
  };
}

// "Reset location", while a person has moved the view away from the container
// its code declared; it sends the view back. None for a view at home.
export function resetLocationRow(scena: Scena, mount: ResolvedMount): PickerAction[] {
  const home = scena.surfaces.homeOf(mount.key);
  if (home === undefined || home === mount.surface) return [];
  return [{
    title: translate('layout/resetLocation', 'Reset location'),
    group: HIDE_GROUP,
    onSelect: (h) => {
      placeView(scena, mount.key, home);
      h.closeMenu();
    },
  }];
}
