(function (global) {
  'use strict';

  const Envoi = (global.Envoi = global.Envoi || {});

  function makeCanvas(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h || w;
    return { canvas, ctx: canvas.getContext('2d') };
  }

  function applySharpness(tex, maxAniso) {
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = Math.min(8, maxAniso || 4);
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * High-resolution 512x512 botanical petal texture with organic silhouette,
   * velvet pigment gradation, branching capillary veins, and micro-grain.
   */
  function createPetalTexture(kind, maxAniso) {
    const size = 512;
    const { canvas, ctx } = makeCanvas(size, size);
    const cx = size * 0.5;
    const cy = size * 0.52;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();

    if (kind === 'peony' || kind === 'poppy') {
      // Wide scalloped, gently notched ruffle silhouette
      ctx.moveTo(cx, size * 0.94);
      ctx.bezierCurveTo(size * 0.14, size * 0.84, size * 0.06, size * 0.36, size * 0.21, size * 0.16);
      ctx.quadraticCurveTo(size * 0.31, size * 0.07, size * 0.41, size * 0.12);
      ctx.quadraticCurveTo(size * 0.50, size * 0.06, size * 0.59, size * 0.12);
      ctx.quadraticCurveTo(size * 0.69, size * 0.07, size * 0.79, size * 0.16);
      ctx.bezierCurveTo(size * 0.94, size * 0.36, size * 0.86, size * 0.84, cx, size * 0.94);
    } else if (kind === 'orchid' || kind === 'iris') {
      // Graceful tapered wing petal with ruffled mid-lobe
      ctx.moveTo(cx, size * 0.95);
      ctx.bezierCurveTo(size * 0.14, size * 0.78, size * 0.10, size * 0.34, size * 0.32, size * 0.14);
      ctx.quadraticCurveTo(cx, size * 0.04, size * 0.68, size * 0.14);
      ctx.bezierCurveTo(size * 0.90, size * 0.34, size * 0.86, size * 0.78, cx, size * 0.95);
    } else if (kind === 'anemone') {
      // Broad velvety saucer petal
      ctx.moveTo(cx, size * 0.94);
      ctx.bezierCurveTo(size * 0.10, size * 0.80, size * 0.08, size * 0.26, size * 0.34, size * 0.10);
      ctx.quadraticCurveTo(cx, size * 0.05, size * 0.66, size * 0.10);
      ctx.bezierCurveTo(size * 0.92, size * 0.26, size * 0.90, size * 0.80, cx, size * 0.94);
    } else {
      // Sculpted velvety rose petal with subtle heart-cleft dip
      ctx.moveTo(cx, size * 0.94);
      ctx.bezierCurveTo(size * 0.12, size * 0.82, size * 0.08, size * 0.28, size * 0.28, size * 0.11);
      ctx.quadraticCurveTo(size * 0.42, size * 0.05, cx, size * 0.10);
      ctx.quadraticCurveTo(size * 0.58, size * 0.05, size * 0.72, size * 0.11);
      ctx.bezierCurveTo(size * 0.92, size * 0.28, size * 0.88, size * 0.82, cx, size * 0.94);
    }
    ctx.closePath();
    ctx.clip();

    // Rich radial pigment depth (deepest at petal claw -> velvet mid -> delicate translucent edge)
    const grad = ctx.createRadialGradient(cx, size * 0.84, size * 0.04, cx, cy, size * 0.66);
    grad.addColorStop(0.0, 'rgba(132, 132, 132, 1)');
    grad.addColorStop(0.26, 'rgba(205, 205, 205, 1)');
    grad.addColorStop(0.68, 'rgba(242, 242, 242, 1)');
    grad.addColorStop(0.92, 'rgba(255, 255, 255, 0.98)');
    grad.addColorStop(1.0, 'rgba(224, 224, 224, 0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle iris/poppy radial crease folds
    if (kind === 'poppy' || kind === 'peony') {
      for (let f = -4; f <= 4; f++) {
        const xEnd = cx + f * 48;
        const fGrad = ctx.createLinearGradient(cx, size * 0.9, xEnd, size * 0.12);
        fGrad.addColorStop(0, 'rgba(0,0,0,0)');
        fGrad.addColorStop(0.5, f % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(120,120,120,0.1)');
        fGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.strokeStyle = fGrad;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(cx + f * 6, size * 0.9);
        ctx.quadraticCurveTo(cx + f * 24, size * 0.5, xEnd, size * 0.12);
        ctx.stroke();
      }
    }

    // Fine branching botanical capillary veins
    const veinCount = kind === 'peony' || kind === 'poppy' ? 15 : 11;
    ctx.lineCap = 'round';
    for (let i = 0; i < veinCount; i++) {
      const t = (i / (veinCount - 1)) * 2 - 1;
      ctx.strokeStyle = kind === 'poppy' ? 'rgba(145, 145, 145, 0.25)' : 'rgba(165, 165, 165, 0.16)';
      ctx.lineWidth = 1.4;
      const endX = cx + t * size * 0.36;
      const endY = size * (0.14 + Math.abs(t) * 0.12);
      const ctrlX = cx + t * size * 0.16;
      const ctrlY = size * 0.54;

      ctx.beginPath();
      ctx.moveTo(cx, size * 0.92);
      ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
      ctx.stroke();

      // Secondary branching fork
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(ctrlX * 0.6 + endX * 0.4, ctrlY * 0.6 + endY * 0.4);
      ctx.quadraticCurveTo(
        endX + t * 18,
        endY + 34,
        endX + t * 34,
        endY + 12
      );
      ctx.stroke();
    }

    // Velvet epidermal micro-grain
    for (let g = 0; g < 1400; g++) {
      const gx = Math.random() * size;
      const gy = Math.random() * size;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(110,110,110,0.035)';
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }

    // Delicate luminous rim edge
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();

    return applySharpness(new THREE.CanvasTexture(canvas), maxAniso);
  }

  /**
   * 512x512 Eucalyptus / Ruscus / Olive botanical leaf texture.
   */
  function createLeafTexture(maxAniso) {
    const size = 512;
    const { canvas, ctx } = makeCanvas(size, size);
    const cx = size * 0.5;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, size * 0.96);
    ctx.bezierCurveTo(size * 0.14, size * 0.72, size * 0.16, size * 0.28, cx, size * 0.04);
    ctx.bezierCurveTo(size * 0.84, size * 0.28, size * 0.86, size * 0.72, cx, size * 0.96);
    ctx.closePath();
    ctx.clip();

    const grad = ctx.createLinearGradient(0, size, 0, 0);
    grad.addColorStop(0, '#adadad');
    grad.addColorStop(0.45, '#dedede');
    grad.addColorStop(0.85, '#f4f4f4');
    grad.addColorStop(1, '#ffffff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Center midrib
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, size * 0.95);
    ctx.lineTo(cx, size * 0.08);
    ctx.stroke();

    // Pinnate veins
    ctx.strokeStyle = 'rgba(130, 130, 130, 0.3)';
    ctx.lineWidth = 1.6;
    for (let i = 1; i <= 8; i++) {
      const y = size * (0.88 - i * 0.095);
      const span = Math.sin((i / 9) * Math.PI) * 125;
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.quadraticCurveTo(cx - span * 0.45, y - 16, cx - span, y - 42);
      ctx.moveTo(cx, y);
      ctx.quadraticCurveTo(cx + span * 0.45, y - 16, cx + span, y - 42);
      ctx.stroke();
    }
    ctx.restore();

    return applySharpness(new THREE.CanvasTexture(canvas), maxAniso);
  }

  /**
   * 512x512 Cotton-rag florist wrapping paper texture.
   */
  function createPaperTexture(maxAniso) {
    const size = 512;
    const { canvas, ctx } = makeCanvas(size, size);
    ctx.fillStyle = '#f5f1ea';
    ctx.fillRect(0, 0, size, size);

    // Subtle linen weave
    ctx.fillStyle = 'rgba(115, 102, 88, 0.025)';
    for (let i = 0; i < size; i += 4) {
      ctx.fillRect(i, 0, 1, size);
      ctx.fillRect(0, i, size, 1);
    }

    // Cotton fibers
    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const alpha = 0.015 + Math.random() * 0.028;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(115,100,86,${alpha})` : `rgba(255,255,255,${alpha * 1.4})`;
      ctx.fillRect(x, y, 1 + Math.random() * 3, 1);
    }

    // Crisp architectural fold creases
    ctx.strokeStyle = 'rgba(115, 100, 86, 0.09)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.72);
    ctx.lineTo(size * 0.86, 0);
    ctx.moveTo(size * 0.14, size);
    ctx.lineTo(size, size * 0.28);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return applySharpness(tex, maxAniso);
  }

  /**
   * 512x256 Woven mulberry silk ribbon texture with selvedge border piping.
   */
  function createRibbonTexture(maxAniso) {
    const w = 512;
    const h = 256;
    const { canvas, ctx } = makeCanvas(w, h);

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#9a9a9a');
    grad.addColorStop(0.04, '#efefef');
    grad.addColorStop(0.08, '#c6c6c6');
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(0.92, '#c6c6c6');
    grad.addColorStop(0.96, '#efefef');
    grad.addColorStop(1.0, '#9a9a9a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Fine cross-ribbed grosgrain silk weave
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    for (let x = 0; x < w; x += 3) {
      ctx.fillRect(x, 0, 1, h);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.045)';
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return applySharpness(tex, maxAniso);
  }

  function createStudioEnvironment(renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x161316);

    const panelGeo = new THREE.PlaneGeometry(10, 6);
    const warmPanel = new THREE.Mesh(
      panelGeo,
      new THREE.MeshBasicMaterial({ color: 0xfff0e0, side: THREE.DoubleSide })
    );
    warmPanel.position.set(5, 4, 5);
    warmPanel.lookAt(0, 0, 0);
    envScene.add(warmPanel);

    const coolPanel = new THREE.Mesh(
      panelGeo,
      new THREE.MeshBasicMaterial({ color: 0xcbd8ea, side: THREE.DoubleSide })
    );
    coolPanel.position.set(-6, 2, -4);
    coolPanel.lookAt(0, 0, 0);
    envScene.add(coolPanel);

    const rimPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 3),
      new THREE.MeshBasicMaterial({ color: 0xffd2da, side: THREE.DoubleSide })
    );
    rimPanel.position.set(0, 6, -5);
    rimPanel.lookAt(0, 0, 0);
    envScene.add(rimPanel);

    const envRT = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return envRT.texture;
  }

  Envoi.createTextureSet = function (renderer) {
    const maxAniso = renderer.capabilities ? renderer.capabilities.getMaxAnisotropy() : 4;
    return {
      petals: {
        rose: createPetalTexture('rose', maxAniso),
        peony: createPetalTexture('peony', maxAniso),
        anemone: createPetalTexture('anemone', maxAniso),
        iris: createPetalTexture('iris', maxAniso),
        poppy: createPetalTexture('poppy', maxAniso),
        orchid: createPetalTexture('orchid', maxAniso),
      },
      leaf: createLeafTexture(maxAniso),
      paper: createPaperTexture(maxAniso),
      ribbon: createRibbonTexture(maxAniso),
      envMap: createStudioEnvironment(renderer),
    };
  };
})(window);
