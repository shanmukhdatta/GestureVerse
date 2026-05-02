/**
 * SuperpowerEffects - WebGL Particle & 3D Effect System
 * FIXED: updateParticles attract logic, particle velocity reset, missing hull gestures,
 *        comboStartTime init, deactivate order, handleResize camera aspect
 */

import * as THREE from 'three';

export class SuperpowerEffects {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = null;
    this.camera = null;
    this.renderer = null;

    this.activePower = null;
    this.handPosition = new THREE.Vector3(0, 0, 0);
    this.handRotation = new THREE.Euler(0, 0, 0);

    this.comboStartTime = 0; // FIX: init to 0 not undefined

    this.init();
  }

  init() {
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 1000);
    this.camera.position.z = 5;

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      });
    } catch (e) {
      console.error('WebGL not available:', e);
      return;
    }

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setSize(this.canvas.clientWidth || 1280, this.canvas.clientHeight || 720);

    const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
    this.scene.add(ambientLight);

    this.pointLight = new THREE.PointLight(0x00f0ff, 1, 100);
    this.pointLight.position.set(0, 0, 2);
    this.scene.add(this.pointLight);

    this._initAll();
  }

  _initAll() {
    this.initShieldEffect();
    this.initRepulsorEffect();
    this.initLightningEffect();
    this.initPortalEffect();
    this.initFireEffect();
    this.initWebEffect();
    this.initComboEffect();
  }

  // ────────────────────── SHIELD ──────────────────────
  initShieldEffect() {
    this.shieldGroup = new THREE.Group();

    const discGeo = new THREE.RingGeometry(0.8, 1.2, 64);
    const discMat = new THREE.MeshBasicMaterial({ color: 0x00aaff, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
    this.shieldDisc = new THREE.Mesh(discGeo, discMat);
    this.shieldGroup.add(this.shieldDisc);

    const starGeo = new THREE.CircleGeometry(0.6, 5);
    const starMat = new THREE.MeshBasicMaterial({ color: 0x4488ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide });
    this.shieldStar = new THREE.Mesh(starGeo, starMat);
    this.shieldGroup.add(this.shieldStar);

    // Inner rings
    for (let i = 1; i <= 3; i++) {
      const rg = new THREE.RingGeometry(i * 0.25, i * 0.25 + 0.02, 48);
      const rm = new THREE.MeshBasicMaterial({ color: 0x0066cc, transparent: true, opacity: 0.3, side: THREE.DoubleSide });
      this.shieldGroup.add(new THREE.Mesh(rg, rm));
    }

    this.shieldParticles = this._createParticleSystem(200, 0x00aaff);
    this.shieldGroup.add(this.shieldParticles);

    this.shieldGroup.visible = false;
    this.scene.add(this.shieldGroup);
  }

  // ────────────────────── REPULSOR ──────────────────────
  initRepulsorEffect() {
    this.repulsorGroup = new THREE.Group();

    const coreGeo = new THREE.SphereGeometry(0.18, 16, 16);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.9 });
    this.repulsorCore = new THREE.Mesh(coreGeo, coreMat);
    this.repulsorGroup.add(this.repulsorCore);

    const beamGeo = new THREE.CylinderGeometry(0.04, 0.35, 12, 16);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
    this.repulsorBeam = new THREE.Mesh(beamGeo, beamMat);
    this.repulsorBeam.position.z = -6;
    this.repulsorGroup.add(this.repulsorBeam);

    this.repulsorParticles = this._createParticleSystem(120, 0x00ffff);
    this.repulsorGroup.add(this.repulsorParticles);

    this.repulsorGroup.visible = false;
    this.scene.add(this.repulsorGroup);
  }

  // ────────────────────── LIGHTNING ──────────────────────
  initLightningEffect() {
    this.lightningGroup = new THREE.Group();
    this.lightningLines = [];

    for (let i = 0; i < 6; i++) {
      const points = [];
      for (let j = 0; j < 12; j++) {
        points.push(new THREE.Vector3((Math.random() - 0.5) * 2, j * 0.4 - 0.5, (Math.random() - 0.5) * 1.5));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(points);
      const mat = new THREE.LineBasicMaterial({ color: 0xffff88, transparent: true, opacity: 0.85 });
      const line = new THREE.Line(geo, mat);
      this.lightningLines.push(line);
      this.lightningGroup.add(line);
    }

    const glowGeo = new THREE.SphereGeometry(0.35, 16, 16);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffff00, transparent: true, opacity: 0.45 });
    this.lightningGlow = new THREE.Mesh(glowGeo, glowMat);
    this.lightningGroup.add(this.lightningGlow);

    this.lightningGroup.visible = false;
    this.scene.add(this.lightningGroup);
  }

  // ────────────────────── PORTAL ──────────────────────
  initPortalEffect() {
    this.portalGroup = new THREE.Group();

    const ringGeo = new THREE.TorusGeometry(1.1, 0.12, 16, 100);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xff6600, transparent: true, opacity: 0.85 });
    this.portalRing = new THREE.Mesh(ringGeo, ringMat);
    this.portalGroup.add(this.portalRing);

    const vortexGeo = new THREE.CircleGeometry(0.95, 48);
    const vortexMat = new THREE.MeshBasicMaterial({ color: 0xff3300, transparent: true, opacity: 0.28, side: THREE.DoubleSide });
    this.portalVortex = new THREE.Mesh(vortexGeo, vortexMat);
    this.portalGroup.add(this.portalVortex);

    this.portalParticles = this._createParticleSystem(300, 0xff8833);
    this.portalGroup.add(this.portalParticles);

    this.portalGroup.visible = false;
    this.scene.add(this.portalGroup);
  }

  // ────────────────────── FIRE ──────────────────────
  initFireEffect() {
    this.fireGroup = new THREE.Group();
    this.fireSystems = [];
    for (let i = 0; i < 5; i++) {
      const sys = this._createParticleSystem(60, i % 2 === 0 ? 0xff4400 : 0xff8800);
      this.fireSystems.push(sys);
      this.fireGroup.add(sys);
    }
    this.fireGroup.visible = false;
    this.scene.add(this.fireGroup);
  }

  // ────────────────────── WEB ──────────────────────
  initWebEffect() {
    this.webGroup = new THREE.Group();
    this.webStrands = [];

    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(Math.cos(angle) * 2, Math.sin(angle) * 2 + 1, -1.5),
        new THREE.Vector3(Math.cos(angle) * 4, Math.sin(angle) * 3 + 1, -3),
        new THREE.Vector3(Math.cos(angle) * 6, Math.sin(angle) * 4 + 1, -5),
      ]);
      const geo = new THREE.TubeGeometry(curve, 20, 0.025, 8, false);
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
      const strand = new THREE.Mesh(geo, mat);
      this.webStrands.push(strand);
      this.webGroup.add(strand);
    }

    this.webGroup.visible = false;
    this.scene.add(this.webGroup);
  }

  // ────────────────────── COMBO ──────────────────────
  initComboEffect() {
    this.comboGroup = new THREE.Group();
    this.comboParticles = this._createParticleSystem(600, 0xffbe0b);
    this.comboGroup.add(this.comboParticles);

    const shockGeo = new THREE.RingGeometry(0.05, 0.15, 48);
    const shockMat = new THREE.MeshBasicMaterial({ color: 0xffbe0b, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
    this.shockwave = new THREE.Mesh(shockGeo, shockMat);
    this.comboGroup.add(this.shockwave);

    this.comboGroup.visible = false;
    this.scene.add(this.comboGroup);
  }

  // ────────────────────── PARTICLE SYSTEM ──────────────────────
  _createParticleSystem(count, color) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const lifetimes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // FIX: Start all particles at origin, let updateParticles scatter them
      positions[i * 3] = (Math.random() - 0.5) * 0.5;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 0.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.5;

      velocities[i * 3] = (Math.random() - 0.5) * 0.04;
      velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.04;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.04;

      lifetimes[i] = Math.random();
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
    geo.setAttribute('lifetime', new THREE.BufferAttribute(lifetimes, 1));

    const mat = new THREE.PointsMaterial({
      color,
      size: 0.07,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return new THREE.Points(geo, mat);
  }

  // FIX: Robust particle update with all option paths handled
  _updateParticles(particles, deltaTime, options = {}) {
    if (!particles || !particles.geometry) return;

    const positions = particles.geometry.attributes.position.array;
    const velocities = particles.geometry.attributes.velocity.array;
    const lifetimes = particles.geometry.attributes.lifetime.array;
    const count = positions.length / 3;

    const { origin = { x: 0, y: 0, z: 0 }, speed = 0.03, decay = 0.8,
            gravity = 0, attract = null } = options;

    const dt = Math.min(deltaTime / 16, 3); // normalized delta

    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      lifetimes[i] -= 0.005 * dt * decay;

      if (lifetimes[i] <= 0) {
        // Reset particle
        positions[idx] = origin.x + (Math.random() - 0.5) * 0.3;
        positions[idx + 1] = origin.y + (Math.random() - 0.5) * 0.3;
        positions[idx + 2] = origin.z + (Math.random() - 0.5) * 0.3;

        velocities[idx] = (Math.random() - 0.5) * speed;
        velocities[idx + 1] = (Math.random() - 0.5) * speed + (gravity > 0 ? speed * 0.5 : 0);
        velocities[idx + 2] = (Math.random() - 0.5) * speed;

        lifetimes[i] = 0.8 + Math.random() * 0.2;
        continue;
      }

      // FIX: Handle attract option — pull towards attract point
      if (attract) {
        velocities[idx] += (attract.x - positions[idx]) * 0.001 * dt;
        velocities[idx + 1] += (attract.y - positions[idx + 1]) * 0.001 * dt;
        velocities[idx + 2] += (attract.z - positions[idx + 2]) * 0.001 * dt;
      }

      // Gravity
      if (gravity !== 0) {
        velocities[idx + 1] += gravity * 0.001 * dt;
      }

      positions[idx] += velocities[idx] * dt;
      positions[idx + 1] += velocities[idx + 1] * dt;
      positions[idx + 2] += velocities[idx + 2] * dt;
    }

    particles.geometry.attributes.position.needsUpdate = true;
    particles.geometry.attributes.lifetime.needsUpdate = true;
  }

  // ────────────────────── ACTIVATION ──────────────────────
  activate(powerName) {
    this.deactivate(); // FIX: deactivate first always
    this.activePower = powerName;

    const colorMap = {
      shield: 0x00aaff, repulsor: 0x00ffff, lightning: 0xffff00,
      portal: 0xff6600, fire: 0xff4400, web: 0xffffff
    };
    const intensityMap = {
      shield: 2, repulsor: 3.5, lightning: 5, portal: 2.5, fire: 3, web: 1.5
    };

    const groupMap = {
      shield: this.shieldGroup, repulsor: this.repulsorGroup,
      lightning: this.lightningGroup, portal: this.portalGroup,
      fire: this.fireGroup, web: this.webGroup
    };

    if (groupMap[powerName]) {
      groupMap[powerName].visible = true;
      this.pointLight.color.setHex(colorMap[powerName] || 0x00f0ff);
      this.pointLight.intensity = intensityMap[powerName] || 2;
    }
  }

  deactivate() {
    this.activePower = null;
    const groups = [this.shieldGroup, this.repulsorGroup, this.lightningGroup,
                    this.portalGroup, this.fireGroup, this.webGroup, this.comboGroup];
    groups.forEach(g => { if (g) g.visible = false; });
    if (this.pointLight) {
      this.pointLight.intensity = 1;
      this.pointLight.color.setHex(0x00f0ff);
    }
  }

  triggerCombo() {
    if (this.comboGroup) {
      this.comboGroup.visible = true;
      this.comboStartTime = performance.now(); // FIX: was not always set
    }
  }

  // ────────────────────── UPDATE ──────────────────────
  updateHandPosition(landmarks) {
    if (!landmarks || landmarks.length === 0) return;
    const palm = landmarks[9];
    this.handPosition.set(
      (palm.x - 0.5) * 8,
      -(palm.y - 0.5) * 8,
      (palm.z || 0) * 4
    );
    const wrist = landmarks[0];
    const middle = landmarks[12];
    this.handRotation.set(
      Math.atan2(middle.y - wrist.y, Math.abs(middle.z - wrist.z) + 0.01),
      Math.atan2(middle.x - wrist.x, Math.abs(middle.z - wrist.z) + 0.01),
      0
    );
  }

  update(deltaTime, timestamp) {
    if (!this.renderer) return;
    if (!this.activePower && !(this.comboGroup?.visible)) return;

    const time = timestamp * 0.001;

    switch (this.activePower) {
      case 'shield':    this._updateShield(time, deltaTime); break;
      case 'repulsor':  this._updateRepulsor(time, deltaTime); break;
      case 'lightning': this._updateLightning(time, deltaTime); break;
      case 'portal':    this._updatePortal(time, deltaTime); break;
      case 'fire':      this._updateFire(time, deltaTime); break;
      case 'web':       this._updateWeb(time, deltaTime); break;
    }

    if (this.comboGroup?.visible) this._updateCombo(time, deltaTime);

    if (this.pointLight) {
      this.pointLight.position.copy(this.handPosition);
      this.pointLight.position.z += 2;
    }
  }

  _updateShield(time, deltaTime) {
    this.shieldGroup.position.copy(this.handPosition);
    this.shieldGroup.position.z -= 1;
    this.shieldGroup.rotation.copy(this.handRotation);

    this.shieldDisc.rotation.z = time * 1.8;
    this.shieldStar.rotation.z = -time * 2.5;

    const pulse = Math.sin(time * 3) * 0.15 + 0.6;
    this.shieldDisc.material.opacity = pulse;

    this._updateParticles(this.shieldParticles, deltaTime, { origin: { x: 0, y: 0, z: 0 }, speed: 0.03, decay: 0.5 });
  }

  _updateRepulsor(time, deltaTime) {
    this.repulsorGroup.position.copy(this.handPosition);
    this.repulsorGroup.rotation.copy(this.handRotation);

    const pulse = Math.sin(time * 12) * 0.25 + 0.75;
    this.repulsorCore.scale.setScalar(pulse);
    this.repulsorCore.material.opacity = pulse;
    this.repulsorBeam.material.opacity = Math.random() * 0.25 + 0.15;

    this._updateParticles(this.repulsorParticles, deltaTime, { origin: { x: 0, y: 0, z: -1 }, speed: 0.12, decay: 2 });
  }

  _updateLightning(time, deltaTime) {
    this.lightningGroup.position.copy(this.handPosition);
    this.lightningGroup.position.y += 1.2;

    for (const line of this.lightningLines) {
      const positions = line.geometry.attributes.position.array;
      for (let i = 3; i < positions.length; i += 3) {
        positions[i] += (Math.random() - 0.5) * 0.12;
        positions[i + 2] += (Math.random() - 0.5) * 0.12;
      }
      line.geometry.attributes.position.needsUpdate = true;
      line.material.opacity = Math.random() > 0.25 ? 0.85 : 0.1;
    }

    this.lightningGlow.scale.setScalar(Math.sin(time * 18) * 0.2 + 1);
    this.lightningGlow.material.opacity = Math.random() > 0.93 ? 0.9 : this.lightningGlow.material.opacity * 0.88;
  }

  _updatePortal(time, deltaTime) {
    this.portalGroup.position.copy(this.handPosition);
    this.portalGroup.position.z -= 2;

    this.portalRing.rotation.x = Math.sin(time * 0.8) * 0.15;
    this.portalRing.rotation.y = time * 0.6;
    this.portalVortex.rotation.z = -time * 2.5;

    // FIX: Use attract to pull particles into portal
    this._updateParticles(this.portalParticles, deltaTime, {
      origin: { x: 0, y: 0, z: 0 },
      speed: 0.06,
      decay: 0.8,
      attract: { x: 0, y: 0, z: -2 }
    });
  }

  _updateFire(time, deltaTime) {
    const offsets = [
      { x: -0.4, y: 0.6 }, { x: -0.2, y: 0.8 }, { x: 0, y: 0.9 }, { x: 0.2, y: 0.8 }, { x: 0.4, y: 0.6 }
    ];
    for (let i = 0; i < this.fireSystems.length; i++) {
      const sys = this.fireSystems[i];
      sys.position.copy(this.handPosition);
      sys.position.x += offsets[i].x;
      sys.position.y += offsets[i].y;
      this._updateParticles(sys, deltaTime, { origin: { x: 0, y: 0, z: 0 }, speed: 0.05, decay: 1.8, gravity: -0.05 });
    }
  }

  _updateWeb(time, deltaTime) {
    this.webGroup.position.copy(this.handPosition);
    this.webGroup.position.y -= 0.5;
    for (let i = 0; i < this.webStrands.length; i++) {
      this.webStrands[i].rotation.z = Math.sin(time + i * 0.7) * 0.08;
      this.webStrands[i].material.opacity = 0.5 + Math.sin(time * 2 + i) * 0.2;
    }
  }

  _updateCombo(time, deltaTime) {
    const elapsed = (performance.now() - this.comboStartTime) / 1000;
    if (elapsed > 2.5) {
      this.comboGroup.visible = false;
      return;
    }
    this._updateParticles(this.comboParticles, deltaTime, { origin: { x: 0, y: 0, z: 0 }, speed: 0.15, decay: 0.4 });
    const scale = elapsed * 6;
    this.shockwave.scale.setScalar(Math.max(scale, 0.01));
    this.shockwave.material.opacity = Math.max(1 - elapsed / 2.5, 0);
  }

  render() {
    if (!this.renderer || !this.scene || !this.camera) return;
    this.renderer.render(this.scene, this.camera);
  }

  handleResize(width, height) {
    if (!this.camera || !this.renderer) return;
    // FIX: Update camera aspect ratio correctly
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  destroy() {
    try {
      this.renderer?.dispose();
      this.scene?.traverse(obj => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
          else obj.material.dispose();
        }
      });
    } catch (e) {}
  }
}
