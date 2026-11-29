(function () {
  'use strict';

  window.SakuraDiorama = window.SakuraDiorama || {};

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

    const { VoxelWorld, buildDiorama, createLivingWorld, SanctuaryAudio } = window.SakuraDiorama;

    const container = document.getElementById('canvas-container');
    const loader = document.getElementById('loader');
    const loaderBar = document.getElementById('loader-bar');
    const loaderStatus = document.getElementById('loader-status');
    const voxelStatsEl = document.getElementById('voxel-stats');
    const hudHint = document.getElementById('hud-hint');

    const setProgress = (pct, msg) => {
      if (loaderBar) loaderBar.style.width = `${pct}%`;
      if (loaderStatus) loaderStatus.textContent = msg;
    };

    setProgress(22, 'Initializing high-DPI WebGL2 pipeline…');

    // =========================================================================
    // 1. HIGH-DPI ANTI-ALIASED RENDERER & SCENE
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
    scene.fog = new THREE.FogExp2(0xefdce6, 0.008);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.28;

    const camera = new THREE.PerspectiveCamera(
      34,
      window.innerWidth / window.innerHeight,
      0.18,
      220
    );
    camera.position.set(4.4, 8.6, 17.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.0, 3.55, 0.0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.minDistance = 3.2;
    controls.maxDistance = 28.0;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minPolarAngle = Math.PI * 0.08;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.36;
    controls.update();

    // =========================================================================
    // 2. ATMOSPHERIC 3D SKY DOME (CLOUDS, SUN HALO, CRESCENT MOON & STARFIELD!)
    // =========================================================================
    const skyUniforms = {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color().setHex(0x4a8fd9, THREE.SRGBColorSpace) },
      uHorizon: { value: new THREE.Color().setHex(0xfae6ee, THREE.SRGBColorSpace) },
      uNadir: { value: new THREE.Color().setHex(0xc6daeb, THREE.SRGBColorSpace) },
      uSunDir: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
      uSunColor: { value: new THREE.Color().setHex(0xfff4df, THREE.SRGBColorSpace) },
      uSunGlow: { value: 0.48 },
      uMoonAmount: { value: 0.0 }
    };

    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(95, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: skyUniforms,
        vertexShader: `
          varying vec3 vWorldDir;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldDir = normalize(wp.xyz);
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
              ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.58))
              : mix(uHorizon, uNadir, pow(clamp(-h, 0.0, 1.0), 0.55));

            // Subtle high-altitude wispy spring cloud bands near horizon
            if (h > 0.01 && h < 0.52) {
              float band = sin(dir.x * 5.5 + uTime * 0.025) * cos(dir.z * 4.5 - uTime * 0.02);
              float wisp = smoothstep(0.25, 0.85, band) * smoothstep(0.01, 0.14, h) * smoothstep(0.50, 0.18, h);
              col = mix(col, mix(uHorizon, vec3(1.0), 0.45), wisp * 0.16 * (1.0 - uMoonAmount * 0.7));
            }

            float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
            col += uSunColor * pow(sunAmt, 14.0) * 0.28 * uSunGlow;
            col += uSunColor * pow(sunAmt, 190.0) * 0.58 * uSunGlow;

            // Starlit Yozakura Night Sky & Crisp Crescent Moon!
            if (uMoonAmount > 0.01 && h > 0.02) {
              vec3 starGrid = dir * 135.0;
              vec3 starCell = floor(starGrid);
              vec3 starLocal = fract(starGrid) - 0.5;
              float starRand = hash31(starCell);
              if (starRand > 0.986) {
                float starPin = smoothstep(0.22, 0.02, length(starLocal));
                float twinkle = 0.55 + 0.45 * sin(uTime * 2.6 + starRand * 90.0);
                float horizonFade = smoothstep(0.05, 0.26, h);
                col += vec3(0.90, 0.94, 1.0) * starPin * twinkle * horizonFade * uMoonAmount * 1.25;
              }

              vec3 moonDir = normalize(vec3(0.18, 0.30, -0.936));
              vec3 shadowOffsetDir = normalize(moonDir + vec3(-0.014, 0.008, -0.003));
              float moonOuter = smoothstep(0.9985, 0.9989, dot(dir, moonDir));
              float moonCutout = smoothstep(0.9985, 0.9990, dot(dir, shadowOffsetDir));
              float crescent = clamp(moonOuter - moonCutout * 0.94, 0.0, 1.0);
              float moonHalo = pow(max(dot(dir, moonDir), 0.0), 75.0) * 0.26;
              col += vec3(1.0, 0.96, 0.88) * (crescent * 1.65 + moonHalo) * uMoonAmount;
            }

            gl_FragColor = vec4(col, 1.0);
          }
        `
      })
    );
    scene.add(skyDome);

    // Floating gallery shadow-catcher beneath plinth
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(8.5, 56),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uShadowTint: { value: new THREE.Color().setHex(0x46586e, THREE.SRGBColorSpace) },
          uOpacity: { value: 0.18 }
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv * 2.0 - 1.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec2 vUv;
          uniform vec3 uShadowTint;
          uniform float uOpacity;
          void main() {
            float d = length(vUv);
            float alpha = smoothstep(1.0, 0.18, d) * uOpacity;
            gl_FragColor = vec4(uShadowTint, alpha);
          }
        `
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.18;
    scene.add(shadowDisc);

    // =========================================================================
    // 3. SHARED SHADER UNIFORMS & SCULPTING THE 240x196x240 SANCTUARY
    // =========================================================================
    const sharedUniforms = {
      uTime: { value: 0 },
      uWindStrength: { value: 1.0 },
      uSunDir: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
      uSubsurfaceColor: { value: new THREE.Color().setHex(0xff8eb4, THREE.SRGBColorSpace) },
      uNightFactor: { value: 0.0 },
      uLanternBoost: { value: 0.18 }
    };

    requestAnimationFrame(() => {
      setProgress(52, 'Sculpting 240×196×240 micro-voxel architecture & fractal sakura…');

      requestAnimationFrame(() => {
        const world = new VoxelWorld(240, 196, 240, 0.058);
        const meta = buildDiorama(world);

        setProgress(82, 'Baking hemispherical radiosity GI & linear-sRGB chamfer meshes…');

        const built = world.buildMeshes(THREE, sharedUniforms);
        scene.add(built.group);

        if (voxelStatsEl) {
          voxelStatsEl.textContent = `${built.stats.surfaceVoxels.toLocaleString()} micro-voxels`;
        }

        const audio = new SanctuaryAudio();
        const living = createLivingWorld(THREE, world, meta, sharedUniforms, () => audio.playBambooKnock());
        scene.add(living.group);

        // =====================================================================
        // 4. LIGHTING RIG (Sun/Moon + Hemisphere + Kyoto Yozakura Illumination)
        // =====================================================================
        const hemiLight = new THREE.HemisphereLight(0xc2e2ff, 0x7a6a5e, 1.15);
        hemiLight.position.set(0, 24, 0);
        scene.add(hemiLight);

        const mainLight = new THREE.DirectionalLight(0xfff6ea, 2.55);
        mainLight.position.set(11.5, 16.8, 10.8);
        mainLight.castShadow = true;
        mainLight.shadow.mapSize.set(2048, 2048);
        mainLight.shadow.camera.near = 2.0;
        mainLight.shadow.camera.far = 42.0;
        const frustum = 9.4;
        mainLight.shadow.camera.left = -frustum;
        mainLight.shadow.camera.right = frustum;
        mainLight.shadow.camera.top = frustum;
        mainLight.shadow.camera.bottom = -frustum;
        mainLight.shadow.bias = -0.00035;
        mainLight.shadow.normalBias = 0.018;
        scene.add(mainLight);

        const fillLight = new THREE.DirectionalLight(0xd0e2ff, 0.50);
        fillLight.position.set(-11, 9, -8);
        scene.add(fillLight);

        const makeWarmLight = (posArr, hex, distance, decay = 1.55) => {
          const pl = new THREE.PointLight(new THREE.Color().setHex(hex, THREE.SRGBColorSpace), 0, distance, decay);
          pl.position.set(posArr[0], posArr[1], posArr[2]);
          scene.add(pl);
          return pl;
        };

        const lightYukimi = makeWarmLight(meta.landmarks.yukimiLantern, 0xffa847, 5.8);
        const lightKasuga1 = makeWarmLight(meta.landmarks.kasugaLanternMain, 0xffad50, 5.2);
        const lightKasuga2 = makeWarmLight(meta.landmarks.kasugaLanternTorii, 0xffad50, 5.0);
        const lightTeaChochin = makeWarmLight(meta.landmarks.teaHouseChochin, 0xffa445, 6.4);
        const lightTeaInterior = makeWarmLight(meta.landmarks.teaHouseInterior, 0xffbe68, 5.8);

        const riverPointLights = living.riverLanterns.map((rl) =>
          makeWarmLight([rl.group.position.x, rl.group.position.y + 0.18, rl.group.position.z], 0xffae52, 4.0)
        );

        const [stx, sty, stz] = meta.landmarks.sakuraTrunkBase;
        const [scx, scy, scz] = meta.landmarks.sakuraCanopyGlow;
        const lightSakuraTrunk = makeWarmLight([stx + 0.9, sty + 0.8, stz + 1.5], 0xff9ec0, 12.0, 1.3);
        const lightSakuraCanopy = makeWarmLight([scx, scy - 0.5, scz + 1.4], 0xff94bc, 14.5, 1.18);
        const lightBridgeGlow = makeWarmLight(meta.landmarks.bridgeCenter, 0xffb17a, 6.5, 1.5);

        // =====================================================================
        // 5. 4X MSAA + HDR BLOOM + FILMIC FINISHING SHADER COMPOSER
        // =====================================================================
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

        // Subtle gallery vignette & filmic S-contrast polish pass (runs in display sRGB)
        const filmicFinishPass = new ShaderPass({
          uniforms: {
            tDiffuse: { value: null },
            uVignette: { value: 0.15 }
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
              float vig = 1.0 - dot(centered, centered) * uVignette * 2.2;
              vec3 c = texel.rgb * clamp(vig, 0.72, 1.0);
              // Gentle filmic toe & highlight roll-off
              c = mix(c, smoothstep(0.0, 1.0, c), 0.08);
              gl_FragColor = vec4(c, texel.a);
            }
          `
        });
        composer.addPass(filmicFinishPass);

        // =====================================================================
        // 6. FOUR CURATED ATMOSPHERE MOODS & FIVE VIEWPOINTS
        // =====================================================================
        const MOODS = {
          haru: {
            zenith: 0x4a8fd9,
            horizon: 0xfae6ee,
            nadir: 0xc6daeb,
            fogColor: 0xf4e2ea,
            fogDensity: 0.0075,
            sunPos: [11.5, 16.8, 10.8],
            sunColor: 0xfff6ea,
            sunIntensity: 2.55,
            sunGlow: 0.48,
            moonAmount: 0.0,
            hemiSky: 0xc2e2ff,
            hemiGround: 0x7c6b5e,
            hemiIntensity: 1.15,
            fillColor: 0xd0e2ff,
            fillIntensity: 0.50,
            subsurface: 0xff8eb4,
            sunbeamColor: 0xfff1dc,
            sunbeamOpacity: 0.082,
            envIntensity: 0.28,
            exposure: 1.06,
            lanternBoost: 0.18,
            lanternLightIntensity: 0.20,
            yozakuraUplight: 0.0,
            nightFactor: 0.0,
            fireflyAmount: 0.0,
            bloomStrength: 0.16,
            bloomThreshold: 0.88,
            shadowTint: 0x46586e,
            shadowOpacity: 0.18
          },
          asagiri: {
            zenith: 0x8ea4c8,
            horizon: 0xf4eaf2,
            nadir: 0xd9dde9,
            fogColor: 0xefe7f0,
            fogDensity: 0.0165,
            sunPos: [8.5, 18.0, 7.5],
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
            lanternBoost: 0.32,
            lanternLightIntensity: 0.45,
            yozakuraUplight: 0.2,
            nightFactor: 0.1,
            fireflyAmount: 0.0,
            bloomStrength: 0.18,
            bloomThreshold: 0.86,
            shadowTint: 0x62677d,
            shadowOpacity: 0.14
          },
          tasogare: {
            zenith: 0x2c2250,
            horizon: 0xf7865e,
            nadir: 0x291b2b,
            fogColor: 0xd97d6c,
            fogDensity: 0.011,
            sunPos: [-14.0, 7.2, 10.5],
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
            sunbeamOpacity: 0.105,
            envIntensity: 0.22,
            exposure: 1.08,
            lanternBoost: 0.90,
            lanternLightIntensity: 1.75,
            yozakuraUplight: 1.35,
            nightFactor: 0.52,
            fireflyAmount: 0.52,
            bloomStrength: 0.24,
            bloomThreshold: 0.80,
            shadowTint: 0x221524,
            shadowOpacity: 0.26
          },
          yozakura: {
            zenith: 0x070b1c,
            horizon: 0x1d1a3a,
            nadir: 0x050711,
            fogColor: 0x15142b,
            fogDensity: 0.010,
            sunPos: [-9.0, 14.5, -9.0],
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
            lanternBoost: 1.45,
            lanternLightIntensity: 3.10,
            yozakuraUplight: 3.85,
            nightFactor: 1.0,
            fireflyAmount: 1.0,
            bloomStrength: 0.36,
            bloomThreshold: 0.72,
            shadowTint: 0x04050c,
            shadowOpacity: 0.38
          }
        };

        const CAMERA_VIEWS = {
          overview:  { pos: [4.4, 8.6, 17.2],  target: [0.0, 3.55, 0.0] },
          bridge:    { pos: [-2.1, 3.35, 7.8], target: [0.9, 2.65, 0.3] },
          teahouse:  { pos: [-0.8, 4.55, 3.5], target: [-3.7, 3.15, -2.9] },
          torii:     { pos: [7.2, 4.15, 9.8],  target: [1.8, 3.05, 1.0] },
          waterfall: { pos: [0.6, 4.5, 4.4],   target: [2.8, 2.55, -2.3] }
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
          sunbeamColor: new THREE.Color().setHex(MOODS.haru.sunbeamColor, THREE.SRGBColorSpace),
          camAnim: null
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
          sunbeamColor: srgbCol(MOODS.haru.sunbeamColor),
          shadowTint: srgbCol(MOODS.haru.shadowTint)
        };
        const targetSunPos = new THREE.Vector3(...MOODS.haru.sunPos);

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
          targetColors.shadowTint.setHex(m.shadowTint, THREE.SRGBColorSpace);
          targetSunPos.set(m.sunPos[0], m.sunPos[1], m.sunPos[2]);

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
            shadowDisc.material.uniforms.uShadowTint.value.copy(targetColors.shadowTint);
            shadowDisc.material.uniforms.uOpacity.value = m.shadowOpacity;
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

        // =====================================================================
        // 7. UI CONTROLS & INTERACTIVE POND RIPPLE RAYCASTING
        // =====================================================================
        document.querySelectorAll('[data-mood-btn]').forEach((btn) => {
          btn.addEventListener('click', () => {
            document.querySelectorAll('[data-mood-btn]').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            applyMood(btn.getAttribute('data-mood-btn'), false);
          });
        });

        function flyToView(viewKey, immediate = false) {
          const v = CAMERA_VIEWS[viewKey];
          if (!v) return;
          if (immediate) {
            state.camAnim = null;
            camera.position.set(v.pos[0], v.pos[1], v.pos[2]);
            controls.target.set(v.target[0], v.target[1], v.target[2]);
            controls.update();
            return;
          }
          state.camAnim = {
            startMs: performance.now(),
            durationMs: 1050,
            startPos: camera.position.clone(),
            endPos: new THREE.Vector3(...v.pos),
            startTarget: controls.target.clone(),
            endTarget: new THREE.Vector3(...v.target)
          };
        }

        document.querySelectorAll('[data-cam-btn]').forEach((btn) => {
          btn.addEventListener('click', () => {
            document.querySelectorAll('[data-cam-btn]').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            flyToView(btn.getAttribute('data-cam-btn'), false);
          });
        });

        controls.addEventListener('start', () => {
          state.camAnim = null;
          if (hudHint) hudHint.classList.add('faded');
        });

        const btnOrbit = document.getElementById('btn-orbit');
        if (btnOrbit) {
          btnOrbit.addEventListener('click', () => {
            controls.autoRotate = !controls.autoRotate;
            btnOrbit.classList.toggle('active', controls.autoRotate);
            btnOrbit.setAttribute('aria-pressed', String(controls.autoRotate));
          });
        }

        const btnBreeze = document.getElementById('btn-breeze');
        if (btnBreeze) {
          btnBreeze.addEventListener('click', () => {
            state.sakuraFubuki = !state.sakuraFubuki;
            btnBreeze.classList.toggle('active', state.sakuraFubuki);
            btnBreeze.setAttribute('aria-pressed', String(state.sakuraFubuki));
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

        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        let pointerDownPos = { x: 0, y: 0 };

        renderer.domElement.addEventListener('pointerdown', (e) => {
          pointerDownPos = { x: e.clientX, y: e.clientY };
        });

        renderer.domElement.addEventListener('pointerup', (e) => {
          if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return;
          if (!built.waterMesh) return;

          const rect = renderer.domElement.getBoundingClientRect();
          pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObject(built.waterMesh, false);
          if (hits.length > 0) {
            const p = hits[0].point;
            living.spawnRipple(p.x, p.z, 1.15);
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

        setProgress(100, 'Welcome to the Sanctuary');
        setTimeout(() => {
          if (loader) loader.classList.add('hidden');
        }, 160);

        window.SakuraDiorama.instance = {
          applyMood,
          flyToView,
          setAutoRotate: (v) => { controls.autoRotate = v; },
          setFubuki: (v) => { state.sakuraFubuki = v; },
          stats: built.stats
        };

        // =====================================================================
        // 8. MAIN ANIMATION LOOP
        // =====================================================================
        const clock = new THREE.Clock();

        function animate() {
          requestAnimationFrame(animate);

          const dt = Math.min(clock.getDelta(), 0.05);
          const elapsed = clock.elapsedTime;
          const m = MOODS[state.moodKey];
          const lerpRate = Math.min(1, dt * 3.4);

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

          shadowDisc.material.uniforms.uShadowTint.value.lerp(targetColors.shadowTint, lerpRate);
          shadowDisc.material.uniforms.uOpacity.value += (m.shadowOpacity - shadowDisc.material.uniforms.uOpacity.value) * lerpRate;

          state.lanternBoost += (m.lanternBoost - state.lanternBoost) * lerpRate;
          state.lanternLightIntensity += (m.lanternLightIntensity - state.lanternLightIntensity) * lerpRate;
          state.yozakuraUplight += (m.yozakuraUplight - state.yozakuraUplight) * lerpRate;
          state.nightFactor += (m.nightFactor - state.nightFactor) * lerpRate;
          state.fireflyAmount += (m.fireflyAmount - state.fireflyAmount) * lerpRate;

          bloomPass.strength += (m.bloomStrength - bloomPass.strength) * lerpRate;
          bloomPass.threshold += (m.bloomThreshold - bloomPass.threshold) * lerpRate;
          renderer.toneMappingExposure += (m.exposure - renderer.toneMappingExposure) * lerpRate;
          scene.environmentIntensity += (m.envIntensity - scene.environmentIntensity) * lerpRate;

          const flicker1 = 0.94 + 0.06 * Math.sin(elapsed * 6.3 + 0.5);
          const flicker2 = 0.94 + 0.06 * Math.cos(elapsed * 5.7 + 1.9);
          const lBase = state.lanternLightIntensity;
          lightYukimi.intensity = lBase * 1.15 * flicker1;
          lightKasuga1.intensity = lBase * 0.95 * flicker2;
          lightKasuga2.intensity = lBase * 0.85 * flicker1;
          lightTeaChochin.intensity = lBase * 1.15 * flicker2;
          lightTeaInterior.intensity = lBase * 0.90;

          for (let i = 0; i < riverPointLights.length; i++) {
            const rl = living.riverLanterns[i];
            riverPointLights[i].intensity = lBase * 0.75 * flicker1;
            riverPointLights[i].position.set(
              rl.group.position.x,
              rl.group.position.y + 0.16,
              rl.group.position.z
            );
          }

          lightSakuraTrunk.intensity = state.yozakuraUplight;
          lightSakuraCanopy.intensity = state.yozakuraUplight * 0.92;
          lightBridgeGlow.intensity = state.yozakuraUplight * 0.42;

          sharedUniforms.uTime.value = elapsed;
          const targetWind = state.sakuraFubuki ? 2.2 : 1.0;
          sharedUniforms.uWindStrength.value += (targetWind - sharedUniforms.uWindStrength.value) * Math.min(1, dt * 2.5);
          sharedUniforms.uSunDir.value.copy(mainLight.position).normalize();
          skyUniforms.uSunDir.value.copy(sharedUniforms.uSunDir.value);
          sharedUniforms.uNightFactor.value = state.nightFactor;
          sharedUniforms.uLanternBoost.value = state.lanternBoost;

          if (state.camAnim) {
            const k = Math.min(1, (performance.now() - state.camAnim.startMs) / state.camAnim.durationMs);
            const ease = k < 0.5 ? 16 * k * k * k * k * k : 1 - Math.pow(-2 * k + 2, 5) / 2;
            camera.position.lerpVectors(state.camAnim.startPos, state.camAnim.endPos, ease);
            controls.target.lerpVectors(state.camAnim.startTarget, state.camAnim.endTarget, ease);
            if (k >= 1) state.camAnim = null;
          }

          controls.update();
          living.update(dt, elapsed, state);
          composer.render();
        }

        animate();
      });
    });
  }

  window.SakuraDiorama.boot = boot;
})();
