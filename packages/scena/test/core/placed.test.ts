import { describe, it, expect } from 'vitest';
import { createScena } from '../../src/core/scena.js';
import type { LayoutStorage, ScenaLayout } from '../../src/sdk/layout.js';

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

const view = (key: string, surface: string) => ({ surface, key, resource: { component: 'X' } });
const surfaceOf = (scena: ReturnType<typeof createScena>, key: string) =>
  ['ahp:sessions', 'ahp:folders', 'main'].find((s) => scena.surfaces.listAt(s).some((m) => m.key === key));

describe('a placed mount', () => {
  it('place moves a declared mount and keeps it in placed; move keeps nothing', () => {
    const scena = createScena();
    scena.surfaces.mount(view('sessions:explorer', 'ahp:sessions'));
    scena.surfaces.mount(view('folders:explorer', 'ahp:folders'));

    scena.surfaces.place('sessions:explorer', 'ahp:folders');
    expect(surfaceOf(scena, 'sessions:explorer')).toBe('ahp:folders');
    expect(scena.layout.get().placed).toEqual({ 'sessions:explorer': 'ahp:folders' });

    scena.surfaces.move({ key: 'folders:explorer', toSurface: 'main' });
    expect(scena.layout.get().placed).toEqual({ 'sessions:explorer': 'ahp:folders' });
  });

  it('a place home removes the key, and homeOf names the declared surface', () => {
    const scena = createScena();
    scena.surfaces.mount(view('sessions:explorer', 'ahp:sessions'));
    expect(scena.surfaces.homeOf('sessions:explorer')).toBe('ahp:sessions');

    scena.surfaces.place('sessions:explorer', 'ahp:folders');
    scena.surfaces.place('sessions:explorer', 'ahp:sessions');
    expect(surfaceOf(scena, 'sessions:explorer')).toBe('ahp:sessions');
    expect(scena.layout.get().placed).toEqual({});
  });

  it('an opened mount moves but is not kept, and has no home', () => {
    const scena = createScena();
    scena.surfaces.open({ surface: 'main', key: 'tab', resource: { component: 'X' } });
    scena.surfaces.place('tab', 'ahp:folders');
    expect(surfaceOf(scena, 'tab')).toBe('ahp:folders');
    expect(scena.layout.get().placed ?? {}).toEqual({});
    expect(scena.surfaces.homeOf('tab')).toBeUndefined();
  });

  it('a saved layout that loads after the mount moves it to its placed surface', async () => {
    const saved: ScenaLayout = { surfaces: {}, placed: { 'sessions:explorer': 'ahp:folders' } };
    const layoutStorage: LayoutStorage = { load: async () => saved, save: async () => {}, clear: async () => {} };
    const scena = createScena({ layoutStorage });
    scena.surfaces.mount(view('sessions:explorer', 'ahp:sessions'));
    expect(surfaceOf(scena, 'sessions:explorer')).toBe('ahp:sessions');
    await tick();
    expect(surfaceOf(scena, 'sessions:explorer')).toBe('ahp:folders');
  });

  it('a mount declared after placed loads starts on its placed surface, and a tab dragged away stays', async () => {
    const saved: ScenaLayout = { surfaces: {}, placed: { 'sessions:explorer': 'ahp:folders' } };
    const layoutStorage: LayoutStorage = { load: async () => saved, save: async () => {}, clear: async () => {} };
    const scena = createScena({ layoutStorage });
    await tick();
    scena.surfaces.mount(view('sessions:explorer', 'ahp:sessions'));
    scena.surfaces.mount(view('folders:explorer', 'ahp:folders'));
    expect(surfaceOf(scena, 'sessions:explorer')).toBe('ahp:folders');

    // A layout change that leaves placed alone moves nothing back.
    scena.surfaces.move({ key: 'folders:explorer', toSurface: 'main' });
    scena.layout.setSurface('main', { visible: true });
    expect(surfaceOf(scena, 'folders:explorer')).toBe('main');
  });
});
