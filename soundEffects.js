/**
 * מודול אפקטים קוליים עדינים מבוססי Web Audio API (ללא קבצי שמע חיצוניים)
 * מותאם לכיתת חינוך מיוחד: צלילים רכים, ברורים ולא צורמים.
 */

window.SoundEffects = (function () {
  let audioCtx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!audioCtx) {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone({
    freq,
    endFreq = null,
    type = "sine",
    startTimeOffset = 0,
    duration = 0.2,
    gainPeak = 0.14
  }) {
    const ctx = ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + startTimeOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFreq),
        now + duration
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** צליל עדין של משיכת חבל + אקורד עולה נעים לתשובה נכונה */
  function playTugPull(points = 1) {
    const ctx = ensureContext();
    if (!ctx) return;

    // אפקט משיכת חבל רך (שריקת אוויר / חיכוך עדין)
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.18);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.25;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(920, now + 0.18);
    filter.Q.value = 1.6;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.09, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);

    // צליל הצלחה חמים ונעים
    const notes = points >= 2 ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
    notes.forEach((note, idx) => {
      playTone({
        freq: note,
        type: "triangle",
        startTimeOffset: 0.08 + idx * 0.085,
        duration: 0.28,
        gainPeak: 0.12
      });
    });
  }

  /** צליל רך ונעים (לא מלחיץ) לתשובה שגויה */
  function playWrong() {
    playTone({
      freq: 330,
      endFreq: 277,
      type: "sine",
      startTimeOffset: 0,
      duration: 0.22,
      gainPeak: 0.11
    });
    playTone({
      freq: 261.63,
      endFreq: 220,
      type: "sine",
      startTimeOffset: 0.18,
      duration: 0.28,
      gainPeak: 0.1
    });
  }

  /** מנגינת ניצחון חגיגית ורגועה */
  function playVictory() {
    const melody = [
      { f: 523.25, t: 0.0, d: 0.2 },
      { f: 659.25, t: 0.15, d: 0.2 },
      { f: 783.99, t: 0.3, d: 0.22 },
      { f: 1046.5, t: 0.48, d: 0.55 },
      { f: 783.99, t: 0.48, d: 0.55 },
      { f: 659.25, t: 0.48, d: 0.55 }
    ];
    melody.forEach((n) => {
      playTone({
        freq: n.f,
        type: "triangle",
        startTimeOffset: n.t,
        duration: n.d,
        gainPeak: 0.11
      });
    });
  }

  /** צליל לחיצה / סימון עדין */
  function playSoftPop() {
    playTone({
      freq: 587.33,
      endFreq: 698.46,
      type: "sine",
      startTimeOffset: 0,
      duration: 0.09,
      gainPeak: 0.06
    });
  }

  function setMuted(isMuted) {
    muted = Boolean(isMuted);
  }

  function isMuted() {
    return muted;
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return {
    playTugPull,
    playWrong,
    playVictory,
    playSoftPop,
    setMuted,
    isMuted,
    toggleMute
  };
})();
