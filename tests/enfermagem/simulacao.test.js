const test = require('node:test');
const assert = require('node:assert');
const S = require('../../wwwroot/enfermagem/js/simulacao.js');
const PR = require('../../wwwroot/enfermagem/js/protocolos.js');
const U = require('../../wwwroot/enfermagem/js/uti.js');

const areas = S.AREAS.map(a => a[0]);

test('cada área tem quiz de 12+ questões bem formadas e com fonte', () => {
  assert.ok(areas.length >= 10);
  areas.forEach(a => {
    const q = S.QUIZ[a];
    assert.ok(q, 'quiz da área ' + a);
    assert.ok(q.fonte && q.fonte.length > 10, 'fonte ' + a);
    assert.ok(q.q.length >= 12, a);
    assert.strictEqual(new Set(q.q.map(x => x[0])).size, q.q.length, 'pergunta repetida em ' + a);
    q.q.forEach(([perg, ops, ok, expl]) => {
      assert.ok(perg && expl, a + ': ' + perg);
      assert.ok(ops.length >= 3 && ok >= 0 && ok < ops.length, a + ': ' + perg);
      assert.strictEqual(new Set(ops).size, ops.length, 'opções repetidas: ' + perg);
    });
  });
});

test('casos: área válida, etapas com exatamente uma opção correta, fonte e link existente', () => {
  assert.ok(S.CASOS.length >= 24);
  areas.forEach(a => assert.ok(S.CASOS.some(c => c.area === a), 'área sem caso: ' + a));
  const ids = new Set();
  S.CASOS.forEach(c => {
    assert.ok(!ids.has(c.id), 'id repetido ' + c.id); ids.add(c.id);
    assert.ok(areas.includes(c.area), c.id);
    assert.ok(c.fonte && c.pontos.length >= 2, c.id);
    assert.ok(c.etapas.length >= 3, c.id);
    c.etapas.forEach(e => {
      assert.strictEqual(e.opcoes.filter(o => o[1] === true).length, 1, c.id + ': ' + e.pergunta);
      e.opcoes.forEach(o => assert.ok(o[2], 'comentário em ' + c.id));
    });
    const m = /^#\/protocolo\/(.+)$/.exec(c.link);
    if (m) assert.ok(PR.PROTOCOLOS.some(p => p.id === m[1]), 'protocolo inexistente: ' + c.link);
    else assert.match(c.link, /^#\/(pcr|queimados|assistente-vm|antimicrobianos|infusao|protocolos|calc\/dose-peso)$/);
  });
});

test('contas dos casos e do quiz conferem', () => {
  // Holliday-Segar
  const hs = kg => kg <= 10 ? kg * 100 : kg <= 20 ? 1000 + (kg - 10) * 50 : 1500 + (kg - 20) * 20;
  assert.strictEqual(hs(12), 1100); assert.strictEqual(hs(15), 1250);
  // Parkland
  assert.strictEqual(4 * 70 * 30, 8400);
  // Noradrenalina 0,1 mcg/kg/min, 80 kg, 16 mcg/mL
  assert.strictEqual(0.1 * 80 * 60 / 16, 30);
  // Gotejamento
  assert.strictEqual(Math.round(500 / (8 * 3)), 21); assert.strictEqual(300 / 6, 50);
  // casos e questões novas
  assert.strictEqual(0.2 * 75 * 60 / 16, 56.25);
  assert.strictEqual(5 * 70 * 60 / 1000, 21);
  assert.strictEqual(50 * 18 / 3, 300); assert.strictEqual(300 / 250 * 5, 6);
  assert.strictEqual(750 / 1000 * 10, 7.5);
  assert.ok(Math.abs(25 / (0.5 - 0.05) - 55.6) < 0.1);
  assert.ok(Math.abs(120 / 90 - 1.33) < 0.01);
  assert.strictEqual(2 + 3 + 5, 10);
  assert.ok(Math.abs(1000 / 24 - 41.7) < 0.05);
  // Peso predito e VT do caso de SDRA
  const pp = U.pesoPredito(170, 'm');
  assert.ok(Math.abs(pp - 66) < 0.5); assert.ok(Math.abs(pp * 6 - 400) < 10);
});

test('embaralhar mantém os itens e nota classifica', () => {
  const r = S.embaralhar([1, 2, 3, 4, 5], () => 0.3);
  assert.deepStrictEqual(r.slice().sort(), [1, 2, 3, 4, 5]);
  assert.deepStrictEqual(S.nota(5, 6), { pct: 83, conceito: 'Bom' });
  assert.strictEqual(S.nota(0, 0).pct, 0);
  assert.strictEqual(S.conteudoDaArea('uti').casos.length, 3);
});
