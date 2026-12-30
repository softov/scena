import type { Disposable } from '../../sdk/disposable.js';
import type { ComponentNode } from '../../sdk/component-graph.js';
import { isDataBinding } from '../../sdk/component-graph.js';
import type { EventBus } from '../../sdk/events.js';
import type {
  CloseAction,
  CloseAsk,
  CloseGuardAnswer,
  MountDeclaration,
  MountDisplay,
  MountHandle,
  MountPolicy,
  MountSurfaceRegistry,
  MountTarget,
  OpenResourceArgs,
  ResolvedMount,
  SurfaceName,
} from '../../sdk/mount-surface.js';
import type { ComponentRegistry } from '../../sdk/component-registry.js';
import type { WhenEngine } from '../../sdk/when.js';
import type { BindingResolver } from '../../sdk/binding-resolver.js';
import type { ReactiveStore } from '../../sdk/reactive-store.js';
import { combineDisposables, disposableFrom } from '../../sdk/disposable.js';
import { clearMountLocal } from '../store/reactive-store.js';

interface Deps {
  events: EventBus;
  when: WhenEngine;
  bindings: BindingResolver;
  store: ReactiveStore;
  components: ComponentRegistry;
}

interface InternalMount extends ResolvedMount {
  decl?: MountDeclaration;
  targetSub?: Disposable;
}

const MISSING_NODE: ComponentNode = {
  component: 'MissingComponent',
  reason: 'unbound',
};

// The registry with what only `createScena` calls: it joins `placed` to the layout.
export interface MountSurfaceInternals {
  // The layout's `placed`, each time the layout loads or changes.
  setPlaced(placed: Record<string, SurfaceName> | undefined): void;
  // Called by `place` for a declared mount: its new surface, or undefined when home.
  onPlace(listener: (key: string, surface: SurfaceName | undefined) => void): void;
}

export function createMountSurfaceRegistry(deps: Deps): MountSurfaceRegistry & MountSurfaceInternals {
  const { events, when, store, components } = deps;
  const mountsByKey = new Map<string, InternalMount>();
  // Where a person placed a declared mount, from the layout. Only a change of
  // an entry moves a mount, so a tab dragged with `move` stays where it went.
  let placed: Record<string, SurfaceName> = {};
  let placeListener: ((key: string, surface: SurfaceName | undefined) => void) | null = null;
  const visibleByKey = new Set<string>();
  // Per mount, what closing it now would lose. Cleared when it closes.
  const guardsByKey = new Map<string, Set<() => string | CloseGuardAnswer | null>>();
  // Closes that wait for an answer, asked one at a time: "Close others" over
  // two edited tabs asks twice.
  const asking: (CloseAsk & { opts?: { reason?: string }; run?: CloseAction['run'][] })[] = [];
  // Whether an action of the head of `asking` runs: nothing is asked meanwhile.
  let running = false;
  // Each surface's empty view, newest last: disposing one restores the one before.
  const emptyBySurface = new Map<SurfaceName, ComponentNode[]>();

  function resolveTarget(t: MountTarget): ComponentNode {
    if (isDataBinding(t)) {
      const value = store.get(t.path);
      if (!value || typeof value !== 'object' || !('component' in (value as object))) {
        return MISSING_NODE;
      }
      return value as ComponentNode;
    }
    return t;
  }

  function attachTargetSub(internal: InternalMount, target: MountTarget): void {
    if (!isDataBinding(target)) return;
    internal.targetSub?.dispose();
    internal.targetSub = store.subscribe(target.path, () => {
      internal.component = resolveTarget(target);
      if (visibleByKey.has(internal.key)) {
        events.emit('scena:mount:opened', {
          key: internal.key,
          surface: internal.surface,
          component: internal.component,
        });
      }
    });
  }

  function setVisible(key: string, mount: InternalMount, next: boolean): void {
    const was = visibleByKey.has(key);
    if (next === was) return;
    if (next) {
      visibleByKey.add(key);
      events.emit('scena:mount:opened', {
        key,
        surface: mount.surface,
        component: mount.component,
      });
    } else {
      visibleByKey.delete(key);
      events.emit('scena:mount:closed', { key });
    }
  }

  function mount(decl: MountDeclaration): Disposable {
    const internal: InternalMount = {
      key: decl.key,
      surface: placed[decl.key] ?? decl.surface,
      component: resolveTarget(decl.resource),
      props: decl.props,
      policy: decl.policy ?? {},
      dataContext: decl.dataContext,
      openedAt: Date.now(),
      decl,
    };
    mountsByKey.set(decl.key, internal);
    attachTargetSub(internal, decl.resource);

    let whenSub: Disposable | undefined;
    if (decl.when !== undefined) {
      whenSub = when.watch(decl.when, (visible) => setVisible(decl.key, internal, visible));
    } else {
      setVisible(decl.key, internal, true);
    }

    return combineDisposables(
      whenSub,
      disposableFrom(() => {
        if (mountsByKey.get(decl.key) === internal) {
          internal.targetSub?.dispose();
          if (visibleByKey.has(decl.key)) setVisible(decl.key, internal, false);
          mountsByKey.delete(decl.key);
          guardsByKey.delete(decl.key);
          dropAsk(decl.key);
          clearMountLocal(store, decl.key);
        }
      }),
    );
  }

  function open(opts: {
    surface: SurfaceName;
    key: string;
    resource: MountTarget;
    props?: MountDisplay;
    policy?: MountPolicy;
    dataContext?: `$/${string}`;
  }): MountHandle {
    const existing = mountsByKey.get(opts.key);
    if (existing) {
      // Already open: focus it where it is. `surface` is where a FIRST open
      // goes; a tab a person dragged elsewhere stays there, and an app that
      // wants it elsewhere calls `move`. Once closed, the next open is a first
      // open again, and goes to `surface`.
      existing.policy = opts.policy ?? existing.policy;
      existing.dataContext = opts.dataContext ?? existing.dataContext;
      // Re-opening an existing mount with a fresh display overrides;
      // otherwise we keep what was there so silent re-opens (e.g. focus)
      // don't drop the title.
      if (opts.props) existing.props = opts.props;
      existing.targetSub?.dispose();
      existing.component = resolveTarget(opts.resource);
      attachTargetSub(existing, opts.resource);
      if (!visibleByKey.has(opts.key)) setVisible(opts.key, existing, true);
      focus(opts.key);
    } else {
      const internal: InternalMount = {
        key: opts.key,
        surface: opts.surface,
        component: resolveTarget(opts.resource),
        props: opts.props,
        policy: opts.policy ?? {},
        dataContext: opts.dataContext,
        openedAt: Date.now(),
      };
      mountsByKey.set(opts.key, internal);
      attachTargetSub(internal, opts.resource);
      setVisible(opts.key, internal, true);
      focus(opts.key);
    }
    return {
      key: opts.key,
      surface: mountsByKey.get(opts.key)?.surface ?? opts.surface,
      close: (closeOpts) => close(opts.key, closeOpts),
      focus: () => focus(opts.key),
    };
  }

  function openResource(kind?: string, args?: OpenResourceArgs) {
    if (!kind) return null;
    const id = args?.resourceId ?? store.get('$/resource/id');
    const argsOpts = {
      ...args?.options,
    };
    const extraProps = args?.extraProps ?? {};
    if (!id) return null;
    const def = components.findOpeners(kind)[0];
    if (!def) return null;
    store.patchMany({
      '$/resource/kind': kind,
      '$/resource/id': id,
      '$/active/kind': kind,
      '$/active/id': id,
    });
    const key = argsOpts?.mountKey ?? `${kind}:${id}`;
    // Data context = the record root (`$/<namespace>/byId/<id>`), built from the
    // declared namespace. With it set, `opens.title` and the mounted component's
    // bindings can be RELATIVE (`{ path: '/name' }`) and resolve against this
    // record — every open path (row-click, the generic resource.open command,
    // cross-links) gets the record-name title from one declaration, no per-id
    // string interpolation.
    const ns = def.opens?.namespace;
    const dataContext = ns ? (`$/${ns}/byId/${String(id)}` as `$/${string}`) : argsOpts?.dataContext;
    return open({
      surface: argsOpts?.surface ?? def.opens?.preferredSurface ?? 'main',
      key,
      dataContext,
      resource: { component: def.component, resourceId: id, ...extraProps },
      props: {
        title: argsOpts?.title ?? def.opens?.title,
        icon: def.opens?.icon,
        color: def.opens?.color,
      },
    });
  }

  function close(key: string, opts?: { reason?: string }): void {
    const mount = mountsByKey.get(key);
    if (!mount) return;
    guardsByKey.delete(key);
    dropAsk(key);
    mount.targetSub?.dispose();
    if (visibleByKey.has(key)) {
      visibleByKey.delete(key);
      events.emit('scena:mount:closed', { key, reason: opts?.reason });
    }
    mountsByKey.delete(key);
    clearMountLocal(store, key);
  }

  function announceAsk(): void {
    events.emit('scena:mount:close-asked', closeAsked());
    const head = asking[0];
    if (head) focus(head.key);
  }

  function dropAsk(key: string): void {
    const at = asking.findIndex((one) => one.key === key);
    if (at === -1) return;
    asking.splice(at, 1);
    if (at === 0) announceAsk();
  }

  function guardClose(key: string, guard: () => string | CloseGuardAnswer | null): Disposable {
    let guards = guardsByKey.get(key);
    if (!guards) {
      guards = new Set();
      guardsByKey.set(key, guards);
    }
    guards.add(guard);
    return disposableFrom(() => {
      const current = guardsByKey.get(key);
      current?.delete(guard);
      if (current?.size === 0) guardsByKey.delete(key);
    });
  }

  function requestClose(key: string, opts?: { reason?: string }): void {
    const mount = mountsByKey.get(key);
    if (!mount) return;
    let answer: string | CloseGuardAnswer | null = null;
    for (const guard of guardsByKey.get(key) ?? []) {
      answer = guard();
      if (answer !== null) break;
    }
    if (answer === null) {
      close(key, opts);
      return;
    }
    if (asking.some((one) => one.key === key)) return;
    const { reason, actions = [], closeLabel } = typeof answer === 'string' ? { reason: answer } as CloseGuardAnswer : answer;
    asking.push({
      key,
      title: mount.props?.title,
      reason,
      opts,
      ...(actions.length > 0
        ? { actions: actions.map(({ label, variant }) => (variant ? { label, variant } : { label })), run: actions.map((one) => one.run) }
        : {}),
      ...(closeLabel !== undefined ? { closeLabel } : {}),
    });
    if (asking.length === 1) announceAsk();
  }

  function closeAsked(): CloseAsk | null {
    const head = asking[0];
    if (head === undefined || running) return null;
    const { opts: _opts, run: _run, ...ask } = head;
    void _opts;
    void _run;
    return ask;
  }

  function answerClose(yes: boolean): void {
    const head = asking[0];
    if (head === undefined || running) return;
    if (yes) close(head.key, head.opts);
    else dropAsk(head.key);
  }

  async function runCloseAction(index: number): Promise<void> {
    const head = asking[0];
    const run = head?.run?.[index];
    if (head === undefined || running || run === undefined) return;
    running = true;
    events.emit('scena:mount:close-asked', null);
    let closes = false;
    try {
      closes = (await run()) === true;
    } catch {
      closes = false;
    }
    running = false;
    // The mount closed from code while the action ran: it left the queue, whose next close is asked now.
    if (asking[0] !== head) {
      announceAsk();
      return;
    }
    if (closes) close(head.key, head.opts);
    else dropAsk(head.key);
  }

  function focus(key: string): void {
    const m = mountsByKey.get(key);
    if (!m) return;
    events.emit('scena:mount:focused', { key, surface: m.surface });
  }

  // Which surfaces currently hold a visible mount.
  //
  // Anything that needs to sweep every surface has to ask, rather than iterate
  // a list of names it was compiled with: a surface is whatever an app mounts
  // to, so a hardcoded list silently skips the ones it has not heard of. The
  // session snapshot used to do exactly that.
  //
  // Ordered by first mount, so a caller sweeping surfaces is deterministic.
  function listSurfaces(): SurfaceName[] {
    const seen = new Set<SurfaceName>();
    const out: SurfaceName[] = [];
    for (const m of [...mountsByKey.values()].sort((a, b) => a.openedAt - b.openedAt)) {
      if (!visibleByKey.has(m.key) || seen.has(m.surface)) continue;
      seen.add(m.surface);
      out.push(m.surface);
    }
    return out;
  }

  function listAt(surface: SurfaceName): ResolvedMount[] {
    const out: ResolvedMount[] = [];
    for (const m of mountsByKey.values()) {
      if (m.surface === surface && visibleByKey.has(m.key)) {
        const { decl: _decl, targetSub: _targetSub, ...resolved } = m;
        void _decl;
        void _targetSub;
        out.push(resolved);
      }
    }
    return out.sort((a, b) => a.openedAt - b.openedAt);
  }

  function move(opts: { key: string; toSurface: SurfaceName; fromSurface?: SurfaceName }): void {
    const m = mountsByKey.get(opts.key);
    if (!m) return;
    if (opts.fromSurface && m.surface !== opts.fromSurface) return;
    if (m.surface === opts.toSurface) return;
    const prev = m.surface;
    m.surface = opts.toSurface;
    if (visibleByKey.has(opts.key)) {
      events.emit('scena:mount:closed', { key: opts.key, reason: `move:from:${prev}` });
      events.emit('scena:mount:opened', {
        key: opts.key,
        surface: opts.toSurface,
        component: m.component,
      });
    }
  }

  function place(key: string, surface: SurfaceName): void {
    const m = mountsByKey.get(key);
    if (!m) return;
    move({ key, toSurface: surface });
    if (m.decl === undefined) return;
    const kept = surface === m.decl.surface ? undefined : surface;
    const next = { ...placed };
    if (kept === undefined) delete next[key];
    else next[key] = kept;
    placed = next;
    placeListener?.(key, kept);
  }

  function homeOf(key: string): SurfaceName | undefined {
    return mountsByKey.get(key)?.decl?.surface;
  }

  function setPlaced(next: Record<string, SurfaceName> | undefined): void {
    const before = placed;
    placed = { ...(next ?? {}) };
    for (const key of new Set([...Object.keys(before), ...Object.keys(placed)])) {
      if (before[key] === placed[key]) continue;
      const m = mountsByKey.get(key);
      if (m?.decl === undefined) continue;
      move({ key, toSurface: placed[key] ?? m.decl.surface });
    }
  }

  function setEmpty(surface: SurfaceName, node: ComponentNode): Disposable {
    const held = emptyBySurface.get(surface) ?? [];
    held.push(node);
    emptyBySurface.set(surface, held);
    events.emit('scena:surface:empty-changed', { surface });
    return disposableFrom(() => {
      const now = emptyBySurface.get(surface);
      const at = now?.lastIndexOf(node) ?? -1;
      if (now === undefined || at === -1) return;
      now.splice(at, 1);
      if (now.length === 0) emptyBySurface.delete(surface);
      events.emit('scena:surface:empty-changed', { surface });
    });
  }

  function emptyAt(surface: SurfaceName): ComponentNode | undefined {
    return emptyBySurface.get(surface)?.at(-1);
  }

  return {
    mount,
    open,
    openResource,
    close,
    requestClose,
    guardClose,
    closeAsked,
    answerClose,
    runCloseAction,
    focus,
    listAt,
    listSurfaces,
    move,
    place,
    homeOf,
    setPlaced,
    onPlace: (listener) => {
      placeListener = listener;
    },
    setEmpty,
    emptyAt,
  };
}
