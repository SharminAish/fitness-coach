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
const tone = (hz: number, seconds: number, loud: number) => {
  if (!audio || audio.state !== 'running') return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.frequency.value = hz; o.connect(g); g.connect(audio.destination);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  o.start(t); o.stop(t + seconds);
};
export const chime = () => tone(660, 0.5, 0.2);
/** Soft beeps with 3, 2 and 1 seconds left of a break. The chime follows when it ends. iPhones give web apps no way to vibrate from a timer. */
export function useCountdown(endAt: number | null) {
  useEffect(() => {
    if (endAt === null) return;
    const ids = [3, 2, 1].map((n) => endAt - n * 1000).filter((t) => t > Date.now()).map((t) =>
      setTimeout(() => { if (Date.now() - t < 300) tone(880, 0.14, 0.15); }, t - Date.now())); // skip beeps the phone held back while locked
    return () => ids.forEach(clearTimeout);
  }, [endAt]);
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
/**
 * Hands a file to the phone's share sheet, where it can be saved to iCloud Drive. Must run straight from a tap.
 * Resolves to false if the sheet was closed without saving. Computers without a share sheet download the file.
 */
export async function giveFile(text: string, name: string): Promise<boolean> {
  const files = [new File([text], `${name}.json`, { type: 'application/json' }), new File([text], `${name}.txt`, { type: 'text/plain' })];
  const file = files.find((f) => { try { return navigator.canShare({ files: [f] }); } catch { return false; } });
  if (file) {
    try { await navigator.share({ files: [file] }); return true; }
    catch (e) { if ((e as Error).name === 'AbortError') return false; throw e; }
  }
  const url = URL.createObjectURL(files[0]), a = Object.assign(document.createElement('a'), { href: url, download: files[0].name });
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
