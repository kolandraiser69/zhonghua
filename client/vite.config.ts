import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { GLYPHS } from './src/brand/glyphs.ts';

const server = 'http://localhost:3000';

/** Die Marke steht schon im HTML, damit sie vor dem Skript erscheint. Gleiche Lage wie im Startscreen. */
const shell = (): Plugin => ({
  name: 'shell',
  transformIndexHtml(html) {
    const tile = (x: number, glyph: string, color: string) =>
      `<g transform="translate(${x} 0)"><rect y="12" width="100" height="128" rx="10" fill="#9AA2AA"/><rect width="100" height="128" rx="10" fill="#EDEAE3"/><path transform="translate(11 21) scale(.078 .086)" fill="${color}" d="${glyph}"/></g>`;
    const brand = `<svg viewBox="0 0 212 140" width="212" role="img" aria-label="中华">${tile(0, GLYPHS.zhong, '#B93A32')}${tile(112, GLYPHS.hua, '#15171A')}</svg>`;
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
      const files = ['/', ...Object.keys(bundle).filter((f) => f.startsWith('assets/')).map((f) => `/${f}`)];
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

export default defineConfig({
  plugins: [react(), shell(), offline()],
  server: { proxy: { '/api': server, '/socket.io': { target: server, ws: true } } },
});
