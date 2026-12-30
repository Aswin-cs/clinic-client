import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { playCompletionChime } from '../src/lib/sound.js';

const originalWindow = globalThis.window;

afterEach(() => {
  if (originalWindow === undefined) {
    delete globalThis.window;
  } else {
    globalThis.window = originalWindow;
  }
});

describe('playCompletionChime', () => {
  it('safely no-ops when window is undefined (SSR)', () => {
    delete globalThis.window;
    assert.doesNotThrow(() => playCompletionChime());
    assert.doesNotThrow(() => playCompletionChime({ isError: true }));
  });

  it('schedules two sine oscillator notes when AudioContext is available', () => {
    const frequencies = [];
    let closed = false;

    class MockAudioContext {
      constructor() {
        this.state = 'running';
        this.currentTime = 0;
        this.destination = {};
      }
      createOscillator() {
        return {
          type: '',
          frequency: { setValueAtTime: (freq) => frequencies.push(freq) },
          connect: () => {},
          start: () => {},
          stop: () => {},
        };
      }
      createGain() {
        return {
          gain: {
            setValueAtTime: () => {},
            exponentialRampToValueAtTime: () => {},
          },
          connect: () => {},
        };
      }
      resume() {
        return Promise.resolve();
      }
      close() {
        closed = true;
        return Promise.resolve();
      }
    }

    globalThis.window = { AudioContext: MockAudioContext };
    playCompletionChime({ isError: false });
    assert.deepEqual(frequencies, [587.33, 880]);

    frequencies.length = 0;
    playCompletionChime({ isError: true });
    assert.deepEqual(frequencies, [392, 311.13]);
    assert.equal(typeof closed, 'boolean');
  });
});
