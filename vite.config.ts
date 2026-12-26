import fs from 'fs';
import path from 'path';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function precacheManifestPlugin(): Plugin {
  return {
    name: 'insulation-pro-precache-manifest',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const assetsDir = path.join(distDir, 'assets');
      const urls = new Set<string>([
        './',
        './index.html',
        './manifest.webmanifest',
        './icon-192.png',
        './icon-512.png',
      ]);
      if (fs.existsSync(assetsDir)) {
        for (const entry of fs.readdirSync(assetsDir)) {
          if (entry.endsWith('.js') || entry.endsWith('.css')) {
            urls.add(`./assets/${entry}`);
          }
        }
      }
      fs.writeFileSync(
        path.join(distDir, 'precache-manifest.json'),
        JSON.stringify(Array.from(urls), null, 2) + '\n',
        'utf-8'
      );
      const swPath = path.join(distDir, 'sw.js');
      if (fs.existsSync(swPath)) {
        const swSrc = fs.readFileSync(swPath, 'utf-8');
        const stamped = swSrc.replace(
          /const CACHE_NAME = 'insulation-pro-v[^']+';/,
          `const CACHE_NAME = 'insulation-pro-v${pkg.version || '3.37.1'}';`
        );
        fs.writeFileSync(swPath, stamped, 'utf-8');
      }
    },
  };
}

const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf-8'));

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version || '3.37.1'),
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
  plugins: [react(), precacheManifestPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (
              id.includes('/react-dom/') ||
              id.includes('/react/') ||
              id.includes('/scheduler/')
            ) {
              return 'react-vendor';
            }
            if (id.includes('/lucide-react/')) {
              return 'lucide-icons';
            }
          }
          return undefined;
        },
      },
    },
  },
});
