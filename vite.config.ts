import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const KANPUR_MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.glb': 'model/gltf-binary',
  '.pak': 'application/octet-stream',
  '.z': 'application/octet-stream',
  '.bin': 'application/octet-stream',
};

function kanpurGamePlugin() {
  const kanpurRoot = path.resolve(__dirname, 'kanpur-game-main');
  const URL_PREFIX = '/kanpur-game/';

  const attachMiddleware = (server: {middlewares: {use: (fn: (req: {url?: string}, res: {statusCode: number; setHeader: (k: string, v: string) => void; end: (b?: unknown) => void}, next: () => void) => void) => void}}) => {
    server.middlewares.use((req, res, next) => {
      const rawUrl = (req.url || '').split('?')[0];
      if (!rawUrl.startsWith(URL_PREFIX)) return next();
      const rel = decodeURIComponent(rawUrl.slice(URL_PREFIX.length) || 'play.html');
      const fullPath = path.resolve(kanpurRoot, rel);
      // Prevent path traversal outside kanpur-game-main
      if (!fullPath.startsWith(kanpurRoot)) {
        res.statusCode = 403;
        res.end('Forbidden');
        return;
      }
      if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        return next();
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.setHeader('Content-Type', KANPUR_MIME[ext] || 'application/octet-stream');
      res.setHeader('Cache-Control', ext === '.html' ? 'no-cache' : 'public, max-age=3600');
      fs.createReadStream(fullPath).pipe(res as unknown as NodeJS.WritableStream);
    });
  };

  return {
    name: 'serve-kanpur-game',
    configureServer: attachMiddleware,
    configurePreviewServer: attachMiddleware,
    closeBundle(error?: Error): void {
      if (error) return;
      const distKanpur = path.resolve(__dirname, 'dist/kanpur-game');
      if (!fs.existsSync(kanpurRoot)) return;
      fs.cpSync(kanpurRoot, distKanpur, {
        recursive: true,
        force: true,
        filter: (src) => {
          const base = path.basename(src);
          // Skip duplicate old hashed build snapshots & redirect HTML stubs
          if (/^c-[0-9a-f]{10}$/.test(base)) return false;
          if (src === path.join(kanpurRoot, 'index.html')) return false;
          if (src === path.join(kanpurRoot, 'about.html')) return false;
          if (src === path.join(kanpurRoot, '404.html')) return false;
          return true;
        },
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      kanpurGamePlugin(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
