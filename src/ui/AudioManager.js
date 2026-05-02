/**
 * AudioManager - Sound Effects & Audio Feedback
 * FIXED: init() called on first play (lazy init), context resume on user gesture
 */

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.volume = 0.5;
    this.initialized = false;
  }

  // FIX: Lazy init on first play — avoids autoplay policy errors
  _ensureInit() {
    if (this.initialized) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.initialized = true;
    } catch (e) {
      console.warn('Web Audio API not available:', e);
    }
  }

  _createTone(frequency, duration, type = 'sine', vol = 0.1) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, this.ctx.currentTime);
    gain.gain.setValueAtTime(0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(vol * this.volume, this.ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(this.ctx.currentTime);
    osc.stop(this.ctx.currentTime + duration);
  }

  play(soundName) {
    if (!this.enabled) return;
    this._ensureInit();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') { this.ctx.resume(); return; }

    const sounds = {
      draw:         [800, 0.04, 'sine',     0.05],
      clear:        [200, 0.25, 'sawtooth', 0.15],
      undo:         [350, 0.12, 'triangle', 0.1],
      save:         [660, 0.25, 'sine',     0.15],
      mode_draw:    [440, 0.2,  'sine',     0.18],
      mode_super:   [660, 0.25, 'sawtooth', 0.2],
      shield:       [280, 0.5,  'sine',     0.25],
      repulsor:     [90,  0.3,  'sawtooth', 0.25],
      lightning:    [900, 0.35, 'square',   0.2],
      portal:       [380, 0.6,  'sine',     0.18],
      fire:         [140, 0.3,  'sawtooth', 0.18],
      web:          [550, 0.1,  'square',   0.1],
      record_start: [880, 0.1,  'sine',     0.12],
      record_stop:  [440, 0.1,  'sine',     0.12],
      achievement:  [523, 0.5,  'sine',     0.25],
    };

    const s = sounds[soundName];
    if (!s) return;
    this._createTone(...s);
  }

  playPower(powerName, intensity = 1) {
    if (!this.enabled) return;
    this._ensureInit();
    if (!this.ctx || this.ctx.state === 'suspended') return;

    const freqMap = { shield: 300, repulsor: 100, lightning: 800, portal: 400, fire: 150, web: 600 };
    const baseFreq = freqMap[powerName] || 440;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 2, this.ctx.currentTime + 0.3);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1000, this.ctx.currentTime);
    filter.frequency.linearRampToValueAtTime(3000, this.ctx.currentTime + 0.2);

    gain.gain.setValueAtTime(0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.18 * intensity * this.volume, this.ctx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.5);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(this.ctx.currentTime);
    osc.stop(this.ctx.currentTime + 0.5);
  }

  setEnabled(enabled) { this.enabled = enabled; }
  setVolume(vol) { this.volume = Math.max(0, Math.min(1, vol)); }
}
