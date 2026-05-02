/**
 * SettingsManager - User Preferences & Configuration
 * FIXED: mirror toggle syncs with app state, toggle click handlers are idempotent
 */

export class SettingsManager {
  constructor(appState) {
    this.state = appState;
    this.listeners = [];

    this.defaults = {
      mirror: true,
      frontCamera: true,
      sensitivity: 0.5,
      rightHand: true,
      highContrast: false,
      voiceFeedback: false,
      reducedMotion: false,
      soundEnabled: true,
      showLandmarks: false,
    };

    this.settings = { ...this.defaults, ...this._load() };
    this._apply();
    this._bindUI();
  }

  _load() {
    try { return JSON.parse(localStorage.getItem('gestureverse_settings') || '{}'); }
    catch { return {}; }
  }

  _save() {
    try { localStorage.setItem('gestureverse_settings', JSON.stringify(this.settings)); }
    catch (e) { console.warn('Settings save failed:', e); }
  }

  get(key) { return this.settings[key] ?? this.defaults[key]; }

  set(key, value) {
    const old = this.settings[key];
    this.settings[key] = value;
    this._save();
    this._applySingle(key, value);
    this.listeners.forEach(cb => cb(key, value, old));
  }

  onChange(cb) {
    this.listeners.push(cb);
    return () => { const i = this.listeners.indexOf(cb); if (i > -1) this.listeners.splice(i, 1); };
  }

  _apply() { Object.entries(this.settings).forEach(([k, v]) => this._applySingle(k, v)); }

  _applySingle(key, value) {
    switch (key) {
      case 'mirror':
        this.state.mirror = value;
        const vid = document.getElementById('video-element');
        if (vid) vid.style.transform = value ? 'scaleX(-1)' : 'none';
        break;
      case 'sensitivity': this.state.sensitivity = value; break;
      case 'highContrast': document.body.classList.toggle('high-contrast', value); break;
      case 'reducedMotion': document.body.classList.toggle('reduced-motion', value); break;
      case 'voiceFeedback':
        if (value && 'speechSynthesis' in window) this.synth = window.speechSynthesis;
        break;
    }
  }

  _bindUI() {
    this._bindToggle('toggle-mirror', 'mirror');
    this._bindToggle('toggle-front', 'frontCamera');
    this._bindToggle('toggle-right', 'rightHand');
    this._bindToggle('toggle-contrast', 'highContrast');
    this._bindToggle('toggle-voice', 'voiceFeedback');
    this._bindToggle('toggle-motion', 'reducedMotion');

    const slider = document.getElementById('sensitivity-slider');
    const sliderVal = document.getElementById('sensitivity-value');
    if (slider && sliderVal) {
      slider.value = this.get('sensitivity');
      sliderVal.textContent = this.get('sensitivity').toFixed(1);
      slider.addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        this.set('sensitivity', v);
        sliderVal.textContent = v.toFixed(1);
      });
    }
  }

  _bindToggle(elId, settingKey) {
    const el = document.getElementById(elId);
    if (!el) return;
    // Sync initial visual state
    el.classList.toggle('active', !!this.get(settingKey));
    el.addEventListener('click', () => {
      const newVal = !this.get(settingKey);
      this.set(settingKey, newVal);
      el.classList.toggle('active', newVal);
    });
  }

  speak(text) {
    if (!this.get('voiceFeedback') || !this.synth) return;
    this.synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.2;
    this.synth.speak(u);
  }

  reset() {
    this.settings = { ...this.defaults };
    this._save();
    this._apply();
    this._bindUI();
  }
}
