(function (global) {
  'use strict';

  const Envoi = (global.Envoi = global.Envoi || {});
  const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

  /**
   * Builds a high-segment cupped & recurved 3D petal geometry anchored at its base claw.
   */
  function createCuppedPetalGeometry(width, height, cupDepth, curlTip, ruffleAmp) {
    const segW = 10;
    const segH = 12;
    const geo = new THREE.PlaneGeometry(width, height, segW, segH);
    geo.translate(0, height * 0.5, 0);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const nx = THREE.MathUtils.clamp(x / (width * 0.5), -1, 1);
      const ny = THREE.MathUtils.clamp(y / height, 0, 1);

      const widthEnvelope = Math.sin(Math.pow(ny, 0.62) * Math.PI * 0.94) * 0.92 + 0.12;
      const newX = x * widthEnvelope;

      const cup = (1 - nx * nx) * cupDepth * Math.sin(ny * Math.PI);
      const forwardBend = Math.pow(ny, 1.35) * cupDepth * 0.65;
      const tipRecurve = Math.pow(Math.max(0, ny - 0.6) / 0.4, 2) * curlTip;
      const ruffle = ruffleAmp
        ? Math.sin(nx * 5.6 + ny * 3.4) * ruffleAmp * ny
        : 0;

      pos.setXYZ(i, newX, y, cup + forwardBend - tipRecurve + ruffle);
    }

    geo.computeVertexNormals();
    return geo;
  }

  /**
   * High-detail curved botanical leaf geometry anchored at base petiole.
   */
  function createLeafGeometry(width, height, arch) {
    const geo = new THREE.PlaneGeometry(width, height, 6, 10);
    geo.translate(0, height * 0.5, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const ny = THREE.MathUtils.clamp(y / height, 0, 1);
      const nx = THREE.MathUtils.clamp(x / (width * 0.5), -1, 1);
      const z = -Math.pow(ny, 1.65) * arch + (1 - nx * nx) * 0.045;
      pos.setZ(i, z);
    }
    geo.computeVertexNormals();
    return geo;
  }

  /**
   * Creates a flat, pinched satin ribbon strip geometry along a CatmullRomCurve3.
   */
  function createRibbonStripGeometry(curve, halfWidth, segments, pinchEnds, notchTip) {
    const positions = [];
    const uvs = [];
    const indices = [];

    const p = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const viewAxis = new THREE.Vector3(0, 0, 1);
    const sideVec = new THREE.Vector3();

    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      curve.getPoint(u, p);
      curve.getTangent(u, tan).normalize();

      sideVec.crossVectors(tan, viewAxis).normalize();
      if (sideVec.lengthSq() < 0.01) sideVec.set(1, 0, 0);

      // Pinch ribbon neatly at center knot & flare cleanly in the loop/tail
      let w = halfWidth;
      if (pinchEnds) {
        w *= 0.25 + 0.85 * Math.sin(u * Math.PI);
      } else {
        // Tail: narrow at knot, broad smoothly down to tip
        w *= 0.34 + 0.72 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5);
      }

      // Smooth satin cross-section without sharp crease specular spots
      const crease = 0.003 * Math.sin(u * Math.PI);

      // Left edge, center spine (for swallowtail V-notch at tip), right edge
      const tipCut = notchTip && u > 0.9 ? ((u - 0.9) / 0.1) * 0.075 : 0;

      positions.push(
        p.x - sideVec.x * w, p.y - sideVec.y * w, p.z - sideVec.z * w,
        p.x - tan.x * tipCut, p.y - tan.y * tipCut, p.z - tan.z * tipCut + crease,
        p.x + sideVec.x * w, p.y + sideVec.y * w, p.z + sideVec.z * w
      );

      uvs.push(
        u * 2.5, 0,
        u * 2.5, 0.5,
        u * 2.5, 1
      );

      if (i < segments) {
        const r0 = i * 3;
        const r1 = (i + 1) * 3;
        indices.push(
          r0, r0 + 1, r1,
          r0 + 1, r1 + 1, r1,
          r0 + 1, r0 + 2, r1 + 1,
          r0 + 2, r1 + 2, r1 + 1
        );
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function pickColor(palette, index, jitter) {
    const hex = palette[index % palette.length];
    const c = new THREE.Color(hex);
    if (jitter) {
      c.offsetHSL(
        (Math.random() - 0.5) * 0.014,
        (Math.random() - 0.5) * 0.04,
        (Math.random() - 0.5) * jitter
      );
    }
    return c;
  }

  /**
   * Collects local petal transforms + colors for a single blossom, then stamps them
   * directly into the bouquet's batched InstancedMesh for ultra-fast rendering.
   */
  function generateFlowerPetals(species, cfg, headPos, headRot, headScale) {
    const list = [];
    const headMatrix = new THREE.Matrix4().compose(
      headPos,
      new THREE.Quaternion().setFromEuler(headRot),
      new THREE.Vector3(headScale, headScale, headScale)
    );
    const localDummy = new THREE.Object3D();

    function pushPetal(pos, euler, scaleVec, color) {
      localDummy.position.copy(pos);
      localDummy.rotation.copy(euler);
      localDummy.scale.copy(scaleVec);
      localDummy.updateMatrix();
      const worldMat = new THREE.Matrix4().multiplyMatrices(headMatrix, localDummy.matrix);
      list.push({ matrix: worldMat, color });
    }

    if (species === 'rose') {
      const total = 28;
      for (let i = 0; i < total; i++) {
        const t = i / (total - 1);
        const angle = i * GOLDEN_ANGLE;
        const radius = 0.012 + Math.pow(t, 0.9) * 0.092;
        const tilt = 0.1 + Math.pow(t, 0.85) * 0.84;
        const sc = 0.44 + Math.pow(t, 0.75) * 0.62;
        const pos = new THREE.Vector3(
          Math.cos(angle) * radius,
          (1 - t) * 0.024,
          Math.sin(angle) * radius
        );
        const euler = new THREE.Euler(tilt, -angle + Math.PI * 0.5, 0, 'YXZ');
        const col = pickColor(cfg.petalColors, i, 0.045);
        // Darken inner petals slightly for rich rose heart depth
        col.multiplyScalar(0.74 + t * 0.3);
        pushPetal(pos, euler, new THREE.Vector3(sc, sc, sc), col);
      }
    } else if (species === 'peony') {
      const total = 32;
      for (let i = 0; i < total; i++) {
        const t = i / (total - 1);
        const angle = i * GOLDEN_ANGLE;
        const radius = 0.014 + Math.pow(t, 0.88) * 0.1;
        const tilt = 0.12 + t * 0.88;
        const sc = 0.42 + t * 0.62;
        const pos = new THREE.Vector3(
          Math.cos(angle) * radius,
          (1 - t) * 0.042,
          Math.sin(angle) * radius
        );
        const euler = new THREE.Euler(tilt, -angle + Math.PI * 0.5, 0, 'YXZ');
        const col = pickColor(cfg.petalColors, i, 0.04);
        col.multiplyScalar(0.84 + t * 0.2);
        pushPetal(pos, euler, new THREE.Vector3(sc, sc * 0.95, sc), col);
      }
    } else if (species === 'anemone') {
      const total = 14;
      for (let i = 0; i < total; i++) {
        const ring = i < 7 ? 0 : 1;
        const angle = (i / 7) * Math.PI * 2 + ring * 0.44;
        const radius = 0.08 + ring * 0.018;
        const pos = new THREE.Vector3(
          Math.cos(angle) * radius,
          0.018 - ring * 0.014,
          Math.sin(angle) * radius
        );
        const euler = new THREE.Euler(0.92 + ring * 0.24, -angle + Math.PI * 0.5, 0, 'YXZ');
        const sc = ring === 0 ? 0.88 : 1.04;
        pushPetal(pos, euler, new THREE.Vector3(sc, sc, sc), pickColor(cfg.petalColors, i, 0.02));
      }
    } else if (species === 'iris') {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        // Drooping falls
        pushPetal(
          new THREE.Vector3(Math.cos(a) * 0.065, 0.015, Math.sin(a) * 0.065),
          new THREE.Euler(1.16, -a + Math.PI * 0.5, 0, 'YXZ'),
          new THREE.Vector3(0.95, 1.05, 0.95),
          pickColor(cfg.petalColors, i, 0.05)
        );
        // Upright standards
        const sa = a + Math.PI / 3;
        pushPetal(
          new THREE.Vector3(Math.cos(sa) * 0.036, 0.055, Math.sin(sa) * 0.036),
          new THREE.Euler(0.3, -sa + Math.PI * 0.5, 0, 'YXZ'),
          new THREE.Vector3(0.78, 0.96, 0.82),
          pickColor(cfg.petalColors, i + 1, 0.04)
        );
      }
    } else if (species === 'poppy') {
      const total = 12;
      for (let i = 0; i < total; i++) {
        const ring = i < 6 ? 0 : 1;
        const angle = (i / 6) * Math.PI * 2 + ring * 0.52;
        const pos = new THREE.Vector3(
          Math.cos(angle) * 0.055,
          0.02 - ring * 0.012,
          Math.sin(angle) * 0.055
        );
        const euler = new THREE.Euler(0.74 + ring * 0.34, -angle + Math.PI * 0.5, 0, 'YXZ');
        const sc = ring === 0 ? 0.85 : 1.04;
        pushPetal(pos, euler, new THREE.Vector3(sc, sc, sc), pickColor(cfg.petalColors, i, 0.05));
      }
    } else {
      // Orchid: 3 sepals + 2 wide lateral butterfly wings
      const sepalAngles = [0, 2.25, -2.25];
      sepalAngles.forEach((a, idx) => {
        pushPetal(
          new THREE.Vector3(Math.sin(a) * 0.045, Math.cos(a) * 0.045 + 0.04, 0),
          new THREE.Euler(0.24, 0, -a, 'YXZ'),
          new THREE.Vector3(0.72, 0.96, 0.8),
          pickColor(cfg.petalColors, idx, 0.02)
        );
      });
      [-1, 1].forEach((dir, idx) => {
        pushPetal(
          new THREE.Vector3(dir * 0.045, 0.05, 0.02),
          new THREE.Euler(0.08, dir * 0.22, -dir * 1.42, 'YXZ'),
          new THREE.Vector3(1.06, 0.95, 1.0),
          pickColor(cfg.petalColors, idx + 1, 0.02)
        );
      });
    }

    return list;
  }

  /**
   * Builds architectural multi-layer florist parchment wrap + flat creased satin bow.
   */
  function buildFloristWrap(cfg, tex) {
    const wrapGroup = new THREE.Group();

    const outerPaperMat = new THREE.MeshStandardMaterial({
      color: cfg.wrapColor,
      map: tex.paper,
      roughness: 0.86,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });

    const innerPaperMat = new THREE.MeshStandardMaterial({
      color: cfg.wrapInnerColor,
      map: tex.paper,
      roughness: 0.9,
      metalness: 0.01,
      side: THREE.DoubleSide,
    });

    // Lower tapered wrap cone
    const coneGeo = new THREE.CylinderGeometry(0.62, 0.14, 1.56, 28, 1, true);
    const cone = new THREE.Mesh(coneGeo, outerPaperMat);
    cone.position.set(0, -0.68, 0);
    wrapGroup.add(cone);

    // Tall back pleated sheet rising gracefully behind the flowers
    const backSheetGeo = new THREE.PlaneGeometry(1.62, 1.88, 12, 10);
    const bPos = backSheetGeo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      const x = bPos.getX(i);
      const y = bPos.getY(i);
      const nx = THREE.MathUtils.clamp(x / 0.81, -1, 1);
      const ny = THREE.MathUtils.clamp((y + 0.94) / 1.88, 0, 1);
      const fanX = x * (0.36 + ny * 0.74);
      const zCurve = -0.32 - (1 - nx * nx) * 0.24 + (1 - ny) * 0.14;
      const peakY = y + (1 - Math.abs(nx)) * 0.24 * ny;
      bPos.setXYZ(i, fanX, peakY, zCurve);
    }
    backSheetGeo.computeVertexNormals();
    const backSheet = new THREE.Mesh(backSheetGeo, innerPaperMat);
    backSheet.position.set(0, 0.24, -0.06);
    wrapGroup.add(backSheet);

    // Secondary crisp tissue liner peeking right beneath blossoms
    const linerSheet = new THREE.Mesh(backSheetGeo, outerPaperMat);
    linerSheet.position.set(0.06, 0.18, -0.02);
    linerSheet.rotation.z = -0.08;
    linerSheet.scale.set(0.88, 0.88, 0.88);
    wrapGroup.add(linerSheet);

    // Left & right folded front wrap wings (crisp florist V-collar)
    [-1, 1].forEach((side) => {
      const wingGeo = new THREE.PlaneGeometry(0.95, 1.32, 10, 8);
      const wPos = wingGeo.attributes.position;
      for (let i = 0; i < wPos.count; i++) {
        const x = wPos.getX(i);
        const y = wPos.getY(i);
        const ny = THREE.MathUtils.clamp((y + 0.66) / 1.32, 0, 1);
        const flare = x * (0.45 + ny * 0.58);
        const curveZ = 0.2 - Math.pow(Math.min(1, Math.abs(x) / 0.48), 1.5) * 0.3;
        wPos.setXYZ(i, flare, y, curveZ);
      }
      wingGeo.computeVertexNormals();
      const wing = new THREE.Mesh(wingGeo, outerPaperMat);
      wing.position.set(side * 0.24, -0.14, 0.16);
      wing.rotation.y = side * 0.34;
      wing.rotation.z = -side * 0.16;
      wrapGroup.add(wing);
    });

    // Trimmed botanical stems peeking cleanly at bottom
    const stemMat = new THREE.MeshStandardMaterial({
      color: cfg.foliageColors[0],
      roughness: 0.78,
    });
    const stemGeo = new THREE.CylinderGeometry(0.02, 0.016, 0.52, 8);
    for (let s = 0; s < 7; s++) {
      const stem = new THREE.Mesh(stemGeo, stemMat);
      const a = (s / 7) * Math.PI * 2;
      stem.position.set(Math.cos(a) * 0.045, -1.52, Math.sin(a) * 0.045);
      stem.rotation.z = Math.cos(a) * 0.08;
      stem.rotation.x = Math.sin(a) * 0.08;
      wrapGroup.add(stem);
    }

    // Woven Satin Silk Waist Collar & Flat Creased 3D Bow + Swallowtail Tails
    const ribbonMat = new THREE.MeshPhysicalMaterial({
      color: cfg.ribbonColor,
      map: tex.ribbon,
      emissive: cfg.ribbonEmissive,
      emissiveIntensity: 0.22,
      roughness: 0.34,
      metalness: 0.1,
      clearcoat: 0.32,
      clearcoatRoughness: 0.38,
      envMapIntensity: 0.95,
      side: THREE.DoubleSide,
    });

    const bowGroup = new THREE.Group();
    bowGroup.position.set(0, -0.44, 0.43);

    // Wide flat satin waist sash wrapping the paper cone
    const collarGeo = new THREE.CylinderGeometry(0.39, 0.36, 0.11, 28, 1, true);
    const collar = new THREE.Mesh(collarGeo, ribbonMat);
    collar.position.set(0, 0, -0.39);
    collar.scale.set(1, 1, 1.18);
    bowGroup.add(collar);

    // Pinched central ribbon knot
    const knot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.095, 0.065), ribbonMat);
    knot.scale.set(1.0, 1.0, 1.1);
    bowGroup.add(knot);

    // Two wide, pinched flat satin bow loops
    [-1, 1].forEach((side) => {
      const loopCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0.02),
        new THREE.Vector3(side * 0.18, 0.12, 0.1),
        new THREE.Vector3(side * 0.39, 0.08, 0.03),
        new THREE.Vector3(side * 0.34, -0.08, 0.02),
        new THREE.Vector3(side * 0.16, -0.06, 0.06),
        new THREE.Vector3(0, -0.01, 0.02),
      ]);
      const loopGeo = createRibbonStripGeometry(loopCurve, 0.072, 24, true, false);
      const loop = new THREE.Mesh(loopGeo, ribbonMat);
      bowGroup.add(loop);
    });

    // Two wide flat satin swallowtail ribbon tails
    const tails = [];
    [-1, 1].forEach((side, idx) => {
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.02, 0.03),
        new THREE.Vector3(side * 0.14, -0.26, 0.12),
        new THREE.Vector3(side * 0.25, -0.58, 0.07 + idx * 0.05),
        new THREE.Vector3(side * (0.19 + idx * 0.07), -0.92, 0.14),
      ]);
      const tailGeo = createRibbonStripGeometry(tailCurve, 0.064, 20, false, true);
      const tail = new THREE.Mesh(tailGeo, ribbonMat);
      bowGroup.add(tail);
      tails.push(tail);
    });

    wrapGroup.add(bowGroup);
    return { wrapGroup, bowGroup, tails };
  }

  /**
   * Builds a high-craft batched 3D Bouquet (~10 draw calls total per bouquet!).
   */
  Envoi.buildBouquet = function (letter, tex) {
    const cfg = letter.bouquet;
    const species = cfg.species;
    const root = new THREE.Group();

    // Shared geometries per species
    let petalGeo;
    if (species === 'peony') {
      petalGeo = createCuppedPetalGeometry(0.34, 0.38, 0.13, 0.04, 0.026);
    } else if (species === 'anemone') {
      petalGeo = createCuppedPetalGeometry(0.42, 0.44, 0.09, 0.04, 0.014);
    } else if (species === 'iris') {
      petalGeo = createCuppedPetalGeometry(0.32, 0.48, 0.09, 0.14, 0.02);
    } else if (species === 'poppy') {
      petalGeo = createCuppedPetalGeometry(0.44, 0.44, 0.11, 0.03, 0.038);
    } else if (species === 'orchid') {
      petalGeo = createCuppedPetalGeometry(0.42, 0.42, 0.07, 0.05, 0.014);
    } else {
      petalGeo = createCuppedPetalGeometry(0.32, 0.36, 0.12, 0.1, 0.008);
    }

    // Placements of 12 lush overlapping blossoms
    const placements = [
      { x: 0.0, y: 0.68, z: 0.2, s: 1.12, rx: 0.35, rz: 0.0 },
      { x: -0.34, y: 0.5, z: 0.24, s: 0.98, rx: 0.48, rz: 0.34 },
      { x: 0.35, y: 0.52, z: 0.2, s: 1.0, rx: 0.42, rz: -0.32 },
      { x: -0.17, y: 0.3, z: 0.42, s: 0.95, rx: 0.68, rz: 0.16 },
      { x: 0.2, y: 0.26, z: 0.44, s: 0.94, rx: 0.72, rz: -0.18 },
      { x: -0.5, y: 0.22, z: 0.04, s: 0.88, rx: 0.52, rz: 0.52 },
      { x: 0.5, y: 0.24, z: 0.02, s: 0.9, rx: 0.5, rz: -0.52 },
      { x: 0.02, y: 0.92, z: -0.02, s: 1.02, rx: 0.18, rz: 0.02 },
      { x: -0.3, y: 0.82, z: -0.08, s: 0.9, rx: 0.22, rz: 0.28 },
      { x: 0.31, y: 0.8, z: -0.08, s: 0.92, rx: 0.22, rz: -0.26 },
      { x: 0.0, y: 0.08, z: 0.5, s: 0.84, rx: 0.88, rz: 0.0 },
      { x: -0.02, y: 0.48, z: 0.35, s: 0.92, rx: 0.52, rz: -0.08 },
    ];

    // 1. Batched InstancedMesh for ALL petals in this bouquet (1 draw call!)
    const allPetals = [];
    placements.forEach((p, idx) => {
      const headPos = new THREE.Vector3(p.x, p.y, p.z);
      const headRot = new THREE.Euler(p.rx, idx * 0.7, p.rz);
      const petals = generateFlowerPetals(species, cfg, headPos, headRot, p.s);
      for (let k = 0; k < petals.length; k++) allPetals.push(petals[k]);
    });

    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.petals[species] || tex.petals.rose,
      alphaTest: 0.12,
      transparent: true,
      side: THREE.DoubleSide,
      roughness: 0.74,
      metalness: 0.02,
      envMapIntensity: 0.22,
    });

    const petalInstanced = new THREE.InstancedMesh(petalGeo, petalMat, allPetals.length);
    for (let i = 0; i < allPetals.length; i++) {
      petalInstanced.setMatrixAt(i, allPetals[i].matrix);
      petalInstanced.setColorAt(i, allPetals[i].color);
    }
    petalInstanced.instanceMatrix.needsUpdate = true;
    petalInstanced.instanceColor.needsUpdate = true;
    root.add(petalInstanced);

    // 2. Batched InstancedMesh for blossom centers / cores (1 draw call!)
    const coreGeo = new THREE.SphereGeometry(0.08, 12, 10);
    const coreMat = new THREE.MeshStandardMaterial({
      color: cfg.coreColor,
      roughness: 0.72,
    });
    const coreInstanced = new THREE.InstancedMesh(coreGeo, coreMat, placements.length);
    const dummy = new THREE.Object3D();
    placements.forEach((p, idx) => {
      dummy.position.set(p.x, p.y + 0.04, p.z + 0.02);
      dummy.rotation.set(p.rx, 0, p.rz);
      const coreScale = species === 'anemone' ? p.s * 1.35 : p.s * 0.85;
      dummy.scale.set(coreScale, coreScale * 0.72, coreScale);
      dummy.updateMatrix();
      coreInstanced.setMatrixAt(idx, dummy.matrix);
    });
    coreInstanced.instanceMatrix.needsUpdate = true;
    root.add(coreInstanced);

    // 3. Batched InstancedMesh for lush eucalyptus / olive foliage (1 draw call!)
    const leafGeo = createLeafGeometry(0.32, 0.82, 0.2);
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.leaf,
      alphaTest: 0.14,
      transparent: true,
      side: THREE.DoubleSide,
      roughness: 0.68,
      envMapIntensity: 0.25,
    });
    const leafCount = 24;
    const leafInstanced = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
    for (let i = 0; i < leafCount; i++) {
      const a = (i / leafCount) * Math.PI * 2 + 0.14;
      const r = 0.36 + (i % 3) * 0.16;
      dummy.position.set(Math.cos(a) * r, 0.14 + (i % 4) * 0.19, Math.sin(a) * r * 0.64);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(0.55 + (i % 2) * 0.38, -a + Math.PI * 0.5, 0);
      dummy.scale.setScalar(0.8 + (i % 3) * 0.18);
      dummy.updateMatrix();
      leafInstanced.setMatrixAt(i, dummy.matrix);
      leafInstanced.setColorAt(i, new THREE.Color(cfg.foliageColors[i % cfg.foliageColors.length]));
    }
    leafInstanced.instanceMatrix.needsUpdate = true;
    leafInstanced.instanceColor.needsUpdate = true;
    root.add(leafInstanced);

    // 4. Inner dark calyx cushion (compact)
    const cushion = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 12, 10),
      new THREE.MeshStandardMaterial({ color: cfg.foliageColors[0], roughness: 0.92 })
    );
    cushion.scale.set(1.15, 0.55, 0.85);
    cushion.position.set(0, 0.32, 0.02);
    root.add(cushion);

    // 5. Florist paper wrap + flat creased satin bow
    const { wrapGroup, bowGroup, tails } = buildFloristWrap(cfg, tex);
    root.add(wrapGroup);

    root.rotation.set(0.14, -0.22, -0.34);
    root.userData.bowGroup = bowGroup;
    root.userData.tails = tails;

    return root;
  };
})(window);
