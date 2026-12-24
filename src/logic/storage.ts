/** Progress kept on this device. The game must work even if none of this does. */

export interface Progress {
  /** Level that was open last. */
  readonly current: string;
  /** Ids of levels cleared at least once. */
  readonly cleared: readonly string[];
  /** The unfinished attempt: taps so far, and the layout they belong to. */
  readonly attempt: { readonly layout: string; readonly taps: readonly number[] } | null;
}

export const EMPTY_PROGRESS: Progress = { current: '', cleared: [], attempt: null };

const KEY = 'quiver.progress.v1';
const SOUND_KEY = 'quiver.sound.v1';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Even reading `localStorage` can throw when a browser blocks it. */
export function deviceStore(): Store | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadProgress(store: Store | null): Progress {
  try {
    const raw: unknown = JSON.parse(store?.getItem(KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return EMPTY_PROGRESS;
    const { current, cleared, attempt } = raw as Record<string, unknown>;
    return {
      current: typeof current === 'string' ? current : '',
      cleared: Array.isArray(cleared) ? cleared.filter((id) => typeof id === 'string') : [],
      attempt: readAttempt(attempt),
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

function readAttempt(raw: unknown): Progress['attempt'] {
  if (!raw || typeof raw !== 'object') return null;
  const { layout, taps } = raw as Record<string, unknown>;
  if (typeof layout !== 'string' || !Array.isArray(taps)) return null;
  return { layout, taps: taps.filter((id) => typeof id === 'number') };
}

/** Sound is on unless the player switched it off. */
export function loadMuted(store: Store | null): boolean {
  try {
    return store?.getItem(SOUND_KEY) === 'off';
  } catch {
    return false;
  }
}

export function saveMuted(store: Store | null, muted: boolean): void {
  try {
    store?.setItem(SOUND_KEY, muted ? 'off' : 'on');
  } catch {
    // It still applies until the page is closed.
  }
}

/** Returns false if the device would not keep it. */
export function saveProgress(store: Store | null, progress: Progress): boolean {
  if (!store) return false;
  try {
    store.setItem(KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}
