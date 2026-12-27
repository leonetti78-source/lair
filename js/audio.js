// Sintetizzatore Web Audio API + feedback vibrazione per iOS Safari / PWA.
// Sblocca l'AudioContext al primo tocco dell'utente così i beep di fine recupero suonano sempre.

window.LAIR_AUDIO = (function () {
  let ctx = null;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    ensureContext();
  }

  function beep(freq, durationSec, volume = 0.22, startOffset = 0, type = 'sine') {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + startOffset;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  function vibrate(pattern) {
    if (navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch {}
    }
  }

  function setCompleted(soundEnabled) {
    vibrate(40);
    if (!soundEnabled) return;
    beep(660, 0.09, 0.16, 0, 'triangle');
    beep(880, 0.14, 0.18, 0.09, 'triangle');
  }

  function countdownTick(soundEnabled) {
    vibrate(20);
    if (!soundEnabled) return;
    beep(740, 0.06, 0.14, 0, 'sine');
  }

  function restFinished(soundEnabled) {
    vibrate([120, 70, 120, 70, 200]);
    if (!soundEnabled) return;
    beep(880, 0.14, 0.25, 0, 'sine');
    beep(880, 0.14, 0.25, 0.18, 'sine');
    beep(1174, 0.28, 0.28, 0.36, 'sine');
  }

  function sideSwitch(soundEnabled) {
    vibrate([80, 50, 80]);
    if (!soundEnabled) return;
    beep(587, 0.11, 0.20, 0, 'triangle');
    beep(880, 0.16, 0.22, 0.13, 'triangle');
  }

  return { unlock, setCompleted, countdownTick, restFinished, sideSwitch };
})();
