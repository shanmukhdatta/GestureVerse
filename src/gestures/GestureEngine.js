/**
 * GestureEngine - MediaPipe Hand Tracking & Gesture Classification
 * FIXED: CDN import path, gesture emit timing, hold detection, one_finger end detection
 */

const MP_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MP_VISION_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const HAND_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const FINGER_TIPS = [4, 8, 12, 16, 20];
const FINGER_BASES = [2, 5, 9, 13, 17];
const WRIST = 0;

export class GestureEngine {
  constructor(videoElement, options = {}) {
    this.video = videoElement;
    this.options = {
      sensitivity: 0.5,
      maxHands: 2,
      onGesture: () => {},
      onLandmarks: () => {},
      onLoadProgress: () => {},
      ...options
    };

    this.handLandmarker = null;
    this.lastVideoTime = -1;
    this.results = null;

    this.gestureState = {
      current: 'none',
      previous: 'none',
      holdStart: 0,
      lastHoldFire: 0,
      palmPosition: { x: 0, y: 0 },
      fingerPositions: [],
    };

    this.thresholds = {
      fingerExtended: 0.65 + (options.sensitivity || 0.5) * 0.1,
      pinchDistance: 0.06,
      holdDuration: 1500,
      holdRepeat: 200, // fire hold events every 200ms
    };

    this.running = false;
    this.animationFrame = null;
    this._noHandFrames = 0;
  }

  async initialize() {
    try {
      this.options.onLoadProgress(0.2);

      // FIX: Correct dynamic import — import the full module URL not the wasm subpath
      const { HandLandmarker, FilesetResolver } = await import(
        /* @vite-ignore */ MP_VISION_URL
      );

      this.options.onLoadProgress(0.5);

      const filesetResolver = await FilesetResolver.forVisionTasks(MP_CDN);

      this.options.onLoadProgress(0.7);

      this.handLandmarker = await HandLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath: HAND_MODEL_URL,
          delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numHands: this.options.maxHands,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      this.options.onLoadProgress(1.0);
      this.running = true;
      this.detectLoop();
      return true;
    } catch (error) {
      console.error('Failed to initialize MediaPipe:', error);
      throw error;
    }
  }

  detectLoop() {
    if (!this.running) return;

    const now = performance.now();

    if (this.video.readyState >= 2 && this.video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.video.currentTime;

      try {
        this.results = this.handLandmarker.detectForVideo(this.video, now);

        if (this.results?.landmarks?.length > 0) {
          this._noHandFrames = 0;
          const landmarks = this.results.landmarks[0];
          this.processLandmarks(landmarks, now);
          this.options.onLandmarks(landmarks);
        } else {
          this._noHandFrames++;
          // FIX: After 5 frames with no hand, signal gesture end
          if (this._noHandFrames === 5 && this.gestureState.current !== 'none') {
            this.options.onGesture({
              type: 'gesture_end',
              data: { previous: this.gestureState.current }
            });
            this.gestureState.current = 'none';
          }
          this.options.onLandmarks(null);
        }
      } catch (e) {
        console.warn('Detection error:', e);
      }
    }

    this.animationFrame = requestAnimationFrame(() => this.detectLoop());
  }

  processLandmarks(landmarks, timestamp) {
    const fingerStates = this.calculateFingerStates(landmarks);

    const palmX = (landmarks[WRIST].x + landmarks[9].x) / 2;
    const palmY = (landmarks[WRIST].y + landmarks[9].y) / 2;
    this.gestureState.palmPosition = { x: palmX, y: palmY };

    const gesture = this.classifyGesture(fingerStates, landmarks, timestamp);
    const indexTip = landmarks[8];

    // Store finger positions for circle detection
    this.gestureState.fingerPositions.push({
      x: indexTip.x, y: indexTip.y, timestamp
    });
    const cutoff = timestamp - 2000;
    this.gestureState.fingerPositions = this.gestureState.fingerPositions.filter(p => p.timestamp > cutoff);

    if (gesture !== this.gestureState.current) {
      // FIX: emit gesture_end for previous gesture so drawing can endStroke()
      if (this.gestureState.current === 'one_finger') {
        this.options.onGesture({ type: 'one_finger_end', data: {} });
      }

      this.gestureState.previous = this.gestureState.current;
      this.gestureState.current = gesture;
      this.gestureState.holdStart = timestamp;
      this.gestureState.lastHoldFire = 0;

      // Immediately emit new gesture
      this.options.onGesture({
        type: gesture,
        data: {
          x: gesture === 'one_finger' ? indexTip.x : palmX,
          y: gesture === 'one_finger' ? indexTip.y : palmY,
          holdTime: 0,
          fingerStates,
          landmarks,
          speed: 0
        }
      });
    } else {
      // Same gesture — emit continuously for drawing, and for hold events
      const holdTime = timestamp - this.gestureState.holdStart;

      if (gesture === 'one_finger') {
        // FIX: Emit continuously for smooth drawing with speed data
        const prev = this.gestureState.fingerPositions.slice(-2)[0];
        let speed = 0;
        if (prev) {
          speed = Math.sqrt((indexTip.x - prev.x) ** 2 + (indexTip.y - prev.y) ** 2) * 1000;
        }
        this.options.onGesture({
          type: 'one_finger',
          data: { x: indexTip.x, y: indexTip.y, holdTime, fingerStates, landmarks, speed }
        });
      } else if (gesture === 'open_palm' || gesture === 'fist') {
        // FIX: Fire hold events on a repeat timer
        if (holdTime > this.thresholds.holdDuration &&
            timestamp - this.gestureState.lastHoldFire > this.thresholds.holdRepeat) {
          this.gestureState.lastHoldFire = timestamp;
          this.options.onGesture({
            type: `${gesture}_hold`,
            data: { x: palmX, y: palmY, holdTime, fingerStates, landmarks }
          });
        }
      }
    }
  }

  calculateFingerStates(landmarks) {
    const states = [];
    for (let i = 0; i < 5; i++) {
      const tip = landmarks[FINGER_TIPS[i]];
      const base = landmarks[FINGER_BASES[i]];
      const wrist = landmarks[WRIST];

      const tipDist = this.distance(tip, wrist);
      const baseDist = this.distance(base, wrist);
      const ratio = tipDist / (baseDist || 0.001);

      states.push({ extended: ratio > this.thresholds.fingerExtended, tip, base, ratio });
    }
    return states;
  }

  classifyGesture(fingerStates, landmarks, timestamp) {
    const extendedCount = fingerStates.filter(f => f.extended).length;
    const indexTip = landmarks[8];
    const thumbTip = landmarks[4];

    // Pinch: thumb + index close
    const pinchDist = this.distance2D(thumbTip, indexTip);
    if (pinchDist < this.thresholds.pinchDistance && extendedCount <= 2) {
      return 'pinch';
    }

    // Circle detection (only in super mode area)
    if (extendedCount === 1 && fingerStates[1].extended && this.detectCircleGesture()) {
      return 'draw_circle';
    }

    switch (extendedCount) {
      case 0:
        return 'fist';
      case 1:
        if (fingerStates[0].extended && !fingerStates[1].extended) return 'thumbs_up';
        if (fingerStates[1].extended) return 'one_finger';
        return 'one_finger';
      case 2:
        if (fingerStates[1].extended && fingerStates[2].extended) return 'two_fingers';
        return 'two_fingers';
      case 3:
      case 4:
        return 'spread_fingers';
      case 5: {
        const palmFacing = this.isPalmFacingCamera(landmarks);
        return palmFacing ? 'palm_forward' : 'open_palm';
      }
      default:
        return 'none';
    }
  }

  detectCircleGesture() {
    const positions = this.gestureState.fingerPositions;
    if (positions.length < 20) return false;

    const recent = positions.slice(-40);
    const centerX = recent.reduce((s, p) => s + p.x, 0) / recent.length;
    const centerY = recent.reduce((s, p) => s + p.y, 0) / recent.length;

    const radii = recent.map(p => Math.sqrt((p.x - centerX) ** 2 + (p.y - centerY) ** 2));
    const avgRadius = radii.reduce((a, b) => a + b, 0) / radii.length;
    if (avgRadius < 0.05) return false; // Too small

    const variance = radii.reduce((s, r) => s + (r - avgRadius) ** 2, 0) / radii.length;

    const angles = recent.map(p => Math.atan2(p.y - centerY, p.x - centerX));
    let angleChange = 0;
    for (let i = 1; i < angles.length; i++) {
      let diff = angles[i] - angles[i - 1];
      if (diff > Math.PI) diff -= 2 * Math.PI;
      if (diff < -Math.PI) diff += 2 * Math.PI;
      angleChange += Math.abs(diff);
    }

    return variance < 0.002 && angleChange > Math.PI * 1.5;
  }

  isPalmFacingCamera(landmarks) {
    const wrist = landmarks[0];
    const index = landmarks[5];
    const pinky = landmarks[17];

    const v1 = { x: index.x - wrist.x, y: index.y - wrist.y, z: (index.z || 0) - (wrist.z || 0) };
    const v2 = { x: pinky.x - wrist.x, y: pinky.y - wrist.y, z: (pinky.z || 0) - (wrist.z || 0) };

    const normalZ = v1.x * v2.y - v1.y * v2.x;
    return normalZ > 0;
  }

  distance(a, b) {
    return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + ((a.z || 0) - (b.z || 0)) ** 2);
  }

  distance2D(a, b) {
    return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
  }

  destroy() {
    this.running = false;
    cancelAnimationFrame(this.animationFrame);
    try { this.handLandmarker?.close(); } catch (e) {}
  }
}
