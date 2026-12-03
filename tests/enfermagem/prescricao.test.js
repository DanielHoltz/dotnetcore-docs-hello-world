// Prescrição e validação, ajuste renal e novos escores de Medicina
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const W = path.join(__dirname, '../../wwwroot/enfermagem/js/');
const PRX = require(W + 'prescricao.js'), DB = require(W + 'doses.js'), P = require(W + 'paciente.js'), D = require(W + 'data.js');

const N = {}; D.DRUGS.forEach(d => { N[d.id] = d.nome; });
const nome = id => N[id] || id;
const hv = id => { const d = D.DRUGS.find(x => x.id === id); return !!d && d.classe.includes('ALTA VIGILÂNCIA'); };
const it = (id, via) => ({ id, nome: nome(id), dose: '1', via: via || 'EV', intervalo: '' });
const val = (itens, ctx) => PRX.validar(itens, ctx || {}, DB, { P, hv, nome });

test('interação grave cadastrada (opioide + benzodiazepínico) aparece primeiro', () => {
  const a = val([it('morfina'), it('midazolam')]);
  assert.strictEqual(a[0].sev, 'grave');
  assert.match(a[0].txt, /Morfina \+ Midazolam/);
});

test('alergia: grupo direto é grave; reação cruzada é moderada', () => {
  const a = val([it('ampicilina'), it('ceftriaxona')], { alergias: ['penicilinas'] });
  assert.ok(a.some(x => x.sev === 'grave' && x.tipo === 'Alergia' && x.ids[0] === 'ampicilina'));
  assert.ok(a.some(x => x.sev === 'moderada' && /cruzada/.test(x.tipo) && x.ids[0] === 'ceftriaxona'));
});

test('duplicidade: mesmo medicamento e mesmo grupo', () => {
  const a = val([it('ceftriaxona'), it('ceftriaxona'), it('cefazolina')]);
  assert.ok(a.some(x => x.tipo === 'Duplicidade' && x.sev === 'grave'));
  assert.ok(a.some(x => x.tipo === 'Duplicidade terapêutica' && /cefalosporinas/.test(x.txt)));
});

test('função renal: abaixo do limite alerta; sem ClCr pede o valor; acima não alerta', () => {
  const lim = DB.DOSES.amicacina.renal.clcr;
  assert.ok(val([it('amicacina')], { clcr: lim - 10 }).some(x => x.tipo === 'Ajuste renal'));
  assert.ok(val([it('amicacina')], {}).some(x => x.tipo === 'Função renal' && x.sev === 'info'));
  assert.ok(!val([it('amicacina')], { clcr: lim + 30 }).some(x => /renal/i.test(x.tipo)));
});

test('via exclusiva só com outro item EV', () => {
  assert.ok(!val([it('fenitoina')]).some(x => x.tipo === 'Via exclusiva'));
  assert.ok(val([it('fenitoina'), it('ceftriaxona')]).some(x => x.tipo === 'Via exclusiva'));
  assert.ok(!val([it('fenitoina'), it('ceftriaxona', 'VO')]).some(x => x.tipo === 'Via exclusiva'));
});

test('alta vigilância e antídoto ausente', () => {
  const a = val([it('heparina')]);
  assert.ok(a.some(x => x.tipo === 'Alta vigilância'));
  assert.ok(a.some(x => x.tipo === 'Antídoto' && /Protamina/.test(x.txt)));
  assert.ok(!val([it('morfina'), it('naloxona')]).some(x => x.tipo === 'Antídoto' && x.ids[0] === 'morfina'));
});

test('item livre (sem id) não quebra a validação', () => {
  assert.deepStrictEqual(val([{ id: '', nome: 'Soro caseiro', dose: '1 copo', via: 'VO' }]), []);
});

test('texto por área: título, itens numerados e rodapé', () => {
  const itens = [{ id: 'ceftriaxona', nome: 'Ceftriaxona', dose: '1 g', via: 'EV', intervalo: 'a cada 12 h', diluicao: 'em 100 mL de SF 0,9%', tempo: '30 min' }];
  const a = val(itens, { clcr: 80 });
  const med = PRX.texto(itens, a, 'medicina', { clcr: 80 }, new Date(2026, 11, 3, 10, 0), []);
  assert.match(med, /^Prescrição sugerida — 1 item/);
  assert.match(med, /1\. Ceftriaxona 1 g EV, diluído em 100 mL de SF 0,9%, infundir em 30 min — a cada 12 h\./);
  assert.match(med, /Assinatura e carimbo/);
  const far = PRX.texto(itens, a, 'farmacia', { clcr: 80, clcrMetodo: 'Cockcroft-Gault' }, new Date(), ['Penicilinas']);
  assert.match(far, /^Resumo para validação farmacêutica/);
  assert.match(far, /ClCr ≈ 80 mL\/min \(Cockcroft-Gault\) · Alergias: Penicilinas/);
  assert.match(far, /Triagem: 0 grave/);
  assert.match(far, /Validado por/);
  assert.match(PRX.texto(itens, a, 'enfermagem', {}, new Date(), []), /^Conferência da prescrição/);
  assert.match(PRX.texto(itens, a, 'estudante', {}, new Date(), []), /checagens básicas da validação/);
  assert.match(med, /Gerado no Plantonista em 03\/12\/2026/);
});

test('ajuste renal: lista as drogas com limite e marca as que pedem ajuste', () => {
  const l = PRX.ajusteRenal(25, DB, nome);
  assert.strictEqual(l.length, Object.values(DB.DOSES).filter(d => d.renal).length);
  assert.ok(l[0].ajustar === true);
  assert.ok(l.every(x => x.ajustar === (25 < x.limite)));
  assert.ok(PRX.ajusteRenal(null, DB, nome).every(x => x.ajustar === null));
  assert.strictEqual(PRX.estagioRenal(25), 'G4 (15–29)');
  assert.strictEqual(PRX.estagioRenal(95), 'G1 (≥ 90)');
  assert.strictEqual(PRX.estagioRenal(0), null);
});

test('novos escores: faixas conforme as fontes', () => {
  const S = id => D.SCALES.find(s => s.id === id);
  const sum = (id, idx) => { const s = S(id); const v = s.items.map((x, i) => x.opts[idx[i]][0]); return s.interp(v.reduce((a, b) => a + b, 0), v); };
  assert.strictEqual(sum('heart', [2, 2, 2, 2, 2]).score, 10);
  assert.strictEqual(sum('heart', [1, 1, 1, 0, 0]).level, 'ok');
  assert.strictEqual(sum('heart', [1, 1, 1, 1, 0]).level, 'warn');
  assert.strictEqual(sum('heart', [2, 2, 2, 1, 0]).level, 'bad');
  assert.strictEqual(sum('perc', [0, 0, 0, 0, 0, 0, 0, 0]).level, 'ok');
  assert.strictEqual(sum('perc', [1, 0, 0, 0, 0, 0, 0, 0]).level, 'warn');
  assert.strictEqual(sum('abcd2', [1, 1, 2, 2, 1]).score, 7);
  assert.strictEqual(sum('abcd2', [1, 1, 2, 0, 0]).level, 'warn');
  assert.strictEqual(sum('centor', [1, 1, 1, 1, 0]).score, 5); // 3–14 anos = +1
  assert.strictEqual(sum('centor', [0, 0, 0, 0, 2]).score, -1); // ≥ 45 anos = −1
  assert.strictEqual(sum('timi', [1, 1, 1, 1, 1, 1, 1]).level, 'bad');
  assert.strictEqual(sum('timi', [1, 1, 0, 0, 0, 0, 0]).level, 'ok');
  ['heart', 'perc', 'abcd2', 'centor', 'timi'].forEach(id => assert.ok(S(id).fonte.length > 10, id));
});

test('classes terapêuticas: todo medicamento tem classe e os antídotos não se misturam', () => {
  const g = PRX.porClasse(D.DRUGS);
  assert.strictEqual(g.reduce((a, x) => a + x.itens.length, 0), D.DRUGS.length);
  const de = id => PRX.classeDe(D.DRUGS.find(d => d.id === id).classe).id;
  assert.strictEqual(de('ondansetrona'), 'antiemeticos');
  assert.strictEqual(de('metoclopramida'), 'antiemeticos');
  assert.strictEqual(de('ceftriaxona'), 'antimicrobianos');
  assert.strictEqual(de('morfina'), 'analgesia');
  assert.strictEqual(de('naloxona'), 'antidotos');
  assert.strictEqual(de('flumazenil'), 'antidotos');
  assert.strictEqual(de('fitomenadiona'), 'coagulacao');
  assert.strictEqual(de('sulfato-magnesio'), 'eletrolitos');
  assert.ok(g.find(x => x.id === 'outros').itens.length <= 2);
});
