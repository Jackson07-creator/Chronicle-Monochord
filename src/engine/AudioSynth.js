/**
 * Procedural Web Audio synthesizer for Chronicle Monochord:
 * - Original medieval open-fifth ambient music drone (D2 + A2 + D3)
 * - Harmonic string-plucking sounds
 * - Subtle bridge movement friction ticks
 * - Correct-alignment chimes
 * - Dissonant warning tones
 * - Victory fanfare & failure descending chord
 * - Master volume & mute controls
 */
export class AudioSynth {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.8;
    this.masterGain = null;
    this.ambientGain = null;
    this.ambientStarted = false;
    this._lastSlideTime = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => { });
      }
      if (!this.ambientStarted && !this.muted) this.startAmbient();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
      if (!this.muted) this.startAmbient();
    }
  }

  _out() {
    return this.masterGain || this.ctx.destination;
  }

  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, Number(value)));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.08);
    }
    return this.muted;
  }

  startAmbient() {
    if (this.ambientStarted || !this.ctx) return;
    this.ambientStarted = true;
    const now = this.ctx.currentTime;

    const drone = this.ctx.createGain();
    drone.gain.setValueAtTime(0.04, now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, now);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.setValueAtTime(0.09, now);
    lfoGain.gain.setValueAtTime(110, now);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    for (const freq of [73.42, 110.0, 146.83]) {
      const osc = this.ctx.createOscillator();
      osc.type = freq === 146.83 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(filter);
      osc.start(now);
    }

    lfo.start(now);
    filter.connect(drone);
    drone.connect(this._out());
    this.ambientGain = drone;
  }

  playBridgeSlide() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this._lastSlideTime < 0.085) return;
    this._lastSlideTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.045);

    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(this._out());
    osc.start(now);
    osc.stop(now + 0.055);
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
    gain.connect(this._out());

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + duration + 0.05);
    harmonic.stop(now + duration + 0.05);
  }

  playChime(frequency = 440, duration = 1.2) {
    this.playPluck(frequency, duration, 0.14);
  }

  playAlignChime() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    this.playPluck(587.33, 0.9, 0.12);
    setTimeout(() => this.playPluck(880.0, 1.1, 0.09), 70);
  }

  playWarning() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(123.47, now);
    osc.frequency.exponentialRampToValueAtTime(92.5, now + 0.28);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this._out());
    osc.start(now);
    osc.stop(now + 0.32);
  }

  playVictory() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    [293.66, 369.99, 440.0, 587.33].forEach((freq, i) => {
      setTimeout(() => this.playPluck(freq, 1.4, 0.12), i * 110);
    });
  }

  playFailure() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    [220.0, 196.0, 146.83].forEach((freq, i) => {
      setTimeout(() => this.playPluck(freq, 1.2, 0.13), i * 180);
    });
  }

  playChord(frequencies = [220, 330, 440]) {
    frequencies.forEach((freq, i) => {
      setTimeout(() => this.playPluck(freq, 1.8, 0.11), i * 85);
    });
  }
}
