import { useEffect } from 'react';

let audio: AudioContext | null = null;
/** Must first run from a tap: iPhones only allow sound after one. */
export function unlockSound() {
  try {
    // Mix with music instead of stopping it, where the phone supports this.
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'ambient';
    audio ??= new AudioContext();
    void audio.resume();
  } catch { audio = null; }
}
export function chime() {
  if (!audio || audio.state !== 'running') return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.frequency.value = 660; o.connect(g); g.connect(audio.destination);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  o.start(t); o.stop(t + 0.5);
}
/** Keeps the screen on while a workout is open. The lock drops when the app is hidden, so ask again on return. */
export function useAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null, gone = false;
    const ask = async () => {
      if (document.visibilityState !== 'visible') return;
      try { lock = await navigator.wakeLock.request('screen'); if (gone) void lock.release(); } catch { /* not allowed here: the phone's own timeout applies */ }
    };
    void ask();
    document.addEventListener('visibilitychange', ask);
    return () => { gone = true; document.removeEventListener('visibilitychange', ask); void lock?.release().catch(() => {}); };
  }, []);
}
