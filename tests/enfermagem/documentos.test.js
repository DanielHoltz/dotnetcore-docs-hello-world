// Documentos do prescritor: exames, atestados e histórico opcional
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const DOCS = require(path.join(__dirname, '../../wwwroot/enfermagem/js/documentos.js'));

test('lista de exames: só nomes, sem repetição', () => {
  const todos = DOCS.EXAMES.flatMap(g => g.itens);
  assert.strictEqual(new Set(todos).size, todos.length);
  assert.ok(todos.length >= 60);
  assert.ok(todos.includes('Hemograma completo') && todos.includes('Urina tipo 1 (EAS)'));
});

test('número por extenso', () => {
  assert.strictEqual(DOCS.extenso(1), 'um');
  assert.strictEqual(DOCS.extenso(3), 'três');
  assert.strictEqual(DOCS.extenso(15), 'quinze');
  assert.strictEqual(DOCS.extenso(20), 'vinte');
  assert.strictEqual(DOCS.extenso(21), 'vinte e um');
  assert.strictEqual(DOCS.extenso(45), 'quarenta e cinco');
});

test('atestado de afastamento: dias por extenso e CID só com autorização', () => {
  const a = { tipo: 'afastamento', paciente: 'Maria', dias: '3', inicio: '2026-12-03', cid: 'J06.9' };
  assert.strictEqual(DOCS.atestado(a), 'Atesto, para os devidos fins, que Maria foi atendido(a) por mim nesta data e necessita de afastamento de suas atividades por 3 (três) dias, a partir de 03/12/2026.');
  assert.match(DOCS.atestado(Object.assign({}, a, { cidAutorizado: true })), /CID-10: J06\.9 \(incluído a pedido e com autorização do\(a\) paciente\)\./);
  assert.match(DOCS.atestado(Object.assign({}, a, { dias: '1' })), /por 1 \(um\) dia,/);
  assert.match(DOCS.atestado({ tipo: 'afastamento' }), /^Atesto, para os devidos fins, que _+ .+por ____ dia\(s\), a partir de ___\/___\/______\.$/);
});

test('declarações de comparecimento e de acompanhante', () => {
  assert.strictEqual(DOCS.atestado({ tipo: 'comparecimento', paciente: 'João', data: '2026-12-03', de: '08:00', ate: '10:30' }), 'Declaro, para os devidos fins, que João esteve neste serviço em 03/12/2026, das 08:00 às 10:30, para atendimento.');
  assert.match(DOCS.atestado({ tipo: 'acompanhante', paciente: 'Ana', data: '2026-12-03', de: '14:00', ate: '15:00', acompanhado: 'seu filho' }), /como acompanhante de seu filho em atendimento\.$/);
  assert.match(DOCS.atestado({ tipo: 'acompanhante', paciente: 'Ana', data: '2026-12-03' }), /das ____ às ____, como acompanhante de paciente/);
});

test('solicitação de exames: marcados + digitados, sem repetir', () => {
  const e = { paciente: 'Maria', sel: ['Hemograma completo', 'Creatinina'], extra: 'Creatinina\nRadiografia de joelho direito\n\n', indicacao: 'investigação de anemia', cid: 'D64.9', cidAutorizado: false };
  assert.deepStrictEqual(DOCS.listaExames(e), ['Hemograma completo', 'Creatinina', 'Radiografia de joelho direito']);
  const t = DOCS.textoExames(e, { nome: 'Dr. X', registro: '1', uf: 'SC' });
  assert.match(t, /^Solicitação de exames — Maria\nDr\. X · CRM 1\/SC\n\n1\. Hemograma completo\n2\. Creatinina\n3\. Radiografia de joelho direito\n\nIndicação clínica: investigação de anemia$/);
  assert.match(DOCS.textoExames(Object.assign({}, e, { cidAutorizado: true }), {}), /CID-10: D64\.9$/);
});

test('histórico: agrupa por paciente ignorando acento e maiúsculas, filtra e limita', () => {
  let h = [];
  h = DOCS.registrar(h, { id: '1', paciente: 'José Silva', tipo: 'receita' });
  h = DOCS.registrar(h, { id: '2', paciente: 'jose  silva', tipo: 'exames' });
  h = DOCS.registrar(h, { id: '3', paciente: 'Ana', tipo: 'atestado' });
  const g = DOCS.porPaciente(h);
  assert.deepStrictEqual(g.map(x => [x.paciente, x.regs.map(r => r.id)]), [['Ana', ['3']], ['jose  silva', ['2', '1']]]);
  assert.strictEqual(DOCS.porPaciente(h, 'JOSÉ').length, 1);
  assert.strictEqual(DOCS.porPaciente(h, 'xyz').length, 0);
  let big = []; for (let i = 0; i < 10; i++) big = DOCS.registrar(big, { id: String(i), paciente: 'A' }, 5);
  assert.deepStrictEqual(big.map(r => r.id), ['9', '8', '7', '6', '5']);
});
