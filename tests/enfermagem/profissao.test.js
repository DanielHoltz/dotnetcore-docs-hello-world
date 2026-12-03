const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const J = (f) => path.join(__dirname, '../../wwwroot/enfermagem/js', f);
const PF = require(J('profissao.js'));
const D = require(J('data.js'));
const PR = require(J('protocolos.js'));
const CO = require(J('conteudo.js'));
const ES = require(J('estudo.js'));
const SIM = require(J('simulacao.js'));
const MOD = require(J('modulos.js'));
const app = fs.readFileSync(J('app.js'), 'utf8');

const rotas = new Set([...app.matchAll(/case '([a-z0-9-]+)':/g)].map(m => m[1]));
const calcs = new Set([...app.slice(app.indexOf('var CALCS = ['), app.indexOf('var CALCS = [') + 200000).matchAll(/^\s{4}\{ id: '([a-z0-9-]+)', (?:cat|icon|title)/gm)].map(m => m[1]));
const ids = {
  calc: calcs, escala: new Set(D.SCALES.map(s => s.id)), protocolo: new Set(PR.PROTOCOLOS.map(p => p.id)), pop: new Set(CO.POPS.map(p => p.id)),
  infusao: new Set(D.INFUSIONS.map(i => i.id)), aplicacao: new Set(['certos', 'conserv', 'sonda']), modulo: new Set(MOD.MODULOS.map(m => m.id)),
  ciencia: new Set(['formulas', 'glossario', 'trilhas', 'caderno']), sim: new Set(['casos', 'quiz', 'flash', 'prova', 'simuladores']), treino: new Set(['calculo', 'gaso', 'ritmo'])
};

function confere(href) {
  const [rota, sub] = href.replace(/^#\//, '').split('/');
  assert.ok(rotas.has(rota), 'rota inexistente: ' + href);
  if (sub) { assert.ok(ids[rota], 'sem validação para ' + href); assert.ok(ids[rota].has(sub), 'conteúdo inexistente: ' + href); }
}

test('áreas com ids únicos e campos completos', () => {
  assert.deepStrictEqual(PF.PERFIS.map(p => p.id), ['enfermagem', 'medicina', 'farmacia', 'fisioterapia', 'nutricao', 'aph', 'estudante']);
  PF.PERFIS.forEach(p => {
    ['nome', 'curto', 'icon', 'cor', 'desc', 'sub', 'rotuloTexto'].forEach(k => assert.ok(p[k], p.id + ' sem ' + k));
    assert.strictEqual(p.qa.length, 4, p.id + ': 4 atalhos rápidos');
    assert.ok(p.grupos.length >= 4, p.id + ': ao menos 4 grupos');
    assert.ok(p.rotina.length >= 5 && p.legal.length >= 2, p.id);
  });
  assert.strictEqual(PF.porId('medicina').rotuloTexto, 'Prescrição sugerida');
  assert.strictEqual(PF.porId('enfermagem').rotuloTexto, 'Resumo do preparo e da administração');
  assert.strictEqual(PF.porId('xyz'), null);
  // perfis antigos por cargo viram a área
  assert.strictEqual(PF.porId('enfermeiro').id, 'enfermagem');
  assert.strictEqual(PF.porId('tecnico').id, 'enfermagem');
  assert.strictEqual(PF.porId('medico').id, 'medicina');
  assert.strictEqual(PF.porId('farmaceutico').id, 'farmacia');
  assert.strictEqual(PF.porId('fisioterapeuta').id, 'fisioterapia');
  assert.ok(!PF.valido(null) && PF.valido('estudante'));
});

test('todo atalho dos perfis aponta para um conteúdo que existe no app', () => {
  assert.ok(calcs.size > 30, 'lista de calculadoras lida do app');
  PF.PERFIS.forEach(p => { p.qa.forEach(q => confere(q[0])); p.grupos.forEach(g => g.itens.forEach(it => confere(it[0]))); });
});

test('trilhas, quiz e módulos recomendados existem', () => {
  const tr = new Set(ES.TRILHAS.map(t => t.id)), qz = new Set(SIM.AREAS.map(a => a[0])), md = new Set(MOD.MODULOS.map(m => m.id));
  PF.PERFIS.forEach(p => {
    p.trilhas.forEach(t => assert.ok(tr.has(t), p.id + ' trilha ' + t));
    p.quiz.forEach(q => assert.ok(qz.has(q), p.id + ' quiz ' + q));
    p.modulos.forEach(m => assert.ok(md.has(m), p.id + ' módulo ' + m));
    assert.strictEqual(new Set(p.modulos).size, MOD.MODULOS.length, p.id + ': ordena todos os módulos');
  });
});

test('ordenar módulos, destaques e atalhos sem repetição', () => {
  const ord = PF.ordenarModulos(MOD.MODULOS, 'medicina');
  assert.strictEqual(ord[0].id, 'emergencia');
  assert.strictEqual(ord.length, MOD.MODULOS.length);
  assert.deepStrictEqual(PF.ordenarModulos(MOD.MODULOS, null).map(m => m.id), MOD.MODULOS.map(m => m.id));
  PF.PERFIS.forEach(p => {
    const d = PF.destaques(p.id, 6);
    assert.strictEqual(d.length, 6);
    assert.strictEqual(new Set(d.map(x => x[0])).size, 6);
    assert.strictEqual(d[0][0], p.grupos[0].itens[0][0]);
    const a = PF.atalhos(p.id);
    assert.strictEqual(new Set(a.map(x => x[0])).size, a.length);
  });
  assert.deepStrictEqual(PF.destaques('nada', 6), []);
});
