import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, type Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function serveAndCopyAudioAssets(): Plugin {
  const assetMounts = [
    {
      urlPrefix: '/basic-pitch-model/',
      srcDir: path.resolve(__dirname, 'node_modules/@spotify/basic-pitch/model'),
      distSubdir: 'basic-pitch-model',
      files: null as string[] | null,
    },
    {
      urlPrefix: '/ffmpeg-core/',
      srcDir: path.resolve(__dirname, 'node_modules/@ffmpeg/core/dist/esm'),
      distSubdir: 'ffmpeg-core',
      files: null as string[] | null,
    },
    {
      urlPrefix: '/ort-wasm/',
      srcDir: path.resolve(__dirname, 'node_modules/onnxruntime-web/dist'),
      distSubdir: 'ort-wasm',
      files: [
        'ort-wasm-simd-threaded.jsep.mjs',
        'ort-wasm-simd-threaded.jsep.wasm',
        'ort-wasm-simd-threaded.mjs',
        'ort-wasm-simd-threaded.wasm',
      ],
    },
  ];

  const mimeTypes: Record<string, string> = {
    '.json': 'application/json',
    '.bin': 'application/octet-stream',
    '.js': 'application/javascript',
    '.mjs': 'application/javascript',
    '.wasm': 'application/wasm',
  };

  return {
    name: 'serve-and-copy-audio-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const reqPath = (req.url || '').split('?')[0];
        for (const mount of assetMounts) {
          if (reqPath.startsWith(mount.urlPrefix)) {
            const rel = reqPath.slice(mount.urlPrefix.length);
            if (!rel || rel.includes('..')) {
              res.statusCode = 400;
              res.end('Invalid asset path');
              return;
            }
            const filePath = path.join(mount.srcDir, rel);
            if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
              const ext = path.extname(filePath);
              res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream');
              res.setHeader('Access-Control-Allow-Origin', '*');
              fs.createReadStream(filePath).pipe(res);
              return;
            }
          }
        }
        next();
      });
    },
    closeBundle(error?: Error) {
      if (error) return;
      const distDir = path.resolve(__dirname, 'dist');
      if (!fs.existsSync(distDir)) return;
      for (const mount of assetMounts) {
        if (!fs.existsSync(mount.srcDir)) continue;
        const targetDir = path.join(distDir, mount.distSubdir);
        if (mount.files) {
          fs.mkdirSync(targetDir, { recursive: true });
          for (const fname of mount.files) {
            const srcFile = path.join(mount.srcDir, fname);
            if (fs.existsSync(srcFile)) {
              fs.copyFileSync(srcFile, path.join(targetDir, fname));
            }
          }
        } else {
          fs.cpSync(mount.srcDir, targetDir, {
            recursive: true,
            force: true,
          });
        }
      }
    },
  };
}

export default defineConfig(() => {
  return {
    base: process.env.VITE_BASE_PATH || '/',
    plugins: [
      react(),
      tailwindcss(),
      serveAndCopyAudioAssets(),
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
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    optimizeDeps: {
      exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util', 'onnxruntime-web', 'onnxruntime-web/webgpu'],
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
