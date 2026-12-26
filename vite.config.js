import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Huella de todos los archivos del modelo del A380: cambia sola al regenerarlo.
const dir = new URL('./public/a380/', import.meta.url);
const hash = createHash('sha1');
for (const f of readdirSync(dir, { recursive: true }).sort()) if (/\.(glb|json|webp)$/.test(f)) hash.update(readFileSync(new URL(f, dir)));

// Netlify da en URL la dirección pública de la web. Con ella se completan la
// imagen al compartir y los archivos para buscadores; en local no hacen falta.
const site = (process.env.URL || '').replace(/\/$/, '');
const publicar = {
  name: 'publicar',
  transformIndexHtml: (html) => html
    .replaceAll('%SITIO%', site)
    .replace('<!--url-->', site ? `<link rel="canonical" href="${site}/" />\n    <meta property="og:url" content="${site}/" />` : ''),
  writeBundle({ dir: out }) {
    writeFileSync(`${out}/robots.txt`, `User-agent: *\nAllow: /\n${site ? `Sitemap: ${site}/sitemap.xml\n` : ''}`);
    if (site) {
      const pages = ['/', '/camp-nou/index.html', '/palau/index.html'];
      writeFileSync(`${out}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `  <url><loc>${site}${p}</loc></url>\n`).join('')}</urlset>\n`);
    }
    // Copia comprimida de cada modelo del A380 (ver `download` en atlasScene.js).
    const models = `${out}/a380/`;
    if (existsSync(models)) {
      for (const f of readdirSync(models, { recursive: true })) {
        if (f.endsWith('.glb')) writeFileSync(`${models}${f}z`, gzipSync(readFileSync(models + f), { level: 9 }));
      }
    }
  },
};

export default defineConfig({
  define: { __A380__: JSON.stringify(hash.digest('hex').slice(0, 8)) },
  plugins: [react(), publicar],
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
