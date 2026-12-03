/*
 * Plantonista — conta e assinatura no app.
 * - Onde existe o servidor de contas (/api/conta/status responde), as áreas pagas exigem assinatura.
 * - Onde não existe (GitHub Pages, demonstração, testes), o app funciona em modo demonstração com tudo liberado.
 * - Offline: vale o último status verificado (até VERIFICACAO_DIAS dias e dentro da validade + carência).
 * Só nome, e-mail e plano ficam guardados no aparelho; a senha nunca é armazenada no app.
 */
(function (root) {
  'use strict';
  var CARENCIA_MS = 3 * 864e5, VERIFICACAO_DIAS = 14;
  // Plano gratuito bem básico: só o que é emergência (PCR, PCR pediátrica, códigos) e uma amostra.
  // Tudo o que não está nesta lista é premium. As listas e o catálogo continuam visíveis (vitrine), com cadeado.
  var GRATIS = ['', 'conta', 'sobre', 'conteudo', 'favoritos', 'botao-emergencia', 'sair-simulacao',
    'pcr', 'emergencia', 'emergencia-ped', 'codigos', 'codigo', 'choque', 'cardioversao', 'urgencias', 'trombolise', 'diluicoes', 'modelos', 'conversores', 'cid', 'minha-escala', 'alta-vigilancia', 'calculadoras', 'drogas', 'protocolos', 'escalas', 'pops', 'perfil',
    'indicacao', 'admin']; // painéis do parceiro e do administrador: o servidor confere quem pode ver
  var GRATIS_ITENS = { calc: ['gotejamento', 'dose', 'conversao'], escala: ['glasgow'], protocolo: ['pcr-adulto', 'pcr-ped'] };
  var PREMIUM = ['ciencia', 'simuladores', 'sim', 'ventilador', 'monitor', 'treino']; // mantido por compatibilidade
  var BENEFICIOS = ['Bulário completo: 2.400+ medicamentos com preparo, diluição, conservação e “Como aplicar”', 'Todas as calculadoras, infusões contínuas e drogas vasoativas',
    'Intubação (SRI), UTI, assistente de ventilação, VNI e alto fluxo', 'Protocolos, escalas, POPs, aplicação de medicamentos e “Posso triturar?”',
    'Plantão: agenda de medicações, SBAR, atendimento por paciente e maletas', 'Base técnico-científica e Simulação e treino (casos, quiz, prova, flashcards)'];
  var GRATIS_TXT = 'Modo PCR, PCR pediátrica, códigos de emergência (Sepse, AVC, IAM, Trauma), 3 calculadoras básicas (gotejamento, regra de três, conversão) e a Escala de Glasgow.';

  function premiumDe(conta, agora) {
    if (!conta || conta.plano !== 'premium') return false;
    var t = agora || Date.now();
    if (conta.verificadoEm && t - Date.parse(conta.verificadoEm) > VERIFICACAO_DIAS * 864e5) return false;
    if (conta.validoAte && Date.parse(conta.validoAte) + CARENCIA_MS < t) return false;
    return true;
  }
  function rotaPremium(hash) {
    var partes = String(hash || '').replace(/^#\/?/, '').split('?')[0].split('/'), p = partes[0];
    if (GRATIS_ITENS[p]) return GRATIS_ITENS[p].indexOf(partes[1] || '') < 0;
    return GRATIS.indexOf(p) < 0;
  }

  // ---------- estado no navegador ----------
  function ler(k) { try { return JSON.parse(localStorage.getItem('enfcalc.' + k)); } catch (e) { return null; } }
  function gravar(k, v) { try { if (v == null) localStorage.removeItem('enfcalc.' + k); else localStorage.setItem('enfcalc.' + k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } }
  var servidor = ler('servidor'); // { contas: true, ... } quando o servidor de contas existe
  function conta() { return ler('conta'); }
  function modoDemo() { return !(servidor && servidor.contas); }
  function liberado(hash) { return !rotaPremium(hash) || modoDemo() || premiumDe(conta()); }

  // ---------- programa de indicação: o link ?ref=CODIGO fica guardado por 60 dias e vai junto no cadastro ----------
  var REF_DIAS = 60, FORMATO_REF = /^[A-Z0-9][A-Z0-9-]{2,19}$/;
  function codigoRefDe(url) {
    var m = /[?&]ref=([^&#]+)/.exec(String(url || ''));
    var c = m ? decodeURIComponent(m[1]).trim().toUpperCase() : '';
    return FORMATO_REF.test(c) && c.indexOf('ENF-') !== 0 ? c : '';
  }
  function capturarRef() {
    if (typeof location === 'undefined') return '';
    var c = codigoRefDe(location.search) || codigoRefDe(location.hash);
    if (!c) return '';
    gravar('ref', { codigo: c, em: Date.now() });
    try { if (/[?&]ref=/.test(location.search) && history.replaceState) history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* ignora */ }
    return c;
  }
  function refPendente(agora) {
    var r = ler('ref');
    return r && r.codigo && (agora || Date.now()) - r.em < REF_DIAS * 864e5 ? r.codigo : '';
  }
  function limparRef() { gravar('ref', null); }

  // No app nativo (Capacitor) as chamadas vão para o servidor oficial (window.ENFCALC.apiBase); no site, para a mesma origem.
  function apiBase() { var c = root.ENFCALC; return c && c.apiBase ? String(c.apiBase).replace(/\/+$/, '') : ''; }
  function req(url, corpo, metodo) {
    return fetch(apiBase() + url, {
      method: metodo || (corpo ? 'POST' : 'GET'), credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-EnfCalc': '1' }, body: corpo ? JSON.stringify(corpo) : undefined
    }).then(function (r) {
      return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; } return { ok: r.ok, status: r.status, json: j }; });
    });
  }
  function api(caminho, corpo, metodo) { return req('/api/conta/' + caminho, corpo, metodo); }
  function admin(caminho, corpo, metodo) { return req('/api/admin/' + caminho, corpo, metodo); }
  function erroDe(r) { return (r.json && r.json.erros && r.json.erros.join(' ')) || (r.status === 429 ? 'Muitas tentativas. Aguarde um minuto.' : r.status === 403 ? 'Acesso restrito ao administrador.' : 'Não foi possível concluir agora. Verifique a conexão.'); }

  // descobre se há servidor de contas e atualiza o plano (sem bloquear a abertura do app)
  function iniciar() {
    return api('status').then(function (r) {
      if (r.ok && r.json && r.json.contas) { servidor = r.json; gravar('servidor', servidor); return atualizar(); }
      if (r.status === 404 || (r.ok && !(r.json && r.json.contas))) { servidor = null; gravar('servidor', null); }
      return null;
    }).catch(function () { return null; }); // offline: mantém o último estado conhecido
  }
  function atualizar() {
    return api('eu').then(function (r) {
      if (r.ok && r.json) { gravar('conta', r.json); return r.json; }
      if (r.status === 401) gravar('conta', null);
      return conta();
    }).catch(function () { return conta(); });
  }
  function entrar(email, senha) { return api('entrar', { email: email, senha: senha, lembrar: true }).then(function (r) { if (r.ok) gravar('conta', r.json); return r; }); }
  function cadastrar(nome, email, senha, aceite) { return api('cadastrar', { nome: nome, email: email, senha: senha, aceite: !!aceite, ref: refPendente() || null }).then(function (r) { if (r.ok) gravar('conta', r.json); return r; }); }
  // aplica um código de parceiro (indicação/desconto) ou de acesso (ENF-XXXX-XXXX)
  function aplicarCodigo(codigo) { return api('codigo', { codigo: codigo }).then(function (r) { if (r.ok && r.json && r.json.conta) gravar('conta', r.json.conta); return r; }); }
  function sair() { if (root.Loja) root.Loja.sair(); return api('sair', {}).catch(function () { return null; }).then(function () { gravar('conta', null); }); }
  function excluir(senha) { return api('excluir', { senha: senha }).then(function (r) { if (r.ok) gravar('conta', null); return r; }); }

  var api2 = { apiBase: apiBase, PREMIUM: PREMIUM, GRATIS: GRATIS, GRATIS_ITENS: GRATIS_ITENS, GRATIS_TXT: GRATIS_TXT, BENEFICIOS: BENEFICIOS, premiumDe: premiumDe, rotaPremium: rotaPremium, conta: conta, servidor: function () { return servidor; }, modoDemo: modoDemo, liberado: liberado,
    iniciar: iniciar, atualizar: atualizar, entrar: entrar, cadastrar: cadastrar, sair: sair, excluir: excluir, api: api, admin: admin, erroDe: erroDe,
    codigoRefDe: codigoRefDe, capturarRef: capturarRef, refPendente: refPendente, limparRef: limparRef, aplicarCodigo: aplicarCodigo };
  capturarRef();
  if (typeof module !== 'undefined' && module.exports) module.exports = api2;
  else root.Conta = api2;
})(this);
