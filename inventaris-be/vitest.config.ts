import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

const cacheDir = path.resolve(import.meta.dirname, 'node_modules/.cache/swc');
if (!process.env.SWC_NATIVE_BINDING_CACHE) {
  fs.mkdirSync(cacheDir, { recursive: true });
  process.env.SWC_NATIVE_BINDING_CACHE = cacheDir;
}

const { default: swc } = await import('unplugin-swc');

export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['src/**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.spec.ts'],
      reporter: ['text', 'html'],
      reportsDirectory: './coverage',
    },
  },
  plugins: [
    swc.vite({
      module: { type: 'es6' },
    }),
  ],
});
