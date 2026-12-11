(function (global) {
  'use strict';

  const Envoi = (global.Envoi = global.Envoi || {});

  Envoi.createSilkRibbon = function (tex) {
    const SEGMENTS = 72;
    const ribbonHalfWidth = 0.11;

    const positions = new Float32Array((SEGMENTS + 1) * 2 * 3);
    const normals = new Float32Array((SEGMENTS + 1) * 2 * 3);
    const uvs = new Float32Array((SEGMENTS + 1) * 2 * 2);
    const indices = [];

    for (let i = 0; i <= SEGMENTS; i++) {
      const u = i / SEGMENTS;
      uvs[i * 4 + 0] = u * 4;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u * 4;
      uvs[i * 4 + 3] = 1;

      if (i < SEGMENTS) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#9e0d1d'),
      emissive: new THREE.Color('#330207'),
      emissiveIntensity: 0.24,
      map: tex.ribbon,
      roughness: 0.2,
      metalness: 0.16,
      clearcoat: 0.8,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.35,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;

    const controlPoints = [
      new THREE.Vector3(-4.2, -0.5, 1.4),
      new THREE.Vector3(-2.1, 0.35, 1.8),
      new THREE.Vector3(-0.3, -0.15, 2.05),
      new THREE.Vector3(1.15, 0.42, 1.45),
      new THREE.Vector3(2.8, -0.25, 0.8),
      new THREE.Vector3(4.5, 0.25, 0.2),
    ];
    const curve = new THREE.CatmullRomCurve3(controlPoints);

    const targetColor = new THREE.Color('#9e0d1d');
    const targetEmissive = new THREE.Color('#330207');

    let sweep = 0;
    let visibility = 0;
    let untieAmount = 0;

    const pTmp = new THREE.Vector3();
    const tTmp = new THREE.Vector3();
    const up = new THREE.Vector3(0, 0, 1);
    const binormal = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const surfNorm = new THREE.Vector3();

    function update(time, dt) {
      mat.opacity = visibility * 0.94;
      mesh.visible = mat.opacity > 0.01;
      if (!mesh.visible) return;

      mat.color.lerp(targetColor, Math.min(1, dt * 4));
      mat.emissive.lerp(targetEmissive, Math.min(1, dt * 4));

      const waveAmp = 0.24 + untieAmount * 0.3;
      controlPoints[0].set(-4.6 + sweep * 1.4, -0.65 + Math.sin(time * 1.1) * 0.24, 1.2);
      controlPoints[1].set(-2.2 + sweep * 1.1, 0.42 + Math.cos(time * 1.3 + 0.8) * waveAmp, 1.9);
      controlPoints[2].set(-0.35 + sweep * 0.8, -0.18 + Math.sin(time * 1.5 + 1.7) * waveAmp, 2.2);
      controlPoints[3].set(0.95 + sweep * 0.6, 0.38 + Math.cos(time * 1.2 + 2.5) * waveAmp, 1.45);
      controlPoints[4].set(2.4 + sweep * 0.9, -0.32 + Math.sin(time * 1.4 + 3.4) * 0.28, 0.7);
      controlPoints[5].set(4.5 + sweep * 1.4, 0.22 + Math.cos(time * 1.1 + 4.1) * 0.24, 0.1);

      const posAttr = geo.attributes.position;
      const normAttr = geo.attributes.normal;
      const headU = THREE.MathUtils.clamp(sweep * 1.35, 0.05, 1.0);
      const tailU = THREE.MathUtils.clamp(sweep * 1.35 - 0.62, 0.0, 0.95);

      for (let i = 0; i <= SEGMENTS; i++) {
        const frac = i / SEGMENTS;
        const u = THREE.MathUtils.lerp(tailU, headU, frac);
        // Fast direct polynomial evaluation (avoids expensive arc-length binary search)
        curve.getPoint(u, pTmp);
        curve.getTangent(u, tTmp).normalize();

        const twist = u * Math.PI * 2.2 + time * 1.25;
        const cosT = Math.cos(twist);
        const sinT = Math.sin(twist);

        binormal.crossVectors(tTmp, up).normalize();
        if (binormal.lengthSq() < 0.001) binormal.set(0, 1, 0);
        normal.crossVectors(binormal, tTmp).normalize();

        const taper = Math.sin(frac * Math.PI);
        const w = ribbonHalfWidth * (0.28 + 0.72 * taper);

        const dx = binormal.x * cosT + normal.x * sinT;
        const dy = binormal.y * cosT + normal.y * sinT;
        const dz = binormal.z * cosT + normal.z * sinT;

        // Analytic surface normal perpendicular to tangent and ribbon width vector
        surfNorm.set(
          normal.x * cosT - binormal.x * sinT,
          normal.y * cosT - binormal.y * sinT,
          normal.z * cosT - binormal.z * sinT
        ).normalize();

        const idx = i * 6;
        posAttr.array[idx + 0] = pTmp.x - dx * w;
        posAttr.array[idx + 1] = pTmp.y - dy * w;
        posAttr.array[idx + 2] = pTmp.z - dz * w;
        posAttr.array[idx + 3] = pTmp.x + dx * w;
        posAttr.array[idx + 4] = pTmp.y + dy * w;
        posAttr.array[idx + 5] = pTmp.z + dz * w;

        normAttr.array[idx + 0] = surfNorm.x;
        normAttr.array[idx + 1] = surfNorm.y;
        normAttr.array[idx + 2] = surfNorm.z;
        normAttr.array[idx + 3] = surfNorm.x;
        normAttr.array[idx + 4] = surfNorm.y;
        normAttr.array[idx + 5] = surfNorm.z;
      }

      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
    }

    const animState = { sweep: 0, visibility: 0, untie: 0 };

    function triggerSweep(colorHex, emissiveHex, duration) {
      if (colorHex) targetColor.set(colorHex);
      if (emissiveHex) targetEmissive.set(emissiveHex);

      gsap.killTweensOf(animState);
      animState.sweep = 0.02;
      animState.visibility = 0;
      animState.untie = 1;

      const dur = duration || 1.65;
      const tl = gsap.timeline({
        onUpdate() {
          sweep = animState.sweep;
          visibility = animState.visibility;
          untieAmount = animState.untie;
        },
      });
      tl.to(animState, { visibility: 1, duration: 0.3, ease: 'power2.out' }, 0);
      tl.to(animState, { sweep: 1, untie: 0.25, duration: dur, ease: 'sine.inOut' }, 0);
      tl.to(animState, { visibility: 0, duration: 0.5, ease: 'power2.in' }, dur - 0.45);
    }

    function setIdleFinale(active, colorHex) {
      if (colorHex) targetColor.set(colorHex);
      gsap.killTweensOf(animState);
      animState.sweep = sweep;
      animState.visibility = visibility;
      animState.untie = untieAmount;
      gsap.to(animState, {
        sweep: active ? 0.55 : 0.95,
        visibility: active ? 0.52 : 0,
        untie: active ? 0.8 : 0,
        duration: 0.85,
        ease: 'power2.out',
        onUpdate() {
          sweep = animState.sweep;
          visibility = animState.visibility;
          untieAmount = animState.untie;
        },
      });
    }

    return {
      mesh,
      update,
      triggerSweep,
      setIdleFinale,
    };
  };
})(window);
