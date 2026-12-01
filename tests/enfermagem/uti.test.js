const test = require('node:test');
const assert = require('node:assert');
const U = require('../../wwwroot/enfermagem/js/uti.js');
const PR = require('../../wwwroot/enfermagem/js/protocolos.js');

test('ventilação: mecânica no VCV (platô, pico, ΔP, complacência)', () => {
  const r = U.ventilar({ modo: 'vcv', vt: 500, fr: 15, ti: 1, peep: 5, C: 50, R: 10, pausa: 0 });
  assert.strictEqual(r.pplat, 15); assert.strictEqual(r.dp, 10); assert.strictEqual(r.cst, 50);
  assert.ok(Math.abs(r.ppico - 20) < 1e-9);             // 0,5 L/s × 10 + 15
  assert.ok(Math.abs(r.ve - 7.5) < 1e-9); assert.ok(Math.abs(r.ie - 3) < 1e-9);
});
test('ventilação: PCV entrega VT pela complacência e constante de tempo', () => {
  const r = U.ventilar({ modo: 'pcv', pinsp: 10, fr: 15, ti: 1, peep: 5, C: 50, R: 10 });
  assert.ok(Math.abs(r.vt - 500 * (1 - Math.exp(-2))) < 1e-6);   // τ = 0,5 s
  assert.strictEqual(r.ppico, 15);
});
test('ventilação: alarmes de ventilação protetora e auto-PEEP', () => {
  const r = U.ventilar({ modo: 'vcv', vt: 600, fr: 30, ti: 1, peep: 10, C: 25, R: 25, pausa: 0.2 });
  const a = U.alarmesVent(r, 60).map(x => x[1]).join(' ');
  assert.match(a, /mL\/kg/); assert.match(a, /platô/); assert.match(a, /Driving/); assert.match(a, /auto-PEEP/);
  assert.strictEqual(U.alarmesVent(U.ventilar({ modo: 'vcv', vt: 400, fr: 14, ti: 1, peep: 5, C: 50, R: 10 }), 66).length, 0);
});
test('ventilação: amostras contínuas no ciclo e cálculos auxiliares', () => {
  const p = { modo: 'vcv', vt: 500, fr: 15, ti: 1, peep: 5, C: 50, R: 10, pausa: 0 }, r = U.ventilar(p);
  assert.ok(Math.abs(U.amostra(p, r, 0.999).vol - 500) < 1);
  assert.ok(U.amostra(p, r, 1.5).fluxo < 0);
  assert.strictEqual(Math.round(U.pesoPredito(170, 'm') * 10) / 10, 66);
  assert.strictEqual(U.frParaPaCO2(16, 60, 40), 24); assert.strictEqual(U.irrs(30, 300), 100);
});
test('gasometria: todos os casos de treino classificados corretamente', () => {
  U.CASOS_GASO.forEach(c => assert.strictEqual(U.gasometria(c).primario, c.resp, JSON.stringify(c)));
  const r = U.gasometria({ ph: 7.21, paco2: 24, hco3: 9.5, na: 138, cl: 102, pao2: 80, fio2: 40 });
  assert.ok(r.ag > 12 && r.pf === 200);
});
test('queimados: regra dos nove adulto e pediátrica', () => {
  assert.strictEqual(U.scq({ 'tronco-a': 1, msd: 1 }, false), 27);
  assert.strictEqual(U.scq({ cabeca: 1, mid: 0.5 }, true), 25);
  assert.strictEqual(U.REGIOES_QUEIM.reduce((a, r) => a + r[2], 0), 100);
  assert.strictEqual(U.REGIOES_QUEIM.reduce((a, r) => a + r[3], 0), 100);
});
test('códigos de emergência: metas e protocolos válidos', () => {
  const ids = new Set(PR.PROTOCOLOS.map(p => p.id));
  Object.values(U.CODIGOS).forEach(c => { assert.ok(ids.has(c.prot), c.nome); assert.ok(c.passos.length >= 4); });
  assert.strictEqual(U.statusMeta(30, 60, null), 'pend'); assert.strictEqual(U.statusMeta(50, 60, null), 'alerta');
  assert.strictEqual(U.statusMeta(70, 60, null), 'atraso'); assert.strictEqual(U.statusMeta(70, 60, 55), 'ok'); assert.strictEqual(U.statusMeta(70, 60, 65), 'atraso');
});
test('treino de cálculos: respostas coerentes', () => {
  let s = 1; const rng = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 50; i++) { const q = U.questaoCalculo(rng); assert.ok(q.resp > 0 && isFinite(q.resp) && q.enun, q.tipo); }
  assert.ok(U.confereResposta(27.78, 28)); assert.ok(!U.confereResposta(27.78, 30));
});
