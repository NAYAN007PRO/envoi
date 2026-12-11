(function (global) {
  'use strict';

  const Envoi = (global.Envoi = global.Envoi || {});

  Envoi.createAudioController = function () {
    let ctx = null;
    let enabled = false;

    function ensureContext() {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
      }
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      return ctx;
    }

    function playChime(baseFreq) {
      if (!enabled) return;
      const ac = ensureContext();
      if (!ac) return;

      const now = ac.currentTime;
      [baseFreq, baseFreq * 1.5].forEach((freq, idx) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);

        gain.gain.setValueAtTime(0.0001, now + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.032 / (idx + 1), now + idx * 0.06 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 1.2);

        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 1.3);
      });
    }

    function playPetalWind() {
      if (!enabled) return;
      const ac = ensureContext();
      if (!ac) return;

      const bufferSize = ac.sampleRate * 1.1;
      const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.35;
      }

      const noise = ac.createBufferSource();
      noise.buffer = buffer;

      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(320, ac.currentTime);
      filter.frequency.exponentialRampToValueAtTime(980, ac.currentTime + 0.45);
      filter.frequency.exponentialRampToValueAtTime(260, ac.currentTime + 1.05);
      filter.Q.value = 1.6;

      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.0001, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.055, ac.currentTime + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 1.08);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      noise.start();
    }

    return {
      toggle() {
        enabled = !enabled;
        if (enabled) {
          ensureContext();
          playChime(523.25);
        }
        return enabled;
      },
      isEnabled() {
        return enabled;
      },
      playTransition(index) {
        const notes = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25];
        playPetalWind();
        playChime(notes[index % notes.length]);
      },
      playSeal() {
        playChime(329.63);
      },
    };
  };
})(window);
