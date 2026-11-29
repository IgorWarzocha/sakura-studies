export function createLandscape(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#9da89a");
  scene.fog = new THREE.FogExp2("#a8a68c", .007);
  const riverZ = (x) => 2 + 8 * Math.sin(x * .031) + 2.3 * Math.sin(x * .083);
  const riverHalfWidth = 4.3;
  const terrainHeight = (x, z) => {
    const rolling = .42 * Math.sin(x * .055 + Math.sin(z * .035)) +
      .31 * Math.sin(z * .075 - x * .021) + .14 * Math.sin(x * .17 + z * .11);
    const hills = [
      [-58, -34, 4.1, 22],
      [58, -53, 5.5, 23],
      [-63, 36, 4.4, 25],
      [67, 35, 4.8, 24],
      [-35, 75, 3.2, 20],
      [38, 82, 3.5, 24],
    ];
    let rise = 0;
    for (const [hx, hz, height, r] of hills) {
      rise += height * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (r * r));
    }
    const edge = Math.max(0, Math.max(Math.abs(x), Math.abs(z)) - 77) ** 1.35 *
      .027;
    const riverDistance = Math.abs(z - riverZ(x));
    return rolling + rise + edge -
      .55 * Math.exp(-(riverDistance * riverDistance) / 170);
  };
  const material = (color, roughness = .85, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  scene.add(new THREE.HemisphereLight("#f8dfc0", "#536653", 1.75));
  const sun = new THREE.DirectionalLight("#ffe3bc", 3.1);
  sun.position.set(-38, 75, 42);
  sun.castShadow = true;
  sun.intensity = 2.55;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -88,
    right: 88,
    top: 88,
    bottom: -88,
    near: 1,
    far: 180,
  });
  sun.shadow.bias = -.00018;
  sun.shadow.normalBias = .035;
  scene.add(sun);
  const fill = new THREE.DirectionalLight("#c4d2b0", .72);
  fill.position.set(46, 24, -52);
  scene.add(fill);

  const mesh = (geometry, mat, parent = scene, p = [0, 0, 0], cast = true) => {
    const o = new THREE.Mesh(geometry, mat);
    o.position.set(...p);
    o.castShadow = cast;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const beam = (a, b, r1, r2, mat, parent = scene, sides = 9) => {
    const va = new THREE.Vector3(...a),
      vb = new THREE.Vector3(...b),
      d = vb.clone().sub(va);
    const o = mesh(
      new THREE.CylinderGeometry(r2, r1, d.length(), sides),
      mat,
      parent,
      va.clone().add(vb).multiplyScalar(.5).toArray(),
    );
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return o;
  };

  // Continuous rolling terrain, broad enough to leave the island diorama behind.
  const segments = 190,
    span = 210,
    half = span / 2,
    positions = [],
    colors = [],
    indices = [];
  const low = new THREE.Color("#69795e"),
    meadow = new THREE.Color("#8b956d"),
    high = new THREE.Color("#777966"),
    rock = new THREE.Color("#a09177");
  for (let iz = 0; iz <= segments; iz++) {
    for (let ix = 0; ix <= segments; ix++) {
      const x = -half + span * ix / segments,
        z = -half + span * iz / segments,
        y = terrainHeight(x, z);
      positions.push(x, y, z);
      const n = .5 +
          .5 * Math.sin(x * .13 + z * .071) * Math.sin(z * .12 - x * .044),
        color = new THREE.Color();
      if (y > 3.2) {
        color.copy(high).lerp(rock, Math.min((y - 3.2) * .09, .4));
      } else {color.copy(low).lerp(
          meadow,
          THREE.MathUtils.smoothstep(n, .12, .87),
        );}
      if (Math.abs(z - riverZ(x)) < riverHalfWidth + 1.5) {
        color.lerp(new THREE.Color("#73816b"), .42);
      }
      colors.push(color.r, color.g, color.b);
      if (ix < segments && iz < segments) {
        const a = iz * (segments + 1) + ix,
          b = a + 1,
          c = a + segments + 1,
          d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  }
  const terrainGeometry = new THREE.BufferGeometry();
  terrainGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  terrainGeometry.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(colors, 3),
  );
  terrainGeometry.setIndex(indices);
  terrainGeometry.computeVertexNormals();
  mesh(
    terrainGeometry,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .98 }),
  );
  mesh(
    new THREE.SphereGeometry(3.1, 24, 16),
    new THREE.MeshBasicMaterial({ color: "#f3c68f" }),
    scene,
    [-74, 48, -112],
    false,
  );

  // Meandering river, gravel margins and a footpath that meet at the bridge.
  const waterMat = material("#729e9a", .2, {
    metalness: .13,
    transparent: true,
    opacity: .91,
  });
  const riverPositions = [], riverIndices = [], riverSteps = 240;
  for (let i = 0; i <= riverSteps; i++) {
    const x = -102 + 204 * i / riverSteps,
      z = riverZ(x),
      y = terrainHeight(x, z) + .2;
    riverPositions.push(x, y, z - riverHalfWidth, x, y, z + riverHalfWidth);
    if (i < riverSteps) {
      const a = i * 2;
      riverIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const ribbon = (ps, ids, mat, cast = false) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(ps, 3));
    g.setIndex(ids);
    g.computeVertexNormals();
    const o = mesh(g, mat, scene, [0, 0, 0], cast);
    o.material.side = THREE.DoubleSide;
    return o;
  };
  ribbon(riverPositions, riverIndices, waterMat);
  for (const side of [-1, 1]) {
    const ps = [], ids = [];
    for (let i = 0; i <= riverSteps; i++) {
      const x = -102 + 204 * i / riverSteps,
        z = riverZ(x),
        y = terrainHeight(x, z) + .08,
        a = riverHalfWidth,
        b = a + 1.1;
      ps.push(x, y, z + side * a, x, y + .01, z + side * b);
      if (i < riverSteps) {
        const n = i * 2;
        ids.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
      }
    }
    ribbon(ps, ids, material("#b0a080", 1));
  }
  const pathX = (z) => 1.5 * Math.sin(z * .043) + .8 * Math.sin(z * .11),
    pathMat = material("#b39c70", 1),
    pathEdge = material("#7f8464", 1);
  const pathPositions = [],
    pathIndices = [],
    edgePositions = [],
    edgeIndices = [],
    pathSteps = 260;
  for (let i = 0; i <= pathSteps; i++) {
    const z = 67 - 106 * i / pathSteps, x = pathX(z), w = 1.25;
    pathPositions.push(
      x - w,
      terrainHeight(x - w, z) + .12,
      z,
      x + w,
      terrainHeight(x + w, z) + .12,
      z,
    );
    edgePositions.push(
      x - w - .26,
      terrainHeight(x - w - .26, z) + .075,
      z,
      x + w + .26,
      terrainHeight(x + w + .26, z) + .075,
      z,
    );
    if (i < pathSteps) {
      const a = i * 2;
      pathIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      edgeIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  ribbon(edgePositions, edgeIndices, pathEdge);
  ribbon(pathPositions, pathIndices, pathMat);

  const wood = material("#68483a"),
    darkWood = material("#453a30"),
    vermilion = material("#a34231");
  const bridgeZ = riverZ(0),
    bridgeY = terrainHeight(0, bridgeZ) + 1.12,
    deckMat = material("#8b6047"),
    bridgeHeight = (x) => bridgeY + .74 * (1 - (x / 6.2) ** 2);
  for (let i = 0; i < 32; i++) {
    const x = -6.05 + i * .39,
      p = mesh(
        new THREE.BoxGeometry(.35, .18, 4),
        i % 3 === 0 ? wood : deckMat,
        scene,
        [x, bridgeHeight(x), bridgeZ],
      );
    p.rotation.z = 2 * .74 * x / (6.2 * 6.2);
  }
  for (const side of [-1, 1]) {
    const rail = [], lower = [];
    for (let i = 0; i <= 32; i++) {
      const x = -6.1 + 12.2 * i / 32;
      rail.push(
        new THREE.Vector3(x, bridgeHeight(x) + 1.12, bridgeZ + side * 1.78),
      );
      lower.push(
        new THREE.Vector3(x, bridgeHeight(x) + .42, bridgeZ + side * 1.78),
      );
      if (i % 2 === 0) {
        beam(
          [x, bridgeHeight(x) + .12, bridgeZ + side * 1.78],
          [x, bridgeHeight(x) + 1.08, bridgeZ + side * 1.78],
          .065,
          .05,
          vermilion,
          scene,
          7,
        );
      }
    }
    mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(rail),
        64,
        .105,
        8,
        false,
      ),
      vermilion,
    );
    mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(lower),
        64,
        .045,
        7,
        false,
      ),
      wood,
    );
  }
  for (const x of [-6.15, 6.15]) {
    for (const side of [-1, 1]) {
      mesh(new THREE.SphereGeometry(.16, 10, 8), vermilion, scene, [
        x,
        bridgeHeight(x) + 1.12,
        bridgeZ + side * 1.78,
      ]);
    }
  }

  // A full-size torii gate marks the far-bank path, not a miniature prop.
  const gateX = pathX(16), gateZ = 16, gateY = terrainHeight(gateX, gateZ);
  for (const x of [-2.05, 2.05]) {
    beam(
      [gateX + x, gateY, gateZ],
      [gateX + x - .12, gateY + 5.2, gateZ],
      .24,
      .19,
      vermilion,
      scene,
      10,
    );
    beam(
      [gateX + x, gateY + .7, gateZ],
      [gateX + x, gateY + 1.1, gateZ],
      .36,
      .34,
      darkWood,
      scene,
      8,
    );
  }
  mesh(new THREE.BoxGeometry(5.45, .36, .52), vermilion, scene, [
    gateX,
    gateY + 5.02,
    gateZ,
  ]).rotation.z = .012;
  mesh(new THREE.BoxGeometry(6.15, .34, .68), darkWood, scene, [
    gateX,
    gateY + 5.42,
    gateZ - .02,
  ]).rotation.z = .025;
  mesh(new THREE.BoxGeometry(5.8, .1, .7), vermilion, scene, [
    gateX,
    gateY + 4.69,
    gateZ,
  ]);

  // A timber shrine rests naturally on the hillside beside the main cherry tree.
  const shrineX = 15, shrineZ = -32, shrineY = terrainHeight(shrineX, shrineZ);
  mesh(new THREE.BoxGeometry(9, .55, 6.5), darkWood, scene, [
    shrineX,
    shrineY + .45,
    shrineZ,
  ]);
  for (const x of [-3.75, 3.75]) {
    for (const z of [-2.55, 2.55]) {
      beam(
        [shrineX + x, shrineY + .6, shrineZ + z],
        [shrineX + x, shrineY + 4.5, shrineZ + z],
        .18,
        .14,
        wood,
        scene,
        8,
      );
    }
  }
  mesh(new THREE.BoxGeometry(7.4, 2.8, .22), wood, scene, [
    shrineX,
    shrineY + 2.15,
    shrineZ - 2.5,
  ]);
  mesh(new THREE.BoxGeometry(7.4, 2.8, .22), wood, scene, [
    shrineX,
    shrineY + 2.15,
    shrineZ + 2.5,
  ]);
  const roof = new THREE.Shape();
  roof.moveTo(-5.7, 0);
  roof.quadraticCurveTo(-4.1, .9, -2.6, 1.05);
  roof.lineTo(0, 2.75);
  roof.lineTo(2.6, 1.05);
  roof.quadraticCurveTo(4.1, .9, 5.7, 0);
  roof.lineTo(4.9, -.3);
  roof.lineTo(0, 2.15);
  roof.lineTo(-4.9, -.3);
  roof.closePath();
  mesh(
    new THREE.ExtrudeGeometry(roof, { depth: 7.4, bevelEnabled: false }),
    material("#494a40", .9),
    scene,
    [shrineX, shrineY + 4.1, shrineZ - 3.7],
  );
  for (let i = 0; i < 6; i++) {
    mesh(
      new THREE.BoxGeometry(.72, .72, .7),
      material(i % 2 ? "#bc7657" : "#8d654e"),
      scene,
      [shrineX - 2.4 + i * .96, shrineY + .85, shrineZ + 3.95],
    );
  }
  function makeLantern(x, z, scale = 1) {
    const y = terrainHeight(x, z), g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(scale);
    scene.add(g);
    const part = (geo, mat, p) => mesh(geo, mat, g, p);
    const body = material("#888875"), cap = material("#666d5d");
    part(new THREE.CylinderGeometry(.56, .62, .22, 8), cap, [0, .12, 0]);
    part(new THREE.CylinderGeometry(.23, .27, .88, 8), body, [0, .65, 0]);
    part(new THREE.CylinderGeometry(.55, .5, .18, 8), cap, [0, 1.16, 0]);
    part(new THREE.BoxGeometry(.55, .5, .52), body, [0, 1.48, 0]);
    part(new THREE.CylinderGeometry(.72, .64, .18, 8), cap, [0, 1.82, 0]);
    part(new THREE.ConeGeometry(.2, .42, 8), body, [0, 2.1, 0]);
    part(
      new THREE.BoxGeometry(.19, .2, .19),
      new THREE.MeshBasicMaterial({ color: "#ffd08a" }),
      [0, 1.48, .18],
    );
    const light = new THREE.PointLight("#ffc783", 3.8, 8, 2);
    light.position.set(x, y + 1.8, z);
    scene.add(light);
  }
  makeLantern(-4, -20, .95);
  makeLantern(21, -25, .9);
  makeLantern(-6, 25, .8);
  makeLantern(7, 5, .75);

  // Layered branches and thousands of distinct five-petal blossoms form the grove.
  const bark = material("#49372b"), branchMat = material("#624637");
  const shape = new THREE.Shape();
  shape.moveTo(0, -.35);
  shape.bezierCurveTo(-.07, -.05, -.45, .04, -.34, .33);
  shape.bezierCurveTo(-.2, .58, .2, .5, .34, .31);
  shape.bezierCurveTo(.46, .05, .08, -.02, 0, -.35);
  const petalGeometry = new THREE.ShapeGeometry(shape, 8),
    petalMats = ["#e69da5", "#d98492", "#f0b6ae", "#cc7487"].map((c) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: .72,
        side: THREE.DoubleSide,
        emissive: c,
        emissiveIntensity: .1,
      })
    );
  const petalMatrices = petalMats.map(() => []), hearts = [];
  let seed = 10217;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const treeSpecs = [
    [0, -22, 2.05, 1450],
    [-19, -5, 1.04, 245],
    [22, -11, 1.15, 280],
    [-38, 20, 1.18, 285],
    [43, 20, 1.12, 265],
    [-49, -39, .98, 200],
    [49, -43, 1.06, 235],
    [-29, 49, .92, 170],
    [36, 52, .98, 190],
    [3, 20, .82, 155],
  ];
  const treeLocations = [];
  for (const [x, z, size, count] of treeSpecs) {
    const y = terrainHeight(x, z), g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(size);
    scene.add(g);
    treeLocations.push([x, z]);
    beam([0, 0, 0], [-.15, 5.1, 0], .47, .2, bark, g, 12);
    const limbs = [
      [[0, 1, 0], [-1.5, 3.1, .2], [-3.8, 4.7, .3]],
      [[0, 1.5, 0], [1.6, 3.2, .1], [3.6, 4.45, .3]],
      [[-.05, 2, 0], [-.5, 4.1, .15], [-1.3, 6.1, .25]],
      [[.05, 2.7, 0], [1.4, 4.3, -.2], [2.45, 6, .1]],
      [[-.08, 3.1, 0], [-2.1, 4.8, -.25], [-3.4, 5.7, -.2]],
      [[0, 3.4, 0], [.2, 5.3, .2], [.8, 6.7, .15]],
      [[.02, 1.8, 0], [.9, 2.8, -1.1], [2.2, 3.8, -1.9]],
      [[-.1, 2.3, 0], [-1.4, 3.5, 1.1], [-2.7, 4.2, 1.7]],
    ];
    for (const [a, b, c] of limbs) {
      beam(a, b, .24, .11, branchMat, g, 8);
      beam(b, c, .11, .035, branchMat, g, 7);
    }
    const crowns = [
      [-3.7, 4.8, .25, .95],
      [-2.2, 5.9, .25, 1.1],
      [-.9, 6.6, .2, 1.02],
      [.65, 7, .15, 1.12],
      [2.15, 6, .25, 1.05],
      [3.55, 4.8, .25, .92],
      [.7, 4.9, -1.2, .9],
      [-2.1, 4.9, 1.05, .86],
    ];
    for (let i = 0; i < count; i++) {
      const [cx, cy, cz, r] = crowns[Math.floor(random() * crowns.length)],
        u = random() * Math.PI * 2,
        v = Math.acos(2 * random() - 1),
        rad = r * Math.cbrt(random());
      const px = cx + rad * Math.sin(v) * Math.cos(u),
        py = cy + rad * Math.cos(v) * .8,
        pz = cz + rad * Math.sin(v) * Math.sin(u),
        s = .19 + random() * .11,
        xw = x + px * size,
        yw = y + py * size,
        zw = z + pz * size,
        sw = s * size;
      hearts.push({ x: xw, y: yw, z: zw, s: sw });
      for (let k = 0; k < 5; k++) {
        const a = k * Math.PI * 2 / 5 + random() * .16,
          idx = Math.floor(random() * petalMatrices.length);
        petalMatrices[idx].push({
          x: xw + Math.cos(a) * sw * .34,
          y: yw + Math.sin(a) * sw * .34,
          z: zw + (random() - .5) * sw * .22,
          rot: a,
          tilt: (random() - .5) * .48,
          s: sw * (.72 + random() * .3),
        });
      }
    }
  }
  const dummy = new THREE.Object3D();
  petalMats.forEach((m, mi) => {
    const rows = petalMatrices[mi],
      inst = new THREE.InstancedMesh(petalGeometry, m, rows.length);
    rows.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.tilt, 0, p.rot);
      dummy.scale.set(p.s, p.s, p.s);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = false;
    scene.add(inst);
  });
  const heartMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(.032, 7, 6),
    material("#f2ce8a", .6, { emissive: "#ad7446", emissiveIntensity: .45 }),
    hearts.length,
  );
  hearts.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z + .02);
    dummy.scale.setScalar(.75 + random() * .5);
    dummy.updateMatrix();
    heartMesh.setMatrixAt(i, dummy.matrix);
  });
  scene.add(heartMesh);

  const pine = material("#3f5b4d"), pineTrunk = material("#554333");
  for (
    const [x, z, s] of [
      [-72, -5, 1.8],
      [73, -18, 2.1],
      [-76, 59, 2.5],
      [78, 62, 2.2],
      [-59, -68, 2],
      [62, -73, 2.4],
      [-12, -78, 1.9],
      [15, 81, 1.8],
    ]
  ) {
    const y = terrainHeight(x, z);
    beam([x, y, z], [x, y + 5 * s, z], .3 * s, .12 * s, pineTrunk, scene, 8);
    for (let j = 0; j < 5; j++) {
      const h = y + s * (1.3 + j * .8), r = s * (1.45 - j * .19);
      mesh(new THREE.ConeGeometry(r, s * 1.55, 8), pine, scene, [x, h, z]);
    }
  }
  const moss = material("#7d8965"), darkMoss = material("#626f58");
  for (let i = 0; i < 135; i++) {
    const x = (random() - .5) * 150, z = (random() - .5) * 155;
    if (
      Math.abs(z - riverZ(x)) < riverHalfWidth + 3 ||
      Math.abs(x - pathX(z)) < 3.2 || treeLocations.some(([tx, tz]) =>
        Math.hypot(tx - x, tz - z) < 5
      )
    ) continue;
    const s = .18 + random() * .48,
      y = terrainHeight(x, z),
      b = mesh(
        new THREE.DodecahedronGeometry(s, 1),
        random() > .55 ? moss : darkMoss,
        scene,
        [x, y + s * .4, z],
      );
    b.scale.set(1.2, .68, .92);
    b.rotation.y = random() * 6.28;
  }

  const grassGeometry = new THREE.BufferGeometry();
  const bladeVertices = [], bladeIndices = [];
  for (let blade = 0; blade < 3; blade++) {
    const a = blade * Math.PI / 3,
      dx = Math.cos(a),
      dz = Math.sin(a),
      sideX = -dz * .095,
      sideZ = dx * .095,
      base = blade * 4;
    bladeVertices.push(
      dx * .045,
      0,
      dz * .045,
      dx * .04 + sideX,
      .36,
      dz * .04 + sideZ,
      dx * .13,
      .58,
      dz * .13,
      dx * .04 - sideX,
      .36,
      dz * .04 - sideZ,
    );
    bladeIndices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  grassGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(bladeVertices, 3),
  );
  grassGeometry.setIndex(bladeIndices);
  grassGeometry.computeVertexNormals();
  const grassColors = ["#657c53", "#82905c", "#9b9a65"].map((c) =>
    material(c, 1, { side: THREE.DoubleSide })
  );
  const grassRows = grassColors.map(() => []);
  for (let i = 0; i < 27000; i++) {
    const x = (random() - .5) * 178, z = (random() - .5) * 178;
    if (
      Math.abs(z - riverZ(x)) < riverHalfWidth + 2 ||
      Math.abs(x - pathX(z)) < 2.8 || treeLocations.some(([tx, tz]) =>
        Math.hypot(tx - x, tz - z) < 3.8
      ) || Math.hypot(x - shrineX, z - shrineZ) < 6
    ) continue;
    grassRows[Math.floor(random() * grassRows.length)].push({
      x,
      y: terrainHeight(x, z),
      z,
      s: .55 + random() * 1.05,
      turn: random() * Math.PI * 2,
    });
  }
  grassColors.forEach((mat, i) => {
    const rows = grassRows[i],
      inst = new THREE.InstancedMesh(grassGeometry, mat, rows.length);
    rows.forEach((p, n) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.y = p.turn;
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      inst.setMatrixAt(n, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = false;
    scene.add(inst);
  });

  const looseMaterial = new THREE.MeshBasicMaterial({
      color: "#f0b8ba",
      side: THREE.DoubleSide,
      transparent: true,
      opacity: .86,
    }),
    loose = new THREE.InstancedMesh(petalGeometry, looseMaterial, 88);
  loose.frustumCulled = false;
  scene.add(loose);
  const looseData = Array.from(
    { length: 88 },
    () => ({
      x: (random() - .5) * 24,
      y: 1 + random() * 15,
      z: (random() - .5) * 26,
      phase: random() * 6.28,
      rate: .35 + random() * .55,
      turn: random() * 4,
    }),
  );
  return {
    scene,
    terrainHeight,
    riverZ,
    riverHalfWidth,
    loose,
    looseData,
    dummy,
  };
}
