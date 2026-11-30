import { afterEach, describe, expect, it, vi } from 'vitest';
import { createScena } from '../../src/core/scena.js';

const opened = (): unknown[][] => (globalThis.window.open as unknown as ReturnType<typeof vi.fn>).mock.calls;

describe('scena.links', () => {
  afterEach(() => vi.unstubAllGlobals());
  const stubWindow = (): void => {
    vi.stubGlobal('window', { open: vi.fn() });
  };

  it('opens a link in a new tab when there is no gate', async () => {
    stubWindow();
    const scena = createScena();
    expect(await scena.links.open('https://example.com/a')).toBe(true);
    expect(opened()).toEqual([['https://example.com/a', '_blank', 'noopener,noreferrer']]);
  });

  it('opens nothing when the gate says no, and the link when it says yes', async () => {
    stubWindow();
    const scena = createScena();
    const asked: string[] = [];
    scena.links.setGate((url) => {
      asked.push(url);
      return url.endsWith('/yes');
    });
    expect(await scena.links.open('https://example.com/no')).toBe(false);
    expect(await scena.links.open('https://example.com/yes')).toBe(true);
    expect(asked).toEqual(['https://example.com/no', 'https://example.com/yes']);
    expect(opened()).toEqual([['https://example.com/yes', '_blank', 'noopener,noreferrer']]);
  });

  it('waits for a gate that answers later', async () => {
    stubWindow();
    const scena = createScena();
    let answer: (yes: boolean) => void = () => undefined;
    scena.links.setGate(() => new Promise<boolean>((resolve) => { answer = resolve; }));
    const opening = scena.links.open('https://example.com/later');
    expect(opened()).toEqual([]);
    answer(true);
    expect(await opening).toBe(true);
    expect(opened()).toHaveLength(1);
  });

  it('lets a second gate replace the first, and the first one\'s dispose leaves it', async () => {
    stubWindow();
    const scena = createScena();
    const first = scena.links.setGate(() => true);
    scena.links.setGate(() => false);
    first.dispose();
    expect(await scena.links.open('https://example.com/a')).toBe(false);
  });

  it('sends the openUrl command through the gate', async () => {
    stubWindow();
    const scena = createScena();
    const asked: string[] = [];
    scena.links.setGate((url) => {
      asked.push(url);
      return false;
    });
    await scena.execute('openUrl', { url: 'https://example.com/cmd' });
    await Promise.resolve();
    expect(asked).toEqual(['https://example.com/cmd']);
    expect(opened()).toEqual([]);
  });
});
