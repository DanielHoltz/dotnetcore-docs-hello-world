// Cardioversão elétrica: energia por ritmo e registro
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const CV = require(path.join(__dirname, '../../wwwroot/enfermagem/js/cardioversao.js'));

test('energia inicial no adulto por ritmo', () => {
  assert.strictEqual(CV.energia('tsv').txt, '50–100 J');
  assert.strictEqual(CV.energia('fa').txt, '120–200 J');
  assert.strictEqual(CV.energia('tv').txt, '100 J');
  const poli = CV.energia('tvpoli');
  assert.strictEqual(poli.sinc, false);
  assert.match(poli.obs, /NÃO sincronizar/);
  assert.strictEqual(CV.energia('xyz'), null);
});

test('pediatria: 0,5–1 J/kg e depois 2 J/kg, sem passar da dose adulta', () => {
  const e = CV.energia('tsv', true, 20);
  assert.deepStrictEqual(e.j, [10, 20]);
  assert.strictEqual(e.txt, '10–20 J');
  assert.match(e.obs, /2 J\/kg \(40 J\)/);
  assert.match(CV.energia('tsv', true, 0).txt, /0,5–1 J\/kg/);
  assert.match(CV.energia('tsv', true, 150).obs, /\(200 J\)/);
});

test('checklist com ids únicos e registro com horários', () => {
  const ids = CV.itens();
  assert.strictEqual(new Set(ids).size, ids.length);
  assert.ok(ids.includes('sinc') && ids.includes('resinc'));
  const st = { ritmo: 'fa', inicio: '2026-12-03T10:00:00Z', marcados: { sinc: '2026-12-03T10:02:00Z' }, choques: [{ h: '2026-12-03T10:05:00Z', j: '200' }] };
  const t = CV.registro(st, () => 'HH:MM');
  assert.match(t, /^CARDIOVERSÃO ELÉTRICA — início HH:MM\nRitmo: Fibrilação atrial · sincronizada, 120–200 J/);
  assert.match(t, /Antes do choque:\n• HH:MM — Modo SINCRONIZADO/);
  assert.match(t, /Choque 1: HH:MM · 200 J$/);
});
