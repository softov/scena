import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useOwnerDocument } from '../../react/OwnerDocument.js';
import { openingFor, watchActivations, type Opening } from './activation.js';

export interface PopupProps {
  // Anchor position (typically a mouse event's clientX / clientY). The
  // popup is clamped to the viewport after mount so it never overflows.
  x: number;
  y: number;
  // Called when the user clicks outside or presses Escape. The parent owns
  // the open/closed state and is responsible for unmounting on close.
  onClose?: () => void;
  closeOnOutsideClick?: boolean;
  closeOnEscape?: boolean;
  // Extra class names appended to `oo-popup` for styling overrides.
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

// Reusable popup positioned at fixed (x, y). Handles outside dismissal (a
// press, a focus or typing outside it, and the window losing focus), Escape,
// and viewport-edge clamping. Used by the MenuPopup wrapper in CustomShell and
// available to any layout / app that wants an anchored floating panel.
//
// It draws into the `body` of its owner document (useOwnerDocument), wherever the caller renders it: inside a
// parent that makes its own stacking context (a sticky header with a
// z-index, a transform, a filter), its z-index would count only inside that
// parent, and what comes after the parent would draw over it. React context
// and events still flow from where the caller renders it.
//
// No graph-component registration. Popup is React-only for now — agent
// surfaces that want a graph-driven popup can wrap this in a built-in graph
// component later.
export function Popup({
  x,
  y,
  onClose,
  closeOnOutsideClick = true,
  closeOnEscape = true,
  className,
  style,
  children,
}: PopupProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { document: doc, window: win } = useOwnerDocument();
  const [pos, setPos] = useState({ left: x, top: y });
  // What opened this popup, if an interaction did. A press on the control is
  // the toggle its own click performs, and must not close the popup here, or
  // that click would open it again at once. A focus on the element the opening
  // interaction landed on is that interaction's own focus, not a dismissal.
  const opening = useRef<Opening | undefined>(undefined);
  if (opening.current === undefined) {
    watchActivations(doc);
    const found = openingFor(doc);
    opening.current = {
      control: found.control !== null && found.control.isConnected ? found.control : null,
      target: found.target !== null && found.target.isConnected ? found.target : null,
    };
  }
  // The parent owns the open state and hands in a new `onClose` on each render.
  // Reading it through a ref keeps the listeners below attached once, so no
  // render can leave a press or a key unheard.
  const onCloseNow = useRef(onClose);
  onCloseNow.current = onClose;
  const close = (): void => onCloseNow.current?.();

  // Clamp to the viewport, and again whenever the popup or the window changes
  // size: a menu whose rows load after mount grows past the edge otherwise.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const margin = 4;
    const clamp = () => {
      const rect = el.getBoundingClientRect();
      const maxX = Math.max(margin, win.innerWidth - rect.width - margin);
      const maxY = Math.max(margin, win.innerHeight - rect.height - margin);
      const left = Math.max(margin, Math.min(x, maxX));
      const top = Math.max(margin, Math.min(y, maxY));
      setPos((cur) => (cur.left === left && cur.top === top ? cur : { left, top }));
    };
    clamp();
    win.addEventListener('resize', clamp);
    // The owner window's own observer: each window runs its own rendering loop.
    const Observer = win.ResizeObserver ?? (typeof ResizeObserver === 'undefined' ? undefined : ResizeObserver);
    const observer = Observer === undefined ? null : new Observer(clamp);
    observer?.observe(el);
    return () => {
      win.removeEventListener('resize', clamp);
      observer?.disconnect();
    };
  }, [x, y, win]);

  // Outside dismissal, in the capture phase on the document: a press or a
  // focus that lands outside closes, even when something between the target
  // and the document stops the event from bubbling. An element that calls
  // `preventDefault` on its own pointerdown suppresses the mousedown that used
  // to be listened for, and a Tab press moves the focus with no mouse event at
  // all, which is why the old bubbling mousedown listener missed both.
  useEffect(() => {
    if (!closeOnOutsideClick || onClose === undefined) return;
    function onPointerDown(e: PointerEvent) {
      const el = ref.current;
      if (el === null) return;
      const target = e.target as Node | null;
      if (target === null || el.contains(target)) return;
      // The primary press on the opener is its own toggle.
      const owner = opening.current?.control;
      if (e.button === 0 && owner != null && owner.contains(target)) return;
      close();
    }
    function onFocusIn(e: FocusEvent) {
      const el = ref.current;
      if (el === null) return;
      const target = e.target as Node | null;
      if (target === null || el.contains(target)) return;
      // A click focuses the control before its click toggles the popup, and a
      // right click can focus its target just after the menu opened.
      const opened = opening.current;
      if (opened?.control?.contains(target) === true) return;
      if (opened?.target?.contains(target) === true) return;
      close();
    }
    function onBlur() {
      close();
    }
    doc.addEventListener('pointerdown', onPointerDown, true);
    doc.addEventListener('focusin', onFocusIn, true);
    win.addEventListener('blur', onBlur);
    return () => {
      doc.removeEventListener('pointerdown', onPointerDown, true);
      doc.removeEventListener('focusin', onFocusIn, true);
      win.removeEventListener('blur', onBlur);
    };
    // `close` reads the latest `onClose` through a ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closeOnOutsideClick, doc, win]);

  // Escape, and typing outside, in the capture phase for the same reason.
  // Typing closes a popup that was left open while the focus was already
  // elsewhere: no focus change follows it, so `focusin` cannot see it.
  useEffect(() => {
    if ((!closeOnEscape && !closeOnOutsideClick) || onClose === undefined) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (!closeOnEscape) return;
        // Used: a layout that closes on Esc leaves it to the menu.
        e.preventDefault();
        close();
        return;
      }
      if (!closeOnOutsideClick || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = ref.current;
      const target = e.target as Node | null;
      if (el !== null && target !== null && el.contains(target)) return;
      const typing = e.key.length === 1 || e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Enter';
      if (typing) close();
    }
    doc.addEventListener('keydown', onKeyDown, true);
    return () => doc.removeEventListener('keydown', onKeyDown, true);
    // `close` reads the latest `onClose` through a ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closeOnEscape, closeOnOutsideClick, doc]);

  return createPortal(
    <div
      ref={ref}
      className={['oo-popup', className].filter(Boolean).join(' ')}
      style={{
        position: 'fixed',
        left: pos.left,
        top: pos.top,
        zIndex: 9999,
        maxHeight: 'calc(100vh - 8px)',
        overflowY: 'auto',
        ...style,
      }}
      // Keep a press in the popup out of a surrounding document listener,
      // such as a dropdown's own outside-click close. The popup's own
      // dismissal listens in the capture phase and checks containment.
      onMouseDown={(e) => e.stopPropagation()}
      // A portal still bubbles React events to the tree that rendered it, so a
      // right click in a menu reached the right-click handler of the panel that
      // opened it, and opened that panel's menu over this one. Keep it here.
      // A text field keeps the browser's own menu (paste, spelling); anywhere
      // else the browser's menu would only cover the popup.
      onContextMenu={(e) => {
        e.stopPropagation();
        const target = e.target as HTMLElement;
        if (target.closest('input, textarea, [contenteditable="true"]') === null) e.preventDefault();
      }}
    >
      {children}
    </div>,
    doc.body,
  );
}
