/**
 * DrawingEngine - 2D Canvas Stroke Rendering & Management
 * FIXED: Canvas resize timing, coordinate mapping, stroke end detection, redraw on undo
 */

export class DrawingEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });

    this.strokes = [];
    this.currentStroke = null;
    this.isDrawing = false;
    this.currentColor = '#ff0000';
    this.baseWidth = 4;
    this.minWidth = 1;
    this.maxWidth = 12;
    this.maxUndo = 50;

    this.lastPoint = null;
    this.velocity = 0;

    this.rainbowMode = false;
    this.rainbowHue = 0;

    // FIX: Don't call setupCanvas in constructor — called after layout via init()
    this._initialized = false;
  }

  // FIX: Call this after the DOM has laid out (from startRenderLoop)
  init() {
    if (this._initialized) return;
    this._initialized = true;
    this._syncCanvasSize();
    this._applyCtxDefaults();
  }

  _syncCanvasSize() {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.parentElement?.getBoundingClientRect()
      || this.canvas.getBoundingClientRect();
    const w = Math.max(rect.width || window.innerWidth, 320);
    const h = Math.max(rect.height || window.innerHeight, 240);

    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx.scale(dpr, dpr);

    this._logicalW = w;
    this._logicalH = h;
  }

  _applyCtxDefaults() {
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
  }

  handleResize(width, height) {
    if (!this._initialized) return;

    // Save existing content
    const tmp = document.createElement('canvas');
    tmp.width = this.canvas.width;
    tmp.height = this.canvas.height;
    tmp.getContext('2d').drawImage(this.canvas, 0, 0);

    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = width * dpr;
    this.canvas.height = height * dpr;
    this.canvas.style.width = width + 'px';
    this.canvas.style.height = height + 'px';
    this._logicalW = width;
    this._logicalH = height;

    this.ctx.scale(dpr, dpr);
    this._applyCtxDefaults();

    // Restore
    this.ctx.drawImage(tmp, 0, 0, width, height);
  }

  // FIX: Use video element dimensions for proper coordinate mapping
  draw(normX, normY, speed = 0) {
    if (!this._initialized) this.init();

    // Map normalized [0,1] coords to canvas logical size
    const canvasX = normX * this._logicalW;
    const canvasY = normY * this._logicalH;

    if (this.lastPoint) {
      const dx = canvasX - this.lastPoint.x;
      const dy = canvasY - this.lastPoint.y;
      this.velocity = Math.sqrt(dx * dx + dy * dy);
    }

    const speedFactor = Math.min(this.velocity / 30, 1);
    const width = this.maxWidth - (speedFactor * (this.maxWidth - this.minWidth));

    if (!this.isDrawing) {
      this._startStroke(canvasX, canvasY, width);
    } else {
      this._continueStroke(canvasX, canvasY, width);
    }

    this.lastPoint = { x: canvasX, y: canvasY };
  }

  endDraw() {
    this._endStroke();
  }

  _startStroke(x, y, width) {
    this.isDrawing = true;
    const color = this.rainbowMode
      ? `hsl(${this.rainbowHue}, 100%, 55%)`
      : this.currentColor;

    this.currentStroke = { points: [{ x, y }], color, width, timestamp: Date.now() };

    this.ctx.beginPath();
    this.ctx.moveTo(x, y);
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.shadowBlur = 8;
    this.ctx.shadowColor = color;
  }

  _continueStroke(x, y, width) {
    if (!this.currentStroke) return;

    this.currentStroke.points.push({ x, y });

    // Smooth with quadratic curves
    const pts = this.currentStroke.points;
    if (pts.length >= 3) {
      const p0 = pts[pts.length - 3];
      const p1 = pts[pts.length - 2];
      const p2 = pts[pts.length - 1];
      const cpX = (p0.x + p2.x) / 2;
      const cpY = (p0.y + p2.y) / 2;

      this.ctx.beginPath();
      this.ctx.moveTo(p0.x, p0.y);
      this.ctx.quadraticCurveTo(p1.x, p1.y, cpX, cpY);
      this.ctx.strokeStyle = this.currentStroke.color;
      this.ctx.lineWidth = width;
      this.ctx.shadowBlur = 8;
      this.ctx.shadowColor = this.currentStroke.color;
      this.ctx.stroke();
    } else {
      this.ctx.lineTo(x, y);
      this.ctx.stroke();
    }

    if (this.rainbowMode) {
      this.rainbowHue = (this.rainbowHue + 2) % 360;
      const newColor = `hsl(${this.rainbowHue}, 100%, 55%)`;
      this.currentStroke.color = newColor;
    }
  }

  _endStroke() {
    if (this.currentStroke && this.currentStroke.points.length > 1) {
      this.strokes.push({ ...this.currentStroke });
      if (this.strokes.length > this.maxUndo) this.strokes.shift();
    }
    this.isDrawing = false;
    this.currentStroke = null;
    this.lastPoint = null;
    this.velocity = 0;
    this.ctx.shadowBlur = 0;
  }

  setColor(color) {
    this.currentColor = color;
    this.rainbowMode = false;
  }

  setRainbowMode(enabled) {
    this.rainbowMode = enabled;
  }

  undo() {
    if (this.strokes.length === 0) return;
    this.strokes.pop();
    this._redraw();
  }

  clear() {
    this.strokes = [];
    this.currentStroke = null;
    this.isDrawing = false;
    this.lastPoint = null;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  _redraw() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const stroke of this.strokes) {
      this._drawStoredStroke(stroke);
    }
  }

  _drawStoredStroke(stroke) {
    if (stroke.points.length < 2) return;
    this.ctx.beginPath();
    this.ctx.strokeStyle = stroke.color;
    this.ctx.lineWidth = stroke.width;
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.ctx.shadowBlur = 6;
    this.ctx.shadowColor = stroke.color;
    this.ctx.moveTo(stroke.points[0].x, stroke.points[0].y);

    for (let i = 1; i < stroke.points.length - 1; i++) {
      const xc = (stroke.points[i].x + stroke.points[i + 1].x) / 2;
      const yc = (stroke.points[i].y + stroke.points[i + 1].y) / 2;
      this.ctx.quadraticCurveTo(stroke.points[i].x, stroke.points[i].y, xc, yc);
    }
    const last = stroke.points[stroke.points.length - 1];
    this.ctx.lineTo(last.x, last.y);
    this.ctx.stroke();
    this.ctx.shadowBlur = 0;
  }

  drawLandmarks(landmarks) {
    if (!landmarks || !this._initialized) return;

    const connections = [
      [0,1],[1,2],[2,3],[3,4],
      [0,5],[5,6],[6,7],[7,8],
      [5,9],[9,10],[10,11],[11,12],
      [9,13],[13,14],[14,15],[15,16],
      [13,17],[0,17],[17,18],[18,19],[19,20]
    ];

    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(0,240,255,0.25)';
    this.ctx.lineWidth = 1.5;
    this.ctx.shadowBlur = 0;

    for (const [s, e] of connections) {
      const p1 = landmarks[s];
      const p2 = landmarks[e];
      this.ctx.beginPath();
      this.ctx.moveTo(p1.x * this._logicalW, p1.y * this._logicalH);
      this.ctx.lineTo(p2.x * this._logicalW, p2.y * this._logicalH);
      this.ctx.stroke();
    }

    this.ctx.fillStyle = 'rgba(0,240,255,0.5)';
    for (const lm of landmarks) {
      this.ctx.beginPath();
      this.ctx.arc(lm.x * this._logicalW, lm.y * this._logicalH, 3, 0, Math.PI * 2);
      this.ctx.fill();
    }

    this.ctx.restore();
  }

  // FIX: Remove auto-end in update() — stroke ends via gesture_end event
  update(deltaTime) {
    // No-op — stroke lifecycle managed by gesture events
  }

  getStrokeCount() {
    return this.strokes.length;
  }

  getCanvas() {
    return this.canvas;
  }
}
