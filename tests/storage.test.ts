import { describe, expect, it } from 'vitest';
import { EMPTY_PROGRESS, loadMuted, loadProgress, saveMuted, saveProgress } from '../src/logic/storage.ts';

function memoryStore(initial: string | null = null) {
  let value = initial;
  return { getItem: () => value, setItem: (_: string, next: string) => void (value = next) };
}

describe('saved progress', () => {
  it('comes back as it was saved', () => {
    const store = memoryStore();
    const progress = { current: 'ring', cleared: ['a', 'b'], attempt: { layout: '>', taps: [1, 0] } };
    expect(saveProgress(store, progress)).toBe(true);
    expect(loadProgress(store)).toEqual(progress);
  });

  it('starts fresh when storage is missing, blocked or damaged', () => {
    const blocked = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('full'); },
    };
    for (const store of [null, blocked, memoryStore('{oops'), memoryStore('7')]) {
      expect(loadProgress(store)).toEqual(EMPTY_PROGRESS);
    }
    expect(saveProgress(null, EMPTY_PROGRESS)).toBe(false);
    expect(saveProgress(blocked, EMPTY_PROGRESS)).toBe(false);
  });

  it('remembers the sound setting, and defaults to on', () => {
    const store = memoryStore();
    expect(loadMuted(store)).toBe(false);
    saveMuted(store, true);
    expect(loadMuted(store)).toBe(true);
    saveMuted(store, false);
    expect(loadMuted(store)).toBe(false);
    expect(loadMuted(null)).toBe(false);
    expect(() => saveMuted(null, true)).not.toThrow();
  });

  it('drops parts that make no sense', () => {
    const store = memoryStore('{"current":5,"cleared":["a",1],"attempt":{"layout":1}}');
    expect(loadProgress(store)).toEqual({ current: '', cleared: ['a'], attempt: null });
  });
});
