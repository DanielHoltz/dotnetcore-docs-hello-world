const test = require('node:test');
const assert = require('node:assert');
const C = require('../../wwwroot/enfermagem/js/conta.js');

const agora = Date.parse('2026-12-02T12:00:00Z');
test('premium só com plano premium, verificado recentemente e dentro da validade + carência', () => {
  assert.strictEqual(C.premiumDe(null, agora), false);
  assert.strictEqual(C.premiumDe({ plano: 'gratuito' }, agora), false);
  assert.strictEqual(C.premiumDe({ plano: 'premium', validoAte: '2026-12-30T00:00:00Z', verificadoEm: '2026-12-01T00:00:00Z' }, agora), true);
  assert.strictEqual(C.premiumDe({ plano: 'premium', validoAte: '2026-11-30T00:00:00Z', verificadoEm: '2026-12-01T00:00:00Z' }, agora), true);  // carência
  assert.strictEqual(C.premiumDe({ plano: 'premium', validoAte: '2026-11-25T00:00:00Z', verificadoEm: '2026-12-01T00:00:00Z' }, agora), false);
  assert.strictEqual(C.premiumDe({ plano: 'premium', validoAte: null, verificadoEm: '2026-11-01T00:00:00Z' }, agora), false); // sem verificar há > 14 dias
  assert.strictEqual(C.premiumDe({ plano: 'premium', validoAte: null, verificadoEm: '2026-11-25T00:00:00Z' }, agora), true);
});

test('rotas pagas e gratuitas', () => {
  ['#/ciencia', '#/ciencia/tema/choque', '#/simuladores', '#/sim/quiz', '#/ventilador', '#/monitor/fa', '#/treino/ritmo'].forEach(h => assert.ok(C.rotaPremium(h), h));
  ['#/', '#/pcr', '#/sri', '#/drogas', '#/calc/gotejamento', '#/protocolo/sepse', '#/aplicacao', '#/uti', '#/assistente-vm', '#/conta'].forEach(h => assert.ok(!C.rotaPremium(h), h));
});

test('sem servidor de contas (demonstração) tudo fica liberado', () => {
  assert.strictEqual(C.modoDemo(), true);
  assert.strictEqual(C.liberado('#/ciencia'), true);
});
