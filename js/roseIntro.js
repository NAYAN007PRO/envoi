(function (global) {
  'use strict';

  const Envoi = (global.Envoi = global.Envoi || {});
  const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

  Envoi.createRoseIntro = function (tex) {
    const group = new THREE.Group();
    group.position.set(0, 0.48, 0);

    const petalCount = 92;
    const petalGeo = new THREE.PlaneGeometry(0.62, 0.64, 7, 9);
    petalGeo.translate(0, 0.28, 0);

    // Sculpted rose-petal cupping & organic edge recurve
    const pos = petalGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const nx = x / 0.31;
      const ny = y / 0.64;
      const cup = (1 - nx * nx) * 0.16 * Math.sin(ny * Math.PI);
      const curl = Math.pow(Math.max(0, ny - 0.58) / 0.42, 2) * 0.14;
      pos.setZ(i, cup - curl);
    }
    petalGeo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.petals.rose,
      alphaTest: 0.1,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
      roughness: 0.86,
      metalness: 0.0,
      envMapIntensity: 0.1,
    });

    const mesh = new THREE.InstancedMesh(petalGeo, mat, petalCount);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);

    // Rich deep oxblood -> velvety crimson -> scarlet rim (low blue channel so red never shifts pink)
    const shades = [
      new THREE.Color('#1f0003'),
      new THREE.Color('#380106'),
      new THREE.Color('#570208'),
      new THREE.Color('#78040c'),
      new THREE.Color('#940812'),
    ];

    const data = [];
    for (let i = 0; i < petalCount; i++) {
      const t = i / (petalCount - 1);
      const targetAngle = i * GOLDEN_ANGLE;
      const targetRadius = 0.04 + Math.pow(t, 0.88) * 0.76;

      // Scattered initial spiral vortex coordinates
      const startAngle = targetAngle + (1 - t * 0.4) * Math.PI * 5.2 + (Math.random() - 0.5) * 0.85;
      const startRadius = 1.6 + Math.random() * 4.2;
      const startZ = (Math.random() - 0.5) * 4.2;

      data.push({
        t,
        targetAngle,
        targetRadius,
        startAngle,
        startRadius,
        startZ,
        spinSpeed: (Math.random() - 0.5) * 3.0,
        tiltOffset: (Math.random() - 0.5) * 0.45,
        scale: 0.46 + Math.pow(t, 0.75) * 0.78,
      });

      const cIdx = Math.min(shades.length - 1, Math.floor(t * shades.length));
      const c = shades[cIdx].clone();
      c.offsetHSL(0, 0, (Math.random() - 0.5) * 0.03);
      mesh.setColorAt(i, c);
    }
    mesh.instanceColor.needsUpdate = true;

    const dummy = new THREE.Object3D();

    // Central dark velvet rose heart cutout
    const heartGeo = new THREE.CircleGeometry(0.14, 24);
    const heartMat = new THREE.MeshBasicMaterial({
      color: 0x160104,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });
    const heart = new THREE.Mesh(heartGeo, heartMat);
    heart.position.z = -0.04;
    group.add(heart);

    let swirlProgress = 0;
    let diveProgress = 0;

    function update(time) {
      const ease = 1 - Math.pow(1 - swirlProgress, 3);
      const openPetalBoost = Math.pow(diveProgress, 1.35);

      for (let i = 0; i < petalCount; i++) {
        const d = data[i];

        const angle = THREE.MathUtils.lerp(d.startAngle, d.targetAngle, ease) + time * 0.16 * (1 - ease * 0.7);
        const radius =
          THREE.MathUtils.lerp(d.startRadius, d.targetRadius, ease) +
          openPetalBoost * (0.45 + d.t * 2.2);

        const zTarget = -d.t * 0.25 + openPetalBoost * (0.85 + (1 - d.t) * 2.5);
        const z = THREE.MathUtils.lerp(d.startZ, zTarget, ease);

        dummy.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, z);
        dummy.rotation.set(0, 0, 0);
        dummy.rotateZ(angle - Math.PI * 0.5);

        // Tight upright inner whorl curling gracefully outward into rose cup
        const cupAngle = THREE.MathUtils.lerp(
          Math.PI * 0.45 + d.tiltOffset,
          0.26 + d.t * 0.86 + openPetalBoost * 0.9,
          ease
        );
        dummy.rotateX(cupAngle);
        dummy.rotateY((1 - ease) * d.spinSpeed * 0.5 + d.t * 0.16);

        const scaleFactor = d.scale * (0.85 + 0.15 * ease) * (1 + openPetalBoost * 0.9);
        dummy.scale.setScalar(scaleFactor);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }

      mesh.instanceMatrix.needsUpdate = true;

      heart.scale.setScalar(1 + openPetalBoost * 18);
      heartMat.opacity = Math.max(0, 0.96 - openPetalBoost * 0.4);
      mat.opacity = Math.max(0, 1 - Math.max(0, diveProgress - 0.72) / 0.28);
      group.rotation.z = time * 0.08;
    }

    return {
      group,
      setSwirl(v) {
        swirlProgress = THREE.MathUtils.clamp(v, 0, 1);
      },
      setDive(v) {
        diveProgress = THREE.MathUtils.clamp(v, 0, 1);
      },
      update,
    };
  };
})(window);
