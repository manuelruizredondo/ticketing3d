import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Huella de todos los archivos del modelo del A380: cambia sola al regenerarlo.
const dir = new URL('./public/a380/', import.meta.url);
const hash = createHash('sha1');
for (const f of readdirSync(dir, { recursive: true }).sort()) if (/\.(glb|json|webp)$/.test(f)) hash.update(readFileSync(new URL(f, dir)));

export default defineConfig({
  define: { __A380__: JSON.stringify(hash.digest('hex').slice(0, 8)) },
  plugins: [react()],
  build: {
    // three.js ocupa ~520 kB por sí solo: es el mínimo razonable del chunk 3D
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // three va aparte: no cambia entre despliegues y queda en caché
          if (id.includes('node_modules/three/')) return 'three';
          if (id.includes('node_modules/react')) return 'react';
          return undefined;
        },
      },
    },
  },
});
