// Receituário: lista de consultório, posologia, quantidade e tipos de receita
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const W = path.join(__dirname, '../../wwwroot/enfermagem/js/');
const RC = require(W + 'receita.js'), DB = require(W + 'doses.js'), PRX = require(W + 'prescricao.js'), P = require(W + 'paciente.js'), D = require(W + 'data.js');
const it = (id, extra) => Object.assign({}, RC.porId('amb:' + id), extra || {});

test('lista de consultório: ids únicos, forma e via conhecidas, vínculos válidos', () => {
  const ids = RC.LISTA.map(a => a.id);
  assert.strictEqual(new Set(ids).size, ids.length);
  RC.LISTA.forEach(a => {
    assert.ok(RC.FORMAS[a.forma], a.id + ' forma');
    assert.ok(RC.VIAS.includes(a.via), a.id + ' via');
    assert.ok(PRX.CLASSES.some(c => c.id === a.cls), a.id + ' classe');
    if (a.ref) assert.ok(DB.DOSES[a.ref] !== undefined, a.id + ' ref');
    if (a.grupo) assert.ok(DB.GRUPOS[a.grupo], a.id + ' grupo');
    assert.ok(!/\d+\s*(mg|mL|gotas?)\/kg|a cada \d+ ?h/i.test(a.apres), a.id + ': a lista não traz posologia');
  });
});

test('posologia por campos', () => {
  assert.strictEqual(RC.posologia(it('amoxicilina-500', { qtdDose: '1', intervalo: 'de 8 em 8 horas', duracao: '7' })), 'Tomar 1 cápsula por via oral de 8 em 8 horas, por 7 dias.');
  assert.strictEqual(RC.posologia(it('losartana-50', { qtdDose: '1', intervalo: '1 vez ao dia', continuo: true })), 'Tomar 1 comprimido por via oral 1 vez ao dia, uso contínuo.');
  assert.strictEqual(RC.posologia(it('paracetamol-500', { qtdDose: '2', intervalo: 'se dor ou febre', instrucoes: 'no máximo 4 vezes ao dia' })), 'Tomar 2 comprimidos por via oral se dor ou febre. No máximo 4 vezes ao dia.');
  assert.strictEqual(RC.posologia(it('salbutamol-spray', { qtdDose: '2', intervalo: 'se necessário' })), 'Inalar 2 jatos por via inalatória se necessário.');
  assert.strictEqual(RC.posologia(it('penicilina-benzatina-amb', { qtdDose: '1', intervalo: 'em dose única', duracao: '5' })), 'Aplicar 1 frasco-ampola por via intramuscular em dose única.');
  assert.strictEqual(RC.posologia(it('prednisona-20', { qtdDose: '0,5', intervalo: '1 vez ao dia, pela manhã', duracao: '5' })), 'Tomar 0,5 comprimido por via oral 1 vez ao dia, pela manhã, por 5 dias.');
});

test('quantidade total só quando dá para contar', () => {
  assert.deepStrictEqual(RC.quantidade(it('amoxicilina-500', { qtdDose: '1', intervalo: 'de 8 em 8 horas', duracao: '7' })), { n: 21, txt: '21 cápsulas' });
  assert.strictEqual(RC.quantidade(it('prednisona-20', { qtdDose: '0,5', intervalo: '1 vez ao dia', duracao: '5' })).txt, '3 comprimidos'); // arredonda para cima
  assert.strictEqual(RC.quantidade(it('sro', { qtdDose: '1', intervalo: 'em dose única' })).txt, '1 envelope');
  assert.strictEqual(RC.quantidade(it('dipirona-gotas', { qtdDose: '20', intervalo: 'de 6 em 6 horas', duracao: '3' })), null); // gotas → frasco, a critério do prescritor
  assert.strictEqual(RC.quantidade(it('dipirona-500-comp', { qtdDose: '1', intervalo: 'se dor ou febre', duracao: '3' })), null);
  assert.strictEqual(RC.quantidade(it('losartana-50', { qtdDose: '1', intervalo: '1 vez ao dia', continuo: true })), null);
});

test('tipos de receita (Portaria 344/1998 e RDC 471/2021)', () => {
  const atb = id => /antibi/i.test((D.DRUGS.find(d => d.id === id) || {}).classe || '');
  const docs = RC.separar([it('amoxicilina-500'), it('dipirona-500-comp'), it('sertralina-50'), it('tramadol-50'), it('clonazepam-2'), { id: 'ceftriaxona', nome: 'Ceftriaxona', dose: '1 g', via: 'IM' }, { id: 'midazolam', nome: 'Midazolam', dose: '5 mg', via: 'IM' }], atb);
  const t = Object.fromEntries(docs.map(d => [d.tipo, d.grupos.flatMap(g => g.itens.map(x => x.it.nome))]));
  assert.deepStrictEqual(t.simples, ['Dipirona']);
  assert.deepStrictEqual(t.atb.sort(), ['Amoxicilina', 'Ceftriaxona']);
  assert.deepStrictEqual(t.especial.sort(), ['Sertralina', 'Tramadol']);
  assert.deepStrictEqual(t.notificacao.sort(), ['Clonazepam', 'Midazolam']);
  assert.strictEqual(docs.find(d => d.tipo === 'atb').vias, 2);
  assert.strictEqual(docs.find(d => d.tipo === 'especial').validade, '30 dias');
  assert.match(docs.find(d => d.tipo === 'atb').obs, /RDC Anvisa nº 471\/2021/);
  const atbDoc = docs.find(d => d.tipo === 'atb');
  assert.deepStrictEqual(atbDoc.grupos.map(g => g.uso), ['Uso oral', 'Uso injetável']);
});

test('uso pela via, inclusive itens hospitalares', () => {
  assert.strictEqual(RC.usoDe('VO')[1], 'Uso oral');
  assert.strictEqual(RC.usoDe('EV contínuo')[1], 'Uso injetável');
  assert.strictEqual(RC.usoDe('nasal')[1], 'Uso inalatório e nasal');
  assert.strictEqual(RC.usoDe('tópica')[1], 'Uso tópico');
  assert.strictEqual(RC.descricao({ nome: 'Ceftriaxona', dose: '1 g', via: 'EV', diluicao: 'em 100 mL de SF 0,9%', intervalo: 'a cada 12 h' }), 'EV, diluído em 100 mL de SF 0,9%, a cada 12 h.');
});

test('texto para o paciente', () => {
  const a = it('amoxicilina-500', { qtdDose: '1', intervalo: 'de 8 em 8 horas', duracao: '7', quantidade: '21 cápsulas' });
  a.posologia = RC.posologia(a);
  const t = RC.texto([a], { nome: 'Dra. X', conselho: 'CRM', registro: '1', uf: 'SC' }, { data: new Date(2026, 11, 3) });
  assert.match(t, /^Receita\nDra\. X · CRM 1\/SC\n\nUSO ORAL\n1\. Amoxicilina 500 mg cápsula — 21 cápsulas\n {3}Tomar 1 cápsula/);
  assert.match(t, /03\/12\/2026/);
  assert.match(t, /A receita válida é a assinada pelo prescritor/);
});

test('validação reconhece o medicamento de consultório (alergia, duplicidade, interação)', () => {
  const grupo = id => (RC.porId(id) || {}).grupo || null;
  const para = x => { const a = RC.porId(x.id); return a && a.ref ? Object.assign({}, x, { id: a.ref }) : x; };
  const nome = id => (RC.porId(id) || {}).nome || id;
  const v = (itens, ctx) => PRX.validar(itens.map(para), ctx || {}, DB, { P, nome, grupo });
  assert.ok(v([it('amoxicilina-500')], { alergias: ['penicilinas'] }).some(a => a.sev === 'grave' && a.tipo === 'Alergia'));
  assert.ok(v([it('cefalexina-500')], { alergias: ['penicilinas'] }).some(a => /cruzada/.test(a.tipo)));
  assert.ok(v([it('amoxicilina-500'), it('amoxi-clav-875')]).some(a => a.tipo === 'Duplicidade terapêutica'));
  assert.ok(v([it('tramadol-50'), it('diazepam-10')]).some(a => a.sev === 'grave')); // opioide + benzodiazepínico
});
