const test = require('node:test');
const assert = require('node:assert');
const C = require('../../wwwroot/enfermagem/js/ciencia.js');
const PR = require('../../wwwroot/enfermagem/js/protocolos.js');
const D = require('../../wwwroot/enfermagem/js/data.js');
const fs = require('fs');
const appSrc = fs.readFileSync(require.resolve('../../wwwroot/enfermagem/js/app.js'), 'utf8');

const perto = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, a + ' ≈ ' + b);

test('temas completos, com área válida, fundamentos, intervenções com porquê e referências', () => {
  const grupos = C.GRUPOS.map(g => g[0]);
  assert.ok(C.TEMAS.length >= 20);
  const ids = new Set();
  C.TEMAS.forEach(t => {
    assert.ok(!ids.has(t.id), 'id repetido ' + t.id); ids.add(t.id);
    assert.ok(grupos.includes(t.area), t.id);
    assert.ok(t.conceito.length > 60, t.id);
    assert.ok(t.fundamentos.length >= 2 && t.avaliacao.length >= 2 && t.intervencoes.length >= 2 && t.valores.length >= 1, t.id);
    t.intervencoes.forEach(i => assert.ok(i[0] && i[1], 'porquê em ' + t.id));
    assert.ok(t.refs.length >= 1, 'referência em ' + t.id);
  });
});

test('links dos temas apontam para telas que existem', () => {
  const calcIds = (appSrc.match(/\{ id: '([a-z0-9-]+)', cat:/g) || []).map(s => s.match(/'([^']+)'/)[1]);
  C.TEMAS.forEach(t => t.links.forEach(([h]) => {
    let m;
    if ((m = /^#\/protocolo\/(.+)$/.exec(h))) assert.ok(PR.PROTOCOLOS.some(p => p.id === m[1]), h);
    else if ((m = /^#\/calc\/(.+)$/.exec(h))) assert.ok(calcIds.includes(m[1]), h);
    else if ((m = /^#\/escala\/(.+)$/.exec(h))) assert.ok(D.SCALES.some(s => s.id === m[1]), h);
    else if ((m = /^#\/ciencia\/tema\/(.+)$/.exec(h))) assert.ok(C.TEMAS.some(x => x.id === m[1]), h);
    else assert.match(h, /^#\/(infusao|pcr|assistente-vm|simuladores|gasometria|drogas|compatibilidade|antimicrobianos|protocolos|conteudo)$/);
  }));
});

test('fórmulas conferem com valores conhecidos', () => {
  perto(C.calcular('pam', { pas: 120, pad: 80 }), 93.3, 0.1);
  perto(C.calcular('ic', { fc: 120, pas: 90 }), 1.33, 0.01);
  perto(C.calcular('cao2', { hb: 15, sat: 98, pao2: 100 }), 20, 0.1);
  perto(C.calcular('do2', { dc: 5, cao2: 20 }), 1000, 0.1);
  perto(C.calcular('pf', { pao2: 90, fio2: 60 }), 150, 0.1);
  perto(C.calcular('aa', { fio2: 21, paco2: 40, pao2: 95 }), 4.7, 0.1);
  perto(C.calcular('rox', { spo2: 92, fio2: 60, fr: 30 }), 5.11, 0.01);
  perto(C.calcular('cest', { vt: 400, plato: 28, peep: 10 }), 22.2, 0.1);
  assert.strictEqual(C.calcular('dp', { plato: 28, peep: 10 }), 18);
  perto(C.calcular('raw', { pico: 35, plato: 25, fluxo: 60 }), 10, 0.01);
  assert.strictEqual(C.calcular('irrs', { fr: 30, vt: 300 }), 100);
  assert.strictEqual(C.calcular('ag', { na: 140, cl: 104, hco3: 24, alb: 4 }), 12);
  assert.strictEqual(C.calcular('ag', { na: 140, cl: 104, hco3: 24, alb: 2 }), 17);
  assert.strictEqual(C.calcular('winter', { hco3: 12 }), 26);
  perto(C.calcular('osm', { na: 140, gli: 90, ureia: 30 }), 290, 0.1);
  perto(C.calcular('nacor', { na: 130, gli: 600 }), 138, 0.01);
  perto(C.calcular('cacor', { ca: 8, alb: 2 }), 9.6, 0.01);
  perto(C.calcular('cg', { idade: 60, peso: 72, cr: 1, mulher: 0 }), 80, 0.01);
  perto(C.calcular('cg', { idade: 60, peso: 72, cr: 1, mulher: 1 }), 68, 0.01);
  perto(C.calcular('du', { vol: 210, peso: 70, h: 6 }), 0.5, 0.001);
  assert.strictEqual(C.calcular('ppc', { pam: 85, pic: 20 }), 65);
  assert.strictEqual(C.calcular('infusao', { dose: 0.1, peso: 80, conc: 16 }), 30);
  perto(C.calcular('gotas', { vol: 500, h: 8 }), 20.8, 0.1);
  assert.strictEqual(C.calcular('parkland', { peso: 70, scq: 30 }), 8400);
  assert.strictEqual(C.calcular('holliday', { peso: 15 }), 1250);
  assert.strictEqual(C.calcular('holliday', { peso: 25 }), 1600);
  perto(C.calcular('imc', { peso: 70, alt: 175 }), 22.9, 0.1);
  perto(C.calcular('sc', { alt: 170, peso: 70 }), 1.82, 0.01);
  perto(C.calcular('pp', { alt: 170, mulher: 0 }), 66.0, 0.1);
  perto(C.calcular('pp', { alt: 160, mulher: 1 }), 52.4, 0.1);
  perto(C.calcular('nnt', { rc: 20, ri: 15 }), 20, 0.001);
});

test('fórmula sem todos os campos não calcula; glossário em ordem e sem repetição', () => {
  assert.ok(Number.isNaN(C.calcular('pam', { pas: 120 })));
  assert.ok(Number.isNaN(C.calcular('inexistente', {})));
  const s = C.GLOSSARIO.map(g => g[0]);
  assert.ok(s.length >= 60);
  assert.strictEqual(new Set(s).size, s.length);
  C.FORMULAS.forEach(f => assert.ok(C.GRUPOS.some(g => g[0] === f.grupo) && f.ref && f.explica, f.id));
});
