/**
 * AchievementSystem - Gamification & User Rewards
 * Tracks user progress and unlocks achievements
 */

export class AchievementSystem {
  constructor() {
    this.achievements = this.loadAchievements();
    this.unlocked = new Set(this.achievements.unlocked || []);
    this.stats = this.achievements.stats || this.getDefaultStats();

    this.definitions = {
      first_open: {
        icon: '🚀',
        title: 'First Launch',
        description: 'Welcome to GestureVerse!',
        secret: false
      },
      first_draw: {
        icon: '✏️',
        title: 'First Stroke',
        description: 'Created your first drawing',
        secret: false
      },
      first_super: {
        icon: '🦸',
        title: 'Hero Mode',
        description: 'Activated Superpower Mode',
        secret: false
      },
      first_save: {
        icon: '💾',
        title: 'Memory Keeper',
        description: 'Saved your first artwork',
        secret: false
      },
      power_collector: {
        icon: '⭐',
        title: 'Power Collector',
        description: 'Used 5 different superpowers',
        secret: false
      },
      combo_master: {
        icon: '💥',
        title: 'Combo Master',
        description: 'Activated 3 powers in sequence',
        secret: false
      },
      blink_master: {
        icon: '👁️',
        title: 'Blink Master',
        description: 'Used eye blink controls',
        secret: false
      },
      artist: {
        icon: '🎨',
        title: 'Digital Artist',
        description: 'Drew for over 5 minutes',
        secret: false
      },
      superhero: {
        icon: '🏆',
        title: 'Superhero',
        description: 'Used all 10 superpowers',
        secret: false
      },
      night_owl: {
        icon: '🌙',
        title: 'Night Owl',
        description: 'Used GestureVerse after midnight',
        secret: true
      },
      early_bird: {
        icon: '🌅',
        title: 'Early Bird',
        description: 'Used GestureVerse before 6 AM',
        secret: true
      }
    };
  }

  getDefaultStats() {
    return {
      totalDrawTime: 0,
      totalSuperTime: 0,
      strokesDrawn: 0,
      powersActivated: 0,
      screenshotsTaken: 0,
      recordingsMade: 0,
      sessionCount: 0,
      lastSession: null
    };
  }

  loadAchievements() {
    try {
      const saved = localStorage.getItem('gestureverse_achievements');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  }

  saveAchievements() {
    try {
      const data = {
        unlocked: Array.from(this.unlocked),
        stats: this.stats,
        lastSave: Date.now()
      };
      localStorage.setItem('gestureverse_achievements', JSON.stringify(data));
    } catch (e) {
      console.warn('Failed to save achievements:', e);
    }
  }

  unlock(achievementId) {
    if (this.unlocked.has(achievementId)) return false;

    const def = this.definitions[achievementId];
    if (!def) return false;

    this.unlocked.add(achievementId);
    this.saveAchievements();

    // Show toast
    this.showToast(def);

    // Play sound if available
    this.playUnlockSound();

    return true;
  }

  showToast(definition) {
    const toast = document.getElementById('achievement-toast');
    const icon = document.getElementById('ach-icon');
    const title = document.getElementById('ach-title');
    const desc = document.getElementById('ach-desc');

    if (!toast || !icon || !title || !desc) return;

    icon.textContent = definition.icon;
    title.textContent = definition.title;
    desc.textContent = definition.description;

    toast.classList.add('show');

    setTimeout(() => {
      toast.classList.remove('show');
    }, 4000);
  }

  playUnlockSound() {
    // Simple synthesized sound
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
      oscillator.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1); // E5
      oscillator.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.2); // G5

      gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);

      oscillator.start(audioCtx.currentTime);
      oscillator.stop(audioCtx.currentTime + 0.5);
    } catch (e) {
      // Audio not available
    }
  }

  updateStats(key, value) {
    if (this.stats[key] !== undefined) {
      this.stats[key] += value;
      this.saveAchievements();

      // Check stat-based achievements
      this.checkStatAchievements();
    }
  }

  checkStatAchievements() {
    if (this.stats.strokesDrawn >= 100) this.unlock('artist');
    if (this.stats.powersActivated >= 10) this.unlock('superhero');

    // Time-based achievements
    const hour = new Date().getHours();
    if (hour < 6) this.unlock('early_bird');
    if (hour >= 0 && hour < 4) this.unlock('night_owl');
  }

  getProgress() {
    const total = Object.keys(this.definitions).length;
    const unlocked = this.unlocked.size;
    const secretTotal = Object.values(this.definitions).filter(d => d.secret).length;
    const secretUnlocked = Array.from(this.unlocked).filter(id => this.definitions[id]?.secret).length;

    return {
      total,
      unlocked,
      percentage: Math.round((unlocked / total) * 100),
      secret: {
        total: secretTotal,
        unlocked: secretUnlocked
      }
    };
  }

  getUnlockedAchievements() {
    return Array.from(this.unlocked).map(id => ({
      id,
      ...this.definitions[id]
    }));
  }

  getLockedAchievements() {
    return Object.entries(this.definitions)
      .filter(([id]) => !this.unlocked.has(id))
      .map(([id, def]) => ({
        id,
        ...def,
        hidden: def.secret
      }));
  }

  // Reset all progress
  reset() {
    this.unlocked.clear();
    this.stats = this.getDefaultStats();
    this.saveAchievements();
  }
}
