(function () {
  'use strict';

  window.SakuraLandscape = window.SakuraLandscape || {};

  function boot(deps) {
    const {
      THREE,
      OrbitControls,
      EffectComposer,
      RenderPass,
      UnrealBloomPass,
      ShaderPass,
      OutputPass,
      RoomEnvironment
    } = deps;

    const {
      ChunkedVoxelWorld,
      buildValley,
      createHorizonBackdrop,
      createValleyLife,
      createExplorerControls,
      LandscapeAudio
    } = window.SakuraLandscape;

    const container = document.getElementById('canvas-container');
    const loader = document.getElementById('loader');
    const loaderBar = document.getElementById('loader-bar');
    const loaderStatus = document.getElementById('loader-status');
    const voxelStatsEl = document.getElementById('voxel-stats');
    const locationPillEl = document.getElementById('location-pill');
    const hudHint = document.getElementById('hud-hint');
    const reticleEl = document.getElementById('reticle');
    const interactionBtn = document.getElementById('interaction-prompt');
    const interactionTextEl = document.getElementById('interaction-text');
    const minimapCanvas = document.getElementById('minimap-canvas');

    const setProgress = (pct, msg) => {
      if (loaderBar) loaderBar.style.width = `${pct}%`;
      if (loaderStatus) loaderStatus.textContent = msg;
    };

    setProgress(18, 'Initializing WebGL2 landscape renderer…');

    // =========================================================================
    // 1. HIGH-DPI RENDERER, ATMOSPHERIC PERSPECTIVE & SCENE
    // =========================================================================
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    // Natural atmospheric haze blending valley into distant Kyoto mountains & Mount Fuji
    scene.fog = new THREE.FogExp2(0xf2e2eb, 0.0042);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.28;

    const camera = new THREE.PerspectiveCamera(
      58, // Natural immersive human/cinematic field of view for 1st-person & valley vistas
      window.innerWidth / window.innerHeight,
      0.15,
      900
    );

    // =========================================================================
    // 2. 3D SKY DOME SHADER (WISPY CLOUDS, SUN HALO, STARS & CRESCENT MOON)
    // =========================================================================
    const skyUniforms = {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color().setHex(0x4288d6, THREE.SRGBColorSpace) },
      uHorizon: { value: new THREE.Color().setHex(0xf9e6ee, THREE.SRGBColorSpace) },
      uNadir: { value: new THREE.Color().setHex(0xc8daeb, THREE.SRGBColorSpace) },
      uSunDir: { value: new THREE.Vector3(0.52, 0.68, 0.45).normalize() },
      uSunColor: { value: new THREE.Color().setHex(0xfff4df, THREE.SRGBColorSpace) },
      uSunGlow: { value: 0.52 },
      uMoonAmount: { value: 0.0 }
    };

    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(680, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: skyUniforms,
        vertexShader: `
          varying vec3 vWorldDir;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldDir = normalize(wp.xyz - cameraPosition);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          varying vec3 vWorldDir;
          uniform float uTime;
          uniform vec3 uZenith;
          uniform vec3 uHorizon;
          uniform vec3 uNadir;
          uniform vec3 uSunDir;
          uniform vec3 uSunColor;
          uniform float uSunGlow;
          uniform float uMoonAmount;

          float hash31(vec3 p) {
            p = fract(p * vec3(443.897, 441.423, 437.195));
            p += dot(p, p.yzx + 19.19);
            return fract((p.x + p.y) * p.z);
          }

          void main() {
            vec3 dir = normalize(vWorldDir);
            float h = dir.y;
            vec3 col = h >= 0.0
              ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.56))
              : mix(uHorizon, uNadir, pow(clamp(-h, 0.0, 1.0), 0.55));

            if (h > 0.01 && h < 0.55) {
              float band = sin(dir.x * 6.0 + uTime * 0.02) * cos(dir.z * 5.0 - uTime * 0.018);
              float wisp = smoothstep(0.22, 0.85, band) * smoothstep(0.01, 0.14, h) * smoothstep(0.52, 0.18, h);
              col = mix(col, mix(uHorizon, vec3(1.0), 0.48), wisp * 0.18 * (1.0 - uMoonAmount * 0.7));
            }

            float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
            col += uSunColor * pow(sunAmt, 14.0) * 0.28 * uSunGlow;
            col += uSunColor * pow(sunAmt, 190.0) * 0.60 * uSunGlow;

            if (uMoonAmount > 0.01 && h > 0.02) {
              vec3 starGrid = dir * 145.0;
              vec3 starCell = floor(starGrid);
              vec3 starLocal = fract(starGrid) - 0.5;
              float starRand = hash31(starCell);
              if (starRand > 0.985) {
                float starPin = smoothstep(0.22, 0.02, length(starLocal));
                float twinkle = 0.55 + 0.45 * sin(uTime * 2.5 + starRand * 90.0);
                float horizonFade = smoothstep(0.05, 0.24, h);
                col += vec3(0.90, 0.94, 1.0) * starPin * twinkle * horizonFade * uMoonAmount * 1.3;
              }

              vec3 moonDir = normalize(vec3(0.22, 0.34, -0.914));
              vec3 shadowOffsetDir = normalize(moonDir + vec3(-0.014, 0.008, -0.003));
              float moonOuter = smoothstep(0.9985, 0.9989, dot(dir, moonDir));
              float moonCutout = smoothstep(0.9985, 0.9990, dot(dir, shadowOffsetDir));
              float crescent = clamp(moonOuter - moonCutout * 0.94, 0.0, 1.0);
              float moonHalo = pow(max(dot(dir, moonDir), 0.0), 75.0) * 0.28;
              col += vec3(1.0, 0.96, 0.88) * (crescent * 1.65 + moonHalo) * uMoonAmount;
            }

            gl_FragColor = vec4(col, 1.0);
          }
        `
      })
    );
    scene.add(skyDome);

    const sharedUniforms = {
      uTime: { value: 0 },
      uWindStrength: { value: 1.0 },
      uSunDir: { value: new THREE.Vector3(0.52, 0.68, 0.45).normalize() },
      uSubsurfaceColor: { value: new THREE.Color().setHex(0xff8eb4, THREE.SRGBColorSpace) },
      uNightFactor: { value: 0.0 },
      uLanternBoost: { value: 0.20 }
    };

    // =========================================================================
    // 3. GENERATE VALLEY, OUTER HORIZON, LIVING ECOSYSTEM & EXPLORER CONTROLS
    // =========================================================================
    requestAnimationFrame(() => {
      setProgress(48, 'Sculpting 80m×80m sakura valley, shrine, senbon torii & bridges…');

      requestAnimationFrame(() => {
        const world = new ChunkedVoxelWorld(360, 128, 360, 0.22, 45);
        const meta = buildValley(world);

        setProgress(76, 'Meshing frustum-culled chunks & distant Mount Fuji horizon…');

        requestAnimationFrame(() => {
          const built = world.buildMeshes(THREE, sharedUniforms);
          scene.add(built.group);

          if (voxelStatsEl) {
            voxelStatsEl.textContent = `${built.stats.surfaceVoxels.toLocaleString()} valley voxels`;
          }

          const horizon = createHorizonBackdrop(THREE, world, meta, sharedUniforms);
          scene.add(horizon.group);

          const audio = new LandscapeAudio();

          const life = createValleyLife(THREE, world, meta, sharedUniforms, {
            onBellStruck: () => audio.playBonshoBell(true),
            onBambooKnock: () => audio.playBambooKnock()
          });
          scene.add(life.group);

          const explorer = createExplorerControls(
            THREE,
            camera,
            OrbitControls,
            renderer.domElement,
            world,
            meta,
            {
              onFootstep: (surfTag, sprinting) => audio.playFootstep(surfTag, sprinting),
              onRingBell: () => life.ringBell(),
              onReleaseLantern: (wx, wz) => {
                life.releaseWishLantern(wx, wz);
                if (typeof audio.playLanternRelease === 'function') audio.playLanternRelease();
              },
              onModeChange: (mode) => {
                document.body.setAttribute('data-mode', mode);
                camera.fov = mode === 'walk' ? 58 : 42;
                camera.updateProjectionMatrix();
                document.querySelectorAll('[data-mode-btn]').forEach((b) => {
                  b.classList.toggle('active', b.getAttribute('data-mode-btn') === mode);
                });
                if (mode !== 'walk' && reticleEl) reticleEl.classList.add('hidden');
              },
              onPointerLockChange: (locked) => {
                if (reticleEl) reticleEl.classList.toggle('hidden', !locked);
                if (locked && hudHint) hudHint.classList.add('faded');
              },
              onInteractionPrompt: (promptText) => {
                if (!interactionBtn || !interactionTextEl) return;
                if (promptText) {
                  interactionTextEl.textContent = promptText.replace(/^\[E\]\s*/i, '');
                  interactionBtn.classList.remove('hidden');
                } else {
                  interactionBtn.classList.add('hidden');
                }
              }
            }
          );

          if (interactionBtn) {
            interactionBtn.addEventListener('click', () => {
              if (typeof explorer.triggerInteract === 'function') {
                explorer.triggerInteract();
              } else {
                life.ringBell();
              }
            });
          }

          // ===================================================================
          // 4. VALLEY-SCALE LIGHTING RIG (SUNSHADOWS + SHRINE/RIVER LANTERNS)
          // ===================================================================
          const hemiLight = new THREE.HemisphereLight(0xc2e2ff, 0x76685c, 1.15);
          hemiLight.position.set(0, 65, 0);
          scene.add(hemiLight);

          const mainLight = new THREE.DirectionalLight(0xfff6ea, 2.55);
          mainLight.position.set(42, 62, 38);
          mainLight.castShadow = true;
          mainLight.shadow.mapSize.set(2048, 2048);
          mainLight.shadow.camera.near = 8.0;
          mainLight.shadow.camera.far = 165.0;
          const frustum = 46.0;
          mainLight.shadow.camera.left = -frustum;
          mainLight.shadow.camera.right = frustum;
          mainLight.shadow.camera.top = frustum;
          mainLight.shadow.camera.bottom = -frustum;
          mainLight.shadow.bias = -0.00045;
          mainLight.shadow.normalBias = 0.045;
          scene.add(mainLight);
          scene.add(mainLight.target);

          const fillLight = new THREE.DirectionalLight(0xd0e2ff, 0.48);
          fillLight.position.set(-40, 32, -30);
          scene.add(fillLight);

          // Warm Japanese PointLights distributed at key lanterns & Sacred Sakura
          const lanternPointLights = [];
          const lightSpecs = (meta.lanternLights || []).slice(0, 14);
          for (const spec of lightSpecs) {
            const pl = new THREE.PointLight(
              new THREE.Color().setHex(spec.color || 0xffaa4c, THREE.SRGBColorSpace),
              0,
              spec.distance || 14.0,
              1.5
            );
            pl.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
            scene.add(pl);
            lanternPointLights.push(pl);
          }

          // Sacred Sakura Yozakura Uplight
          const mainCanopy = (meta.sakuraCanopies && meta.sakuraCanopies[0]) || [0, 12, 0, 10];
          const sakuraUplight = new THREE.PointLight(
            new THREE.Color().setHex(0xff94bc, THREE.SRGBColorSpace),
            0,
            28.0,
            1.25
          );
          sakuraUplight.position.set(mainCanopy[0], mainCanopy[1] - 4.0, mainCanopy[2] + 2.5);
          scene.add(sakuraUplight);

          // ===================================================================
          // 5. 4X MSAA + HDR BLOOM + FILMIC FINISHING COMPOSER
          // ===================================================================
          const sizeVec = new THREE.Vector2();
          renderer.getDrawingBufferSize(sizeVec);
          const msaaTarget = new THREE.WebGLRenderTarget(sizeVec.x, sizeVec.y, {
            type: THREE.HalfFloatType,
            samples: 4
          });

          const composer = new EffectComposer(renderer, msaaTarget);
          composer.addPass(new RenderPass(scene, camera));

          const bloomPass = new UnrealBloomPass(
            new THREE.Vector2(window.innerWidth, window.innerHeight),
            0.16,
            0.42,
            0.88
          );
          composer.addPass(bloomPass);
          composer.addPass(new OutputPass());

          const filmicPass = new ShaderPass({
            uniforms: {
              tDiffuse: { value: null },
              uVignette: { value: 0.14 }
            },
            vertexShader: `
              varying vec2 vUv;
              void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `,
            fragmentShader: `
              uniform sampler2D tDiffuse;
              uniform float uVignette;
              varying vec2 vUv;
              void main() {
                vec4 texel = texture2D(tDiffuse, vUv);
                vec2 centered = vUv - 0.5;
                float vig = 1.0 - dot(centered, centered) * uVignette * 2.1;
                vec3 c = texel.rgb * clamp(vig, 0.74, 1.0);
                c = mix(c, smoothstep(0.0, 1.0, c), 0.07);
                gl_FragColor = vec4(c, texel.a);
              }
            `
          });
          composer.addPass(filmicPass);

          // ===================================================================
          // 6. ATMOSPHERE MOODS
          // ===================================================================
          const MOODS = {
            haru: {
              zenith: 0x4288d6,
              horizon: 0xf9e6ee,
              nadir: 0xc8daeb,
              fogColor: 0xf1dfe8,
              fogDensity: 0.0038,
              sunOffset: [42, 62, 38],
              sunColor: 0xfff6ea,
              sunIntensity: 2.55,
              sunGlow: 0.50,
              moonAmount: 0.0,
              hemiSky: 0xc2e2ff,
              hemiGround: 0x76685c,
              hemiIntensity: 1.15,
              fillColor: 0xd0e2ff,
              fillIntensity: 0.48,
              subsurface: 0xff8eb4,
              sunbeamColor: 0xfff1dc,
              sunbeamOpacity: 0.08,
              envIntensity: 0.28,
              exposure: 1.05,
              lanternBoost: 0.20,
              lanternLightIntensity: 0.35,
              yozakuraUplight: 0.0,
              nightFactor: 0.0,
              fireflyAmount: 0.0,
              bloomStrength: 0.16,
              bloomThreshold: 0.88
            },
            asagiri: {
              zenith: 0x8aa2c8,
              horizon: 0xf3eaf2,
              nadir: 0xd9dde9,
              fogColor: 0xede5ef,
              fogDensity: 0.0082,
              sunOffset: [30, 68, 28],
              sunColor: 0xfff7f4,
              sunIntensity: 1.65,
              sunGlow: 0.28,
              moonAmount: 0.0,
              hemiSky: 0xe6e8fa,
              hemiGround: 0x998e96,
              hemiIntensity: 1.52,
              fillColor: 0xe2e6ff,
              fillIntensity: 0.72,
              subsurface: 0xffa8c6,
              sunbeamColor: 0xfff6fa,
              sunbeamOpacity: 0.055,
              envIntensity: 0.34,
              exposure: 1.08,
              lanternBoost: 0.35,
              lanternLightIntensity: 0.8,
              yozakuraUplight: 0.4,
              nightFactor: 0.12,
              fireflyAmount: 0.0,
              bloomStrength: 0.18,
              bloomThreshold: 0.86
            },
            tasogare: {
              zenith: 0x2c2250,
              horizon: 0xf7865e,
              nadir: 0x291b2b,
              fogColor: 0xdc8270,
              fogDensity: 0.0052,
              sunOffset: [-56, 26, 42],
              sunColor: 0xff9456,
              sunIntensity: 2.65,
              sunGlow: 0.92,
              moonAmount: 0.18,
              hemiSky: 0xf59b82,
              hemiGround: 0x452d3a,
              hemiIntensity: 0.95,
              fillColor: 0x8d75ba,
              fillIntensity: 0.42,
              subsurface: 0xff8a7a,
              sunbeamColor: 0xffa970,
              sunbeamOpacity: 0.11,
              envIntensity: 0.22,
              exposure: 1.08,
              lanternBoost: 0.92,
              lanternLightIntensity: 3.2,
              yozakuraUplight: 2.8,
              nightFactor: 0.52,
              fireflyAmount: 0.55,
              bloomStrength: 0.24,
              bloomThreshold: 0.80
            },
            yozakura: {
              zenith: 0x070b1c,
              horizon: 0x1d1a3a,
              nadir: 0x050711,
              fogColor: 0x13132a,
              fogDensity: 0.0048,
              sunOffset: [-36, 56, -36],
              sunColor: 0x8eb4ff,
              sunIntensity: 0.95,
              sunGlow: 0.14,
              moonAmount: 1.0,
              hemiSky: 0x44548f,
              hemiGround: 0x1d1629,
              hemiIntensity: 0.78,
              fillColor: 0x5468ab,
              fillIntensity: 0.36,
              subsurface: 0xff82ae,
              sunbeamColor: 0x9ab8ff,
              sunbeamOpacity: 0.0,
              envIntensity: 0.15,
              exposure: 1.16,
              lanternBoost: 1.50,
              lanternLightIntensity: 6.2,
              yozakuraUplight: 8.5,
              nightFactor: 1.0,
              fireflyAmount: 1.0,
              bloomStrength: 0.36,
              bloomThreshold: 0.72
            }
          };

          const state = {
            moodKey: 'haru',
            sakuraFubuki: false,
            lanternBoost: MOODS.haru.lanternBoost,
            lanternLightIntensity: MOODS.haru.lanternLightIntensity,
            yozakuraUplight: MOODS.haru.yozakuraUplight,
            nightFactor: MOODS.haru.nightFactor,
            fireflyAmount: MOODS.haru.fireflyAmount,
            sunbeamOpacity: MOODS.haru.sunbeamOpacity,
            sunbeamColor: new THREE.Color().setHex(MOODS.haru.sunbeamColor, THREE.SRGBColorSpace)
          };

          const srgbCol = (hex) => new THREE.Color().setHex(hex, THREE.SRGBColorSpace);
          const targetColors = {
            zenith: srgbCol(MOODS.haru.zenith),
            horizon: srgbCol(MOODS.haru.horizon),
            nadir: srgbCol(MOODS.haru.nadir),
            fogColor: srgbCol(MOODS.haru.fogColor),
            sunColor: srgbCol(MOODS.haru.sunColor),
            hemiSky: srgbCol(MOODS.haru.hemiSky),
            hemiGround: srgbCol(MOODS.haru.hemiGround),
            fillColor: srgbCol(MOODS.haru.fillColor),
            subsurface: srgbCol(MOODS.haru.subsurface),
            sunbeamColor: srgbCol(MOODS.haru.sunbeamColor)
          };
          const targetSunPos = new THREE.Vector3(...MOODS.haru.sunOffset);

          function applyMood(key, immediate = false) {
            const m = MOODS[key];
            if (!m) return;
            state.moodKey = key;
            document.body.setAttribute('data-mood', key);

            targetColors.zenith.setHex(m.zenith, THREE.SRGBColorSpace);
            targetColors.horizon.setHex(m.horizon, THREE.SRGBColorSpace);
            targetColors.nadir.setHex(m.nadir, THREE.SRGBColorSpace);
            targetColors.fogColor.setHex(m.fogColor, THREE.SRGBColorSpace);
            targetColors.sunColor.setHex(m.sunColor, THREE.SRGBColorSpace);
            targetColors.hemiSky.setHex(m.hemiSky, THREE.SRGBColorSpace);
            targetColors.hemiGround.setHex(m.hemiGround, THREE.SRGBColorSpace);
            targetColors.fillColor.setHex(m.fillColor, THREE.SRGBColorSpace);
            targetColors.subsurface.setHex(m.subsurface, THREE.SRGBColorSpace);
            targetColors.sunbeamColor.setHex(m.sunbeamColor, THREE.SRGBColorSpace);
            targetSunPos.set(m.sunOffset[0], m.sunOffset[1], m.sunOffset[2]);

            if (immediate) {
              skyUniforms.uZenith.value.copy(targetColors.zenith);
              skyUniforms.uHorizon.value.copy(targetColors.horizon);
              skyUniforms.uNadir.value.copy(targetColors.nadir);
              scene.fog.color.copy(targetColors.fogColor);
              scene.fog.density = m.fogDensity;
              skyUniforms.uSunColor.value.copy(targetColors.sunColor);
              skyUniforms.uSunGlow.value = m.sunGlow;
              skyUniforms.uMoonAmount.value = m.moonAmount;
              mainLight.position.copy(targetSunPos);
              mainLight.color.copy(targetColors.sunColor);
              mainLight.intensity = m.sunIntensity;
              hemiLight.color.copy(targetColors.hemiSky);
              hemiLight.groundColor.copy(targetColors.hemiGround);
              hemiLight.intensity = m.hemiIntensity;
              fillLight.color.copy(targetColors.fillColor);
              fillLight.intensity = m.fillIntensity;
              sharedUniforms.uSubsurfaceColor.value.copy(targetColors.subsurface);
              state.sunbeamColor.copy(targetColors.sunbeamColor);
              state.sunbeamOpacity = m.sunbeamOpacity;
              state.lanternBoost = m.lanternBoost;
              state.lanternLightIntensity = m.lanternLightIntensity;
              state.yozakuraUplight = m.yozakuraUplight;
              state.nightFactor = m.nightFactor;
              state.fireflyAmount = m.fireflyAmount;
              bloomPass.strength = m.bloomStrength;
              bloomPass.threshold = m.bloomThreshold;
              renderer.toneMappingExposure = m.exposure;
              scene.environmentIntensity = m.envIntensity;
            }
          }

          applyMood('haru', true);

          // ===================================================================
          // 7. LIVE CIRCULAR JAPANESE COMPASS MINIMAP
          // ===================================================================
          let minimapBaseImage = null;
          if (minimapCanvas && meta.minimap && meta.minimap.colors) {
            const mSize = meta.minimap.size;
            const offscreen = document.createElement('canvas');
            offscreen.width = mSize;
            offscreen.height = mSize;
            const octx = offscreen.getContext('2d');
            const imgData = octx.createImageData(mSize, mSize);
            const src = meta.minimap.colors;
            for (let i = 0; i < src.length; i++) {
              const c = src[i];
              const o = i * 4;
              imgData.data[o]     = (c >> 16) & 255;
              imgData.data[o + 1] = (c >> 8) & 255;
              imgData.data[o + 2] = c & 255;
              imgData.data[o + 3] = 255;
            }
            octx.putImageData(imgData, 0, 0);
            minimapBaseImage = offscreen;

            // Click anywhere on minimap to fast-travel there!
            minimapCanvas.addEventListener('click', (e) => {
              const rect = minimapCanvas.getBoundingClientRect();
              const u = (e.clientX - rect.left) / rect.width;
              const v = (e.clientY - rect.top) / rect.height;
              const spanWorld = world.sizeX * world.voxelSize;
              const wx = (u - 0.5) * spanWorld;
              const wz = (v - 0.5) * spanWorld;
              const wy = world.getTopSolidWorldY(wx, wz);
              if (wy > meta.waterWorldY - 0.15) {
                explorer.setMode('walk');
                explorer.setPlayerPose(wx, wy, wz, explorer.getPlayerState().yaw, 0.04);
              }
            });
          }

          function drawMinimap() {
            if (!minimapCanvas || !minimapBaseImage) return;
            const ctx = minimapCanvas.getContext('2d');
            const w = minimapCanvas.width;
            const h = minimapCanvas.height;
            ctx.clearRect(0, 0, w, h);
            ctx.drawImage(minimapBaseImage, 0, 0, w, h);

            const pState = explorer.getPlayerState();
            const spanWorld = world.sizeX * world.voxelSize;
            const px = ((pState.x / spanWorld) + 0.5) * w;
            const pz = ((pState.z / spanWorld) + 0.5) * h;

            // View cone
            ctx.save();
            ctx.translate(px, pz);
            // Forward vector in Three.js camera with yaw: (-sin(yaw), -cos(yaw)) or check actual camera direction!
            const dirVec = new THREE.Vector3();
            camera.getWorldDirection(dirVec);
            const mapAngle = Math.atan2(dirVec.z, dirVec.x);

            ctx.rotate(mapAngle);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, 22, -0.45, 0.45);
            ctx.closePath();
            ctx.fillStyle = 'rgba(255, 245, 230, 0.34)';
            ctx.fill();

            // Vermilion player marker dot
            ctx.beginPath();
            ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
            ctx.fillStyle = '#d93426';
            ctx.fill();
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = '#ffffff';
            ctx.stroke();
            ctx.restore();
          }

          // ===================================================================
          // 8. UI BINDINGS & NEAREST LANDMARK REGION LABEL
          // ===================================================================
          document.querySelectorAll('[data-mode-btn]').forEach((btn) => {
            btn.addEventListener('click', () => {
              explorer.setMode(btn.getAttribute('data-mode-btn'));
            });
          });

          document.querySelectorAll('[data-landmark-btn]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const key = btn.getAttribute('data-landmark-btn');
              document.querySelectorAll('[data-landmark-btn]').forEach((b) => b.classList.remove('active'));
              btn.classList.add('active');
              if (key === 'overview') {
                explorer.setMode('aerial');
              }
              explorer.teleportToLandmark(key, false);
            });
          });

          document.querySelectorAll('[data-mood-btn]').forEach((btn) => {
            btn.addEventListener('click', () => {
              document.querySelectorAll('[data-mood-btn]').forEach((b) => b.classList.remove('active'));
              btn.classList.add('active');
              applyMood(btn.getAttribute('data-mood-btn'), false);
            });
          });

          const btnBell = document.getElementById('btn-bell');
          if (btnBell) {
            btnBell.addEventListener('click', () => {
              life.ringBell();
            });
          }

          const btnFubuki = document.getElementById('btn-fubuki');
          if (btnFubuki) {
            btnFubuki.addEventListener('click', () => {
              state.sakuraFubuki = !state.sakuraFubuki;
              btnFubuki.classList.toggle('active', state.sakuraFubuki);
              btnFubuki.setAttribute('aria-pressed', String(state.sakuraFubuki));
            });
          }

          const btnAudio = document.getElementById('btn-audio');
          if (btnAudio) {
            btnAudio.addEventListener('click', () => {
              const on = audio.toggle();
              btnAudio.classList.toggle('active', on);
              btnAudio.setAttribute('aria-pressed', String(on));
            });
          }

          // Click on river/marsh water to spawn interactive voxel ripples!
          const raycaster = new THREE.Raycaster();
          const pointer = new THREE.Vector2();
          let downPt = { x: 0, y: 0 };

          renderer.domElement.addEventListener('pointerdown', (e) => {
            downPt = { x: e.clientX, y: e.clientY };
          });

          renderer.domElement.addEventListener('pointerup', (e) => {
            if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 6) return;
            if (!built.waterMeshes || built.waterMeshes.length === 0) return;

            const rect = renderer.domElement.getBoundingClientRect();
            pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
            raycaster.setFromCamera(pointer, camera);
            const hits = raycaster.intersectObjects(built.waterMeshes, false);
            if (hits.length > 0 && hits[0].distance < 48) {
              const p = hits[0].point;
              life.spawnRipple(p.x, p.z, 1.2);
            }
          });

          window.addEventListener('resize', () => {
            const w = window.innerWidth;
            const h = window.innerHeight;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            renderer.setSize(w, h);
            composer.setSize(w, h);
            bloomPass.setSize(w, h);
          });

          // Update location pill based on nearest valley landmark
          function updateLocationLabel() {
            if (!locationPillEl || !meta.landmarks) return;
            const ps = explorer.getPlayerState();
            let bestLabel = 'Yamazakura Valley';
            let bestDist = Infinity;
            for (const [k, lm] of Object.entries(meta.landmarks)) {
              if (k === 'overview' || !lm.walkPos) continue;
              const d = Math.hypot(ps.x - lm.walkPos[0], ps.z - lm.walkPos[2]);
              if (d < bestDist) {
                bestDist = d;
                bestLabel = lm.label;
              }
            }
            locationPillEl.textContent = pStateLabel(explorer.getMode(), bestLabel);
          }

          function pStateLabel(mode, region) {
            return mode === 'aerial' ? `Aerial Vista · ${region}` : region;
          }

          setProgress(100, 'Entering Yamazakura Valley…');
          setTimeout(() => {
            if (loader) loader.classList.add('hidden');
          }, 160);

          // Expose clean automation & debug API
          window.SakuraLandscape.instance = {
            applyMood,
            setMode: (m) => explorer.setMode(m),
            teleportToLandmark: (k, imm) => explorer.teleportToLandmark(k, imm),
            setPlayerPose: (x, y, z, yaw, pitch) => explorer.setPlayerPose(x, y, z, yaw, pitch),
            getPlayerState: () => explorer.getPlayerState(),
            setAutoRotate: (v) => explorer.setAutoRotate && explorer.setAutoRotate(v),
            ringBell: () => life.ringBell(),
            stats: built.stats,
            meta
          };

          // ===================================================================
          // 9. MAIN ANIMATION LOOP
          // ===================================================================
          const clock = new THREE.Clock();
          let uiFrameCounter = 0;

          function animate() {
            requestAnimationFrame(animate);

            const dt = Math.min(clock.getDelta(), 0.05);
            const elapsed = clock.elapsedTime;
            const m = MOODS[state.moodKey];
            const lerpRate = Math.min(1, dt * 3.2);

            skyDome.position.copy(camera.position);
            skyUniforms.uTime.value = elapsed;
            skyUniforms.uZenith.value.lerp(targetColors.zenith, lerpRate);
            skyUniforms.uHorizon.value.lerp(targetColors.horizon, lerpRate);
            skyUniforms.uNadir.value.lerp(targetColors.nadir, lerpRate);
            scene.fog.color.lerp(targetColors.fogColor, lerpRate);
            scene.fog.density += (m.fogDensity - scene.fog.density) * lerpRate;

            skyUniforms.uSunColor.value.lerp(targetColors.sunColor, lerpRate);
            skyUniforms.uSunGlow.value += (m.sunGlow - skyUniforms.uSunGlow.value) * lerpRate;
            skyUniforms.uMoonAmount.value += (m.moonAmount - skyUniforms.uMoonAmount.value) * lerpRate;

            mainLight.position.lerp(targetSunPos, lerpRate);
            mainLight.color.lerp(targetColors.sunColor, lerpRate);
            mainLight.intensity += (m.sunIntensity - mainLight.intensity) * lerpRate;

            hemiLight.color.lerp(targetColors.hemiSky, lerpRate);
            hemiLight.groundColor.lerp(targetColors.hemiGround, lerpRate);
            hemiLight.intensity += (m.hemiIntensity - hemiLight.intensity) * lerpRate;

            fillLight.color.lerp(targetColors.fillColor, lerpRate);
            fillLight.intensity += (m.fillIntensity - fillLight.intensity) * lerpRate;

            sharedUniforms.uSubsurfaceColor.value.lerp(targetColors.subsurface, lerpRate);
            state.sunbeamColor.lerp(targetColors.sunbeamColor, lerpRate);
            state.sunbeamOpacity += (m.sunbeamOpacity - state.sunbeamOpacity) * lerpRate;

            state.lanternBoost += (m.lanternBoost - state.lanternBoost) * lerpRate;
            state.lanternLightIntensity += (m.lanternLightIntensity - state.lanternLightIntensity) * lerpRate;
            state.yozakuraUplight += (m.yozakuraUplight - state.yozakuraUplight) * lerpRate;
            state.nightFactor += (m.nightFactor - state.nightFactor) * lerpRate;
            state.fireflyAmount += (m.fireflyAmount - state.fireflyAmount) * lerpRate;

            bloomPass.strength += (m.bloomStrength - bloomPass.strength) * lerpRate;
            bloomPass.threshold += (m.bloomThreshold - bloomPass.threshold) * lerpRate;
            renderer.toneMappingExposure += (m.exposure - renderer.toneMappingExposure) * lerpRate;
            scene.environmentIntensity += (m.envIntensity - scene.environmentIntensity) * lerpRate;

            const lBase = state.lanternLightIntensity;
            for (let i = 0; i < lanternPointLights.length; i++) {
              const flicker = 0.93 + 0.07 * Math.sin(elapsed * 5.8 + i * 1.7);
              lanternPointLights[i].intensity = lBase * flicker;
            }
            sakuraUplight.intensity = state.yozakuraUplight;

            sharedUniforms.uTime.value = elapsed;
            const targetWind = state.sakuraFubuki ? 2.25 : 1.0;
            sharedUniforms.uWindStrength.value += (targetWind - sharedUniforms.uWindStrength.value) * Math.min(1, dt * 2.5);
            sharedUniforms.uSunDir.value.copy(mainLight.position).normalize();
            skyUniforms.uSunDir.value.copy(sharedUniforms.uSunDir.value);
            sharedUniforms.uNightFactor.value = state.nightFactor;
            sharedUniforms.uLanternBoost.value = state.lanternBoost;

            explorer.update(dt, elapsed);
            horizon.update(dt, elapsed, state);
            life.update(dt, elapsed, state);

            if ((uiFrameCounter++ & 3) === 0) {
              drawMinimap();
              updateLocationLabel();
            }

            composer.render();
          }

          animate();
        });
      });
    });
  }

  window.SakuraLandscape.boot = boot;
})();
