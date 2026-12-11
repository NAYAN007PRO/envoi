(function (global) {
  'use strict';

  const Envoi = (global.Envoi = global.Envoi || {});

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('webgl-canvas');
    const sceneCtrl = Envoi.createSceneController(canvas);
    const audio = Envoi.createAudioController();

    // State
    let isIntro = true;
    let currentStage = 0; // 0..5 = Letters 1..6, 6 = Finale Step 1, 7 = Finale Step 2
    let isTransitioning = false;
    let selectedComposerIdx = 0;
    let selectedSeal = { name: 'Crimson Wax', color: '#9e1b32' };
    let promptCursor = 0;
    const bag = [];

    // DOM refs
    const body = document.body;
    const introRing = document.getElementById('intro-center-ring');
    const introArc = document.getElementById('intro-progress-arc');
    const introPct = document.getElementById('intro-pct');
    const introEnterBtn = document.getElementById('intro-enter-btn');
    const introOverlay = document.getElementById('intro-overlay');

    const ghostText = document.getElementById('ghost-text');
    const eyebrowEl = document.getElementById('letter-eyebrow');
    const line1El = document.getElementById('hl-line-1');
    const line2El = document.getElementById('hl-line-2');
    const line3El = document.getElementById('hl-line-3');
    const subtitleEl = document.getElementById('letter-subtitle');
    const ctaPriceEl = document.getElementById('cta-price');
    const specStems = document.getElementById('spec-stems');
    const specScent = document.getElementById('spec-scent');
    const specLife = document.getElementById('spec-life');
    const specWrap = document.getElementById('spec-wrap');

    const counterCurrent = document.getElementById('counter-current');
    const counterTotal = document.getElementById('counter-total');
    const progressFill = document.getElementById('progress-fill');
    const paginationDots = document.getElementById('pagination-dots');
    const gestureHint = document.getElementById('gesture-hint');

    const finaleStep1 = document.getElementById('finale-step-1');
    const finaleStep2 = document.getElementById('finale-step-2');
    const bouquetChipsEl = document.getElementById('finale-bouquet-chips');
    const inputRecipient = document.getElementById('input-recipient');
    const inputSender = document.getElementById('input-sender');
    const inputMessage = document.getElementById('input-message');
    const previewRecipient = document.getElementById('preview-recipient');
    const previewSender = document.getElementById('preview-sender');
    const previewMessage = document.getElementById('preview-message');
    const previewEdition = document.getElementById('preview-edition');
    const previewBouquetName = document.getElementById('preview-bouquet-name');
    const previewBouquetPrice = document.getElementById('preview-bouquet-price');
    const dispatchSummaryText = document.getElementById('dispatch-summary-text');
    const dispatchPrice = document.getElementById('dispatch-price');
    const dispatchCode = document.getElementById('dispatch-code');

    const indexOverlay = document.getElementById('index-overlay');
    const indexList = document.getElementById('index-list');
    const bagDrawer = document.getElementById('bag-drawer');
    const bagItemsEl = document.getElementById('bag-items');
    const bagCountEl = document.getElementById('bag-count');
    const bagSubtotalEl = document.getElementById('bag-subtotal');
    const bagConfirmation = document.getElementById('bag-confirmation');
    const deliveryModal = document.getElementById('delivery-modal');

    const customCursor = document.getElementById('custom-cursor');
    const cursorLabel = document.getElementById('cursor-label');

    // =========================================================
    // BUILD PAGINATION DOTS, INDEX OVERLAY & FINALE CHIPS
    // =========================================================
    function buildStaticLists() {
      paginationDots.innerHTML = '';
      indexList.innerHTML = '';
      bouquetChipsEl.innerHTML = '';

      Envoi.LETTERS.forEach((letter, idx) => {
        // Bottom dot
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'dot-btn' + (idx === 0 ? ' is-active' : '');
        dot.setAttribute('aria-label', `Letter ${letter.number}: ${letter.title}`);
        dot.addEventListener('click', () => {
          if (isIntro) enterFromIntro(idx);
          else goToStage(idx);
        });
        paginationDots.appendChild(dot);

        // Index overlay item
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'index-item';
        item.innerHTML = `
          <div class="index-item-top">
            <span>N° ${letter.number}</span>
            <span>€${letter.price}</span>
          </div>
          <div class="index-item-title">${letter.lines[0]} <em>${letter.lines[2]}</em></div>
          <span class="spec-label">${letter.specs.stems}</span>
        `;
        item.addEventListener('click', () => {
          closeAllModals();
          if (isIntro) enterFromIntro(idx);
          else goToStage(idx);
        });
        indexList.appendChild(item);

        // Finale bouquet selector chip
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'bouquet-chip' + (idx === 0 ? ' is-active' : '');
        chip.innerHTML = `
          <span class="chip-swatch" style="background:${letter.accentHex}"></span>
          <span>${letter.number} · ${letter.title}</span>
        `;
        chip.addEventListener('click', () => selectComposerBouquet(idx));
        bouquetChipsEl.appendChild(chip);
      });
    }

    buildStaticLists();

    // =========================================================
    // THEME & COPY UPDATER
    // =========================================================
    function applyThemeForLetter(letter) {
      body.style.setProperty('--bg', letter.bgHex);
      body.style.setProperty('--accent', letter.accentHex);
      body.style.setProperty('--accent-soft', letter.accentSoft);
      body.classList.toggle('theme-dark', letter.theme === 'dark');
      body.classList.toggle('theme-light', letter.theme === 'light');
    }

    function updateChromeIndicators(stageIdx) {
      if (stageIdx < 6) {
        counterCurrent.textContent = Envoi.LETTERS[stageIdx].number;
        counterTotal.textContent = '/ 06';
      } else {
        counterCurrent.textContent = stageIdx === 6 ? '07' : '08';
        counterTotal.textContent = '/ FINALE';
      }

      const pct = ((stageIdx + 1) / 8) * 100;
      progressFill.style.width = `${pct}%`;

      document.querySelectorAll('.dot-btn').forEach((d, i) => {
        d.classList.toggle('is-active', i === stageIdx);
      });
      document.querySelectorAll('.index-item').forEach((it, i) => {
        it.classList.toggle('is-active', i === stageIdx);
      });
    }

    function animateLetterCopy(letter, mode) {
      const lines = [line1El, line2El, line3El];

      const swapContent = () => {
        eyebrowEl.textContent = letter.eyebrow;
        line1El.textContent = letter.lines[0];
        line2El.textContent = letter.lines[1];
        line3El.textContent = letter.lines[2];
        subtitleEl.textContent = letter.subtitle;
        ctaPriceEl.textContent = `€${letter.price}`;
        ghostText.textContent = letter.ghost;

        specStems.textContent = letter.specs.stems;
        specScent.textContent = letter.specs.scent;
        specLife.textContent = letter.specs.life;
        specWrap.textContent = letter.specs.wrap;
      };

      if (mode === 'instant') {
        swapContent();
        gsap.set([eyebrowEl, ...lines, subtitleEl, '.letter-cta-row', '.spec-row'], {
          y: 0,
          opacity: 1,
        });
        return;
      }

      if (mode === true || mode === 'enter') {
        swapContent();
        gsap.fromTo(
          [eyebrowEl, ...lines, subtitleEl, '.letter-cta-row', '.spec-row'],
          { y: 42, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.95,
            stagger: 0.06,
            ease: 'power4.out',
          }
        );
        return;
      }

      const tl = gsap.timeline();
      tl.to([eyebrowEl, ...lines, subtitleEl], {
        y: -36,
        opacity: 0,
        duration: 0.34,
        stagger: 0.025,
        ease: 'power2.in',
        onComplete: swapContent,
      });
      tl.fromTo(
        [eyebrowEl, ...lines, subtitleEl],
        { y: 52, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.92,
          stagger: 0.06,
          ease: 'power4.out',
        },
        '+=0.08'
      );
      tl.fromTo(
        '.spec-row',
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.65, stagger: 0.05, ease: 'power3.out' },
        '-=0.72'
      );
    }

    // =========================================================
    // STAGE NAVIGATION (0..5 LETTERS, 6..7 TWO-STEP FINALE)
    // =========================================================
    function goToStage(targetStage) {
      if (isIntro || isTransitioning) return;
      const clamped = Math.max(0, Math.min(7, targetStage));
      if (clamped === currentStage) return;

      const direction = clamped > currentStage ? -1 : 1;
      isTransitioning = true;
      gestureHint.classList.add('is-faded');

      const prevStage = currentStage;
      currentStage = clamped;
      body.dataset.slide = String(currentStage);
      updateChromeIndicators(currentStage);

      if (currentStage < 6) {
        // Leaving finale back into bouquet stages
        body.classList.remove('is-finale');
        finaleStep1.classList.remove('is-visible');
        finaleStep2.classList.remove('is-visible');
        finaleStep1.setAttribute('aria-hidden', 'true');
        finaleStep2.setAttribute('aria-hidden', 'true');

        const letter = Envoi.LETTERS[currentStage];
        applyThemeForLetter(letter);
        sceneCtrl.showLetter(currentStage, direction);
        animateLetterCopy(letter, prevStage >= 6);
        audio.playTransition(currentStage);
      } else if (currentStage === 6) {
        // FINALE STEP 1: Write & Seal Letter
        body.classList.add('is-finale');
        finaleStep2.classList.remove('is-visible');
        finaleStep2.setAttribute('aria-hidden', 'true');
        finaleStep1.classList.add('is-visible');
        finaleStep1.setAttribute('aria-hidden', 'false');

        const letter = Envoi.LETTERS[selectedComposerIdx];
        applyThemeForLetter(letter);
        sceneCtrl.setFinale(1, selectedComposerIdx);
        audio.playTransition(5);
      } else {
        // FINALE STEP 2: Sealed Dispatch
        body.classList.add('is-finale');
        finaleStep1.classList.remove('is-visible');
        finaleStep1.setAttribute('aria-hidden', 'true');
        finaleStep2.classList.add('is-visible');
        finaleStep2.setAttribute('aria-hidden', 'false');

        updateDispatchSummary();
        sceneCtrl.setFinale(2, selectedComposerIdx);
        audio.playSeal();
      }

      setTimeout(() => {
        isTransitioning = false;
      }, 820);
    }

    // =========================================================
    // STAGE 0: ROSE VORTEX INTRO & CAMERA DIVE
    // =========================================================
    let introReady = false;
    let autoDiveTimer = null;

    function enterFromIntro(startLetterIdx) {
      if (!isIntro) return;
      if (autoDiveTimer) clearTimeout(autoDiveTimer);
      const targetIdx = typeof startLetterIdx === 'number' ? startLetterIdx : 0;
      introOverlay.style.pointerEvents = 'none';

      sceneCtrl.runRoseDive(
        () => {
          // Midpoint inside the rose cutout -> switch palette & spawn Bouquet 01
          body.classList.remove('is-intro');
          isIntro = false;
          currentStage = targetIdx;
          const letter = Envoi.LETTERS[targetIdx];
          applyThemeForLetter(letter);
          updateChromeIndicators(targetIdx);
          sceneCtrl.showLetter(targetIdx, -1);
          animateLetterCopy(letter, true);
          audio.playTransition(targetIdx);
        },
        () => {
          isTransitioning = false;
        }
      );
    }

    function runIntroSequence(skipToStage) {
      isIntro = true;
      introReady = false;
      body.classList.add('is-intro');
      body.classList.remove('is-finale', 'theme-dark');
      body.classList.add('theme-light');
      body.style.setProperty('--bg', '#f5f1eb');
      body.style.setProperty('--accent', '#a41e32');
      introOverlay.style.pointerEvents = 'auto';
      introRing.classList.remove('is-bloomed');
      introEnterBtn.classList.remove('is-ready');

      const circumference = 213.6;
      const state = { progress: 0 };

      if (typeof skipToStage === 'number') {
        sceneCtrl.roseIntro.setSwirl(1);
        enterFromIntro(skipToStage);
        return;
      }

      gsap.to(state, {
        progress: 1,
        duration: 1.75,
        ease: 'power2.inOut',
        onUpdate() {
          sceneCtrl.roseIntro.setSwirl(state.progress);
          const pct = Math.round(state.progress * 100);
          introPct.textContent = String(pct).padStart(2, '0');
          introArc.style.strokeDashoffset = String(circumference * (1 - state.progress));
        },
        onComplete() {
          introReady = true;
          introRing.classList.add('is-bloomed');
          introEnterBtn.classList.add('is-ready');

          // Auto-dive smoothly through the rose after a brief beat (matching reel pacing)
          autoDiveTimer = setTimeout(() => {
            if (isIntro) enterFromIntro(0);
          }, 950);
        },
      });
    }

    introEnterBtn.addEventListener('click', () => enterFromIntro(0));
    introOverlay.addEventListener('click', (e) => {
      if (e.target === introOverlay && introReady) enterFromIntro(0);
    });

    // Check URL query param (?intro=bloom, ?letter=1..6, or ?finale=1..2) for deep-linking / verification
    const params = new URLSearchParams(window.location.search);
    const qIntro = params.get('intro');
    const qLetter = parseInt(params.get('letter'), 10);
    const qFinale = parseInt(params.get('finale'), 10);

    function jumpDirectToLetter(idx) {
      isIntro = false;
      currentStage = idx;
      body.classList.remove('is-intro', 'is-finale');
      body.dataset.slide = String(idx);
      const letter = Envoi.LETTERS[idx];
      applyThemeForLetter(letter);
      updateChromeIndicators(idx);
      sceneCtrl.showLetter(idx, -1, true);
      animateLetterCopy(letter, 'instant');
      sceneCtrl.forceRender();
    }

    if (qIntro === 'bloom') {
      sceneCtrl.roseIntro.setSwirl(1);
      introPct.textContent = '100';
      introArc.style.strokeDashoffset = '0';
      introRing.classList.add('is-bloomed');
      introEnterBtn.classList.add('is-ready');
      introReady = true;
      sceneCtrl.forceRender();
    } else if (!isNaN(qFinale) && (qFinale === 1 || qFinale === 2)) {
      jumpDirectToLetter(0);
      isTransitioning = false;
      goToStage(qFinale === 1 ? 6 : 7);
      gsap.globalTimeline.progress(1);
      sceneCtrl.forceRender();
    } else if (!isNaN(qLetter) && qLetter >= 1 && qLetter <= 6) {
      jumpDirectToLetter(qLetter - 1);
    } else {
      runIntroSequence();
    }

    // =========================================================
    // ONE-GESTURE-AT-A-TIME INPUT HANDLERS
    // =========================================================
    let wheelAccum = 0;
    let wheelResetTimer = null;

    window.addEventListener(
      'wheel',
      (e) => {
        if (indexOverlay.classList.contains('is-open') ||
            bagDrawer.classList.contains('is-open') ||
            deliveryModal.classList.contains('is-open')) {
          return;
        }

        // Allow inner scroll inside Finale Step 1 on small viewports
        if (currentStage === 6 && finaleStep1.scrollHeight > finaleStep1.clientHeight + 8) {
          const atTop = finaleStep1.scrollTop <= 2;
          const atBottom = finaleStep1.scrollTop + finaleStep1.clientHeight >= finaleStep1.scrollHeight - 2;
          if ((e.deltaY > 0 && !atBottom) || (e.deltaY < 0 && !atTop)) {
            return;
          }
        }

        if (isIntro && introReady) {
          if (Math.abs(e.deltaY) > 20) enterFromIntro(0);
          return;
        }

        if (isTransitioning) return;

        wheelAccum += e.deltaY;
        clearTimeout(wheelResetTimer);
        wheelResetTimer = setTimeout(() => {
          wheelAccum = 0;
        }, 120);

        if (Math.abs(wheelAccum) >= 42) {
          const step = wheelAccum > 0 ? 1 : -1;
          wheelAccum = 0;
          goToStage(currentStage + step);
        }
      },
      { passive: true }
    );

    // Touch swipe support
    let touchStartY = 0;
    let touchStartX = 0;
    window.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 1) return;
        touchStartY = e.touches[0].clientY;
        touchStartX = e.touches[0].clientX;
      },
      { passive: true }
    );

    window.addEventListener(
      'touchend',
      (e) => {
        if (e.changedTouches.length !== 1) return;
        const dy = touchStartY - e.changedTouches[0].clientY;
        const dx = touchStartX - e.changedTouches[0].clientX;
        const dominant = Math.abs(dy) > Math.abs(dx) ? dy : dx;
        if (Math.abs(dominant) < 48) return;

        if (isIntro && introReady) {
          enterFromIntro(0);
          return;
        }
        goToStage(currentStage + (dominant > 0 ? 1 : -1));
      },
      { passive: true }
    );

    // Keyboard navigation
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAllModals();
        return;
      }

      const activeTag = document.activeElement ? document.activeElement.tagName : '';
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

      if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        if (isIntro) enterFromIntro(0);
        else goToStage(currentStage + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        if (!isIntro) goToStage(currentStage - 1);
      }
    });

    // =========================================================
    // FINALE COMPOSER & SEAL LOGIC
    // =========================================================
    function syncPreview() {
      const letter = Envoi.LETTERS[selectedComposerIdx];
      const recip = inputRecipient.value.trim();
      const sender = inputSender.value.trim();
      const msg = inputMessage.value.trim();

      previewEdition.textContent = `LETTER N° ${letter.number}`;
      previewBouquetName.textContent = letter.title;
      previewBouquetPrice.textContent = `€${letter.price}`;
      previewRecipient.textContent = recip ? `${recip},` : 'For Clara,';
      previewSender.textContent = sender ? `— ${sender}` : '— Yours, always';
      previewMessage.textContent = msg || letter.defaultPrompt;
      body.style.setProperty('--seal-color', selectedSeal.color);
    }

    function selectComposerBouquet(idx) {
      selectedComposerIdx = idx;
      const letter = Envoi.LETTERS[idx];
      document.querySelectorAll('.bouquet-chip').forEach((chip, i) => {
        chip.classList.toggle('is-active', i === idx);
      });
      if (!inputMessage.value.trim()) {
        inputMessage.placeholder = letter.defaultPrompt;
      }
      applyThemeForLetter(letter);
      syncPreview();
    }

    [inputRecipient, inputSender, inputMessage].forEach((el) => {
      el.addEventListener('input', syncPreview);
    });

    document.getElementById('preset-cycle-btn').addEventListener('click', () => {
      promptCursor = (promptCursor + 1) % Envoi.POETIC_PROMPTS.length;
      inputMessage.value = Envoi.POETIC_PROMPTS[promptCursor];
      syncPreview();
    });

    document.querySelectorAll('.seal-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.seal-chip').forEach((c) => c.classList.remove('is-active'));
        chip.classList.add('is-active');
        selectedSeal = {
          name: chip.textContent.trim(),
          color: chip.dataset.color,
        };
        syncPreview();
      });
    });

    function updateDispatchSummary() {
      const letter = Envoi.LETTERS[selectedComposerIdx];
      const recip = inputRecipient.value.trim() || 'your recipient';
      dispatchPrice.textContent = `€${letter.price}`;
      dispatchCode.textContent = `ENV-2026-0${410 + selectedComposerIdx * 17 + bag.length}`;
      dispatchSummaryText.textContent = `Letter N° ${letter.number} — ${letter.title} for ${recip}, sealed in ${selectedSeal.name.toLowerCase()} and dressed in ${letter.specs.wrap.toLowerCase()}.`;
    }

    // =========================================================
    // ATELIER BAG & MODALS
    // =========================================================
    function renderBag() {
      bagCountEl.textContent = String(bag.length);
      if (bag.length === 0) {
        bagItemsEl.innerHTML = '<p class="bag-empty">Your bag is waiting for a first letter.</p>';
        bagSubtotalEl.textContent = '€0';
        return;
      }

      let total = 0;
      bagItemsEl.innerHTML = '';
      bag.forEach((item, idx) => {
        total += item.price;
        const row = document.createElement('div');
        row.className = 'bag-row';
        row.innerHTML = `
          <div>
            <div class="bag-row-title">N° ${item.number} · ${item.title}</div>
            <div class="bag-row-meta">${item.note}</div>
          </div>
          <div class="bag-row-right">
            <span>€${item.price}</span>
            <button type="button" class="bag-remove">Remove</button>
          </div>
        `;
        row.querySelector('.bag-remove').addEventListener('click', () => {
          bag.splice(idx, 1);
          renderBag();
        });
        bagItemsEl.appendChild(row);
      });

      bagSubtotalEl.textContent = `€${total}`;
    }

    function addBouquetToBag(idx, customNote) {
      const letter = Envoi.LETTERS[idx];
      bag.push({
        number: letter.number,
        title: letter.title,
        price: letter.price,
        note: customNote || letter.specs.wrap,
      });
      bagConfirmation.textContent = '';
      renderBag();
      bagDrawer.classList.add('is-open');
      bagDrawer.setAttribute('aria-hidden', 'false');
    }

    function closeAllModals() {
      indexOverlay.classList.remove('is-open');
      indexOverlay.setAttribute('aria-hidden', 'true');
      bagDrawer.classList.remove('is-open');
      bagDrawer.setAttribute('aria-hidden', 'true');
      deliveryModal.classList.remove('is-open');
      deliveryModal.setAttribute('aria-hidden', 'true');
    }

    // =========================================================
    // BUTTON WIRING
    // =========================================================
    document.getElementById('prev-slide-btn').addEventListener('click', () => goToStage(currentStage - 1));
    document.getElementById('next-slide-btn').addEventListener('click', () => goToStage(currentStage + 1));

    document.getElementById('send-letter-btn').addEventListener('click', () => {
      selectComposerBouquet(Math.min(5, currentStage));
      goToStage(6);
    });

    document.getElementById('quick-add-btn').addEventListener('click', () => {
      addBouquetToBag(Math.min(5, currentStage));
    });

    document.getElementById('seal-dispatch-btn').addEventListener('click', () => goToStage(7));
    document.getElementById('back-to-letters-btn').addEventListener('click', () => goToStage(5));
    document.getElementById('edit-letter-btn').addEventListener('click', () => goToStage(6));
    document.getElementById('restart-journey-btn').addEventListener('click', () => goToStage(0));

    document.getElementById('add-sealed-to-bag-btn').addEventListener('click', () => {
      const recip = inputRecipient.value.trim() || 'Clara';
      addBouquetToBag(selectedComposerIdx, `For ${recip} · ${selectedSeal.name}`);
    });

    document.getElementById('brand-logo').addEventListener('click', () => {
      closeAllModals();
      sceneCtrl.resetIntro();
      runIntroSequence();
    });

    document.getElementById('nav-letters-btn').addEventListener('click', () => {
      closeAllModals();
      indexOverlay.classList.add('is-open');
      indexOverlay.setAttribute('aria-hidden', 'false');
    });

    document.getElementById('nav-gust-btn').addEventListener('click', () => {
      sceneCtrl.triggerAmbientGust();
      audio.playTransition(currentStage);
    });

    document.getElementById('nav-compose-btn').addEventListener('click', () => {
      closeAllModals();
      if (isIntro) enterFromIntro(0);
      setTimeout(() => {
        selectComposerBouquet(Math.min(5, currentStage));
        goToStage(6);
      }, isIntro ? 700 : 10);
    });

    document.getElementById('nav-delivery-btn').addEventListener('click', () => {
      closeAllModals();
      deliveryModal.classList.add('is-open');
      deliveryModal.setAttribute('aria-hidden', 'false');
    });

    document.getElementById('bag-toggle').addEventListener('click', () => {
      const isOpen = bagDrawer.classList.contains('is-open');
      closeAllModals();
      if (!isOpen) {
        bagDrawer.classList.add('is-open');
        bagDrawer.setAttribute('aria-hidden', 'false');
      }
    });

    document.getElementById('close-index-btn').addEventListener('click', closeAllModals);
    document.getElementById('close-bag-btn').addEventListener('click', closeAllModals);
    document.getElementById('close-delivery-btn').addEventListener('click', closeAllModals);

    indexOverlay.addEventListener('click', (e) => {
      if (e.target === indexOverlay) closeAllModals();
    });
    deliveryModal.addEventListener('click', (e) => {
      if (e.target === deliveryModal) closeAllModals();
    });

    document.getElementById('checkout-btn').addEventListener('click', () => {
      if (bag.length === 0) {
        bagConfirmation.textContent = 'Select a bouquet letter first.';
        return;
      }
      bagConfirmation.textContent = `Cold-chain dispatch confirmed (${bag.length} ${bag.length === 1 ? 'letter' : 'letters'}).`;
    });

    const soundBtn = document.getElementById('sound-toggle');
    soundBtn.addEventListener('click', () => {
      const active = audio.toggle();
      soundBtn.classList.toggle('is-active', active);
    });

    // =========================================================
    // PARALLAX GHOST WATERMARK & CUSTOM EDITORIAL CURSOR
    // =========================================================
    let cursorX = -100;
    let cursorY = -100;
    let targetCursorX = -100;
    let targetCursorY = -100;

    window.addEventListener('pointermove', (e) => {
      targetCursorX = e.clientX;
      targetCursorY = e.clientY;
      customCursor.classList.add('is-visible');

      const overInteractive = !!e.target.closest('button, input, textarea, a');
      const overCanvas = e.target === canvas && !isIntro && currentStage < 6;
      customCursor.classList.toggle('is-hover', overInteractive);
      customCursor.classList.toggle('is-drag', overCanvas && !overInteractive);
      cursorLabel.textContent = overCanvas && !overInteractive ? 'TILT' : '';
    });

    document.addEventListener('mouseleave', () => {
      customCursor.classList.remove('is-visible');
    });

    sceneCtrl.setFrameObserver((p) => {
      ghostText.style.transform = `translate3d(${(-p.x * 26).toFixed(2)}px, ${(p.y * 16).toFixed(2)}px, 0)`;

      cursorX += (targetCursorX - cursorX) * 0.28;
      cursorY += (targetCursorY - cursorY) * 0.28;
      customCursor.style.transform = `translate3d(${cursorX.toFixed(1)}px, ${cursorY.toFixed(1)}px, 0)`;
    });

    syncPreview();
  });
})(window);
