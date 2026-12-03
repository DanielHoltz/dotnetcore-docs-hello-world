const test = require('node:test');
const assert = require('node:assert');
const R = require('../../wwwroot/enfermagem/js/resumo.js');
const C = require('../../wwwroot/enfermagem/js/calc.js');

// noradrenalina 16 mg em 250 mL (4 × 4 mg/4 mL + 234 mL SG 5%), 0,1 mcg/kg/min, 70 kg
const mlh = C.doseParaMlH(0.1, 'mcg/kg/min', 70, 16, 'mg', 250);
const conc = C.concNaUnidadeDose(16, 'mg', 250, 'mcg/kg/min');
const d = { nome: 'Noradrenalina', qtd: 16, u: 'mg', vol: 250, conc, concU: 'mcg', dose: 0.1, doseU: 'mcg/kg/min', perKg: true, peso: 70, mlh, duracaoMin: 250 / mlh * 60,
  preparo: { n: 4, apresentacao: '4 mg/4 mL', aspirar: 16, diluenteMl: 234, diluente: 'SG 5%' }, obs: '', faixa: [0.01, 2] };
const quando = new Date(2026, 11, 3, 14, 5);

test('lê diluente e observação da solução padrão', () => {
  assert.deepStrictEqual(R.lerSolucao('4 amp (4 mg/4 mL) + 234 mL SG 5%'), { diluente: 'SG 5%', obs: '' });
  assert.deepStrictEqual(R.lerSolucao('1 amp (50 mg/2 mL) + 248 mL SG 5% — proteger da luz'), { diluente: 'SG 5%', obs: 'proteger da luz' });
  assert.strictEqual(R.lerSolucao('1 amp (250 mg/20 mL) + 230 mL SF 0,9% ou SG 5%').diluente, 'SF 0,9% ou SG 5%');
  assert.strictEqual(R.lerSolucao('Puro (10 mg/mL) — trocar frasco/equipo a cada 12 h').diluente, '');
});

test('mesmo cálculo, texto de cada área', () => {
  const enf = R.infusao(d, 'enfermagem', quando);
  assert.match(enf, /^Resumo do preparo e da administração — Noradrenalina/);
  assert.match(enf, /Preparo: Aspirar 16 mL \(4 × 4 mg\/4 mL = 16 mg\) \+ 234 mL de SG 5% → volume final 250 mL/);
  assert.match(enf, /Concentração: 64 mcg\/mL/);
  assert.match(enf, /Bomba de infusão: 6,6 mL\/h/);
  assert.match(enf, /Dupla checagem/);

  const med = R.infusao(d, 'medicina', quando);
  assert.match(med, /^Prescrição sugerida — Noradrenalina/);
  assert.match(med, /Infundir EV contínuo em bomba de infusão a 6,6 mL\/h \(0,1 mcg\/kg\/min \(peso 70 kg\)\)/);
  assert.match(med, /Meta de titulação/);

  const far = R.infusao(d, 'farmacia', quando);
  assert.match(far, /^Resumo para validação farmacêutica/);
  assert.match(far, /→ dentro da faixa/);
  assert.match(R.infusao(Object.assign({}, d, { dose: 3 }), 'farmacia', quando), /DOSE FORA DA FAIXA/);

  const est = R.infusao(d, 'estudante', quando);
  assert.match(est, /Concentração = quantidade ÷ volume = 16 mg ÷ 250 mL = 64 mcg\/mL/);
  assert.match(est, /= 0,1 × 70 × 60 ÷ 64 = 6,6 mL\/h/);

  [enf, med, far, est].forEach(t => assert.match(t, /Gerado no Plantonista em 03\/12\/2026 14:05\. Conferir com a prescrição/));
});

test('sem preparo conhecido usa a solução; formato desconhecido cai na enfermagem', () => {
  const t = R.infusao(Object.assign({}, d, { preparo: null }), 'xyz', quando);
  assert.match(t, /^Resumo do preparo/);
  assert.match(t, /Preparo: 16 mg em 250 mL/);
  assert.strictEqual(R.formato('medicina').titulo, 'Prescrição sugerida');
});
