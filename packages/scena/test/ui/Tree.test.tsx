// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { createScena } from '../../src/core/scena.js';
import { ScenaProvider } from '../../src/react/ScenaProvider.js';
import { Tree } from '../../src/ui/data/Tree.js';

afterEach(cleanup);

function draw(nodes: { key: string; label: string; children?: unknown[] }[]) {
  return render(
    <ScenaProvider scena={createScena()}>
      <Tree nodes={nodes as never} />
    </ScenaProvider>,
  ).container;
}

describe('Tree twisty slot', () => {
  it('draws no twisty slot in a list with no branch', () => {
    const container = draw([{ key: 'a', label: 'a.md' }, { key: 'b', label: 'b.md' }]);
    expect(container.querySelectorAll('.oo-tree__twisty').length).toBe(0);
  });

  it('keeps the slot on a leaf beside a branch, so the two align', () => {
    const container = draw([{ key: 'src', label: 'src', children: [] }, { key: 'b', label: 'b.md' }]);
    expect(container.querySelectorAll('.oo-tree__twisty--leaf').length).toBe(1);
  });
});
