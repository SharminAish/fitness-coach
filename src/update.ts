/**
 * Gets a new version of the app by itself, when the app is opened or brought back to the screen.
 * The new version downloads in the background (see offline.ts), then the page reloads to show it. It never reloads
 * during a workout, with a window or the backup open, or once the screen has been touched. It then waits for the next return.
 */
export function keepUpdated() {
  // Previews run in a closed-off frame, where only asking for this is an error.
  let sw: ServiceWorkerContainer;
  try { sw = navigator.serviceWorker; } catch { return; }
  if (!sw) return;
  let ready = false, touched = false, first = !sw.controller;
  const busy = () => { try { return !!localStorage.getItem('coach.session') || !!document.querySelector('dialog[open], [data-hold]'); } catch { return true; } };
  const show = () => { if (ready && !touched && document.visibilityState === 'visible' && !busy()) { ready = false; location.reload(); } };
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { touched = true; }, true);
  // Fires when a new version has taken over. The very first one is only the app being saved for offline use.
  sw.addEventListener('controllerchange', () => { if (first) { first = false; return; } ready = true; show(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    touched = false; show();
    // iPhones often bring the app back without loading it again, so look for a new version here too. Without internet this just fails.
    void sw.getRegistration().then((r) => r?.update()).catch(() => {});
  });
}
