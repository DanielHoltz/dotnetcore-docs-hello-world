/*
 * Plantonista — compra dentro dos apps da Google Play e da App Store (via RevenueCat).
 * Só funciona no app nativo (Capacitor) com a chave pública do RevenueCat em window.ENFCALC
 * (arquivo js/config-app.js gerado pelo app-nativo/preparar.js). No navegador, Loja.disponivel() é falso.
 * O RevenueCat é configurado com o id da conta do Plantonista: o servidor recebe o webhook e libera o Premium.
 */
(function (root) {
  'use strict';
  function cap() { var c = root.Capacitor; return c && typeof c.isNativePlatform === 'function' && c.isNativePlatform() ? c : null; }
  function plataforma() { var c = cap(); return c ? c.getPlatform() : ''; } // 'android' | 'ios' | ''
  function nativo() { return !!cap(); }
  function chave() { var cfg = root.ENFCALC || {}, p = plataforma(); return p === 'ios' ? cfg.revenueCatIos : p === 'android' ? cfg.revenueCatAndroid : ''; }
  function disponivel() { return !!(cap() && chave()); }
  function nomeLoja() { return plataforma() === 'ios' ? 'App Store' : 'Google Play'; }
  function linkGerenciar(provedor) {
    if (provedor === 'appstore') return 'https://apps.apple.com/account/subscriptions';
    if (provedor === 'googleplay') return 'https://play.google.com/store/account/subscriptions';
    return '';
  }

  var plugin = null, usuarioAtual = null;
  function P() { if (!plugin) plugin = cap().registerPlugin('Purchases'); return plugin; }
  function configurar(usuarioId) {
    if (!disponivel()) return Promise.reject(new Error('Compra pela loja indisponível neste aparelho.'));
    if (!usuarioId) return Promise.reject(new Error('Entre na sua conta para assinar.'));
    if (usuarioAtual === usuarioId) return Promise.resolve();
    var p = usuarioAtual === null ? P().configure({ apiKey: chave(), appUserID: usuarioId }) : P().logIn({ appUserID: usuarioId });
    return p.then(function () { usuarioAtual = usuarioId; });
  }
  var PERIODO = { MONTHLY: 'por mês', ANNUAL: 'por ano', SIX_MONTH: 'a cada 6 meses', THREE_MONTH: 'a cada 3 meses', WEEKLY: 'por semana', LIFETIME: 'pagamento único' };
  // pacotes da oferta atual (cadastrada no RevenueCat), com o preço que a loja informa
  function produtos(usuarioId) {
    return configurar(usuarioId).then(function () { return P().getOfferings(); }).then(function (o) {
      var atual = o && o.current;
      return atual ? atual.availablePackages.map(function (pk) {
        return { id: pk.identifier, titulo: pk.product.title, descricao: pk.product.description, preco: pk.product.priceString, periodo: PERIODO[pk.packageType] || '', pacote: pk };
      }) : [];
    });
  }
  function cancelado(e) { return !!(e && (e.userCancelled || e.code === '1' || e.code === 1 || /cancel/i.test(e.message || ''))); }
  function comprar(usuarioId, item) { return configurar(usuarioId).then(function () { return P().purchasePackage({ aPackage: item.pacote }); }); }
  function restaurar(usuarioId) { return configurar(usuarioId).then(function () { return P().restorePurchases(); }); }
  function sair() { if (usuarioAtual !== null && disponivel()) { usuarioAtual = undefined; return P().logOut().catch(function () { return null; }); } return Promise.resolve(); }

  var api = { nativo: nativo, plataforma: plataforma, disponivel: disponivel, nomeLoja: nomeLoja, linkGerenciar: linkGerenciar,
    produtos: produtos, comprar: comprar, restaurar: restaurar, sair: sair, cancelado: cancelado };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Loja = api;
})(this);
