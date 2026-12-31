import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { offline } from './offline';

// "page" mode packs everything into one file, for trying the app before it has its own web address.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'page' ? [viteSingleFile()] : [offline()])],
  publicDir: mode === 'page' ? false : 'public',
  build: { outDir: mode === 'page' ? 'dist-page' : 'dist' }
}));
