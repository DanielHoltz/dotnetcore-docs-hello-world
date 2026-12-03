const test = require('node:test');
const assert = require('node:assert');
const E = require('../../wwwroot/enfermagem/js/emergencia.js');
const P = require('../../wwwroot/enfermagem/js/protocolos.js');
const PR = require('../../wwwroot/enfermagem/js/pratica.js');
const D = require('../../wwwroot/enfermagem/js/data.js');

test('SRI: toda droga tem indicações, cautelas, início e duração', () => {
  E.SRI.forEach(d => { const i = E.SRI_INFO[d.id]; assert.ok(i && i.ind.length && i.evitar.length && i.inicio && i.duracao, d.id); });
});

test('SRI: cenários só sugerem drogas existentes e nunca succinilcolina na hipercalemia', () => {
  const ids = new Set(E.SRI.map(d => d.id));
  E.SRI_CENARIOS.forEach(c => {
    Object.values(c.sel).filter(Boolean).forEach(id => assert.ok(ids.has(id), c.id + ' ' + id));
    assert.ok(c.notas.length, c.id);
  });
  assert.notStrictEqual(E.SRI_CENARIOS.find(c => c.id === 'hiperk').sel.bnm, 'succinilcolina');
  assert.strictEqual(E.SRI_CENARIOS.find(c => c.id === 'choque').sel.pre, '');      // sem fentanil no choque
  assert.notStrictEqual(E.SRI_CENARIOS.find(c => c.id === 'cardio').sel.ind, 'cetamina');
  assert.strictEqual(E.IOT_PLANO.length, 4);
});

test('infusões: todas as 15 drogas têm indicações, cautelas e cuidados', () => {
  D.INFUSIONS.forEach(i => { const x = PR.INFUSAO_IND[i.id]; assert.ok(x && x.ind.length && x.evitar.length && x.enf.length, i.id); });
});

test('protocolos: todos têm critério de reconhecimento ou “Quando acionar” (sem duplicar)', () => {
  P.PROTOCOLOS.forEach(p => {
    assert.ok(p.secoes.some(s => /Reconhecer|Classificar|Sinais|Indica|Quando acionar/i.test(s.t)), p.id);
    assert.ok(p.secoes.filter(s => s.t === 'Quando acionar').length <= 1, p.id);
  });
});
