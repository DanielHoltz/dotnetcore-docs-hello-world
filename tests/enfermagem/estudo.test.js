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
  E.BARALHOS.slice(0, 4).forEach(([d]) => {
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

const D = require('../../wwwroot/enfermagem/js/data.js');
const PR = require('../../wwwroot/enfermagem/js/protocolos.js');
test('baralhos de consulta: medicamentos, escalas e protocolos', () => {
  const X = { drogas: D.DRUGS, escalas: D.SCALES, protocolos: PR.PROTOCOLOS };
  [['drogas', D.DRUGS.length], ['escalas', D.SCALES.length], ['protocolos', PR.PROTOCOLOS.length]].forEach(([d, n]) => {
    const cs = E.cartas(d, C, S, X);
    assert.strictEqual(cs.length, n, d);
    assert.strictEqual(new Set(cs.map(c => c.id)).size, n);
    cs.forEach(c => assert.ok(c.frente && c.verso, d + ' ' + c.id));
  });
  assert.strictEqual(E.BARALHOS.length, 7);
});

test('modo prova: monta sem repetir e corrige por área', () => {
  let k = 0; const rnd = () => ((k = (k * 9301 + 49297) % 233280) / 233280);
  const it = E.montarProva(S, 20, null, rnd);
  assert.strictEqual(it.length, 20);
  assert.strictEqual(new Set(it.map(x => x.q[0])).size, 20);
  const so = E.montarProva(S, 50, ['uti'], rnd);
  assert.strictEqual(so.length, S.QUIZ.uti.q.length); assert.ok(so.every(x => x.area === 'uti'));
  const resp = it.map((x, i) => i < 15 ? x.q[2] : (x.q[2] + 1) % x.q[1].length);
  const r = E.corrigirProva(it, resp);
  assert.strictEqual(r.acertos, 15); assert.strictEqual(r.pct, 75);
  assert.strictEqual(Object.values(r.porArea).reduce((s, a) => s + a.t, 0), 20);
});

test('calendário de estudo: semanas completas terminando no sábado da semana atual', () => {
  const cal = E.calendario(['2026-12-01', '2026-11-30'], '2026-12-01', 12);
  assert.strictEqual(cal.length, 12); cal.forEach(s => assert.strictEqual(s.length, 7));
  const tudo = cal.flat();
  assert.strictEqual(tudo[tudo.length - 1].data, '2026-12-05');
  assert.strictEqual(tudo.filter(d => d.ativo).length, 2);
  assert.ok(tudo.find(d => d.data === '2026-12-02').futuro);
});

test('backup do estudo: limpa dados inválidos e mescla sem perder progresso', () => {
  const sujo = { notas: { choque: { t: 'a', d: '2026-11-01' }, x: 5 }, flash: { 'siglas:AESP': { cx: 9, prox: '2026-12-01' }, ok: { cx: 2, prox: '2026-12-02', visto: '2026-12-01' } }, estudoDias: ['2026-12-01', 'lixo'], simProg: { quiz: { uti: { best: 50, ult: 'x<script>' } }, casos: {} }, outro: 'ignorar' };
  const l = E.limparEstudo(sujo);
  assert.deepStrictEqual(Object.keys(l.notas), ['choque']);
  assert.deepStrictEqual(Object.keys(l.flash), ['ok']);
  assert.deepStrictEqual(l.estudoDias, ['2026-12-01']);
  assert.ok(!('outro' in l));
  const local = { notas: { choque: { t: 'nova', d: '2026-12-01' } }, temasLidos: ['vm'], estudoDias: ['2026-11-30'], simProg: { quiz: { uti: { best: 80 } }, casos: {} }, flash: { ok: { cx: 4, prox: '2026-12-08', visto: '2026-11-20' } } };
  const m = E.mesclarEstudo(local, { notas: { choque: { t: 'velha', d: '2026-10-01' }, sepse: { t: 's', d: '2026-10-01' } }, temasLidos: ['choque'], estudoDias: ['2026-12-01'], simProg: { quiz: { uti: { best: 60 }, farmaco: { best: 100 } }, casos: {} }, flash: { ok: { cx: 2, prox: '2026-12-02', visto: '2026-12-01' } } });
  assert.strictEqual(m.notas.choque.t, 'nova'); assert.ok(m.notas.sepse);
  assert.deepStrictEqual(m.temasLidos.sort(), ['choque', 'vm']);
  assert.deepStrictEqual(m.estudoDias, ['2026-11-30', '2026-12-01']);
  assert.strictEqual(m.simProg.quiz.uti.best, 80); assert.strictEqual(m.simProg.quiz.farmaco.best, 100);
  assert.strictEqual(m.flash.ok.cx, 2);
});
