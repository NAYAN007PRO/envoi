(function (global) {
  'use strict';

  const Envoi = (global.Envoi = global.Envoi || {});

  Envoi.createSceneController = function (canvas) {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
    camera.position.set(0, 0.05, 5.6);

    // Procedural botanical textures & studio reflection map
    const textures = Envoi.createTextureSet(renderer);
    scene.environment = textures.envMap;

    // Studio Lighting Rig (balanced so velvety crimsons stay rich while satin silk gleams)
    const ambient = new THREE.AmbientLight(0xfff6ee, 0.46);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xfff3ea, 0x1c161a, 0.48);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4ea, 1.18);
    keyLight.position.set(4.2, 5.5, 4.8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffccd6, 0.85);
    rimLight.position.set(-4.5, 2.2, -3.5);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0xffffff, 0.42, 16);
    fillLight.position.set(-2.5, -1.8, 3.8);
    scene.add(fillLight);

    // Subsystems
    const roseIntro = Envoi.createRoseIntro(textures);
    scene.add(roseIntro.group);

    const petalStorm = Envoi.createPetalStorm(textures);
    scene.add(petalStorm.mesh);

    const silkRibbon = Envoi.createSilkRibbon(textures);
    scene.add(silkRibbon.mesh);

    // Prebuild all 6 3D bouquets cleanly (pooled in bouquetStage)
    const bouquetStage = new THREE.Group();
    scene.add(bouquetStage);

    const bouquets = Envoi.LETTERS.map((letter) => {
      const b = Envoi.buildBouquet(letter, textures);
      b.visible = true;
      bouquetStage.add(b);
      return b;
    });

    // Pre-compile all WebGL shaders up-front to eliminate transition hitches
    renderer.compile(scene, camera);
    bouquets.forEach((b) => {
      b.visible = false;
    });

    const targetRimColor = new THREE.Color();
    let frameObserver = null;

    let activeIndex = -1;
    let isIntro = true;
    let finaleStep = 0;

    // Pointer parallax & drag inspection state
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const drag = { active: false, startX: 0, startY: 0, rotX: 0, rotY: 0 };

    function getAnchorOffset() {
      const w = window.innerWidth;
      if (w < 960) {
        return { x: 0, y: 0.76, z: -0.65, scale: 0.76 };
      }
      if (w < 1200) {
        return { x: 0.32, y: 0.14, z: -0.1, scale: 0.82 };
      }
      return { x: 0.38, y: 0.15, z: 0.05, scale: 0.88 };
    }

    function onResize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (activeIndex >= 0 && bouquets[activeIndex] && finaleStep === 0) {
        const a = getAnchorOffset();
        gsap.to(bouquets[activeIndex].position, {
          x: a.x,
          y: a.y,
          z: a.z,
          duration: 0.5,
          ease: 'power2.out',
        });
        gsap.to(bouquets[activeIndex].scale, {
          x: a.scale,
          y: a.scale,
          z: a.scale,
          duration: 0.5,
          ease: 'power2.out',
        });
      }
    }
    window.addEventListener('resize', onResize);

    // Pointer listeners
    window.addEventListener('pointermove', (e) => {
      pointer.targetX = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.targetY = -((e.clientY / window.innerHeight) * 2 - 1);

      if (drag.active) {
        const dx = (e.clientX - drag.startX) / window.innerWidth;
        const dy = (e.clientY - drag.startY) / window.innerHeight;
        drag.rotY = THREE.MathUtils.clamp(dx * 2.2, -0.95, 0.95);
        drag.rotX = THREE.MathUtils.clamp(dy * 1.4, -0.55, 0.55);
      }
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (isIntro || finaleStep > 0) return;
      drag.active = true;
      drag.startX = e.clientX;
      drag.startY = e.clientY;
    });

    window.addEventListener('pointerup', () => {
      if (!drag.active) return;
      drag.active = false;
      gsap.to(drag, {
        rotX: 0,
        rotY: 0,
        duration: 0.85,
        ease: 'elastic.out(1, 0.65)',
      });
    });

    function runRoseDive(onMidpoint, onComplete) {
      const diveProxy = { v: 0, camZ: 5.6 };
      gsap.to(diveProxy, {
        v: 1,
        camZ: 1.55,
        duration: 1.35,
        ease: 'power3.inOut',
        onUpdate() {
          roseIntro.setDive(diveProxy.v);
          camera.position.z = diveProxy.camZ;
        },
        onComplete() {
          isIntro = false;
          roseIntro.group.visible = false;
          camera.position.z = 5.6;
          if (onComplete) onComplete();
        },
      });

      gsap.delayedCall(0.62, () => {
        if (onMidpoint) onMidpoint();
      });
    }

    function resetIntro() {
      isIntro = true;
      finaleStep = 0;
      if (activeIndex >= 0 && bouquets[activeIndex]) {
        bouquets[activeIndex].visible = false;
      }
      activeIndex = -1;
      roseIntro.group.visible = true;
      roseIntro.setSwirl(0);
      roseIntro.setDive(0);
      petalStorm.setVisible(false);
      silkRibbon.setIdleFinale(false);
      camera.position.set(0, 0.05, 5.6);
    }

    function showLetter(nextIdx, direction, immediate) {
      const letter = Envoi.LETTERS[nextIdx];
      const nextBouquet = bouquets[nextIdx];
      const prevIdx = activeIndex;
      const prevBouquet = prevIdx >= 0 ? bouquets[prevIdx] : null;
      const a = getAnchorOffset();
      const dir = direction || -1;

      finaleStep = 0;
      activeIndex = nextIdx;
      petalStorm.setOpacity(0.94);
      petalStorm.setVisible(true);

      if (immediate) {
        isIntro = false;
        roseIntro.group.visible = false;
        if (prevBouquet && prevBouquet !== nextBouquet) prevBouquet.visible = false;
        nextBouquet.visible = true;
        nextBouquet.position.set(a.x, a.y, a.z);
        nextBouquet.rotation.set(0.14, -0.22, -0.34);
        nextBouquet.scale.setScalar(a.scale);
        rimLight.color.set(letter.accentHex);
        petalStorm.applyPalette(letter.bouquet.stormColors, false);
        petalStorm.setVisible(true, true);
        camera.position.set(0, 0.05, 5.6);
        return;
      }

      // Shift rim light subtly toward letter accent (no per-transition allocations)
      targetRimColor.set(letter.accentHex);
      gsap.to(rimLight.color, {
        r: targetRimColor.r,
        g: targetRimColor.g,
        b: targetRimColor.b,
        duration: 0.85,
      });

      // Trigger Petal Storm + Silk Ribbon Sweep
      petalStorm.triggerStorm(dir, letter.bouquet.stormColors);
      silkRibbon.triggerSweep(letter.bouquet.ribbonColor, letter.bouquet.ribbonEmissive, 1.75);

      // Blow away outgoing bouquet
      if (prevBouquet && prevBouquet !== nextBouquet) {
        gsap.killTweensOf(prevBouquet.position);
        gsap.killTweensOf(prevBouquet.rotation);
        gsap.killTweensOf(prevBouquet.scale);

        gsap.to(prevBouquet.position, {
          x: a.x + dir * 4.4,
          y: a.y + 0.45,
          z: -1.4,
          duration: 0.85,
          ease: 'power2.in',
        });
        gsap.to(prevBouquet.rotation, {
          z: -0.34 + dir * -0.55,
          y: -0.22 + dir * 0.9,
          duration: 0.85,
          ease: 'power2.in',
        });
        gsap.to(prevBouquet.scale, {
          x: 0.48,
          y: 0.48,
          z: 0.48,
          duration: 0.85,
          ease: 'power2.in',
          onComplete() {
            prevBouquet.visible = false;
          },
        });
      }

      // Bring in incoming bouquet smoothly behind storm curtain
      gsap.killTweensOf(nextBouquet.position);
      gsap.killTweensOf(nextBouquet.rotation);
      gsap.killTweensOf(nextBouquet.scale);

      nextBouquet.visible = true;
      nextBouquet.position.set(a.x - dir * 2.5, a.y - 0.3, -1.6);
      nextBouquet.rotation.set(0.28, -0.22 - dir * 0.65, -0.34 - dir * 0.2);
      nextBouquet.scale.setScalar(a.scale * 0.65);

      gsap.to(nextBouquet.position, {
        x: a.x,
        y: a.y,
        z: a.z,
        duration: 1.25,
        delay: 0.16,
        ease: 'power3.out',
      });
      gsap.to(nextBouquet.rotation, {
        x: 0.14,
        y: -0.22,
        z: -0.34,
        duration: 1.25,
        delay: 0.16,
        ease: 'power3.out',
      });
      gsap.to(nextBouquet.scale, {
        x: a.scale,
        y: a.scale,
        z: a.scale,
        duration: 1.2,
        delay: 0.16,
        ease: 'power3.out',
      });

      gsap.to(camera.position, {
        z: 5.6,
        duration: 1.0,
        ease: 'power2.out',
      });
    }

    function setFinale(step, selectedLetterIdx) {
      finaleStep = step;
      const letter = Envoi.LETTERS[selectedLetterIdx] || Envoi.LETTERS[0];

      // Tuck active bouquet gracefully off to side depth as atmospheric backdrop
      if (activeIndex >= 0 && bouquets[activeIndex]) {
        const b = bouquets[activeIndex];
        gsap.to(b.position, {
          x: step === 1 ? 2.65 : 2.95,
          y: 0.05,
          z: -1.8,
          duration: 1.0,
          ease: 'power3.out',
        });
        gsap.to(b.scale, {
          x: 0.64,
          y: 0.64,
          z: 0.64,
          duration: 1.0,
          ease: 'power3.out',
        });
      }

      petalStorm.setOpacity(step > 0 ? 0.45 : 0.94);

      gsap.to(camera.position, {
        z: step === 1 ? 6.25 : 6.65,
        duration: 1.1,
        ease: 'power2.out',
      });

      silkRibbon.setIdleFinale(true, letter.bouquet.ribbonColor);
      if (step === 2) {
        petalStorm.triggerStorm(-1, letter.bouquet.stormColors);
      }
    }

    function triggerAmbientGust() {
      const letter = Envoi.LETTERS[Math.max(0, activeIndex)] || Envoi.LETTERS[0];
      petalStorm.triggerStorm(-1, letter.bouquet.stormColors);
      silkRibbon.triggerSweep(letter.bouquet.ribbonColor, letter.bouquet.ribbonEmissive, 1.55);
    }

    // Main Unified Render Loop (smooth clamped delta + single RAF schedule)
    const clock = new THREE.Clock();
    function animate() {
      requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.033);
      const elapsed = clock.getElapsedTime();

      pointer.x += (pointer.targetX - pointer.x) * (1 - Math.exp(-8.5 * dt));
      pointer.y += (pointer.targetY - pointer.y) * (1 - Math.exp(-8.5 * dt));

      if (isIntro && roseIntro.group.visible) {
        roseIntro.group.rotation.y = pointer.x * 0.25;
        roseIntro.group.rotation.x = -pointer.y * 0.18;
        roseIntro.update(elapsed);
      }

      // Gentle levitation + breathing bow tails on active bouquet
      if (activeIndex >= 0 && bouquets[activeIndex] && bouquets[activeIndex].visible) {
        const b = bouquets[activeIndex];
        const hoverX = pointer.x * 0.16 + drag.rotY;
        const hoverY = -pointer.y * 0.12 + drag.rotX;
        const damp = 1 - Math.exp(-7.5 * dt);

        bouquetStage.rotation.y += (hoverX - bouquetStage.rotation.y) * damp;
        bouquetStage.rotation.x += (hoverY - bouquetStage.rotation.x) * damp;
        bouquetStage.position.y = Math.sin(elapsed * 1.15) * 0.05;

        if (b.userData.tails) {
          for (let i = 0; i < b.userData.tails.length; i++) {
            const tail = b.userData.tails[i];
            tail.rotation.z = Math.sin(elapsed * 1.7 + i * 1.1) * 0.05;
            tail.rotation.x = Math.cos(elapsed * 1.3 + i) * 0.035;
          }
        }
      }

      petalStorm.update(elapsed, dt, pointer.x, pointer.y);
      silkRibbon.update(elapsed, dt);

      if (frameObserver) frameObserver(pointer);

      renderer.render(scene, camera);
    }

    animate();

    return {
      roseIntro,
      runRoseDive,
      resetIntro,
      showLetter,
      setFinale,
      triggerAmbientGust,
      setFrameObserver(fn) {
        frameObserver = fn;
      },
      forceRender() {
        roseIntro.update(0.1);
        petalStorm.update(0.1, 0.016, 0, 0);
        silkRibbon.update(0.1, 0.016);
        renderer.render(scene, camera);
      },
      getPointer() {
        return pointer;
      },
    };
  };
})(window);
