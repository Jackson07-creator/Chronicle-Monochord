/**
 * Lightweight Web Audio synthesizer for monochord string plucks and chimes.
 * Unlocks gracefully on the first user interaction.
 */
export class AudioSynth {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      this.ctx = new AudioCtx();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playPluck(frequency = 220, duration = 1.4, volume = 0.16) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const harmonic = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(frequency, now);

    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(frequency * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(frequency * 6, now);
    filter.frequency.exponentialRampToValueAtTime(frequency * 1.4, now + duration);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(filter);
    harmonic.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + duration + 0.05);
    harmonic.stop(now + duration + 0.05);
  }

  playChime(frequency = 440, duration = 1.2) {
    this.playPluck(frequency, duration, 0.14);
  }

  playChord(frequencies = [220, 330, 440]) {
    frequencies.forEach((freq, i) => {
      setTimeout(() => this.playPluck(freq, 1.8, 0.11), i * 85);
    });
  }
}
