// What opened a popup, so the popup can tell a press or a focus that belongs
// to the opening interaction from one that means "dismiss".
//
// A popup mounts inside the handler of the control that owns it. By the time
// it renders, that interaction is the last thing that happened, so its target
// names the control. Two facts come from it:
//
// - The control, when a click opened the popup. A press on it is the toggle
//   its own click performs, and must not close the popup, or that click would
//   open it again at once. Only a control that declares a popup counts,
//   through `aria-haspopup` or `aria-expanded`: an ordinary button clicked
//   earlier must not become the opener of a popup opened later.
// - The target, for any kind of interaction. The browser may move the focus to
//   the element that was clicked just after the handler that opened the popup,
//   and that focus must not close it. A right click has no control to toggle,
//   so every press outside it closes it.
//
// The listeners are per document, because a surface can draw in a second
// window. The page's own document is watched as this module loads, so a popup's
// opening click is seen before the popup mounts.

type Kind = 'click' | 'other';

interface Interaction {
  kind: Kind;
  // The interaction's target.
  target: Element | null;
  // The control that declares a popup around the target, if there is one.
  control: Element | null;
}

export interface Opening {
  // The control whose click opened the popup, if one did.
  control: Element | null;
  // The element the opening interaction landed on.
  target: Element | null;
}

const interactions = new WeakMap<Document, Interaction>();
const watched = new WeakSet<Document>();

// A control that opens a popup says so. `aria-expanded` is on the control
// itself, not on an ancestor: a row inside a menu button is not the toggle.
const TOGGLE = '[aria-haspopup], [aria-expanded]';

function remember(doc: Document, kind: Kind, target: EventTarget | null): void {
  const element = target instanceof Element ? target : null;
  interactions.set(doc, {
    kind,
    target: element,
    control: element === null ? null : element.closest(TOGGLE),
  });
}

export function watchActivations(doc: Document): void {
  if (watched.has(doc)) return;
  watched.add(doc);
  doc.addEventListener('click', (event) => remember(doc, 'click', event.target), true);
  doc.addEventListener('pointerdown', (event) => remember(doc, 'other', event.target), true);
  doc.addEventListener('contextmenu', (event) => remember(doc, 'other', event.target), true);
  doc.addEventListener('keydown', (event) => remember(doc, 'other', event.target), true);
}

// What opened the popup that is mounting now. The caller checks that each
// element is still in the document: one left over from an earlier render
// opened nothing.
export function openingFor(doc: Document): Opening {
  const last = interactions.get(doc);
  if (last === undefined) {
    // A document watched only now, such as a second window's: its opening
    // click came before the watch, so the focused control is the best hint.
    const active = doc.activeElement;
    const element = active instanceof Element ? active : null;
    return { control: element === null ? null : element.closest(TOGGLE), target: element };
  }
  return {
    control: last.kind === 'click' ? last.control : null,
    target: last.target,
  };
}

if (typeof document !== 'undefined') watchActivations(document);
