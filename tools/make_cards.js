// Genera data/cards.json: 30 schede casuali (riproducibili) valide.
// Uso: node tools/make_cards.js [quante=30]
const fs = require('fs');
const path = require('path');
const T = require('../js/tombola.js');

const N = parseInt(process.argv[2] || '30', 10);
let cards;
// prova prefissi diversi finche' le N schede coprono tutti i 90 numeri
for (let attempt = 0; ; attempt++) {
  cards = [];
  const seen = new Set();
  let i = 0;
  const prefix = attempt ? 'trece30' + attempt + '-' : 'trece30-';
  while (cards.length < N) {
    const seed = prefix + String(++i).padStart(3, '0');
    const c = T.generateCard(seed);
    if (!T.validateCard(c)) throw new Error('scheda non valida: ' + seed);
    const key = JSON.stringify(c.grid);
    if (seen.has(key)) continue;
    seen.add(key);
    cards.push({ id: cards.length + 1, seed: c.seed, grid: c.grid });
  }
  const cov = new Set();
  cards.forEach(c => T.cardNumbers(c).forEach(n => cov.add(n)));
  if (cov.size === 90 || N < 30) break;
}
const out = path.join(__dirname, '..', 'data', 'cards.json');
fs.writeFileSync(out, JSON.stringify(cards));
// statistiche rapide
const cover = new Array(91).fill(0);
cards.forEach(c => T.cardNumbers(c).forEach(n => cover[n]++));
console.log('schede:', cards.length, '| numeri mai usati:', cover.slice(1).filter(x => !x).length,
  '| min/max presenze:', Math.min(...cover.slice(1)), Math.max(...cover.slice(1)));
