const test = require('node:test');
const assert = require('node:assert');
const P = require('../../wwwroot/enfermagem/js/pratica.js');
const CO = require('../../wwwroot/enfermagem/js/conteudo.js');
const CT = require('../../wwwroot/enfermagem/js/catalogo.js');

test('classifica formas farmacêuticas para uso por sonda', () => {
  const casos = [
    ['850 mg comprimido', 'sim'], ['500 mg comprimido lib. prolongada', 'nao'], ['500 mg comprimido revestido lib. retardada', 'nao'], ['40 mg comprimido revestido gastrorresistente', 'nao'],
    ['20 mg cápsula', 'sim'], ['20 mg cápsula GEL DURA', 'sim'], ['20 mg cápsula GEL MOLE', 'atencao'], ['10 mg comprimido sublingual', 'atencao'], ['25 mg comprimido revestido', 'atencao'],
    ['100 mg/mL solução oral — frasco', 'sim'], ['xarope — frasco 120 mL', 'sim'], ['comprimido efervescente', 'sim'], ['comprimido mastigável', 'sim'],
    ['50 mg/mL solução injetável — ampola', 'outra'], ['1 g pó liofilizado solução injetável IV', 'outra'], ['1 g creme —', 'outra'], ['(20 + 0,64+ 2,5) mg/g CR DERM', 'outra'],
    ['5 mg/mL colírio — frasco', 'outra'], ['3,2 mg ADES', 'outra'], ['suspensão injetável lib. prolongada IM — seringa', 'outra']
  ];
  casos.forEach(([t, n]) => assert.strictEqual(P.classificar(t).nivel, n, t));
});

test('análise de um medicamento: resumo e risco ocupacional', () => {
  const r = P.analisar(['500 mg comprimido', '500 mg comprimido lib. prolongada'], 'A10J1');
  assert.strictEqual(r.resumo, 'sim'); assert.strictEqual(r.itens[1].nivel, 'nao'); assert.strictEqual(r.risco, '');
  assert.strictEqual(P.analisar(['1 g comprimido lib. prolongada'], '').resumo, 'nao');
  assert.strictEqual(P.analisar(['50 mg/mL solução injetável'], '').resumo, 'outra');
  assert.ok(P.analisar(['2,5 mg comprimido'], 'L01B').risco.length > 10);
});

test('classificador cobre todo o catálogo da Anvisa sem erro e identifica liberação modificada', () => {
  let n = 0, nao = 0;
  CT.CAT.forEach(r => (r[10] || []).forEach(a => { const c = P.classificar(a); assert.ok(['sim', 'atencao', 'nao', 'outra'].includes(c.nivel)); n++; if (/lib\. (prolongada|retardada)/.test(a) && /comprimido|c[áa]psula|dr[áa]gea/i.test(a) && !/injet|INFUS|\bIV\b|\bIM\b|\bSC\b|seringa|frasco-ampola/.test(a)) { assert.strictEqual(c.nivel, 'nao', a); nao++; } }));
  assert.ok(n > 3000 && nao > 50);
});

test('vias, certos e POPs ligados', () => {
  assert.strictEqual(P.CERTOS.length, 9);
  const pops = new Set(CO.POPS.map(p => p.id));
  P.VIAS.forEach(v => { assert.strictEqual(v.length, 9); assert.ok(pops.has(v[8]), 'POP ' + v[8]); });
  assert.ok(CO.POPS.length >= 32);
  assert.strictEqual(pops.size, CO.POPS.length);
  const novos = ['preparo', 'ev', 'id', 'vo', 'med-sonda', 'inal', 'topicas', 'retal', 'transd', 'caneta', 'bomba', 'flush', 'cvc', 'gaso', 'urina', 'tqt', 'banho', 'decubito'];
  novos.forEach(id => { const p = CO.POPS.find(x => x.id === id); assert.ok(p && p.material.length && p.passos.length >= 4 && p.cuidados.length && p.fonte, id); });
  CO.POPS.forEach(p => assert.ok(p.passos.length && p.fonte, p.id));
  assert.strictEqual(P.CATETERES.length, 7);
});
