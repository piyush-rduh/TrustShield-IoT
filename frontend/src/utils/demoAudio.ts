/**
 * Browser-side simulated piezo buzzer audio feedback for Demo Mode ONLY.
 * Never touches or sends commands to physical ESP32 hardware.
 */

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playSimulatedBuzzerAlert(pattern: 'CRITICAL' | 'WARNING' = 'CRITICAL'): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const pulses = pattern === 'CRITICAL' ? [0, 0.22] : [0];
    const freq = pattern === 'CRITICAL' ? 1950 : 1400;
    const dur = pattern === 'CRITICAL' ? 0.14 : 0.12;

    for (const offset of pulses) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + offset);

      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.05, now + offset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.01);
    }
  } catch {
    // Ignore audio context restrictions if user hasn't interacted with the page yet
  }
}
