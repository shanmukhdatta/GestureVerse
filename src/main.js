/**
 * GestureVerse - Main Application
 * FIXED: DrawingEngine.init() timing, gesture_end/one_finger_end handlers,
 *        super mode gesture name mismatch (open_palm_hold vs open_palm_steady),
 *        mirror sync between btn-mirror and settings, first_draw achievement trigger,
 *        handleResize tied to actual video size, recording composite mirror fix
 */

import { GestureEngine } from './gestures/GestureEngine.js';
import { DrawingEngine } from './effects/DrawingEngine.js';
import { SuperpowerEffects } from './effects/SuperpowerEffects.js';
import { UIManager } from './ui/UIManager.js';
import { SettingsManager } from './ui/SettingsManager.js';
import { AchievementSystem } from './ui/AchievementSystem.js';
import { AudioManager } from './ui/AudioManager.js';

class GestureVerseApp {
  constructor() {
    this.state = {
      mode: 'draw',
      isLoading: true,
      isRecording: false,
      mirror: true,
      sensitivity: 0.5,
      activePower: null,
      comboCount: 0,
      powersUsed: new Set(),
      hasDrawn: false,
    };

    this.elements = {};
    this.engines = {};
    this.frameId = null;
    this.lastFrameTime = 0;
    this._gestureTimeout = null;
    this._recTimer = null;
    this._captureInterval = null;
    this._mediaRecorder = null;

    this.init();
  }

  async init() {
    this.cacheElements();
    this.setupEventListeners();

    this.engines.audio = new AudioManager();
    this.engines.achievements = new AchievementSystem();
    this.engines.settings = new SettingsManager(this.state);
    this.engines.ui = new UIManager(this.state, this.elements);
    this.engines.drawing = new DrawingEngine(this.elements.drawingCanvas);
    this.engines.superpowers = new SuperpowerEffects(this.elements.webglCanvas);

    this.elements.permissionDialog.classList.remove('hidden');
  }

  cacheElements() {
    const ids = [
      'loading-screen', 'loader-progress', 'loader-status', 'permission-dialog',
      'video-element', 'drawing-canvas', 'webgl-canvas', 'landmark-canvas',
      'mode-indicator', 'mode-icon', 'mode-text', 'color-palette', 'super-hud',
      'gesture-feedback', 'gesture-badge', 'rec-indicator', 'rec-timer',
      'settings-panel', 'achievement-toast'
    ];
    const keys = [
      'loadingScreen', 'loaderProgress', 'loaderStatus', 'permissionDialog',
      'video', 'drawingCanvas', 'webglCanvas', 'landmarkCanvas',
      'modeIndicator', 'modeIcon', 'modeText', 'colorPalette', 'superHud',
      'gestureFeedback', 'gestureBadge', 'recIndicator', 'recTimer',
      'settingsPanel', 'achievementToast'
    ];
    ids.forEach((id, i) => { this.elements[keys[i]] = document.getElementById(id); });
  }

  setupEventListeners() {
    document.getElementById('grant-permission').addEventListener('click', () => this.startCamera());

    document.getElementById('btn-mode').addEventListener('click', () => this.toggleMode());

    document.getElementById('btn-clear').addEventListener('click', () => {
      this.engines.drawing.clear();
      this.engines.audio.play('clear');
    });

    document.getElementById('btn-undo').addEventListener('click', () => {
      this.engines.drawing.undo();
      this.engines.audio.play('undo');
    });

    document.getElementById('btn-save').addEventListener('click', () => this.saveScreenshot());

    document.getElementById('btn-record').addEventListener('click', () => this.toggleRecording());

    // FIX: Mirror button syncs state and settings together
    document.getElementById('btn-mirror').addEventListener('click', () => {
      const newVal = !this.state.mirror;
      this.state.mirror = newVal;
      this.elements.video.style.transform = newVal ? 'scaleX(-1)' : 'scaleX(1)';
      this.engines.settings?.set('mirror', newVal);
    });

    document.getElementById('settings-btn').addEventListener('click', () => {
      this.elements.settingsPanel.classList.add('open');
    });

    document.getElementById('close-settings').addEventListener('click', () => {
      this.elements.settingsPanel.classList.remove('open');
    });

    document.querySelectorAll('.color-swatch').forEach(swatch => {
      swatch.addEventListener('click', (e) => {
        const color = e.currentTarget.dataset.color;
        this.engines.drawing.setColor(color);
        document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
        e.currentTarget.classList.add('active');
      });
    });

    document.querySelectorAll('.power-slot').forEach(slot => {
      slot.addEventListener('click', (e) => {
        const power = e.currentTarget.dataset.power;
        this.activatePower(power);
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === ' ') { e.preventDefault(); this.toggleMode(); }
      else if (e.ctrlKey && e.key === 'z') { e.preventDefault(); this.engines.drawing.undo(); }
      else if (e.ctrlKey && e.key === 'c') { e.preventDefault(); this.engines.drawing.clear(); }
      else if (e.ctrlKey && e.key === 's') { e.preventDefault(); this.saveScreenshot(); }
      else if (e.ctrlKey && e.key === 'r') { e.preventDefault(); this.toggleRecording(); }
    });

    window.addEventListener('resize', () => this.handleResize());

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state.isRecording) this.stopRecording();
    });
  }

  async startCamera() {
    try {
      this.elements.permissionDialog.classList.add('hidden');
      this.updateLoader(15, 'Requesting camera access...');

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user', frameRate: { ideal: 30 } },
        audio: false
      });

      this.elements.video.srcObject = stream;

      await new Promise((resolve) => {
        this.elements.video.onloadedmetadata = () => {
          this.elements.video.play();
          resolve();
        };
      });

      // FIX: Sync canvas sizes to actual video dimensions now that it's loaded
      this.handleResize();

      this.updateLoader(40, 'Initializing MediaPipe...');

      this.engines.gesture = new GestureEngine(this.elements.video, {
        sensitivity: this.state.sensitivity,
        onGesture: this.handleGesture.bind(this),
        onLandmarks: this.handleLandmarks.bind(this),
        onLoadProgress: (p) => this.updateLoader(40 + p * 50, 'Loading neural networks...')
      });

      await this.engines.gesture.initialize();

      this.updateLoader(100, 'Ready!');

      setTimeout(() => {
        this.elements.loadingScreen.classList.add('hidden');
        this.state.isLoading = false;

        // FIX: Init drawing engine AFTER layout is done
        this.engines.drawing.init();

        this.startRenderLoop();
        this.engines.achievements.unlock('first_open');
      }, 500);

    } catch (err) {
      console.error('Camera error:', err);
      this.elements.loaderStatus.textContent = 'Camera access denied. Please allow camera and reload.';
      this.elements.loaderProgress.style.background = '#ff4444';
      this.elements.loaderProgress.style.width = '100%';
    }
  }

  updateLoader(pct, text) {
    this.elements.loaderProgress.style.width = `${pct}%`;
    if (text) this.elements.loaderStatus.textContent = text;
  }

  handleResize() {
    const video = this.elements.video;
    const vp = video.parentElement;
    const w = vp?.clientWidth || video.videoWidth || window.innerWidth;
    const h = vp?.clientHeight || video.videoHeight || window.innerHeight;

    [this.elements.drawingCanvas, this.elements.webglCanvas, this.elements.landmarkCanvas].forEach(c => {
      if (c) { c.width = w; c.height = h; }
    });

    this.engines.drawing?.handleResize(w, h);
    this.engines.superpowers?.handleResize(w, h);
  }

  startRenderLoop() {
    const loop = (timestamp) => {
      this.frameId = requestAnimationFrame(loop);
      const deltaTime = timestamp - (this.lastFrameTime || timestamp);
      this.lastFrameTime = timestamp;

      this.engines.drawing?.update(deltaTime);
      this.engines.superpowers?.update(deltaTime, timestamp);
      this.engines.superpowers?.render();
    };
    this.frameId = requestAnimationFrame(loop);
  }

  handleGesture(gesture) {
    const { type, data } = gesture;

    if (this.state.mode === 'draw') {
      this.handleDrawGesture(type, data);
    } else {
      this.handleSuperGesture(type, data);
    }

    // Show feedback for non-continuous gestures
    if (type !== 'one_finger' && type !== 'gesture_end') {
      this.showGestureFeedback(type);
    }
  }

  handleDrawGesture(type, data) {
    switch (type) {
      case 'one_finger':
        this.engines.drawing.draw(data.x, data.y, data.speed || 0);
        // FIX: Trigger first_draw achievement
        if (!this.state.hasDrawn) {
          this.state.hasDrawn = true;
          this.engines.achievements.unlock('first_draw');
          this.engines.achievements.updateStats('strokesDrawn', 1);
        }
        break;

      // FIX: Handle gesture end to properly end stroke
      case 'one_finger_end':
      case 'gesture_end':
        this.engines.drawing.endDraw();
        break;

      case 'fist':
        this.engines.drawing.clear();
        this.engines.audio.play('clear');
        break;

      case 'pinch':
        this.engines.drawing.undo();
        this.engines.audio.play('undo');
        break;

      case 'thumbs_up':
        this.saveScreenshot();
        break;

      // FIX: Correct hold event name from GestureEngine
      case 'open_palm_hold':
        this.toggleMode('super');
        break;
    }
  }

  handleSuperGesture(type, data) {
    switch (type) {
      // FIX: 'open_palm_hold' is the correct event name (was 'open_palm_steady')
      case 'open_palm_hold':
      case 'open_palm':
        this.activatePower('shield');
        break;
      case 'palm_forward':
        this.activatePower('repulsor');
        break;
      case 'fist':
        // FIX: fist in super mode deactivates current power
        this.deactivatePower();
        break;
      case 'fist_hold':
        // Extra hold could be Hulk smash — activate lightning
        this.activatePower('lightning');
        break;
      case 'draw_circle':
        this.activatePower('portal');
        break;
      case 'spread_fingers':
        this.activatePower('fire');
        break;
      case 'two_fingers':
        this.activatePower('web');
        break;
      case 'pinch':
        this.deactivatePower();
        break;
      case 'gesture_end':
        // Hand left frame
        this.deactivatePower();
        break;
    }
  }

  handleLandmarks(landmarks) {
    if (this.state.activePower && landmarks) {
      this.engines.superpowers.updateHandPosition(landmarks);
    }
    if (this.state.mode === 'draw' && landmarks) {
      this.engines.drawing.drawLandmarks(landmarks);
    }
  }

  toggleMode(targetMode) {
    const newMode = targetMode || (this.state.mode === 'draw' ? 'super' : 'draw');
    this.state.mode = newMode;

    const isDraw = newMode === 'draw';
    this.elements.modeIndicator.className = `mode-indicator ${isDraw ? 'draw' : 'super'}`;
    this.elements.modeIcon.textContent = isDraw ? '🎨' : '🦸';
    this.elements.modeText.textContent = isDraw ? 'Draw Mode' : 'Super Mode';
    document.getElementById('btn-mode').querySelector('.btn-text').textContent = isDraw ? 'Super Mode' : 'Draw Mode';

    this.elements.colorPalette.classList.toggle('hidden', !isDraw);
    this.elements.superHud.classList.toggle('hidden', isDraw);

    this.engines.audio.play(isDraw ? 'mode_draw' : 'mode_super');

    if (!isDraw) {
      this.engines.achievements.unlock('first_super');
      // Deactivate drawing when entering super mode
      this.engines.drawing.endDraw();
    } else {
      // Deactivate powers when returning to draw mode
      this.deactivatePower();
    }
  }

  activatePower(powerName) {
    if (this.state.activePower === powerName) return;

    this.state.activePower = powerName;
    this.state.powersUsed.add(powerName);

    document.querySelectorAll('.power-slot').forEach(slot => {
      slot.classList.toggle('active', slot.dataset.power === powerName);
    });

    this.engines.superpowers.activate(powerName);
    this.engines.audio.play(powerName);
    this.showGestureFeedback(powerName);

    this.state.comboCount++;
    if (this.state.comboCount >= 3) {
      this.engines.achievements.unlock('combo_master');
      this.triggerComboExplosion();
      this.state.comboCount = 0;
    }

    if (this.state.powersUsed.size >= 5) {
      this.engines.achievements.unlock('power_collector');
    }

    this.engines.achievements.updateStats('powersActivated', 1);
  }

  deactivatePower() {
    if (!this.state.activePower) return;
    this.state.activePower = null;
    this.state.comboCount = 0;
    this.engines.superpowers.deactivate();
    document.querySelectorAll('.power-slot').forEach(s => s.classList.remove('active'));
  }

  triggerComboExplosion() {
    this.engines.superpowers.triggerCombo();
    this.showGestureFeedback('combo');
  }

  showGestureFeedback(type) {
    const labels = {
      one_finger: '✏️ Drawing', fist: '✊ Clear', pinch: '🤏 Undo',
      thumbs_up: '👍 Save', open_palm: '🖐️ Hold for Super...', open_palm_hold: '🖐️ → Super Mode!',
      two_fingers: '✌️ Web Shoot', spread_fingers: '🔥 Phoenix Fire',
      palm_forward: '🔴 Repulsor', draw_circle: '🌀 Portal',
      shield: '🛡️ Energy Shield Active', repulsor: '🔴 Arc Repulsor Active',
      lightning: '⚡ Storm Lightning Active', portal: '🌀 Mystic Portal Active',
      fire: '🔥 Phoenix Fire Active', web: '🕸️ Web Shoot Active',
      combo: '💥 COMBO EXPLOSION!', gesture_end: '',
    };
    const text = labels[type] || type;
    if (!text) return;

    this.elements.gestureBadge.textContent = text;
    this.elements.gestureFeedback.classList.remove('hidden');
    clearTimeout(this._gestureTimeout);
    this._gestureTimeout = setTimeout(() => {
      this.elements.gestureFeedback.classList.add('hidden');
    }, 2000);
  }

  saveScreenshot() {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const { video, drawingCanvas, webglCanvas } = this.elements;

    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;
    canvas.width = w;
    canvas.height = h;

    // FIX: Mirror-aware composite
    if (this.state.mirror) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, w, h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    ctx.drawImage(drawingCanvas, 0, 0, w, h);
    ctx.drawImage(webglCanvas, 0, 0, w, h);

    // Watermark
    ctx.fillStyle = 'rgba(0,240,255,0.75)';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('GestureVerse', 16, h - 16);
    ctx.font = '12px monospace';
    ctx.fillText(new Date().toLocaleString(), 16, h - 34);

    const link = document.createElement('a');
    link.download = `gestureverse-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();

    this.engines.achievements.unlock('first_save');
    this.engines.audio.play('save');
    this.engines.achievements.updateStats('screenshotsTaken', 1);
  }

  toggleRecording() {
    this.state.isRecording ? this.stopRecording() : this.startRecording();
  }

  startRecording() {
    const compositeCanvas = document.createElement('canvas');
    const ctx = compositeCanvas.getContext('2d');
    const { video, drawingCanvas, webglCanvas } = this.elements;

    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;
    compositeCanvas.width = w;
    compositeCanvas.height = h;

    // Check MediaRecorder support
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : 'video/mp4';

    const stream = compositeCanvas.captureStream(30);
    this._mediaRecorder = new MediaRecorder(stream, { mimeType });

    const chunks = [];
    this._mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    this._mediaRecorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `gestureverse-${Date.now()}.webm`;
      link.click();
      URL.revokeObjectURL(url);
    };

    // FIX: Correct mirror-aware frame capture
    this._captureInterval = setInterval(() => {
      ctx.save();
      if (this.state.mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
      ctx.drawImage(video, 0, 0, w, h);
      ctx.restore();
      ctx.drawImage(drawingCanvas, 0, 0, w, h);
      ctx.drawImage(webglCanvas, 0, 0, w, h);
    }, 1000 / 30);

    this._mediaRecorder.start(100);
    this.state.isRecording = true;
    this.elements.recIndicator.classList.add('active');
    this.engines.audio.play('record_start');

    let seconds = 0;
    this._recTimer = setInterval(() => {
      seconds++;
      const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
      const ss = String(seconds % 60).padStart(2, '0');
      this.elements.recTimer.textContent = `${mm}:${ss}`;
    }, 1000);
  }

  stopRecording() {
    if (!this.state.isRecording) return;
    clearInterval(this._captureInterval);
    clearInterval(this._recTimer);
    this._mediaRecorder?.stop();
    this.state.isRecording = false;
    this.elements.recIndicator.classList.remove('active');
    this.elements.recTimer.textContent = '00:00';
    this.engines.audio.play('record_stop');
    this.engines.achievements.updateStats('recordingsMade', 1);
  }

  destroy() {
    cancelAnimationFrame(this.frameId);
    this.stopRecording();
    this.engines.gesture?.destroy();
    this.engines.superpowers?.destroy();
    const stream = this.elements.video?.srcObject;
    if (stream) stream.getTracks().forEach(t => t.stop());
  }
}

// Boot
let app;
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { app = new GestureVerseApp(); });
} else {
  app = new GestureVerseApp();
}
window.gestureVerse = app;
