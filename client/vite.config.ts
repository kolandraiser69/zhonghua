import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { GLYPHS } from './src/brand/glyphs.ts';

const server = 'http://localhost:3000';

/** Läuft vor dem ersten Bild, damit die Seite nicht im falschen Modus aufblitzt. Siehe src/theme.ts. */
const THEME = `(()=>{let t,l;try{t=localStorage.getItem('zh:theme');l=localStorage.getItem('zh:language')}catch{}t??=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t;l={'de-x-weeb':'weeb',bs:'bs',bar:'bar'}[l];if(l)document.documentElement.dataset.look=l})()`;
const themeFile = `assets/theme-${createHash('sha256').update(THEME).digest('hex').slice(0, 8)}.js`;
const theme = (): Plugin => ({
  name: 'theme',
  apply: 'build',
  buildStart() {
    this.emitFile({ type: 'asset', fileName: themeFile, source: THEME });
  },
  transformIndexHtml: (html) => html.replace('<!--theme-->', `<script src="/${themeFile}"></script>`),
});

/** Die Marke steht schon im HTML, damit sie vor dem Skript erscheint. Gleiche Lage wie im Startscreen. */
const shell = (): Plugin => ({
  name: 'shell',
  transformIndexHtml(html) {
    const tile = (x: number, glyph: string, color: string) =>
      `<g transform="translate(${x} 0)"><rect y="12" width="100" height="128" rx="10" fill="var(--back)"/><rect width="100" height="128" rx="10" fill="var(--piece)"/><path transform="translate(11 21) scale(.078 .086)" fill="${color}" d="${glyph}"/></g>`;
    const brand = `<svg viewBox="0 0 212 140" width="212" role="img" aria-label="中华">${tile(0, GLYPHS.zhong, 'var(--red)')}${tile(112, GLYPHS.hua, 'var(--ink)')}</svg>`;
    return html.replace('<!--brand-->', brand);
  },
});

/** Schreibt sw.js mit der Liste aller gebauten Dateien. */
const offline = (): Plugin => ({
  name: 'offline',
  apply: 'build',
  enforce: 'post',
  generateBundle: {
    order: 'post',
    handler(_options, bundle) {
      const html = bundle['index.html'];
      // Der 3D-Tisch ist groß und für die meisten unnötig. sw.js behält ihn erst, wenn ihn jemand benutzt.
      const extra = (f: string) => {
        const file = bundle[f];
        return file?.type === 'chunk' && file.moduleIds.some((id) => id.includes('/node_modules/three/'));
      };
      const files = ['/', ...Object.keys(bundle).filter((f) => f.startsWith('assets/') && !extra(f)).map((f) => `/${f}`)];
      const source = readFileSync(new URL('sw.js', import.meta.url), 'utf8');
      const version = createHash('sha256')
        .update(source + files.join() + (html?.type === 'asset' ? String(html.source) : ''))
        .digest('hex')
        .slice(0, 12);
      if (html?.type !== 'asset') this.error('index.html fehlt im Build');
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: source.replace('__FILES__', JSON.stringify(files)).replace('__VERSION__', version),
      });
    },
  },
});

/** Die Abenteuer mit ihren Notizen, die Wörter für das Wortschloss und die Antworten des Runeterra-Quiz kennt nur der Server. Die Datei für ein Gerät enthält sonst alle Regeln und läge bei jedem auf dem Handy. */
const secrets = (): Plugin => ({
  name: 'secrets',
  enforce: 'pre',
  load(id) {
    const file = id.split('?')[0]!;
    if (file.endsWith('/misttales.ts')) return 'export const MIST_TALES = {};';
    if (file.endsWith('/runefacts.ts')) return 'export const RUNE_FACTS = [];';
    return file.endsWith('/lockwords.ts') ? 'export const ANSWERS = {}; export const ALLOWED = {};' : null;
  },
});

export default defineConfig({
  plugins: [secrets(), react(), theme(), shell(), offline()],
  server: { proxy: { '/api': server, '/socket.io': { target: server, ws: true } } },
});
