import type { GameEvent } from '../engine/types';

export type SoundName = 'tap' | 'take' | 'unlock' | 'reject' | 'tick' | 'gear' | 'win';

export interface AudioStorage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

const MUTE_KEY = 'escape.muted';

export function soundFor(e: GameEvent): SoundName | null {
  switch (e.type) {
    case 'taken':
    case 'given':
      return 'take';
    case 'solved':
      return 'unlock';
    case 'rejected':
    case 'sequenceReset':
      return 'reject';
    case 'sequenceProgress':
      return 'tick';
    case 'escaped':
      return 'win';
    default:
      return null;
  }
}

type Ctx = AudioContext;

/** Soft percussive tone: quick attack, exponential decay. All times in seconds. */
function tone(
  ctx: Ctx, out: AudioNode, t0: number,
  freq: number, dur: number, gain: number,
  type: OscillatorType = 'sine', freqEnd?: number,
): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd !== undefined) osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(out);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** Short filtered noise burst (wood / metal click texture). */
function noise(ctx: Ctx, out: AudioNode, t0: number, dur: number, gain: number, cutoff: number): void {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(cutoff, t0);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

const RECIPES: Record<SoundName, (ctx: Ctx, out: AudioNode, t: number) => void> = {
  // soft wooden tap
  tap(ctx, out, t) {
    tone(ctx, out, t, 220, 0.09, 0.5, 'triangle', 140);
    noise(ctx, out, t, 0.03, 0.15, 900);
  },
  // two gentle wooden knocks, rising: picking something up
  take(ctx, out, t) {
    tone(ctx, out, t, 320, 0.1, 0.4, 'triangle', 250);
    tone(ctx, out, t + 0.09, 480, 0.16, 0.35, 'triangle', 420);
    noise(ctx, out, t, 0.02, 0.1, 1500);
  },
  // brass click, lock turning, small bell
  unlock(ctx, out, t) {
    noise(ctx, out, t, 0.03, 0.25, 3000);
    tone(ctx, out, t, 180, 0.08, 0.4, 'square', 120);
    tone(ctx, out, t + 0.1, 260, 0.1, 0.35, 'triangle', 200);
    tone(ctx, out, t + 0.2, 880, 0.3, 0.2, 'sine');
  },
  // low muted thud, falling
  reject(ctx, out, t) {
    tone(ctx, out, t, 150, 0.2, 0.45, 'triangle', 90);
    tone(ctx, out, t + 0.12, 110, 0.2, 0.35, 'triangle', 75);
  },
  // tiny escapement tick
  tick(ctx, out, t) {
    noise(ctx, out, t, 0.02, 0.2, 4000);
    tone(ctx, out, t, 1200, 0.05, 0.18, 'sine', 900);
  },
  // gears meshing: ratcheting clicks under a low hum
  gear(ctx, out, t) {
    for (let i = 0; i < 5; i++) {
      const at = t + i * 0.08;
      noise(ctx, out, at, 0.025, 0.2, 2500);
      tone(ctx, out, at, 140 + i * 12, 0.06, 0.25, 'square', 110 + i * 10);
    }
    tone(ctx, out, t, 90, 0.5, 0.2, 'triangle', 70);
  },
  // short pleasant chime: C5 E5 G5 C6
  win(ctx, out, t) {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const at = t + i * 0.1;
      const d = i === 3 ? 0.2 : 0.16;
      tone(ctx, out, at, f, d + 0.1, 0.28, 'sine');
      tone(ctx, out, at, f * 2, d, 0.06, 'sine');
    });
  },
};

export function createAudio(storage: AudioStorage | null): {
  play(name: SoundName): void;
  setMuted(m: boolean): void;
  isMuted(): boolean;
  unlock(): void;
} {
  let muted = false;
  try {
    muted = storage?.getItem(MUTE_KEY) === '1';
  } catch {
    muted = false;
  }

  let ctx: Ctx | null = null;
  let master: GainNode | null = null;

  /** Browsers suspend (iOS: interrupt) the context in the background; wake it, ignoring refusals. */
  const wake = (c: Ctx): void => {
    if (c.state === 'running') return;
    try {
      c.resume().catch(() => {});
    } catch {
      /* ignore */
    }
  };

  return {
    unlock() {
      try {
        if (ctx) {
          wake(ctx);
          return;
        }
        const g = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
        const Ctor = g.AudioContext ?? g.webkitAudioContext;
        if (!Ctor) return;
        ctx = new Ctor();
        master = ctx.createGain();
        master.gain.value = 0.6;
        master.connect(ctx.destination);
        wake(ctx);
      } catch {
        ctx = null;
        master = null;
      }
    },
    play(name) {
      if (muted || !ctx || !master) return;
      wake(ctx);
      try {
        RECIPES[name](ctx, master, ctx.currentTime);
      } catch {
        /* audio must never break the game */
      }
    },
    setMuted(m) {
      muted = m;
      try {
        storage?.setItem(MUTE_KEY, m ? '1' : '0');
      } catch {
        /* ignore */
      }
    },
    isMuted() {
      return muted;
    },
  };
}
