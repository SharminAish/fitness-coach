import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/** Hosted build only: adds the Home Screen icon tags, and a small worker that keeps a copy of the whole app on the phone. */
export function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' },
      { tag: 'link', attrs: { rel: 'apple-touch-icon', href: './dumbbell-180.png' }, injectTo: 'head' },
      { tag: 'link', attrs: { rel: 'icon', type: 'image/png', href: './dumbbell-180.png' }, injectTo: 'head' },
      { tag: 'script', children: "if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));", injectTo: 'body' }
    ],
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const extras = readdirSync('public'), hash = createHash('sha256');
        for (const f of Object.values(bundle)) hash.update(f.fileName).update(f.type === 'chunk' ? f.code : f.source);
        for (const f of extras) hash.update(f).update(readFileSync(`public/${f}`));
        const files = ['./', ...Object.keys(bundle).filter((f) => f !== 'index.html'), ...extras];
        this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker(hash.digest('hex').slice(0, 12), files) });
      }
    }
  };
}

// Every version is saved whole under its own name, so old and new files never mix.
// The saved copy opens first; a new version downloads in the background and src/update.ts shows it when it's safe to.
// Saved workouts live in localStorage, which this never touches.
const worker = (version: string, files: string[]) => `const NAME = 'coach-${version}', FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('coach-') && k !== NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const saved = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(NAME).then((c) => c.match(saved, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});
`;
