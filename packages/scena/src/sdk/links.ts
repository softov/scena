import type { Disposable } from './disposable.js';

/**
 * What an app runs before scena opens a link outside the page: it may show
 * something first, such as a question, and says whether the link opens.
 */
export type LinkGate = (url: string) => boolean | Promise<boolean>;

/** The links scena opens outside the page: a Markdown link, a `Link` and the `openUrl` command. */
export interface LinksAPI {
  /** Sets the app's one gate; a second replaces the first. Its dispose removes it only while it is the gate. */
  setGate(gate: LinkGate): Disposable;
  /** Opens `url` in `target`, a new tab by default, once the gate says yes; with no gate, at once. Says whether it opened. */
  open(url: string, target?: string): Promise<boolean>;
}
