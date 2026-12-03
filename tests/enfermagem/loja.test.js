const test = require('node:test');
const assert = require('node:assert');
const L = require('../../wwwroot/enfermagem/js/loja.js');

test('fora do app nativo a compra pela loja fica desligada', () => {
  assert.strictEqual(L.nativo(), false);
  assert.strictEqual(L.disponivel(), false);
  assert.strictEqual(L.plataforma(), '');
});

test('links para gerenciar a assinatura em cada loja e detecção de cancelamento', () => {
  assert.match(L.linkGerenciar('appstore'), /^https:\/\/apps\.apple\.com\//);
  assert.match(L.linkGerenciar('googleplay'), /^https:\/\/play\.google\.com\//);
  assert.strictEqual(L.linkGerenciar('asaas'), '');
  assert.ok(L.cancelado({ userCancelled: true }) && L.cancelado({ code: '1' }) && !L.cancelado({ code: '2', message: 'erro' }));
});
