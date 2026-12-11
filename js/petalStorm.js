(function (global) {
  'use strict';

  const Envoi = (global.Envoi = global.Envoi || {});

  Envoi.createPetalStorm = function (tex) {
    const COUNT = 200;
    const AMBIENT_COUNT = 64;

    const geo = new THREE.PlaneGeometry(0.24, 0.27, 4, 6);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const nx = x / 0.12;
      const ny = y / 0.135;
      const cup = (1 - nx * nx) * 0.055 * (1 - ny * ny * 0.35);
      const wave = Math.sin(ny * Math.PI) * 0.03;
      pos.setZ(i, cup + wave);
    }
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.petals.rose,
      alphaTest: 0.1,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.01,
      envMapIntensity: 0.16,
    });

    const mesh = new THREE.InstancedMesh(geo, mat, COUNT);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;

    const particles = [];
    for (let i = 0; i < COUNT; i++) {
      const isAmbient = i < AMBIENT_COUNT;
      particles.push({
        isAmbient,
        x: (Math.random() - 0.5) * 10,
        y: (Math.random() - 0.5) * 6,
        z: isAmbient ? -2.5 + Math.random() * 6.0 : -1.5 + Math.random() * 4.5,
        vx: -0.25 - Math.random() * 0.45,
        vy: -0.15 - Math.random() * 0.3,
        vz: (Math.random() - 0.5) * 0.2,
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        rz: Math.random() * Math.PI * 2,
        vrx: (Math.random() - 0.5) * 2.2,
        vry: (Math.random() - 0.5) * 2.4,
        vrz: (Math.random() - 0.5) * 2.0,
        baseScale: isAmbient ? 0.55 + Math.random() * 0.95 : 0.65 + Math.random() * 1.15,
        stormLife: 0,
        phase: Math.random() * Math.PI * 2,
      });
      mesh.setColorAt(i, new THREE.Color('#d9263a'));
    }
    mesh.instanceColor.needsUpdate = true;

    let palette = ['#d9263a', '#9c1123', '#610915', '#f05264'];
    let stormEnergy = 0;
    let stormDirection = -1; // -1 blows right->left, +1 blows left->right
    let globalVisible = 0;
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();

    function applyPalette(newPalette, onlyStorm) {
      palette = newPalette;
      for (let i = 0; i < COUNT; i++) {
        if (onlyStorm && particles[i].isAmbient) continue;
        const hex = palette[i % palette.length];
        tmpColor.set(hex);
        tmpColor.offsetHSL((Math.random() - 0.5) * 0.02, 0, (Math.random() - 0.5) * 0.06);
        mesh.setColorAt(i, tmpColor);
      }
      mesh.instanceColor.needsUpdate = true;
    }

    function triggerStorm(dir, newPalette) {
      stormDirection = dir || -1;
      if (newPalette && newPalette.length) {
        applyPalette(newPalette, false);
      }

      // Launch storm particles from windward edge across viewport
      for (let i = AMBIENT_COUNT; i < COUNT; i++) {
        const p = particles[i];
        p.x = -stormDirection * (5.4 + Math.random() * 4.2);
        p.y = (Math.random() - 0.5) * 5.2;
        p.z = -1.2 + Math.random() * 4.8;
        p.vx = stormDirection * (5.2 + Math.random() * 5.4);
        p.vy = (Math.random() - 0.5) * 2.4;
        p.vz = (Math.random() - 0.5) * 1.4;
        p.stormLife = 1.0;
      }

      const state = { energy: 1 };
      gsap.killTweensOf(state);
      stormEnergy = 1;
      gsap.to(state, {
        energy: 0,
        duration: 1.55,
        ease: 'power2.out',
        onUpdate() {
          stormEnergy = state.energy;
        },
      });
    }

    const visState = { v: 0 };
    function setVisible(v, immediate) {
      gsap.killTweensOf(visState);
      if (immediate) {
        visState.v = v ? 1 : 0;
        globalVisible = visState.v;
        return;
      }
      visState.v = globalVisible;
      gsap.to(visState, {
        v: v ? 1 : 0,
        duration: 0.65,
        ease: 'power2.out',
        onUpdate() {
          globalVisible = visState.v;
        },
      });
    }

    function update(time, dt, pointerX, pointerY) {
      mesh.visible = globalVisible > 0.01;
      if (!mesh.visible) return;

      const safeDt = Math.min(dt, 0.05);

      for (let i = 0; i < COUNT; i++) {
        const p = particles[i];

        if (p.isAmbient) {
          // Gentle continuous curl breeze + subtle storm push
          const swirlX = Math.sin(time * 0.65 + p.phase) * 0.25;
          const swirlY = Math.cos(time * 0.55 + p.phase) * 0.22;
          p.x += (p.vx + swirlX + stormDirection * stormEnergy * 4.6) * safeDt;
          p.y += (p.vy + swirlY) * safeDt;
          p.z += Math.sin(time * 0.4 + p.phase) * 0.15 * safeDt;

          // Wrap softly around bounds
          if (p.x < -5.8) p.x = 5.8;
          if (p.x > 5.8) p.x = -5.8;
          if (p.y < -3.6) p.y = 3.6;
          if (p.y > 3.6) p.y = -3.6;

          p.rx += (p.vrx + stormEnergy * 3.5) * safeDt;
          p.ry += (p.vry + stormEnergy * 3.2) * safeDt;
          p.rz += p.vrz * safeDt;

          dummy.position.set(
            p.x + pointerX * (0.14 + p.z * 0.05),
            p.y + pointerY * (0.12 + p.z * 0.04),
            p.z
          );
          dummy.rotation.set(p.rx, p.ry, p.rz);
          dummy.scale.setScalar(p.baseScale * globalVisible);
        } else {
          // Storm surge petals
          if (p.stormLife > 0.01) {
            p.x += p.vx * safeDt;
            p.y += (p.vy + Math.sin(time * 5 + p.phase) * 1.1) * safeDt;
            p.z += p.vz * safeDt;
            p.rx += p.vrx * 2.6 * safeDt;
            p.ry += p.vry * 2.8 * safeDt;
            p.rz += p.vrz * 2.2 * safeDt;
            p.stormLife = Math.max(0, p.stormLife - safeDt * 0.65);

            const envelope = Math.sin(p.stormLife * Math.PI);
            dummy.position.set(p.x, p.y, p.z);
            dummy.rotation.set(p.rx, p.ry, p.rz);
            dummy.scale.setScalar(p.baseScale * (0.35 + envelope * 1.15) * globalVisible);
          } else {
            dummy.position.set(999, 999, -20);
            dummy.scale.setScalar(0.0001);
          }
        }

        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }

      mesh.instanceMatrix.needsUpdate = true;
    }

    return {
      mesh,
      update,
      triggerStorm,
      applyPalette,
      setVisible,
      setOpacity(val) {
        gsap.to(mat, { opacity: val, duration: 0.6, ease: 'power2.out' });
      },
    };
  };
})(window);
