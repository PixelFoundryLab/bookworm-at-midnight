// Sound only: tiny WebAudio bleeps, no audio files. The context is created on
// the first gesture (browsers block sound before one), and M mutes it.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function note(frequency, seconds, type, gainValue, when) {
    const audio = ensure();
    if (!audio || muted) return;
    const start = audio.currentTime + (when ?? 0);
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.05);
  }

  return {
    /** Wakes the audio on a gesture; call from any key or pointer handler. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** A correct letter: a blip that climbs with the combo. */
    eat(combo) {
      const base = 520 + Math.min(combo, 5) * 60;
      note(base, 0.09, 'sine', 0.16);
      note(base * 1.5, 0.12, 'sine', 0.12, 0.06);
    },
    /** A wrong letter: a low dull buzz. */
    wrong() {
      note(140, 0.22, 'sawtooth', 0.1);
      note(110, 0.25, 'sawtooth', 0.08, 0.05);
    },
    /** A word finished: a little rising arpeggio. */
    word() {
      [523, 659, 784, 1047].forEach((frequency, i) => note(frequency, 0.16, 'triangle', 0.14, i * 0.07));
    },
    /** A golden letter: a bright chime. */
    gold() {
      note(1319, 0.14, 'sine', 0.14);
      note(1760, 0.2, 'sine', 0.12, 0.08);
    },
    /** Dawn breaks: a short fanfare. */
    win() {
      [523, 659, 784, 1047, 1319].forEach((frequency, i) => note(frequency, 0.22, 'triangle', 0.14, i * 0.1));
    },
    /** The dark wins: a falling phrase. */
    lose() {
      [392, 330, 262, 196].forEach((frequency, i) => note(frequency, 0.25, 'triangle', 0.12, i * 0.12));
    },
  };
}
