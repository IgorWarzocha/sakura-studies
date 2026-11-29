(function () {
  'use strict';

  window.SakuraLandscape = window.SakuraLandscape || {};

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function quinticEaseInOut(t) {
    const x = clamp(t, 0, 1);
    return x * x * x * (x * (x * 6 - 15) + 10);
  }

  function readVec3(v, fallback) {
    if (!v) return fallback.slice();
    if (Array.isArray(v) && v.length >= 3) {
      return [Number(v[0]) || 0, Number(v[1]) || 0, Number(v[2]) || 0];
    }
    if (typeof v.x === 'number' && typeof v.y === 'number' && typeof v.z === 'number') {
      return [v.x, v.y, v.z];
    }
    return fallback.slice();
  }

  function isEditableTarget(el) {
    if (!el || !el.tagName) return false;
    const tag = el.tagName.toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!el.isContentEditable;
  }

  /**
   * Dual-mode 1st-Person Voxel Valley Explorer + Scenic Aerial Orbit Controls.
   *
   * @param {object} THREE
   * @param {THREE.PerspectiveCamera} camera
   * @param {Function} OrbitControls
   * @param {HTMLElement} domElement
   * @param {object} world - ChunkedVoxelWorld instance
   * @param {object} meta - Valley metadata (spawn, landmarks, bellTower, waterWorldY, riverCenterX, riverHalfWidth)
   * @param {object} callbacks
   */
  function createExplorerControls(THREE, camera, OrbitControls, domElement, world, meta, callbacks) {
    const cb = callbacks || {};
    const safeMeta = meta || {};
    const voxelSize = (world && world.voxelSize) ? world.voxelSize : 0.22;
    const maxValleyCoord = world && world.halfX ? (world.halfX - 4.5) * voxelSize : 38.5;

    // Player capsule & movement parameters
    const EYE_HEIGHT = 1.64;
    const PLAYER_RADIUS = 0.28;
    const BODY_CHECK_HEIGHT = 1.55;
    const HEADROOM_REQ = 1.42;
    const MAX_STEP_UP = 0.72;
    const WALK_SPEED = 5.0;
    const SPRINT_SPEED = 8.6;
    const JUMP_VELOCITY = 5.2;
    const GRAVITY = 13.5;
    const PITCH_MIN = -1.35;
    const PITCH_MAX = 1.38;
    const KEY_TURN_SPEED = 1.95;
    const WALK_STRIDE = 1.85;
    const SPRINT_STRIDE = 2.35;
    const HEAD_BOB_AMP = 0.028;

    // Scenic OrbitControls setup (kept disabled while in 1st-person 'walk' mode)
    const orbit = new OrbitControls(camera, domElement);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.065;
    orbit.rotateSpeed = 0.72;
    orbit.zoomSpeed = 0.92;
    orbit.panSpeed = 0.85;
    orbit.screenSpacePanning = false;
    orbit.minDistance = 2.5;
    orbit.maxDistance = 125;
    orbit.minPolarAngle = 0.06;
    orbit.maxPolarAngle = Math.PI * 0.492;
    orbit.autoRotate = false;
    orbit.autoRotateSpeed = 0.42;
    orbit.enabled = false;

    let autoRotateDesired = false;

    // Resolve initial walk spawn pose
    const spawnPos = readVec3(safeMeta.spawn && safeMeta.spawn.pos, [0, 4.0, 22.0]);
    const initialFloor = world
      ? world.getGroundHeightAtWorld(spawnPos[0], spawnPos[2], spawnPos[1] + 1.8, 2.6, HEADROOM_REQ)
      : 0;

    let mode = 'walk';
    let posX = spawnPos[0];
    let posZ = spawnPos[2];
    let feetY = initialFloor > 0 ? initialFloor : spawnPos[1];
    let displayFeetY = feetY;
    let velX = 0;
    let velZ = 0;
    let velY = 0;
    let onGround = true;
    let coyoteTimer = 0;

    let yaw = (safeMeta.spawn && typeof safeMeta.spawn.yaw === 'number') ? safeMeta.spawn.yaw : 0;
    let pitch = (safeMeta.spawn && typeof safeMeta.spawn.pitch === 'number') ? clamp(safeMeta.spawn.pitch, PITCH_MIN, PITCH_MAX) : 0.06;

    let lastValidWalkX = posX;
    let lastValidWalkY = feetY;
    let lastValidWalkZ = posZ;

    // Stride & head-bob tracking
    let strideDist = 0;
    let bobPhase = 0;
    let bobWeight = 0;
    let bobOffset = 0;
    let isMoving = false;
    let isSprinting = false;
    let currentSurfaceTag = (window.SakuraLandscape.SURF && window.SakuraLandscape.SURF.GRASS) || 0;

    // Contextual interaction tracking
    let activeInteraction = null; // 'bell' | 'lantern' | null
    let activeLanternX = 0;
    let lastEmittedPrompt = null;
    let interactCooldownUntil = 0;

    // Camera flight tween state (used for aerial landmark teleports & walk->aerial pull-back)
    let tween = null;

    // Input state
    const keysDown = new Set();
    let jumpQueued = false;
    const dragLook = {
      active: false,
      pointerId: null,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      moved: false,
      pointerType: 'mouse'
    };

    let lastUpdateTimeMs = performance.now();

    function emitInteractionPrompt(textOrNull) {
      const normalized = textOrNull || null;
      if (normalized !== lastEmittedPrompt) {
        lastEmittedPrompt = normalized;
        if (typeof cb.onInteractionPrompt === 'function') {
          cb.onInteractionPrompt(normalized);
        }
      }
    }

    function applyWalkCameraPose() {
      camera.position.set(posX, displayFeetY + EYE_HEIGHT + bobOffset, posZ);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = yaw;
      camera.rotation.x = pitch;
      camera.rotation.z = 0;
    }

    function requestPointerLock() {
      if (!domElement || typeof domElement.requestPointerLock !== 'function') return;
      if (mode !== 'walk') return;
      try {
        const maybePromise = domElement.requestPointerLock();
        if (maybePromise && typeof maybePromise.catch === 'function') {
          maybePromise.catch(function () {});
        }
      } catch (_) {
        // Ignore browser gesture/cooldown restrictions cleanly
      }
    }

    function exitPointerLock() {
      if (document.pointerLockElement === domElement && typeof document.exitPointerLock === 'function') {
        try {
          document.exitPointerLock();
        } catch (_) {}
      }
    }

    function isDeepUnfordableWater(wx, floorY, wz) {
      if (typeof safeMeta.waterWorldY === 'number' && floorY < safeMeta.waterWorldY - 0.50) {
        return true;
      }
      if (!world || !window.SakuraLandscape.MAT) return false;
      const g = world.toGrid(wx, floorY + 0.62, wz);
      return world.getType(g[0], g[1], g[2]) === window.SakuraLandscape.MAT.WATER;
    }

    function canOccupyHorizontal(testX, testZ, refFeetY) {
      if (!world) return true;
      if (Math.abs(testX) > maxValleyCoord || Math.abs(testZ) > maxValleyCoord) {
        return false;
      }
      if (world.isBlockedAtWorld(testX, refFeetY, refFeetY + BODY_CHECK_HEIGHT, testZ, PLAYER_RADIUS)) {
        return false;
      }
      const nextFloor = world.getGroundHeightAtWorld(testX, testZ, refFeetY, MAX_STEP_UP, HEADROOM_REQ);
      if (nextFloor <= 0) return false;
      if (nextFloor - refFeetY > MAX_STEP_UP + 0.04) return false;
      // Prevent stepping off a steep bank directly into deep un-fordable water
      if (nextFloor < refFeetY - 0.30 && isDeepUnfordableWater(testX, nextFloor, testZ)) {
        return false;
      }
      return true;
    }

    function resolveSurfaceTag(wx, fy, wz) {
      let tag = world ? world.getSurfaceTagAtWorld(wx, wz) : 0;
      const MAT = window.SakuraLandscape.MAT;
      const SURF = window.SakuraLandscape.SURF;
      if (world && MAT && SURF) {
        const ankle = world.toGrid(wx, fy + 0.06, wz);
        if (world.getType(ankle[0], ankle[1], ankle[2]) === MAT.WATER) {
          tag = SURF.WATER;
        }
      }
      return tag;
    }

    function findNearestWalkableGround(targetX, targetZ, preferredY) {
      if (!world) {
        return { x: targetX, y: Math.max(0, preferredY || 0), z: targetZ };
      }

      const clampedX = clamp(targetX, -maxValleyCoord + 0.5, maxValleyCoord - 0.5);
      const clampedZ = clamp(targetZ, -maxValleyCoord + 0.5, maxValleyCoord - 0.5);
      const radii = [0, 0.75, 1.5, 2.4, 3.6, 5.0, 6.8];

      for (let rIdx = 0; rIdx < radii.length; rIdx++) {
        const r = radii[rIdx];
        const samples = r === 0 ? 1 : 10;
        for (let s = 0; s < samples; s++) {
          const ang = (s / samples) * Math.PI * 2;
          const cx = clampedX + (r === 0 ? 0 : Math.cos(ang) * r);
          const cz = clampedZ + (r === 0 ? 0 : Math.sin(ang) * r);
          if (Math.abs(cx) > maxValleyCoord || Math.abs(cz) > maxValleyCoord) continue;

          let gy = 0;
          if (typeof preferredY === 'number' && preferredY < 500) {
            gy = world.getGroundHeightAtWorld(cx, cz, preferredY + 3.2, 2.0, HEADROOM_REQ);
          }
          if (gy <= 0) {
            gy = world.getGroundHeightAtWorld(cx, cz, 999, 0, HEADROOM_REQ);
          }
          if (gy <= 0) continue;
          if (isDeepUnfordableWater(cx, gy, cz)) continue;
          if (world.isBlockedAtWorld(cx, gy, gy + BODY_CHECK_HEIGHT, cz, PLAYER_RADIUS)) continue;

          return { x: cx, y: gy, z: cz };
        }
      }

      return null;
    }

    function startAerialTween(toPos, toTarget, durationMs) {
      tween = {
        startMs: performance.now(),
        durationMs: Math.max(120, durationMs || 950),
        fromPos: [camera.position.x, camera.position.y, camera.position.z],
        toPos: [toPos[0], toPos[1], toPos[2]],
        fromTarget: [orbit.target.x, orbit.target.y, orbit.target.z],
        toTarget: [toTarget[0], toTarget[1], toTarget[2]]
      };
    }

    function evaluateContextualInteractions() {
      if (mode !== 'walk') {
        activeInteraction = null;
        emitInteractionPrompt(null);
        return;
      }

      let nearBell = false;
      if (safeMeta.bellTower) {
        const rawBell = safeMeta.bellTower.triggerPos || safeMeta.bellTower.center || safeMeta.bellTower.pos;
        if (rawBell) {
          const bx = Array.isArray(rawBell) ? rawBell[0] : rawBell.x;
          const hasY = Array.isArray(rawBell) ? rawBell.length >= 3 : typeof rawBell.y === 'number';
          const by = hasY ? (Array.isArray(rawBell) ? rawBell[1] : rawBell.y) : (feetY + 1.0);
          const bz = Array.isArray(rawBell) ? (rawBell.length >= 3 ? rawBell[2] : rawBell[1]) : rawBell.z;
          const dist3D = Math.hypot(posX - bx, (feetY + 1.0) - by, posZ - bz);
          const distXZ = Math.hypot(posX - bx, posZ - bz);
          if (dist3D < 4.8 || (distXZ < 4.8 && Math.abs((feetY + 1.0) - by) < 4.2)) {
            nearBell = true;
          }
        }
      }

      if (nearBell) {
        activeInteraction = 'bell';
        emitInteractionPrompt('[E] Ring the Shrine Bonshō Bell');
        return;
      }

      if (
        typeof safeMeta.waterWorldY === 'number' &&
        typeof safeMeta.riverCenterX === 'function' &&
        typeof safeMeta.riverHalfWidth === 'function'
      ) {
        const gz = Math.round(posZ / voxelSize);
        const riverCenterXWorld = safeMeta.riverCenterX(gz) * voxelSize;
        const riverHalfWidthWorld = safeMeta.riverHalfWidth(gz) * voxelSize;
        if (
          Math.abs(feetY - safeMeta.waterWorldY) < 1.8 &&
          Math.abs(posX - riverCenterXWorld) <= riverHalfWidthWorld + 3.2
        ) {
          activeInteraction = 'lantern';
          activeLanternX = riverCenterXWorld;
          emitInteractionPrompt('[E] Float a Tōrō Nagashi Wish Lantern');
          return;
        }
      }

      activeInteraction = null;
      emitInteractionPrompt(null);
    }

    function triggerInteract() {
      if (mode !== 'walk' || !activeInteraction) return false;
      const now = performance.now();
      if (now < interactCooldownUntil) return false;
      interactCooldownUntil = now + 420;

      if (activeInteraction === 'bell') {
        if (typeof cb.onRingBell === 'function') cb.onRingBell();
        return true;
      }
      if (activeInteraction === 'lantern') {
        if (typeof cb.onReleaseLantern === 'function') {
          cb.onReleaseLantern(activeLanternX, posZ);
        }
        return true;
      }
      return false;
    }

    function setMode(nextMode, immediate) {
      const normalized = nextMode === 'aerial' ? 'aerial' : 'walk';
      const isImmediate = immediate === true || (immediate && immediate.immediate === true);

      if (normalized === mode) {
        return mode;
      }

      if (normalized === 'aerial') {
        // Switching 'walk' -> 'aerial': pull smoothly +14m back and +9m up along horizontal look vector
        exitPointerLock();
        dragLook.active = false;
        jumpQueued = false;

        const fwdX = -Math.sin(yaw);
        const fwdZ = -Math.cos(yaw);
        const cosP = Math.cos(pitch);
        const look3DX = fwdX * cosP;
        const look3DY = Math.sin(pitch);
        const look3DZ = fwdZ * cosP;

        const eyeY = displayFeetY + EYE_HEIGHT + bobOffset;
        orbit.target.set(
          posX + look3DX * 6.0,
          eyeY + look3DY * 6.0,
          posZ + look3DZ * 6.0
        );

        const destX = clamp(posX - fwdX * 14.0, -64, 64);
        const destZ = clamp(posZ - fwdZ * 14.0, -64, 64);
        const groundAtDest = world ? world.getTopSolidWorldY(destX, destZ) : 0;
        const destY = Math.max(displayFeetY + EYE_HEIGHT + 9.0, groundAtDest + 4.5);
        const targetDest = [posX, displayFeetY + 1.15, posZ];

        mode = 'aerial';
        orbit.enabled = true;
        orbit.autoRotate = autoRotateDesired;
        emitInteractionPrompt(null);

        if (isImmediate) {
          tween = null;
          camera.position.set(destX, destY, destZ);
          orbit.target.set(targetDest[0], targetDest[1], targetDest[2]);
          orbit.update();
        } else {
          startAerialTween([destX, destY, destZ], targetDest, 880);
        }
      } else {
        // Switching 'aerial' -> 'walk': drop onto nearest walkable ground near controls.target
        tween = null;
        const lookDx = orbit.target.x - camera.position.x;
        const lookDz = orbit.target.z - camera.position.z;
        if (Math.hypot(lookDx, lookDz) > 0.001) {
          yaw = Math.atan2(-lookDx, -lookDz);
        }
        pitch = 0.04;

        const found = findNearestWalkableGround(orbit.target.x, orbit.target.z, orbit.target.y);
        if (found) {
          posX = found.x;
          feetY = found.y;
          posZ = found.z;
          lastValidWalkX = posX;
          lastValidWalkY = feetY;
          lastValidWalkZ = posZ;
        } else {
          posX = lastValidWalkX;
          feetY = lastValidWalkY;
          posZ = lastValidWalkZ;
        }

        displayFeetY = feetY;
        velX = 0;
        velZ = 0;
        velY = 0;
        onGround = true;
        strideDist = 0;
        bobOffset = 0;
        bobWeight = 0;

        orbit.enabled = false;
        mode = 'walk';
        applyWalkCameraPose();
        evaluateContextualInteractions();
      }

      if (typeof cb.onModeChange === 'function') {
        cb.onModeChange(mode);
      }
      return mode;
    }

    function getMode() {
      return mode;
    }

    function setAutoRotate(enabled) {
      autoRotateDesired = !!enabled;
      orbit.autoRotate = autoRotateDesired && mode === 'aerial';
    }

    function teleportToLandmark(key, immediate) {
      if (!safeMeta.landmarks || !safeMeta.landmarks[key]) return false;
      const lm = safeMeta.landmarks[key];

      if (lm.walkPos) {
        const wp = readVec3(lm.walkPos, [lastValidWalkX, lastValidWalkY, lastValidWalkZ]);
        const verifiedWalkY = (world && world.getGroundHeightAtWorld(wp[0], wp[2], wp[1] + 1.5, 2.0, HEADROOM_REQ)) || wp[1];
        lastValidWalkX = wp[0];
        lastValidWalkY = verifiedWalkY;
        lastValidWalkZ = wp[2];
      }

      if (mode === 'walk') {
        const wp = readVec3(lm.walkPos, [posX, feetY, posZ]);
        const verifiedY = (world && world.getGroundHeightAtWorld(wp[0], wp[2], wp[1] + 1.5, 2.0, HEADROOM_REQ)) || wp[1];
        posX = wp[0];
        posZ = wp[2];
        feetY = verifiedY;
        displayFeetY = verifiedY;
        velX = 0;
        velZ = 0;
        velY = 0;
        onGround = true;
        coyoteTimer = 0.1;
        strideDist = 0;
        bobOffset = 0;
        bobWeight = 0;
        yaw = typeof lm.walkYaw === 'number' ? lm.walkYaw : yaw;
        pitch = typeof lm.walkPitch === 'number' ? clamp(lm.walkPitch, PITCH_MIN, PITCH_MAX) : 0.05;
        currentSurfaceTag = resolveSurfaceTag(posX, feetY, posZ);
        applyWalkCameraPose();
        evaluateContextualInteractions();
        return true;
      }

      // In 'aerial' mode: animate or jump camera.position -> lm.aerialPos & orbit.target -> lm.aerialTarget
      const aerialPos = readVec3(lm.aerialPos, [lastValidWalkX, lastValidWalkY + 14, lastValidWalkZ + 18]);
      const aerialTarget = readVec3(lm.aerialTarget, [lastValidWalkX, lastValidWalkY + 1.5, lastValidWalkZ]);

      if (immediate === true) {
        tween = null;
        camera.position.set(aerialPos[0], aerialPos[1], aerialPos[2]);
        orbit.target.set(aerialTarget[0], aerialTarget[1], aerialTarget[2]);
        orbit.update();
      } else {
        startAerialTween(aerialPos, aerialTarget, 1150);
      }
      return true;
    }

    function setPlayerPose(x, y, z, nextYaw, nextPitch) {
      if (typeof x === 'number') posX = x;
      if (typeof z === 'number') posZ = z;

      if (typeof y === 'number' && !Number.isNaN(y)) {
        const checkedY = world
          ? world.getGroundHeightAtWorld(posX, posZ, y + 1.5, 2.0, HEADROOM_REQ)
          : 0;
        feetY = checkedY > 0 ? checkedY : y;
      } else if (world) {
        feetY = world.getGroundHeightAtWorld(posX, posZ, 999, 0, HEADROOM_REQ) || feetY;
      }

      displayFeetY = feetY;
      velX = 0;
      velZ = 0;
      velY = 0;
      onGround = true;
      strideDist = 0;
      bobOffset = 0;

      if (!isDeepUnfordableWater(posX, feetY, posZ)) {
        lastValidWalkX = posX;
        lastValidWalkY = feetY;
        lastValidWalkZ = posZ;
      }

      if (typeof nextYaw === 'number') yaw = nextYaw;
      if (typeof nextPitch === 'number') pitch = clamp(nextPitch, PITCH_MIN, PITCH_MAX);

      currentSurfaceTag = resolveSurfaceTag(posX, feetY, posZ);
      if (mode === 'walk') {
        applyWalkCameraPose();
        evaluateContextualInteractions();
      }
    }

    function getPlayerState() {
      return {
        mode: mode,
        x: posX,
        y: displayFeetY,
        feetY: feetY,
        eyeY: displayFeetY + EYE_HEIGHT + bobOffset,
        z: posZ,
        yaw: yaw,
        pitch: pitch,
        onGround: onGround,
        isMoving: isMoving,
        isSprinting: isSprinting,
        surfaceTag: currentSurfaceTag,
        pointerLocked: document.pointerLockElement === domElement,
        interaction: activeInteraction,
        cameraPosition: camera.position,
        target: orbit.target
      };
    }

    function stepWalkPhysics(dt) {
      // Smooth keyboard yaw turning via Left/Right arrows
      const turnInput = (keysDown.has('ArrowLeft') ? 1 : 0) - (keysDown.has('ArrowRight') ? 1 : 0);
      if (turnInput !== 0) {
        yaw += turnInput * KEY_TURN_SPEED * dt;
      }

      // WASD + Up/Down movement relative to horizontal camera yaw
      const forwardInput =
        (keysDown.has('KeyW') || keysDown.has('ArrowUp') ? 1 : 0) -
        (keysDown.has('KeyS') || keysDown.has('ArrowDown') ? 1 : 0);
      const strafeInput =
        (keysDown.has('KeyD') ? 1 : 0) -
        (keysDown.has('KeyA') ? 1 : 0);

      isSprinting = keysDown.has('ShiftLeft') || keysDown.has('ShiftRight');
      const targetSpeed = isSprinting ? SPRINT_SPEED : WALK_SPEED;

      let wishVx = 0;
      let wishVz = 0;
      if (forwardInput !== 0 || strafeInput !== 0) {
        const invLen = 1 / Math.hypot(forwardInput, strafeInput);
        const nf = forwardInput * invLen;
        const ns = strafeInput * invLen;
        const fwdX = -Math.sin(yaw);
        const fwdZ = -Math.cos(yaw);
        const rightX = Math.cos(yaw);
        const rightZ = -Math.sin(yaw);
        wishVx = (fwdX * nf + rightX * ns) * targetSpeed;
        wishVz = (fwdZ * nf + rightZ * ns) * targetSpeed;
      }

      const accelBlend = 1 - Math.exp(-dt * (onGround ? 22 : 9));
      velX += (wishVx - velX) * accelBlend;
      velZ += (wishVz - velZ) * accelBlend;

      const prevX = posX;
      const prevZ = posZ;

      const totalDx = velX * dt;
      const totalDz = velZ * dt;
      const moveMag = Math.hypot(totalDx, totalDz);

      if (moveMag > 0.00005) {
        // Sub-step horizontal motion so sprinting never tunnels past thin 0.22m railings
        const steps = Math.max(1, Math.min(4, Math.ceil(moveMag / 0.14)));
        const stepDx = totalDx / steps;
        const stepDz = totalDz / steps;

        for (let s = 0; s < steps; s++) {
          const testX = posX + stepDx;
          if (canOccupyHorizontal(testX, posZ, feetY)) {
            posX = testX;
          } else {
            velX = 0;
          }

          const testZ = posZ + stepDz;
          if (canOccupyHorizontal(posX, testZ, feetY)) {
            posZ = testZ;
          } else {
            velZ = 0;
          }
        }
      }

      // Jump initiation (with short coyote grace window on steps/terraces)
      const wantsJump = jumpQueued || keysDown.has('Space');
      jumpQueued = false;
      if (wantsJump && (onGround || coyoteTimer > 0)) {
        const overheadBlocked = world
          ? world.isBlockedAtWorld(posX, feetY + 0.45, feetY + EYE_HEIGHT + 0.14, posZ, PLAYER_RADIUS * 0.9)
          : false;
        if (!overheadBlocked) {
          velY = JUMP_VELOCITY;
          onGround = false;
          coyoteTimer = 0;
        }
      }

      // 3D voxel floor following + vertical gravity
      const targetFloorY = world
        ? world.getGroundHeightAtWorld(posX, posZ, feetY, MAX_STEP_UP, HEADROOM_REQ)
        : 0;

      if (onGround) {
        coyoteTimer = 0.10;
        if (targetFloorY > 0 && (feetY - targetFloorY) <= 0.76) {
          feetY = targetFloorY;
          velY = 0;
        } else {
          // Walked off a higher terrace or boulder — fall smoothly under gravity
          onGround = false;
        }
      }

      if (!onGround) {
        coyoteTimer = Math.max(0, coyoteTimer - dt);
        const prevVelY = velY;
        velY -= GRAVITY * dt;
        let nextFeetY = feetY + velY * dt;

        // Check ceiling bump while rising
        if (velY > 0 && world && world.isBlockedAtWorld(posX, nextFeetY + 0.45, nextFeetY + EYE_HEIGHT + 0.08, posZ, PLAYER_RADIUS * 0.9)) {
          velY = 0;
          nextFeetY = feetY;
        }

        const airFloorY = world
          ? world.getGroundHeightAtWorld(posX, posZ, Math.max(feetY, nextFeetY), MAX_STEP_UP, HEADROOM_REQ)
          : 0;

        if (velY <= 0 && airFloorY > 0 && nextFeetY <= airFloorY) {
          feetY = airFloorY;
          velY = 0;
          onGround = true;
          coyoteTimer = 0.10;
          currentSurfaceTag = resolveSurfaceTag(posX, feetY, posZ);
          if (prevVelY < -2.4 && typeof cb.onFootstep === 'function') {
            cb.onFootstep(currentSurfaceTag, isSprinting);
          }
        } else {
          feetY = Math.max(0.22, nextFeetY);
        }
      }

      // Smooth vertical interpolation so climbing 0.22m stone steps & bridges never snaps
      const smoothRate = onGround ? 18 : 28;
      displayFeetY += (feetY - displayFeetY) * (1 - Math.exp(-dt * smoothRate));

      // Cache safe walkable ground pose for future aerial -> walk transitions
      if (onGround && !isDeepUnfordableWater(posX, feetY, posZ)) {
        lastValidWalkX = posX;
        lastValidWalkY = feetY;
        lastValidWalkZ = posZ;
      }

      // Stride distance, footsteps & gentle head-bob
      const movedHoriz = Math.hypot(posX - prevX, posZ - prevZ);
      isMoving = onGround && movedHoriz > 0.0015;
      currentSurfaceTag = resolveSurfaceTag(posX, feetY, posZ);

      if (isMoving) {
        const strideLen = isSprinting ? SPRINT_STRIDE : WALK_STRIDE;
        strideDist += movedHoriz;
        bobPhase += (movedHoriz / strideLen) * Math.PI * 2;
        bobWeight += (1 - bobWeight) * (1 - Math.exp(-dt * 14));

        if (strideDist >= strideLen) {
          strideDist %= strideLen;
          if (typeof cb.onFootstep === 'function') {
            cb.onFootstep(currentSurfaceTag, isSprinting);
          }
        }
      } else {
        bobWeight += (0 - bobWeight) * (1 - Math.exp(-dt * 12));
        if (strideDist > 0.95) {
          strideDist = 0.65;
        }
      }

      bobOffset = Math.sin(bobPhase) * HEAD_BOB_AMP * bobWeight;
      applyWalkCameraPose();
      evaluateContextualInteractions();
    }

    function stepAerialControls(dt) {
      isMoving = false;
      isSprinting = keysDown.has('ShiftLeft') || keysDown.has('ShiftRight');

      const panFwd =
        (keysDown.has('KeyW') || keysDown.has('ArrowUp') ? 1 : 0) -
        (keysDown.has('KeyS') || keysDown.has('ArrowDown') ? 1 : 0);
      const panRight =
        (keysDown.has('KeyD') || keysDown.has('ArrowRight') ? 1 : 0) -
        (keysDown.has('KeyA') || keysDown.has('ArrowLeft') ? 1 : 0);

      if (panFwd !== 0 || panRight !== 0) {
        // Manual WASD panning cancels any active landmark fly-to tween
        tween = null;
        isMoving = true;

        let dx = orbit.target.x - camera.position.x;
        let dz = orbit.target.z - camera.position.z;
        const horizLen = Math.hypot(dx, dz);
        if (horizLen > 0.0001) {
          dx /= horizLen;
          dz /= horizLen;
        } else {
          dx = 0;
          dz = -1;
        }
        const rx = -dz;
        const rz = dx;

        const invInput = 1 / Math.hypot(panFwd, panRight);
        const nf = panFwd * invInput;
        const nr = panRight * invInput;

        const camDist = camera.position.distanceTo(orbit.target);
        const basePanSpeed = clamp(camDist * 0.58, 10.0, 38.0) * (isSprinting ? 1.75 : 1.0);
        const moveX = (dx * nf + rx * nr) * basePanSpeed * dt;
        const moveZ = (dz * nf + rz * nr) * basePanSpeed * dt;

        const nextTargetX = clamp(orbit.target.x + moveX, -48, 48);
        const nextTargetZ = clamp(orbit.target.z + moveZ, -48, 48);
        const appliedX = nextTargetX - orbit.target.x;
        const appliedZ = nextTargetZ - orbit.target.z;

        orbit.target.x = nextTargetX;
        orbit.target.z = nextTargetZ;
        camera.position.x += appliedX;
        camera.position.z += appliedZ;
      }

      if (tween) {
        const now = performance.now();
        const rawT = (now - tween.startMs) / tween.durationMs;
        const e = quinticEaseInOut(rawT);

        camera.position.set(
          tween.fromPos[0] + (tween.toPos[0] - tween.fromPos[0]) * e,
          tween.fromPos[1] + (tween.toPos[1] - tween.fromPos[1]) * e,
          tween.fromPos[2] + (tween.toPos[2] - tween.fromPos[2]) * e
        );
        orbit.target.set(
          tween.fromTarget[0] + (tween.toTarget[0] - tween.fromTarget[0]) * e,
          tween.fromTarget[1] + (tween.toTarget[1] - tween.fromTarget[1]) * e,
          tween.fromTarget[2] + (tween.toTarget[2] - tween.fromTarget[2]) * e
        );

        if (rawT >= 1) {
          tween = null;
        }
      }

      orbit.update();
    }

    function update(dtArg) {
      const now = performance.now();
      let dt = typeof dtArg === 'number' && !Number.isNaN(dtArg)
        ? dtArg
        : (now - lastUpdateTimeMs) * 0.001;
      lastUpdateTimeMs = now;
      dt = clamp(dt, 0.0005, 0.08);

      if (mode === 'walk') {
        stepWalkPhysics(dt);
      } else {
        stepAerialControls(dt);
      }
    }

    // =========================================================================
    // DOM & WINDOW INPUT LISTENERS
    // =========================================================================
    function onKeyDown(e) {
      if (isEditableTarget(e.target)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const code = e.code;

      if (code === 'Tab' || code === 'KeyV') {
        if (code === 'Tab') e.preventDefault();
        if (!e.repeat) {
          setMode(mode === 'walk' ? 'aerial' : 'walk');
        }
        return;
      }

      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      if (code === 'Space' && !e.repeat && mode === 'walk') {
        jumpQueued = true;
      }

      if ((code === 'KeyE' || code === 'KeyR') && !e.repeat && mode === 'walk') {
        triggerInteract();
      }

      keysDown.add(code);
    }

    function onKeyUp(e) {
      keysDown.delete(e.code);
    }

    function clearHeldInputs() {
      keysDown.clear();
      jumpQueued = false;
      dragLook.active = false;
    }

    function onDocumentMouseMove(e) {
      if (mode !== 'walk') return;
      if (document.pointerLockElement !== domElement) return;
      const mx = clamp(e.movementX || 0, -180, 180);
      const my = clamp(e.movementY || 0, -180, 180);
      yaw -= mx * 0.0022;
      pitch = clamp(pitch - my * 0.0020, PITCH_MIN, PITCH_MAX);
    }

    function onPointerDown(e) {
      if (mode === 'aerial') {
        // Manual orbit interaction cancels active camera flight tween
        tween = null;
        return;
      }
      if (e.button !== undefined && e.button !== 0) return;
      if (document.pointerLockElement === domElement) return;

      dragLook.active = true;
      dragLook.pointerId = e.pointerId;
      dragLook.startX = e.clientX;
      dragLook.startY = e.clientY;
      dragLook.lastX = e.clientX;
      dragLook.lastY = e.clientY;
      dragLook.moved = false;
      dragLook.pointerType = e.pointerType || 'mouse';

      if (domElement.setPointerCapture) {
        try {
          domElement.setPointerCapture(e.pointerId);
        } catch (_) {}
      }
    }

    function onPointerMove(e) {
      if (mode !== 'walk') return;
      if (!dragLook.active || e.pointerId !== dragLook.pointerId) return;
      if (document.pointerLockElement === domElement) {
        dragLook.active = false;
        return;
      }

      const dx = e.clientX - dragLook.lastX;
      const dy = e.clientY - dragLook.lastY;
      dragLook.lastX = e.clientX;
      dragLook.lastY = e.clientY;

      const distFromStart = Math.hypot(e.clientX - dragLook.startX, e.clientY - dragLook.startY);
      if (distFromStart > 4 || dragLook.moved) {
        dragLook.moved = true;
        yaw -= dx * 0.0034;
        pitch = clamp(pitch - dy * 0.0030, PITCH_MIN, PITCH_MAX);
      }
    }

    function onPointerUp(e) {
      if (!dragLook.active || e.pointerId !== dragLook.pointerId) return;
      const wasClickWithoutDrag = !dragLook.moved;
      const pType = dragLook.pointerType;
      dragLook.active = false;
      dragLook.pointerId = null;

      if (domElement.releasePointerCapture) {
        try {
          domElement.releasePointerCapture(e.pointerId);
        } catch (_) {}
      }

      if (
        mode === 'walk' &&
        wasClickWithoutDrag &&
        pType !== 'touch' &&
        document.pointerLockElement !== domElement
      ) {
        requestPointerLock();
      }
    }

    function onPointerCancel(e) {
      if (dragLook.active && e.pointerId === dragLook.pointerId) {
        dragLook.active = false;
        dragLook.pointerId = null;
      }
    }

    function onWheel() {
      if (mode === 'aerial') {
        tween = null;
      }
    }

    function onPointerLockChange() {
      const locked = document.pointerLockElement === domElement;
      if (typeof cb.onPointerLockChange === 'function') {
        cb.onPointerLockChange(locked);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeldInputs);
    document.addEventListener('visibilitychange', clearHeldInputs);
    document.addEventListener('mousemove', onDocumentMouseMove);
    document.addEventListener('pointerlockchange', onPointerLockChange);

    if (domElement) {
      domElement.addEventListener('pointerdown', onPointerDown);
      domElement.addEventListener('pointermove', onPointerMove);
      domElement.addEventListener('pointerup', onPointerUp);
      domElement.addEventListener('pointercancel', onPointerCancel);
      domElement.addEventListener('wheel', onWheel, { passive: true });
    }

    // Apply initial first-person spawn pose immediately
    currentSurfaceTag = resolveSurfaceTag(posX, feetY, posZ);
    applyWalkCameraPose();
    evaluateContextualInteractions();

    function dispose() {
      exitPointerLock();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeldInputs);
      document.removeEventListener('visibilitychange', clearHeldInputs);
      document.removeEventListener('mousemove', onDocumentMouseMove);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      if (domElement) {
        domElement.removeEventListener('pointerdown', onPointerDown);
        domElement.removeEventListener('pointermove', onPointerMove);
        domElement.removeEventListener('pointerup', onPointerUp);
        domElement.removeEventListener('pointercancel', onPointerCancel);
        domElement.removeEventListener('wheel', onWheel);
      }
      orbit.dispose();
    }

    return {
      setMode: setMode,
      getMode: getMode,
      setAutoRotate: setAutoRotate,
      teleportToLandmark: teleportToLandmark,
      setPlayerPose: setPlayerPose,
      getPlayerState: getPlayerState,
      requestPointerLock: requestPointerLock,
      exitPointerLock: exitPointerLock,
      triggerInteract: triggerInteract,
      orbitControls: orbit,
      update: update,
      dispose: dispose
    };
  }

  window.SakuraLandscape.createExplorerControls = createExplorerControls;
})();
