const test = require('node:test');
const assert = require('node:assert');
const E = require('../../wwwroot/enfermagem/js/estudo.js');
const C = require('../../wwwroot/enfermagem/js/ciencia.js');
const S = require('../../wwwroot/enfermagem/js/simulacao.js');

test('todas as etapas das trilhas existem no conteúdo', () => {
  assert.ok(E.TRILHAS.length >= 7);
  E.TRILHAS.forEach(t => {
    assert.ok(t.passos.length >= 8, t.id);
    t.passos.forEach(([tipo, id]) => {
      if (tipo === 'tema') assert.ok(C.TEMAS.some(x => x.id === id), t.id + ' tema ' + id);
      else if (tipo === 'formula') assert.ok(C.FORMULAS.some(x => x.id === id), t.id + ' fórmula ' + id);
      else if (tipo === 'caso') assert.ok(S.CASOS.some(x => x.id === id), t.id + ' caso ' + id);
      else if (tipo === 'quiz') assert.ok(S.QUIZ[id], t.id + ' quiz ' + id);
      else assert.fail('tipo ' + tipo);
    });
  });
});

test('progresso da trilha', () => {
  const t = E.TRILHAS.find(x => x.id === 'critico');
  let p = E.progressoTrilha(t, {});
  assert.deepStrictEqual([p.feitos, p.pct, p.proximo], [0, 0, ['tema', 'choque']]);
  p = E.progressoTrilha(t, { temasLidos: ['choque', 'hemodinamica'], casos: { sepse: { best: 100 } }, quiz: { uti: {} }, formulasUsadas: ['infusao'] });
  assert.strictEqual(p.feitos, 5); assert.deepStrictEqual(p.proximo, ['tema', 'receptores']);
});

test('baralhos de flashcards gerados do conteúdo, sem ids repetidos', () => {
  E.BARALHOS.forEach(([d]) => {
    const cs = E.cartas(d, C, S);
    assert.ok(cs.length >= 40, d + ' ' + cs.length);
    assert.strictEqual(new Set(cs.map(c => c.id)).size, cs.length, 'ids repetidos em ' + d);
    cs.forEach(c => assert.ok(c.frente && c.verso, d));
  });
});

test('revisão espaçada (Leitner)', () => {
  const h = '2026-12-01';
  let e = E.responder(undefined, true, h);
  assert.deepStrictEqual(e, { cx: 2, prox: '2026-12-02', visto: h });
  e = E.responder(e, true, '2026-12-02'); assert.strictEqual(e.cx, 3); assert.strictEqual(e.prox, '2026-12-05');
  e = E.responder(e, false, '2026-12-05'); assert.strictEqual(e.cx, 1); assert.strictEqual(e.prox, '2026-12-05');
  let x = { cx: 5 }; x = E.responder(x, true, h); assert.strictEqual(x.cx, 5); assert.strictEqual(x.prox, '2026-12-22');
  x = E.responder({ cx: 3 }, true, h); assert.strictEqual(x.prox, '2026-12-08');
  const lista = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const est = { a: { cx: 3, prox: '2026-12-10' }, b: { cx: 1, prox: '2026-11-30' } };
  assert.deepStrictEqual(E.sessao(lista, est, h, 10).map(c => c.id), ['b', 'c']);
  assert.deepStrictEqual(E.resumoBaralho(lista, est, h), { total: 3, novas: 1, devidas: 1, dominadas: 0 });
});

test('sequência de dias de estudo', () => {
  assert.strictEqual(E.sequencia([], '2026-12-01'), 0);
  assert.strictEqual(E.sequencia(['2026-11-29', '2026-11-30', '2026-12-01'], '2026-12-01'), 3);
  assert.strictEqual(E.sequencia(['2026-11-29', '2026-11-30'], '2026-12-01'), 2); // hoje ainda não estudou: sequência mantida
  assert.strictEqual(E.sequencia(['2026-11-28', '2026-11-30'], '2026-12-02'), 0);
  assert.deepStrictEqual(E.registrarDia(['2026-12-01'], '2026-12-01'), ['2026-12-01']);
  assert.strictEqual(E.addDias('2026-12-31', 1), '2027-01-01');
});
