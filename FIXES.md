# GestureVerse v1.0.1 — Bug Fix Changelog

## Critical Fixes

### 1. MediaPipe CDN Import Path (GestureEngine.js)
**Bug:** `import(MP_CDN)` tried to import the WASM subfolder root, causing a module resolution error — the app would never load hand tracking.
**Fix:** Split the CDN URL into the package root (for the JS module import) and the `/wasm` subfolder (for `FilesetResolver`). Added `/* @vite-ignore */` to suppress Vite's static analysis warning on the dynamic CDN import.

### 2. Drawing Never Ended / Strokes Stuck On Screen (GestureEngine.js + DrawingEngine.js + main.js)
**Bug:** The gesture engine only emitted a gesture when it *changed*, so `one_finger` was only emitted once. Drawing then stopped updating. Also, when the hand left the frame or changed gesture, `endStroke()` was never called, leaving dangling strokes.
**Fix:** 
- GestureEngine now emits `one_finger` on *every frame* while the gesture is held (continuous draw events).
- Added `one_finger_end` event emitted when switching away from `one_finger`.
- Added `gesture_end` event when hand disappears from frame for 5+ frames.
- `DrawingEngine.endDraw()` is now called on `gesture_end` and `one_finger_end`.

### 3. Canvas Size Was 0×0 At Construction Time (DrawingEngine.js)
**Bug:** `setupCanvas()` was called in the constructor using `getBoundingClientRect()` before the video element had laid out, giving 0×0 canvas dimensions. All drawing was invisible.
**Fix:** Moved canvas initialization to `DrawingEngine.init()`, called explicitly after the camera stream is loaded and layout is complete.

### 4. Super Mode Gesture Name Mismatch (main.js)
**Bug:** `handleSuperGesture` listened for `'open_palm_steady'` but GestureEngine emits `'open_palm_hold'`. The Energy Shield could never be triggered by gesture.
**Fix:** Changed handler to `'open_palm_hold'` to match the emitted event name.

### 5. AudioManager Never Initialized (AudioManager.js)
**Bug:** `AudioManager.init()` existed but was never called from the constructor or from `play()`. The `AudioContext` was always `null`, so all sound effects were silently dropped.
**Fix:** Replaced explicit `init()` call with lazy initialization inside `play()` — the `AudioContext` is created on the first `play()` call, which is guaranteed to be within a user gesture context (required by browser autoplay policy).

### 6. `updateParticles` Attract Logic Missing (SuperpowerEffects.js)
**Bug:** `updatePortal` passed `attract: { x, y, z }` to `updateParticles`, but the particle update function had no code to handle the `attract` option — particles just flew outward randomly.
**Fix:** Added attract force computation in `_updateParticles` — particles are gently pulled toward the attract point each frame.

### 7. `comboStartTime` Uninitialized (SuperpowerEffects.js)
**Bug:** `this.comboStartTime` was used in `_updateCombo` but never initialized, giving `NaN` for elapsed time and leaving the combo group permanently visible.
**Fix:** Initialized `this.comboStartTime = 0` in the constructor and set it properly in `triggerCombo()`.

### 8. Recording Mirror Composite Was Wrong (main.js)
**Bug:** The recording capture interval applied `ctx.translate/scale` but didn't `save()`/`restore()` the context transform, causing the transform to accumulate every frame. After a few seconds the video would be rendered wildly off-screen.
**Fix:** Wrapped the mirror transform in `ctx.save()` / `ctx.restore()`.

### 9. Mirror Button and Settings Toggle Were Desynchronized (main.js + SettingsManager.js)
**Bug:** Clicking `btn-mirror` updated `state.mirror` and the video CSS, but didn't update the Settings panel toggle. Conversely, toggling mirror in Settings didn't update the button. They got out of sync.
**Fix:** `btn-mirror` click now calls `this.engines.settings.set('mirror', newVal)`, which triggers the settings system and keeps everything in sync. SettingsManager's `_bindToggle` now reads initial state from settings to set toggle visual correctly.

### 10. `first_draw` Achievement Never Triggered (main.js)
**Bug:** The `first_draw` achievement was defined in `AchievementSystem` but no code ever called `achievements.unlock('first_draw')`.
**Fix:** Added the unlock call in `handleDrawGesture` on the first `one_finger` event, guarded by `state.hasDrawn` flag.

### 11. Particle Velocities Not Reset on Particle Death (SuperpowerEffects.js)
**Bug:** When a particle's lifetime expired and it was reset, new velocities were assigned but positions weren't reliably reset to the origin — particles could teleport to random locations.
**Fix:** Both position and velocity are fully reset when a particle's lifetime reaches 0.

### 12. Camera Aspect Ratio Not Set at Init (SuperpowerEffects.js)
**Bug:** The Three.js camera was created with a hardcoded `75, 16/9` aspect. If the actual viewport was different (e.g. portrait mobile), all 3D effects would appear distorted.
**Fix:** `handleResize()` is called immediately after camera loads, which updates `camera.aspect` and calls `camera.updateProjectionMatrix()`.

## New Features Added
- `gesture_end` event: fires when hand leaves frame, enabling clean power/stroke deactivation
- Fist in Super Mode now deactivates current power (was previously unhandled)
- `fist_hold` in Super Mode activates Lightning (bonus gesture mapping)
- Pinch in Super Mode deactivates current power
- `updateStats()` calls added for recordings and screenshots (previously only defined, never called)
- MediaRecorder mime type fallback chain (`vp9 → webm → mp4`) for broader browser support
