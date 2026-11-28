import { afterEach, describe, expect, it } from 'vitest';
import { createAudio, soundFor, type AudioStorage } from '../../src/app/audio';
import type { GameEvent } from '../../src/engine/types';

function memStorage(): AudioStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
}

const throwing: AudioStorage = {
  getItem() { throw new Error('denied'); },
  setItem() { throw new Error('denied'); },
};

describe('soundFor', () => {
  const table: [GameEvent, string | null][] = [
    [{ type: 'taken', node: 'n', item: 'i' }, 'take'],
    [{ type: 'given', node: 'n', item: 'i' }, 'take'],
    [{ type: 'solved', node: 'n' }, 'unlock'],
    [{ type: 'rejected', node: 'n', reason: 'wrong' }, 'reject'],
    [{ type: 'sequenceReset', node: 'n' }, 'reject'],
    [{ type: 'sequenceProgress', node: 'n', count: 1 }, 'tick'],
    [{ type: 'escaped' }, 'win'],
    [{ type: 'itemUsed', node: 'n', item: 'i', consumed: true }, null],
    [{ type: 'selected', item: null }, null],
    [{ type: 'moved', room: 'r' }, null],
    [{ type: 'hint', node: 'n', level: 1, text: 't' }, null],
  ];
  it.each(table)('%j -> %s', (e, expected) => {
    expect(soundFor(e)).toBe(expected);
  });
});

describe('mute', () => {
  it('persists and is read back by a new instance', () => {
    const s = memStorage();
    const a = createAudio(s);
    expect(a.isMuted()).toBe(false);
    a.setMuted(true);
    expect(s.data.get('escape.muted')).toBe('1');
    expect(createAudio(s).isMuted()).toBe(true);
    a.setMuted(false);
    expect(createAudio(s).isMuted()).toBe(false);
  });
  it('survives storage that throws', () => {
    const a = createAudio(throwing);
    expect(() => a.setMuted(true)).not.toThrow();
    expect(a.isMuted()).toBe(true);
    expect(() => createAudio(null).setMuted(true)).not.toThrow();
  });
});

describe('no Web Audio', () => {
  it('play before unlock and unlock without AudioContext do not throw', () => {
    const a = createAudio(null);
    expect(() => a.play('tap')).not.toThrow();
    expect(() => a.unlock()).not.toThrow();
    expect(() => a.play('win')).not.toThrow();
  });
});

describe('with fake AudioContext', () => {
  const g = globalThis as Record<string, unknown>;
  let oscillators = 0;

  function install() {
    oscillators = 0;
    const param = () => ({
      value: 0,
      setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
      setTargetAtTime() {}, cancelScheduledValues() {},
    });
    const node = () => ({ connect() {}, disconnect() {}, start() {}, stop() {}, onended: null });
    g.AudioContext = class {
      currentTime = 0;
      sampleRate = 44100;
      state = 'running';
      destination = {};
      resume() { return Promise.resolve(); }
      createGain() { return { ...node(), gain: param() }; }
      createOscillator() { oscillators++; return { ...node(), type: 'sine', frequency: param(), detune: param() }; }
      createBiquadFilter() { return { ...node(), type: 'lowpass', frequency: param(), Q: param(), gain: param() }; }
      createBuffer(_c: number, len: number) { return { getChannelData: () => new Float32Array(len) }; }
      createBufferSource() { return { ...node(), buffer: null }; }
    };
  }
  afterEach(() => { delete g.AudioContext; delete g.webkitAudioContext; });

  it('plays after unlock', () => {
    install();
    const a = createAudio(null);
    a.play('take');
    expect(oscillators).toBe(0);
    a.unlock();
    a.play('take');
    expect(oscillators).toBeGreaterThan(0);
  });
  it('every sound plays without throwing', () => {
    install();
    const a = createAudio(null);
    a.unlock();
    for (const n of ['tap', 'take', 'unlock', 'reject', 'tick', 'gear', 'win'] as const) {
      expect(() => a.play(n)).not.toThrow();
    }
  });
  it('creates no oscillators when muted', () => {
    install();
    const a = createAudio(null);
    a.unlock();
    a.setMuted(true);
    a.play('take');
    expect(oscillators).toBe(0);
  });
  it('resumes a context that was suspended after unlock (phone backgrounded) when playing', async () => {
    install();
    const Base = g.AudioContext as new () => { state: string; resume(): Promise<void> };
    let resumes = 0;
    let instance: { state: string } | null = null;
    g.AudioContext = class extends Base {
      constructor() {
        super();
        instance = this;
      }
      resume() {
        resumes++;
        return Promise.reject(new Error('not allowed'));
      }
    };
    const a = createAudio(null);
    a.unlock();
    const afterUnlock = resumes;
    instance!.state = 'suspended';
    expect(() => a.play('take')).not.toThrow();
    expect(resumes).toBe(afterUnlock + 1);
    expect(oscillators).toBeGreaterThan(0);
    instance!.state = 'running';
    a.play('tap');
    expect(resumes).toBe(afterUnlock + 1);
    await Promise.resolve(); // the rejected resume() must not surface as an unhandled rejection
  });
});
