import * as THREE from 'three';

const EYE_HEIGHT = 4.6;
const WALK_SPEED = 14.0;
const SPRINT_SPEED = 23.0;
const GRAVITY = 42.0;
const JUMP_VEL = 16.5;

export class PlayerController {
  constructor(camera, domElement, grid, orbitControls, initialWaypoint) {
    this.camera = camera;
    this.domElement = domElement;
    this.grid = grid;
    this.orbitControls = orbitControls;

    this.mode = 'walk'; // 'walk' | 'aerial'
    this.pos = initialWaypoint.pos.clone();
    this.velY = 0;
    this.grounded = true;
    this.yaw = initialWaypoint.yaw || 0;
    this.pitch = initialWaypoint.pitch || 0;
    this.bobPhase = 0;
    this.smoothEyeY = this.pos.y + EYE_HEIGHT;

    this.keys = new Set();
    this.isDraggingLook = false;
    this.lastPointer = { x: 0, y: 0 };
    this.pointerLocked = false;

    this._bindEvents();
    this.syncCameraImmediate();
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (this.mode === 'walk' && e.code === 'Space' && this.grounded) {
        e.preventDefault();
        this.velY = JUMP_VEL;
        this.grounded = false;
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.domElement;
    });

    this.domElement.addEventListener('mousedown', (e) => {
      if (this.mode !== 'walk') return;
      this.isDraggingLook = true;
      this.lastPointer = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('mouseup', () => {
      this.isDraggingLook = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.mode !== 'walk') return;
      if (this.pointerLocked) {
        this.yaw -= e.movementX * 0.0022;
        this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch - e.movementY * 0.0022));
      } else if (this.isDraggingLook) {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        this.lastPointer = { x: e.clientX, y: e.clientY };
        this.yaw -= dx * 0.004;
        this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch - dy * 0.004));
      }
    });

    this.domElement.addEventListener('dblclick', () => {
      if (this.mode === 'walk' && !this.pointerLocked && this.domElement.requestPointerLock) {
        this.domElement.requestPointerLock();
      }
    });
  }

  setMode(newMode) {
    if (this.mode === newMode) return;
    this.mode = newMode;

    if (newMode === 'aerial') {
      if (this.pointerLocked && document.exitPointerLock) {
        document.exitPointerLock();
      }
      this.orbitControls.enabled = true;
      const forward = new THREE.Vector3(-Math.sin(this.yaw), -0.35, -Math.cos(this.yaw)).normalize();
      this.orbitControls.target.set(
        this.pos.x + forward.x * 20,
        this.pos.y + 4,
        this.pos.z + forward.z * 20
      );
      this.camera.position.set(
        this.pos.x - forward.x * 58,
        Math.max(48, this.pos.y + 42),
        this.pos.z - forward.z * 58
      );
      this.orbitControls.update();
    } else {
      this.orbitControls.enabled = false;
      this.syncCameraImmediate();
    }
  }

  goToWaypoint(wp) {
    this.pos.copy(wp.pos);
    const check = this.grid.queryWalkable(this.pos.x, this.pos.z, this.pos.y + 1, 3.0);
    if (check.walkable) this.pos.y = check.floorY;
    this.velY = 0;
    this.grounded = true;
    this.yaw = wp.yaw || 0;
    this.pitch = wp.pitch || 0;
    this.smoothEyeY = this.pos.y + EYE_HEIGHT;

    if (this.mode === 'aerial') {
      const lookDir = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      this.orbitControls.target.copy(this.pos).addScaledVector(lookDir, 18);
      this.orbitControls.target.y += 4;
      this.camera.position.copy(this.pos).addScaledVector(lookDir, -34);
      this.camera.position.y += 24;
      this.orbitControls.update();
    } else {
      this.syncCameraImmediate();
    }
  }

  syncCameraImmediate() {
    this.camera.position.set(this.pos.x, this.smoothEyeY, this.pos.z);
    const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);
  }

  _canStandAt(wx, wz, footY) {
    const offsets = [
      [0, 0],
      [0.65, 0],
      [-0.65, 0],
      [0, 0.65],
      [0, -0.65],
    ];
    let bestFloor = -Infinity;
    let anyWater = false;

    for (const [ox, oz] of offsets) {
      const res = this.grid.queryWalkable(wx + ox, wz + oz, footY, 2.0, 4);
      if (!res.walkable) return { ok: false };
      if (Math.abs(res.floorY - footY) > 2.2 && this.grounded) {
        // Prevent stepping instantaneously up tall walls
        if (res.floorY - footY > 1.8) return { ok: false };
      }
      if (res.floorY > bestFloor) bestFloor = res.floorY;
      if (res.inWater) anyWater = true;
    }
    return { ok: true, floorY: bestFloor, inWater: anyWater };
  }

  update(dt) {
    if (this.mode !== 'walk') {
      this.orbitControls.update();
      return { moving: false, inWater: false };
    }

    let moveForward = 0;
    let moveRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    // Optional Q/E turn for keyboard-only navigation
    if (this.keys.has('KeyQ')) this.yaw += 1.6 * dt;
    if (this.keys.has('KeyE')) this.yaw -= 1.6 * dt;

    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    let dx = fwdX * moveForward + rightX * moveRight;
    let dz = fwdZ * moveForward + rightZ * moveRight;
    const len = Math.hypot(dx, dz);
    const moving = len > 0.01;

    const curCheck = this.grid.queryWalkable(this.pos.x, this.pos.z, this.pos.y, 2.0, 4);
    const inWater = curCheck.inWater;

    if (moving) {
      dx /= len;
      dz /= len;
      const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const speed = (sprinting ? SPRINT_SPEED : WALK_SPEED) * (inWater ? 0.65 : 1.0);
      const stepX = dx * speed * dt;
      const stepZ = dz * speed * dt;

      // Slide cleanly along X and Z independently
      const tryX = this._canStandAt(this.pos.x + stepX, this.pos.z, this.pos.y);
      if (tryX.ok) {
        this.pos.x += stepX;
        if (this.grounded) this.pos.y = tryX.floorY;
      }
      const tryZ = this._canStandAt(this.pos.x, this.pos.z + stepZ, this.pos.y);
      if (tryZ.ok) {
        this.pos.z += stepZ;
        if (this.grounded) this.pos.y = tryZ.floorY;
      }
    }

    // Vertical physics & smooth ground snapping
    const groundCheck = this.grid.queryWalkable(this.pos.x, this.pos.z, this.pos.y, 1.8, 4);
    const groundY = groundCheck.walkable ? groundCheck.floorY : this.pos.y;

    if (!this.grounded) {
      this.velY -= GRAVITY * dt;
      this.pos.y += this.velY * dt;
      if (this.pos.y <= groundY) {
        this.pos.y = groundY;
        this.velY = 0;
        this.grounded = true;
      }
    } else {
      if (this.pos.y - groundY > 2.2) {
        this.grounded = false;
      } else {
        this.pos.y = groundY;
      }
    }

    // Smooth camera eye height & subtle footstep head-bob
    const targetEyeY = this.pos.y + EYE_HEIGHT;
    this.smoothEyeY += (targetEyeY - this.smoothEyeY) * (1 - Math.exp(-14 * dt));
    if (moving && this.grounded) {
      const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      this.bobPhase += dt * (sprinting ? 11.5 : 8.2);
    }
    const bobOffset = moving && this.grounded ? Math.sin(this.bobPhase) * 0.16 : 0;

    this.camera.position.set(this.pos.x, this.smoothEyeY + bobOffset, this.pos.z);
    const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);

    return { moving, inWater };
  }
}
