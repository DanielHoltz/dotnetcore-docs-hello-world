const test = require('node:test');
const assert = require('node:assert');
const C = require('../../wwwroot/enfermagem/js/conversores.js');
const J = require('../../wwwroot/enfermagem/js/jornada.js');
const X = require('../../wwwroot/enfermagem/js/cid.js');
const dados = require('../../wwwroot/enfermagem/data/cid10.json');
const v = (r, id) => r.find(x => x.id === id).v;

test('conversores: eletrólitos, temperatura, gotas, concentração e exames', () => {
  assert.ok(Math.abs(v(C.converter('eletrolito', 1, 'g', 'kcl'), 'mEq') - 13.41) < 0.01);
  assert.ok(Math.abs(v(C.converter('eletrolito', 1, 'g', 'nacl'), 'mEq') - 17.11) < 0.01);
  assert.ok(Math.abs(v(C.converter('eletrolito', 1, 'g', 'mgso4'), 'mEq') - 8.11) < 0.01);
  assert.ok(Math.abs(v(C.converter('temperatura', 98.6, 'F'), 'C') - 37) < 1e-9);
  assert.strictEqual(v(C.converter('gotas', 60, 'mlh'), 'gtt'), 20);
  assert.strictEqual(v(C.converter('solucao', 1000, 'razao'), 'mgmL'), 1);
  assert.strictEqual(v(C.converter('solucao', 1, 'pct'), 'mgmL'), 10);
  assert.ok(Math.abs(v(C.converter('glicose', 90, 'mgdL'), 'mmolL') - 5) < 0.01);
  assert.ok(Math.abs(v(C.converter('creatinina', 1, 'mgdL'), 'umolL') - 88.42) < 0.01);
  assert.strictEqual(C.converter('massa', 'x', 'mg'), null);
  assert.strictEqual(C.converter('massa', -1, 'mg'), null);
});

test('escala de plantões: gerar, resumo, próximo e .ics', () => {
  const l = J.gerar('2026-12-01', '2026-12-31', '24x72', 'I');
  assert.deepStrictEqual(l.map(x => x.d.slice(8)), ['01', '05', '09', '13', '17', '21', '25', '29']);
  assert.deepStrictEqual(J.resumoMes(l, 2026, 12), { n: 8, horas: 192, noturnos: 0, por: { I: 8 } });
  const n = J.gerar('2026-12-30', '2027-01-03', '12x36', 'N');
  assert.deepStrictEqual(n.map(x => x.d), ['2026-12-30', '2027-01-01', '2027-01-03']);
  const px = J.proximo(n, new Date(2026, 11, 31, 3));
  assert.ok(px.emAndamento && px.item.d === '2026-12-30');
  assert.deepStrictEqual(J.mesclar([{ d: '2026-12-02', t: 'D' }], [{ d: '2026-12-02', t: 'N' }, { d: '2026-12-01', t: 'D' }]), [{ d: '2026-12-01', t: 'D' }, { d: '2026-12-02', t: 'N' }]);
  const ics = J.ics([{ d: '2026-12-30', t: 'N', local: 'UTI, 2' }], '20261201T000000');
  assert.match(ics, /DTSTART:20261230T190000\r\nDTEND:20261231T070000/);
  assert.match(ics, /SUMMARY:Plantão noturno — UTI\\, 2/);
});

test('CID-10: tabela do DATASUS e busca', () => {
  assert.strictEqual(dados.cap.length, 22);
  assert.ok(dados.cod.length > 14000);
  const ix = X.indice(dados);
  assert.deepStrictEqual(X.buscar(ix, 'J18.9')[0], ['J18.9', 'Pneumonia não especificada']);
  assert.strictEqual(X.buscar(ix, 'i10')[0][0], 'I10');
  assert.ok(X.buscar(ix, 'hipertensao essencial').some(c => c[0] === 'I10'));
  assert.strictEqual(X.onde(dados, 'J18.9').cap[0], 'X');
  assert.deepStrictEqual(X.buscar(ix, ''), []);
});
