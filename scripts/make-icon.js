'use strict';
// Prototipteki ABN logosundan uygulama ikonu üretir: SVG → 256px PNG → çok boyutlu .ico
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const LOGO = 'M174 263 L260 263 L334 334 L500 183 L666 334 L740 263 L826 263 L826 690 L760 627 L760 565 L500 818 L240 565 L240 627 L174 690 Z M236 328 L286 377 L236 427 Z M764 328 L714 377 L764 427 Z M475 301 L475 470 L385 383 Z M525 301 L615 383 L525 470 Z M336 427 L476 564 L476 705 L260 497 Z M664 427 L740 497 L524 705 L524 564 Z';

// .slogo: koyu mavi daire, beyaz kenar, ortada beyaz logo
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <circle cx="128" cy="128" r="120" fill="#0C2840" stroke="#ffffff" stroke-width="9"/>
  <svg x="58" y="58" width="140" height="140" viewBox="160 170 680 662">
    <path fill="#ffffff" fill-rule="evenodd" d="${LOGO}"/>
  </svg>
</svg>`;

(async () => {
  const out = path.join(__dirname, '..', 'build');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'icon.svg'), svg);
  const png256 = await sharp(Buffer.from(svg)).resize(256, 256).png().toBuffer();
  fs.writeFileSync(path.join(out, 'icon.png'), png256);
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const pngs = await Promise.all(sizes.map(s => sharp(Buffer.from(svg), { density: 72 * s / 256 * 4 }).resize(s, s).png().toBuffer()));
  const { default: pngToIco } = await import('png-to-ico');
  fs.writeFileSync(path.join(out, 'icon.ico'), await pngToIco(pngs));
  console.log('build/icon.png ve build/icon.ico üretildi');
})().catch(e => { console.error(e); process.exit(1); });
