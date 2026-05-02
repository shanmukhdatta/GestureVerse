/**
 * UIManager - UI State Management & DOM Interactions
 * Handles all UI updates, animations, and user feedback
 */

export class UIManager {
  constructor(appState, elements) {
    this.state = appState;
    this.elements = elements;

    // Gesture feedback timer
    this.gestureTimeout = null;
    this.currentFeedback = null;

    // Dwell selection state
    this.dwellTarget = null;
    this.dwellStart = 0;
    this.dwellDuration = 800; // ms

    this.init();
  }

  init() {
    this.setupDwellSelection();
    this.setupTouchGestures();
  }

  setupDwellSelection() {
    // Dwell selection for color palette (accessibility feature)
    const palette = this.elements.colorPalette;
    if (!palette) return;

    const swatches = palette.querySelectorAll('.color-swatch');

    swatches.forEach(swatch => {
      swatch.addEventListener('mouseenter', () => {
        this.startDwell(swatch);
      });

      swatch.addEventListener('mouseleave', () => {
        this.cancelDwell();
      });

      // Touch support
      swatch.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this.startDwell(swatch);
      });

      swatch.addEventListener('touchend', () => {
        this.cancelDwell();
      });
    });
  }

  startDwell(target) {
    this.dwellTarget = target;
    this.dwellStart = performance.now();
    target.classList.add('dwell-active');

    // Progress animation
    const checkDwell = () => {
      if (this.dwellTarget !== target) return;

      const elapsed = performance.now() - this.dwellStart;
      const progress = Math.min(elapsed / this.dwellDuration, 1);

      if (progress >= 1) {
        // Trigger selection
        target.click();
        this.cancelDwell();
        return;
      }

      requestAnimationFrame(checkDwell);
    };

    requestAnimationFrame(checkDwell);
  }

  cancelDwell() {
    if (this.dwellTarget) {
      this.dwellTarget.classList.remove('dwell-active');
      this.dwellTarget = null;
    }
  }

  setupTouchGestures() {
    // Prevent default touch behaviors that interfere with gestures
    document.addEventListener('touchmove', (e) => {
      if (e.target.closest('.viewport')) {
        e.preventDefault();
      }
    }, { passive: false });

    // Double tap to toggle mode
    let lastTap = 0;
    document.addEventListener('touchend', (e) => {
      const now = Date.now();
      if (now - lastTap < 300) {
        // Double tap detected
        if (e.target.closest('.viewport')) {
          document.getElementById('btn-mode').click();
        }
      }
      lastTap = now;
    });
  }

  showGestureFeedback(gestureType, duration = 2000) {
    const badge = this.elements.gestureBadge;
    const feedback = this.elements.gestureFeedback;

    if (!badge || !feedback) return;

    // Map gesture types to display text
    const gestureLabels = {
      'one_finger': '✏️ Drawing',
      'fist': '✊ Clear Canvas',
      'pinch': '🤏 Undo',
      'thumbs_up': '👍 Save',
      'open_palm': '🖐️ Superpower Mode',
      'open_palm_hold': '🖐️ Hold for Super Mode...',
      'two_fingers': '✌️ Web Shoot',
      'spread_fingers': '🖐️ Phoenix Fire',
      'palm_forward': '🔴 Repulsor Blast',
      'draw_circle': '🌀 Mystic Portal',
      'shield': '🛡️ Energy Shield',
      'repulsor': '🔴 Arc Repulsor',
      'lightning': '⚡ Storm Lightning',
      'portal': '🌀 Mystic Portal',
      'fire': '🔥 Phoenix Fire',
      'web': '🕸️ Web Shoot',
      'combo': '💥 COMBO!',
    };

    const label = gestureLabels[gestureType] || gestureType;
    badge.textContent = label;

    feedback.classList.remove('hidden');

    // Reset animation
    badge.style.animation = 'none';
    badge.offsetHeight; // Trigger reflow
    badge.style.animation = 'slideDown 0.3s ease';

    clearTimeout(this.gestureTimeout);
    this.gestureTimeout = setTimeout(() => {
      feedback.classList.add('hidden');
    }, duration);

    // Announce for screen readers
    this.announceToScreenReader(label);
  }

  announceToScreenReader(message) {
    const announcer = document.getElementById('sr-announcer');
    if (!announcer) {
      const el = document.createElement('div');
      el.id = 'sr-announcer';
      el.className = 'visually-hidden';
      el.setAttribute('aria-live', 'polite');
      el.setAttribute('aria-atomic', 'true');
      document.body.appendChild(el);
    }

    const el = document.getElementById('sr-announcer');
    el.textContent = message;
    setTimeout(() => { el.textContent = ''; }, 1000);
  }

  updateModeIndicator(mode) {
    const indicator = this.elements.modeIndicator;
    const icon = this.elements.modeIcon;
    const text = this.elements.modeText;

    if (!indicator || !icon || !text) return;

    const isDraw = mode === 'draw';
    indicator.className = `mode-indicator ${isDraw ? 'draw' : 'super'}`;
    icon.textContent = isDraw ? '🎨' : '🦸';
    text.textContent = isDraw ? 'Draw Mode' : 'Super Mode';
  }

  togglePanel(panelName, show) {
    const panels = {
      colorPalette: this.elements.colorPalette,
      superHud: this.elements.superHud,
      settings: this.elements.settingsPanel,
    };

    const panel = panels[panelName];
    if (panel) {
      panel.classList.toggle('hidden', !show);
    }
  }

  showRecordingIndicator(show) {
    const indicator = this.elements.recIndicator;
    if (indicator) {
      indicator.classList.toggle('active', show);
    }
  }

  updateRecordingTimer(seconds) {
    const timer = this.elements.recTimer;
    if (timer) {
      const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
      const secs = (seconds % 60).toString().padStart(2, '0');
      timer.textContent = `${mins}:${secs}`;
    }
  }

  // Accessibility: High contrast mode
  setHighContrast(enabled) {
    document.body.classList.toggle('high-contrast', enabled);
  }

  // Accessibility: Reduced motion
  setReducedMotion(enabled) {
    document.body.classList.toggle('reduced-motion', enabled);
  }

  // Show loading progress
  updateLoader(progress, status) {
    const bar = this.elements.loaderProgress;
    const statusText = this.elements.loaderStatus;

    if (bar) {
      bar.style.width = `${progress}%`;
    }
    if (statusText && status) {
      statusText.textContent = status;
    }
  }

  hideLoader() {
    const loader = this.elements.loadingScreen;
    if (loader) {
      loader.classList.add('hidden');
    }
  }

  // Toast notification
  showToast(message, type = 'info', duration = 3000) {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    toast.style.cssText = `
      position: fixed;
      bottom: 120px;
      left: 50%;
      transform: translateX(-50%);
      padding: 0.75rem 1.5rem;
      background: ${type === 'error' ? 'var(--error)' : type === 'success' ? 'var(--success)' : 'var(--primary)'};
      color: #000;
      font-weight: 600;
      border-radius: 8px;
      z-index: 400;
      animation: slideUp 0.3s ease;
      font-family: var(--font-body);
    `;

    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = 'slideDown 0.3s ease forwards';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }
}
