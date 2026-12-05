import { type HTMLAttributes, type MouseEvent as ReactMouseEvent, type ReactNode, type Ref, useEffect, useRef } from 'react';
import { NAMED_GLYPH } from '../display/Icon.js';
import { translate } from '../../core/i18n/registry.js';

// One bar for both sidebars, as VS Code's activity bar and a side bar's
// title strip are one thing drawn two ways. Vertical, it is a column of icons
// at the activity bar's size, with no labels; a closable entry's close floats
// on its inner side on hover. At the top or the bottom it is a tab strip. Its
// entries sit in two groups, main at the start and secondary at the end, and
// it ends with a [...] button. What an entry does is its layout's: the bar
// only draws, and passes on the layout's handlers.

export type BarOrientation = 'vertical' | 'top' | 'bottom';

export interface BarEntry {
  key: string;
  active: boolean;
  label: string;
  // The label as drawn, kept current, such as a session's title; `label` by default.
  labelNode?: ReactNode;
  // The icon, and its badges: an activity item, or a tab's icon.
  content: ReactNode;
  secondary?: boolean;
  onClick?: (e: ReactMouseEvent<HTMLDivElement>) => void;
  onClose?: () => void;
  // Drag hooks, data attributes and style of the layout's own.
  props?: HTMLAttributes<HTMLDivElement> & Record<`data-${string}`, unknown>;
}

export interface BarProps {
  entries: BarEntry[];
  orientation: BarOrientation;
  // Which sidebar's bar: the close floats toward the content, on the inner side.
  side: 'left' | 'right';
  labels: boolean;
  className?: string;
  // The root's handlers: the menu, and drops of the layout's own.
  rootProps?: HTMLAttributes<HTMLDivElement> & Record<`data-${string}`, unknown>;
  // Buttons before the [...] one, such as a strip's own commands.
  extras?: ReactNode;
  onMore?: (e: ReactMouseEvent<HTMLButtonElement>) => void;
  // A menu the layout opened, drawn inside the bar.
  menu?: ReactNode;
  scrollRef?: Ref<HTMLDivElement>;
}

export function Bar({ entries, orientation, side, labels, className, rootProps, extras, onMore, menu, scrollRef }: BarProps) {
  const vertical = orientation === 'vertical';
  const ownScroll = useRef<HTMLDivElement>(null);
  const scroll = (scrollRef as { current: HTMLDivElement | null } | null | undefined) ?? ownScroll;

  // A strip scrolls sideways with the wheel, as a tab strip does. A native
  // listener, so it can stop the page from scrolling instead.
  useEffect(() => {
    const el = scroll.current;
    if (!el || vertical) return undefined;
    const onWheel = (e: WheelEvent): void => {
      if (e.deltaY === 0) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [scroll, vertical]);

  // The active entry scrolls into view when it changes; the bar alone scrolls.
  const activeKey = entries.find((entry) => entry.active)?.key;
  useEffect(() => {
    const el = scroll.current;
    const at = el?.querySelector<HTMLElement>('.oo-bar__entry[data-active="true"]');
    if (!el || !at) return;
    const box = el.getBoundingClientRect();
    const entry = at.getBoundingClientRect();
    if (vertical) {
      if (entry.top < box.top) el.scrollTop -= box.top - entry.top;
      else if (entry.bottom > box.bottom) el.scrollTop += entry.bottom - box.bottom;
    } else if (entry.left < box.left) el.scrollLeft -= box.left - entry.left;
    else if (entry.right > box.right) el.scrollLeft += entry.right - box.right;
  }, [scroll, activeKey, vertical]);

  const draw = (entry: BarEntry): ReactNode => (
    <div
      key={entry.key}
      className="oo-bar__entry"
      data-active={entry.active ? 'true' : 'false'}
      title={entry.label}
      onClick={entry.onClick}
      {...entry.props}
    >
      <span className="oo-bar__icon">{entry.content}</span>
      <span className="oo-bar__label">{entry.labelNode ?? entry.label}</span>
      {entry.onClose ? (
        <span
          role="button"
          className="oo-bar__close"
          title={translate('common/close', 'Close')}
          aria-label={translate('common/close', 'Close')}
          onClick={(e) => {
            e.stopPropagation();
            entry.onClose?.();
          }}
        >
          {NAMED_GLYPH.closePanel}
        </span>
      ) : null}
    </div>
  );

  return (
    <div
      className={['oo-bar', className].filter(Boolean).join(' ')}
      data-orientation={orientation}
      data-side={side}
      data-labels={labels && !vertical ? undefined : 'false'}
      {...rootProps}
    >
      <div className="oo-bar__scroll" ref={scroll}>
        <div className="oo-bar__group">{entries.filter((entry) => !entry.secondary).map(draw)}</div>
        <div className="oo-bar__group oo-bar__group--secondary">{entries.filter((entry) => entry.secondary).map(draw)}</div>
      </div>
      {extras}
      {onMore ? (
        <button
          type="button"
          className="oo-bar__more"
          title={translate('layout/groupActions', 'Group actions')}
          aria-label={translate('layout/groupActions', 'Group actions')}
          onClick={onMore}
        >{NAMED_GLYPH.moreHoriz}</button>
      ) : null}
      {menu}
    </div>
  );
}
