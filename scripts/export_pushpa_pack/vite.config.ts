import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

const WORKSPACE_ROOT = path.resolve(__dirname, '../..');
const ASSET_ROOTS = [
  path.join(WORKSPACE_ROOT, 'public/assets/aistudio'),
  path.join(WORKSPACE_ROOT, 'character-model (1)/public/assets/aistudio'),
  path.join(WORKSPACE_ROOT, 'indian-auto-rickshaw-3d-studio/public/assets/aistudio'),
  path.join(WORKSPACE_ROOT, 'dj-pushpa-2-tourist-bus/public/assets/aistudio'),
  path.join(WORKSPACE_ROOT, 'pushpa-2-mitsubishi-pajero-3d-rig/public/assets/aistudio'),
];

const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.json': 'application/json',
};

export default defineConfig({
  root: __dirname,
  publicDir: false,
  server: {
    host: '127.0.0.1',
    port: 5198,
    strictPort: true,
    fs: {
      allow: [WORKSPACE_ROOT],
    },
  },
  plugins: [
    {
      name: 'serve-merged-aistudio-assets',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const url = (req.url || '').split('?')[0];
          if (url.startsWith('/assets/aistudio/')) {
            const file = decodeURIComponent(url.slice('/assets/aistudio/'.length));
            for (const dir of ASSET_ROOTS) {
              const candidate = path.join(dir, file);
              if (candidate.startsWith(dir) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
                const ext = path.extname(candidate).toLowerCase();
                res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
                fs.createReadStream(candidate).pipe(res);
                return;
              }
            }
          }
          if (url === '/kanpur_bunty.glb') {
            const p = path.join(WORKSPACE_ROOT, 'scripts/export_pushpa_pack/out/bunty.glb');
            if (fs.existsSync(p)) {
              res.setHeader('Content-Type', 'model/gltf-binary');
              fs.createReadStream(p).pipe(res);
              return;
            }
          }
          if (url.startsWith('/outfits/')) {
            const file = decodeURIComponent(url.slice('/outfits/'.length));
            const p = path.join(WORKSPACE_ROOT, 'kanpur-game-main/models/people/outfits', file);
            if (fs.existsSync(p)) {
              res.setHeader('Content-Type', 'image/webp');
              fs.createReadStream(p).pipe(res);
              return;
            }
          }
          if (url === '/bunty.glb') {
            const buntyPath = path.join(WORKSPACE_ROOT, 'character-model (1)/public/bunty.glb');
            if (fs.existsSync(buntyPath)) {
              res.setHeader('Content-Type', 'model/gltf-binary');
              fs.createReadStream(buntyPath).pipe(res);
              return;
            }
          }
          next();
        });
      },
    },
  ],
  resolve: {
    alias: [
      {
        find: /^three\/addons\/(.*)/,
        replacement: path.resolve(WORKSPACE_ROOT, 'node_modules/three/examples/jsm/$1'),
      },
      {
        find: /^three$/,
        replacement: path.resolve(WORKSPACE_ROOT, 'node_modules/three'),
      },
    ],
  },
});
