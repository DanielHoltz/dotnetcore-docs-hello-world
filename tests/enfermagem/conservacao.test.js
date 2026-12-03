const test = require('node:test');
const assert = require('node:assert');
const C = require('../../wwwroot/enfermagem/js/conservacao.js');
const D = require('../../wwwroot/enfermagem/js/data.js');

test('extrai luz, refrigeração, uso imediato e prazos do texto de estabilidade', () => {
  const ids = c => C.analisar(c).chips.map(x => x[0]);
  assert.deepStrictEqual(ids('12 h em temperatura ambiente após diluição. Não refrigerar (precipita).'), ['nao-geladeira', 'precip']);
  assert.deepStrictEqual(ids('Reconstituído: usar em até 4 h (refrigerado, protegido da luz).'), ['luz', 'geladeira']);
  assert.deepStrictEqual(ids('Usar imediatamente.'), ['imediato']);
  assert.deepStrictEqual(ids('FOTOSSENSÍVEL.'), ['luz']);
  assert.deepStrictEqual(C.analisar('12 h em temperatura ambiente; 96 h refrigerado.').prazos, ['12 h', '96 h']);
  assert.deepStrictEqual(ids(''), []);
});

test('todas as fichas com menção à luz no texto ficam marcadas como fotossensíveis', () => {
  const marcadas = D.DRUGS.filter(d => C.analisar(d.estabilidade).luz).map(d => d.id);
  const noTexto = D.DRUGS.filter(d => /luz|fotossens/i.test(d.estabilidade || '')).map(d => d.id);
  assert.deepStrictEqual(marcadas.sort(), noTexto.sort());
  assert.ok(marcadas.length >= 15);
});

test('status de conferência Anvisa é pendente enquanto ninguém registrar a conferência', () => {
  assert.deepStrictEqual(C.status('cefazolina'), { ok: false, txt: 'Conferência com a bula da Anvisa: pendente' });
  Object.keys(C.CONFERIDO_ANVISA).forEach(k => assert.match(C.CONFERIDO_ANVISA[k].data, /^\d{4}-\d{2}-\d{2}$/));
});
