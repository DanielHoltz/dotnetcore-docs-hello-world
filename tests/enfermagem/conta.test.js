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

test('plano gratuito bem básico: só emergência e amostras; o resto é premium', () => {
  ['#/ciencia', '#/ciencia/tema/choque', '#/simuladores', '#/sim/quiz', '#/ventilador', '#/monitor/fa', '#/treino/ritmo',
   '#/droga/noradrenalina', '#/calc/pam', '#/calc/vazao-bomba', '#/infusao', '#/infusao/noradrenalina', '#/sri', '#/uti', '#/assistente-vm',
   '#/protocolo/sepse', '#/escala/braden', '#/aplicacao', '#/aplicacao/sonda', '#/pop/ev', '#/turno', '#/plantao', '#/sbar', '#/maletas', '#/antimicrobianos', '#/compatibilidade']
    .forEach(h => assert.ok(C.rotaPremium(h), 'deveria ser premium: ' + h));
  ['#/', '#', '#/conta', '#/conta/entrar', '#/conta/redefinir?email=a&token=b', '#/sobre', '#/pcr', '#/emergencia', '#/emergencia-ped', '#/codigos', '#/codigo/sepse',
   '#/calculadoras', '#/calc/gotejamento', '#/calc/dose', '#/calc/conversao', '#/drogas', '#/protocolos', '#/protocolo/pcr-adulto', '#/protocolo/pcr-ped', '#/escalas', '#/escala/glasgow']
    .forEach(h => assert.ok(!C.rotaPremium(h), 'deveria ser grátis: ' + h));
  assert.ok(C.BENEFICIOS.length >= 5 && /PCR/.test(C.GRATIS_TXT));
});

test('sem servidor de contas (demonstração) tudo fica liberado', () => {
  assert.strictEqual(C.modoDemo(), true);
  assert.strictEqual(C.liberado('#/ciencia'), true);
});

test('link de indicação: lê ?ref= da URL e ignora formatos inválidos', () => {
  assert.strictEqual(C.codigoRefDe('?ref=julia10'), 'JULIA10');
  assert.strictEqual(C.codigoRefDe('#/conta/criar?ref=Enf-Sp&x=1'), '');            // ENF- é reservado aos códigos de acesso
  assert.strictEqual(C.codigoRefDe('?utm=a&ref=ANA-UTI'), 'ANA-UTI');
  assert.strictEqual(C.codigoRefDe('?ref=<script>'), '');
  assert.strictEqual(C.codigoRefDe('?ref=ab'), '');
  assert.strictEqual(C.codigoRefDe(''), '');
  assert.ok(!C.rotaPremium('#/indicacao') && !C.rotaPremium('#/admin/parceiros'));
});
