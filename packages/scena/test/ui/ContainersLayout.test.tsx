// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { createScena } from '../../src/core/scena.js';
import { ScenaProvider } from '../../src/react/ScenaProvider.js';
import { SurfaceArea } from '../../src/react/SurfaceArea.js';
import { registerBuiltinLayouts } from '../../src/ui/layout/register.js';

afterEach(cleanup);

function setup(section?: string) {
  const scena = createScena();
  registerBuiltinLayouts(scena);
  scena.components.register({ component: 'Sessions', renderer: { kind: 'react', load: async () => ({ default: () => <p>the sessions</p> }) } });
  scena.components.register({ component: 'Folders', renderer: { kind: 'react', load: async () => ({ default: () => <p>the folders</p> }) } });
  scena.surfaces.mount({ surface: 'ahp:sessions', key: 'sessions:explorer', resource: { component: 'Sessions' }, props: { title: 'Sessions' } });
  scena.surfaces.mount({ surface: 'ahp:folders', key: 'folders:explorer', resource: { component: 'Folders' }, props: { title: 'Folders' } });
  scena.surfaces.setEmpty('sidebar:left', { component: 'Empty' });
  scena.components.register({ component: 'Empty', renderer: { kind: 'react', load: async () => ({ default: () => <p>no container</p> }) } });
  scena.layout.setSurface('sidebar:left', { visible: true, layout: 'containers', ...(section === undefined ? {} : { section }) });
  render(
    <ScenaProvider scena={scena}>
      <SurfaceArea surface="sidebar:left" role="panel" layout="containers" />
    </ScenaProvider>,
  );
  return scena;
}

describe('ContainersLayout', () => {
  it('draws the views of the container its section names, and another on a change', async () => {
    const scena = setup('ahp:sessions');
    await waitFor(() => expect(screen.getByText('the sessions')).toBeTruthy(), { timeout: 5000 });
    expect(screen.queryByText('the folders')).toBeNull();

    act(() => scena.layout.setSurface('sidebar:left', { section: 'ahp:folders' }));
    await waitFor(() => expect(screen.getByText('the folders')).toBeTruthy());
    expect(screen.queryByText('the sessions')).toBeNull();
  });

  it('draws the empty node with no section', async () => {
    setup();
    await waitFor(() => expect(screen.getByText('no container')).toBeTruthy(), { timeout: 5000 });
  });
});
