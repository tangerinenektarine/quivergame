/**
 * Sound effects made in code, so there are no audio files to load or license.
 * Sound is an extra: if the browser refuses any of it, the game carries on silently.
 */

/** `turns` is how many neighbours turned, which is how many clicks are heard. */
export type Sound = { kind: 'leave'; turns: number } | { kind: 'blocked' } | { kind: 'won' };

export class SoundPlayer {
  muted: boolean;
  private context: AudioContext | null = null;

  constructor(muted: boolean) {
    this.muted = muted;
  }

  /** Must first be called from a tap: browsers keep audio off until then. */
  play(sound: Sound): void {
    if (this.muted) return;
    try {
      this.context ??= createContext();
      // Phones pause audio after a call or when the page was in the background.
      if (this.context.state !== 'running') void this.context.resume().catch(() => undefined);
      schedule(this.context, sound, this.context.currentTime);
    } catch {
      // No audio here.
    }
  }
}

function createContext(): AudioContext {
  // Where supported (iPhone): mix with the player's own music and obey the silent switch.
  const { audioSession } = navigator as { audioSession?: { type: string } };
  if (audioSession) audioSession.type = 'ambient';
  return new AudioContext({ latencyHint: 'interactive' });
}

/** Exported so that a sound can also be rendered and measured without speakers. */
export function schedule(context: BaseAudioContext, sound: Sound, at: number): void {
  if (sound.kind === 'leave') {
    // The bowstring, then the arrow through the air.
    tone(context, { at, type: 'triangle', from: 330, to: 165, length: 0.13, volume: 0.42 });
    noise(context, { at: at + 0.04, filter: 'bandpass', from: 700, to: 3200, length: 0.32, volume: 1 });
    for (let i = 0; i < sound.turns; i++) {
      tone(context, { at: at + 0.12 + i * 0.045, type: 'triangle', from: 1500, to: 900, length: 0.035, volume: 0.24 });
    }
  } else if (sound.kind === 'blocked') {
    // Not too deep: phone speakers barely play anything below about 150 Hz.
    tone(context, { at, type: 'triangle', from: 340, to: 140, length: 0.17, volume: 0.42 });
    noise(context, { at, filter: 'lowpass', from: 900, to: 200, length: 0.07, volume: 0.45 });
  } else {
    [523.25, 659.25, 783.99, 1046.5].forEach((pitch, i) => {
      const length = i === 3 ? 0.6 : 0.2;
      tone(context, { at: at + i * 0.1, type: 'triangle', from: pitch, to: pitch, length, volume: 0.28 });
    });
  }
}

interface Shape {
  at: number;
  /** Pitch in Hz at the start and the end. */
  from: number;
  to: number;
  /** Seconds. */
  length: number;
  volume: number;
}

function tone(context: BaseAudioContext, shape: Shape & { type: OscillatorType }): void {
  const source = context.createOscillator();
  source.type = shape.type;
  glide(source.frequency, shape);
  source.connect(envelope(context, shape));
  source.start(shape.at);
  source.stop(shape.at + shape.length + 0.02);
}

function noise(context: BaseAudioContext, shape: Shape & { filter: BiquadFilterType }): void {
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * shape.length), context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = shape.filter;
  glide(filter.frequency, shape);
  source.connect(filter).connect(envelope(context, shape));
  source.start(shape.at);
}

function glide(param: AudioParam, { at, from, to, length }: Shape): void {
  param.setValueAtTime(from, at);
  param.exponentialRampToValueAtTime(to, at + length);
}

/** Quick start and smooth end, so that nothing clicks or pops. */
function envelope(context: BaseAudioContext, { at, length, volume }: Shape): GainNode {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + Math.min(0.012, length / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(context.destination);
  return gain;
}
