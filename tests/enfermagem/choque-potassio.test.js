const test = require('node:test');
const assert = require('node:assert');
const C = require('../../wwwroot/enfermagem/js/calc.js');
const CQ = require('../../wwwroot/enfermagem/js/choque.js');
const R = require('../../wwwroot/enfermagem/js/resumo.js');
const D = require('../../wwwroot/enfermagem/js/data.js');
const PR = require('../../wwwroot/enfermagem/js/protocolos.js');
const perto = (a, b, t = 1e-6) => assert.ok(Math.abs(a - b) < t, a + ' ≠ ' + b);

test('reposição de KCl: mL, volume final, concentração e velocidade', () => {
  const r = C.reposicaoK(10, 2.56, 100, 1);
  perto(r.mlKcl, 3.90625); perto(r.volFinal, 103.90625);
  assert.ok(r.mEq100 <= 10, 'periférico: 10 mEq em 100 mL fica dentro do limite');
  perto(r.mEqH, 10); perto(r.mlH, 103.90625);
  const c = C.reposicaoK(40, 2.56, 100, 2);
  assert.ok(c.mEq100 > 10 && c.mEqH === 20);
  assert.strictEqual(C.reposicaoK(0, 2.56, 100, 1), null);
  assert.strictEqual(C.reposicaoK(10, 2.56, 100, 0), null);
});

test('KCl 19,1%: ficha e tabela de eletrólitos usam 2,56 mEq/mL', () => {
  const k = D.DRUGS.find(d => d.id === 'cloreto-potassio');
  perto(k.conc.qtd / k.conc.vol, 2.56);
  perto(D.ELECTROLYTES.find(e => e.id === 'kcl191').meqMl, 2.56);
  perto(191 / 74.55, 2.56, 0.01); // 191 mg/mL ÷ massa molar do KCl
});

test('checklist do choque: ids únicos, links válidos e contas', () => {
  const ids = CQ.itens();
  assert.strictEqual(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 20);
  const prot = new Set(PR.PROTOCOLOS.map(p => p.id));
  CQ.TIPOS.forEach(t => t.links.forEach(l => { const m = l[0].match(/^#\/protocolo\/(.+)$/); if (m) assert.ok(prot.has(m[1]), l[0]); }));
  assert.strictEqual(CQ.volumeSepse(70), 2100);
  assert.strictEqual(CQ.volumeSepse(0), null);
  perto(CQ.indiceChoque(120, 80), 1.5);
  assert.ok(CQ.FONTES.some(f => /Surviving Sepsis Campaign/.test(f)));
});

test('registro do choque com horários dos itens marcados', () => {
  const t = CQ.registro({ inicio: 'A', tipo: 'septico', marcados: { hipotensao: 'B', vasopressor: 'C' } }, x => '[' + x + ']');
  assert.match(t, /Início: \[A\]/);
  assert.match(t, /Tipo provável: Distributivo — séptico/);
  assert.match(t, /• \[B\] — Hipotensão/);
  assert.match(t, /Tratamento inicial[^\n]*:\n• \[C\] — PAM < 65/);
  assert.doesNotMatch(t, /Metas e reavaliação/);
});

test('texto pronto das calculadoras e do preparo para o paciente', () => {
  const quando = new Date(2026, 11, 3, 9, 0);
  const base = { titulo: 'Gotejamento', entradas: [['Volume', '500 mL']], resultados: [['Gotas por minuto', '21 gts/min']], avisos: ['Cuidado X'], notas: ['gts/min = V ÷ (T × 3)'], tipo: 'med' };
  assert.match(R.calculo(base, 'enfermagem', quando), /^Resumo do preparo e da administração — Gotejamento\nDados:\n• Volume: 500 mL\nResultado:\n• Gotas por minuto: 21 gts\/min\nAtenção: Cuidado X\nDupla checagem/);
  assert.match(R.calculo(base, 'medicina', quando), /^Apoio à prescrição — Gotejamento[\s\S]*Medicamento, via e intervalo/);
  assert.match(R.calculo(base, 'estudante', quando), /Como calcular: gts\/min/);
  const reg = R.calculo(Object.assign({}, base, { tipo: 'registro', titulo: 'IMC' }), 'farmacia', quando);
  assert.match(reg, /^Registro do cálculo — IMC/);
  assert.doesNotMatch(reg, /Validado por|Atenção/);

  const adm = { nome: 'Ceftriaxona', dose: '1 g', apresentacao: '1 g / 10 mL', passos: ['Aspirar 10 mL', 'Diluir em 100 mL de SF 0,9%'], avisos: [], via: 'EV',
    diluicao: 'em 100 mL de SF 0,9%', tempo: '30 min', intervalo: '12/12 h', conta: { dose: '1 g', concentracao: '0,1 g/mL', volume: '10 mL' } };
  assert.match(R.administracao(adm, 'medicina', quando), /1\. Ceftriaxona 1 g EV, diluído em 100 mL de SF 0,9%, infundir em 30 min\.\n   Intervalo: 12\/12 h/);
  assert.match(R.administracao(adm, 'enfermagem', quando), /Preparo:\n1\. Aspirar 10 mL\n2\. Diluir em 100 mL de SF 0,9%\nDupla checagem/);
  assert.match(R.administracao(adm, 'estudante', quando), /Volume = dose ÷ concentração = 1 g ÷ 0,1 g\/mL = 10 mL/);
});
