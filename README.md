# ✦ GestureVerse

**AR Hand Gesture Drawing & Superpower System**

Transform your webcam into an interactive canvas and immersive superpower experience. No installs, no hardware — just open your browser and become the hero.

![Energy Shield Effect](https://thumbs.dreamstime.com/b/glowing-energy-shield-surrounds-human-figure-radiating-power-protection-lightning-sparks-illuminate-sphere-creating-414740470.jpg)

## 🎯 Features

### 🎨 Draw Mode
- **One-finger drawing** — Precision digital whiteboard with smooth strokes
- **Fist to erase** — Clear entire canvas instantly
- **Pinch to undo** — Remove last stroke
- **Thumbs up to save** — Screenshot with watermark
- **8-color palette** — Dwell-based selection (no click required)
- **Pressure simulation** — Stroke width varies with speed
- **Catmull-Rom smoothing** — Eliminates jagged lines

### 🦸 Super Mode
- **Energy Shield** — Rotating vibranium-pattern disc
- **Arc Repulsor** — Glowing palm beam with particle trail
- **Storm Lightning** — Randomized bolt effects with screen flash
- **Mystic Portal** — Rotating orange spark ring with vortex
- **Phoenix Fire** — Per-fingertip flame particles
- **Web Shoot** — Animated strand projection
- **Combo System** — Activate 3+ powers for explosion effect

### ⚙️ System Features
- **Real-time hand tracking** — MediaPipe Hands (21 landmarks)
- **WebGL particle effects** — Three.js with 10,000 particles at 60 FPS
- **Screen recording** — MediaRecorder API (WebM export)
- **Achievement system** — 10+ unlockable achievements
- **Accessibility** — High contrast, voice feedback, reduced motion
- **PWA support** — Installable on mobile/desktop
- **100% offline capable** — No server required after load

## 🚀 Quick Start

### Prerequisites
- Node.js 20+ 
- Modern browser with WebGL support (Chrome, Edge, Firefox, Safari)
- Webcam access

### Installation

```bash
# Clone or download the project
cd gestureverse

# Install dependencies
npm install

# Start development server
npm run dev

# Open http://localhost:3000
```

### Production Build

```bash
npm run build
```

Deploy the `dist/` folder to any static host (Vercel, Netlify, GitHub Pages, Cloudflare Pages).

## 🎮 Controls

| Gesture | Draw Mode | Super Mode |
|---------|-----------|------------|
| ☝️ One finger | Draw stroke | — |
| ✊ Fist | Clear canvas | — |
| 🤏 Pinch | Undo last | — |
| 👍 Thumbs up | Save screenshot | — |
| 🖐️ Open palm (hold 1.5s) | Activate Super Mode | Energy Shield |
| 🖐️ Palm forward | — | Repulsor blast |
| ✊ Fist raised | — | Lightning |
| ⭕ Draw circle | — | Portal |
| 🖐️ Spread fingers | — | Fire |
| ✌️ Two fingers | — | Web shoot |

### Keyboard Shortcuts
- `Space` — Toggle mode
- `Ctrl+Z` — Undo
- `Ctrl+C` — Clear
- `Ctrl+S` — Save screenshot
- `Ctrl+R` — Toggle recording

## 🏗️ Architecture

```
gestureverse/
├── index.html              # Main entry point + CSS
├── src/
│   ├── main.js             # Application orchestrator
│   ├── gestures/
│   │   └── GestureEngine.js  # MediaPipe hand tracking
│   ├── effects/
│   │   ├── DrawingEngine.js  # 2D canvas strokes
│   │   └── SuperpowerEffects.js  # Three.js WebGL
│   └── ui/
│       ├── UIManager.js        # DOM interactions
│       ├── SettingsManager.js  # Preferences
│       ├── AchievementSystem.js # Gamification
│       └── AudioManager.js     # Web Audio API
├── package.json
├── vite.config.js
└── manifest.json           # PWA manifest
```

## 🔒 Security & Privacy

- **100% client-side processing** — No video leaves your device
- **No external APIs** — All ML models run locally via WASM
- **No tracking** — No analytics or telemetry
- **localStorage only** — Settings and achievements stored locally
- **HTTPS required** — Camera access blocked on insecure origins

## 🌐 Browser Compatibility

| Browser | Support | Notes |
|---------|---------|-------|
| Chrome 90+ | ✅ Full | Best performance |
| Edge 90+ | ✅ Full | Best performance |
| Firefox 88+ | ✅ Full | Enable WebGL 2 |
| Safari 15+ | ✅ Full | iOS 15.4+ for WASM SIMD |
| Opera 76+ | ✅ Full | Chromium-based |

## 🎓 Educational Use

GestureVerse is designed for:
- **Digital art education** — Hand-tracking drawing tools
- **Computer vision demos** — Real-time ML in browser
- **WebGL/Three.js workshops** — Particle systems & shaders
- **Accessibility research** — Dwell-based interaction
- **STEM engagement** — Gamified CV learning

## 📜 License

MIT License — See LICENSE file for details.

All dependencies (MediaPipe, Three.js) are MIT/Apache 2.0 licensed.

## 🙏 Acknowledgments

- [MediaPipe](https://mediapipe.dev) by Google
- [Three.js](https://threejs.org) by mrdoob and contributors
- [Vite](https://vitejs.dev) by Evan You

---

**Built with ❤️ for the web. No app stores required.**
