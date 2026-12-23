import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const BRIDGE_NAMESPACE = 'nestjs-esm-bridge';
const BRIDGED_MODULES = new Set([
  '@nestjs/common',
  '@nestjs/core',
  '@nestjs/config',
  '@nestjs/jwt',
  '@nestjs/passport',
  '@nestjs/platform-express',
]);

const nestEsmBridgePlugin = {
  name: 'nest-esm-bridge',
  setup(b) {
    // Allow bundling dist/** and @nestjs/throttler while keeping everything else external
    b.onResolve({ filter: /.*/ }, (args) => {
      if (args.kind === 'entry-point') {
        return null;
      }

      if (
        args.importer.includes(`${path.sep}@nestjs${path.sep}throttler`) &&
        BRIDGED_MODULES.has(args.path)
      ) {
        return {
          path: args.path,
          namespace: BRIDGE_NAMESPACE,
        };
      }

      // Bundle @nestjs/throttler itself (and its internal relative requires)
      if (
        args.path === '@nestjs/throttler' ||
        args.path.startsWith('@nestjs/throttler/') ||
        (args.importer.includes(`${path.sep}@nestjs${path.sep}throttler`) &&
          args.path.startsWith('.'))
      ) {
        return null;
      }

      // Bundle local compiled files from dist/
      if (args.path.startsWith('.') || path.isAbsolute(args.path)) {
        return null;
      }

      // Keep all other node_modules external
      return { path: args.path, external: true };
    });

    b.onLoad({ filter: /.*/, namespace: BRIDGE_NAMESPACE }, (args) => ({
      contents: `export * from ${JSON.stringify(args.path)};`,
      loader: 'js',
    }));
  },
};

await build({
  entryPoints: [path.join(rootDir, 'dist', 'vercel.js')],
  outfile: path.join(rootDir, 'dist', 'vercel.bundle.mjs'),
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node20',
  banner: {
    js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
  },
  plugins: [nestEsmBridgePlugin],
  logLevel: 'info',
});
