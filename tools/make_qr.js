// Genera qr/qr-tombola-trece.svg e .png (matrice QR -> PNG via Python/PIL).
// Uso: node tools/make_qr.js [URL]
const fs = require('fs'), path = require('path');
const qrcode = require('../js/qrcode.js');
const url = process.argv[2] || 'https://lucaserafini4l-bit.github.io/Tombola-Brick/index.html?room=TRECE30';
const qr = qrcode(0, 'Q'); qr.addData(url); qr.make();
const n = qr.getModuleCount(), cell = 20, margin = 4, size = (n + margin * 2) * cell;
let rects = '';
for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) rects += `<rect x="${(c + margin) * cell}" y="${(r + margin) * cell}" width="${cell}" height="${cell}"/>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${rects}</g></svg>`;
const out = path.join(__dirname, '..', 'qr'); fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'qr-tombola-trece.svg'), svg);
fs.writeFileSync(path.join(out, 'matrix.json'), JSON.stringify({ url, n, rows: Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c) ? 1 : 0).join('')) }));
console.log('QR', n + 'x' + n, url);
