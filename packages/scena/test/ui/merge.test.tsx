import { describe, it, expect } from 'vitest';
import { createScena } from '../../src/core/scena.js';
import { emptied, mergeContainer, placeView } from '../../src/ui/layout/merge.js';

const view = (key: string, surface: string) => ({ surface, key, resource: { component: 'X' } });
const keysAt = (scena: ReturnType<typeof createScena>, surface: string) => scena.surfaces.listAt(surface).map((m) => m.key);

function setup() {
  const scena = createScena();
  scena.surfaces.mount(view('sessions:explorer', 'ahp:sessions'));
  scena.surfaces.mount(view('sessions:tasks', 'ahp:sessions'));
  scena.surfaces.mount(view('folders:open-editors', 'ahp:folders'));
  scena.surfaces.mount(view('folders:explorer', 'ahp:folders'));
  scena.layout.setSurface('ahp:sessions', { visible: true, split: { order: ['sessions:tasks', 'sessions:explorer'] } });
  scena.layout.setSurface('sidebar:left', { visible: true, section: 'ahp:sessions' });
  return scena;
}

describe('merging containers', () => {
  it('moves every view, in order, after the views already there, and keeps the moves', () => {
    const scena = setup();
    mergeContainer(scena, 'ahp:sessions', 'ahp:folders');
    expect(keysAt(scena, 'ahp:sessions')).toEqual([]);
    expect(scena.layout.get().surfaces['ahp:folders']?.split?.order).toEqual(['folders:open-editors', 'folders:explorer', 'sessions:tasks', 'sessions:explorer']);
    expect(scena.layout.get().placed).toEqual({ 'sessions:explorer': 'ahp:folders', 'sessions:tasks': 'ahp:folders' });
  });

  it('a sidebar that showed the emptied container shows the one its views went to', () => {
    const scena = setup();
    mergeContainer(scena, 'ahp:sessions', 'ahp:folders');
    expect(scena.layout.get().surfaces['sidebar:left']?.section).toBe('ahp:folders');
  });

  it('an emptied container is emptied; one with views, or one never declared, is not', () => {
    const scena = setup();
    expect(emptied(scena, 'ahp:sessions')).toBe(false);
    mergeContainer(scena, 'ahp:sessions', 'ahp:folders');
    expect(emptied(scena, 'ahp:sessions')).toBe(true);
    expect(emptied(scena, 'ahp:folders')).toBe(false);
    expect(emptied(scena, 'ahp:nothing')).toBe(false);
  });

  it('places one view, and a view sent home fills its container again', () => {
    const scena = setup();
    placeView(scena, 'sessions:explorer', 'ahp:folders');
    expect(keysAt(scena, 'ahp:sessions')).toEqual(['sessions:tasks']);
    placeView(scena, 'sessions:tasks', 'ahp:folders');
    expect(emptied(scena, 'ahp:sessions')).toBe(true);
    placeView(scena, 'sessions:tasks', 'ahp:sessions');
    expect(emptied(scena, 'ahp:sessions')).toBe(false);
    expect(scena.layout.get().placed).toEqual({ 'sessions:explorer': 'ahp:folders' });
  });

  it('lands the views before a given view', () => {
    const scena = setup();
    mergeContainer(scena, 'ahp:sessions', 'ahp:folders', 'folders:explorer');
    expect(scena.layout.get().surfaces['ahp:folders']?.split?.order).toEqual(['folders:open-editors', 'sessions:tasks', 'sessions:explorer', 'folders:explorer']);
  });
});
