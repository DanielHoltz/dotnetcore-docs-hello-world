/*
 * EnfCalc — recursos de estudo: trilhas guiadas, flashcards com revisão espaçada (caixas de Leitner) e sequência de dias de estudo.
 * Funções puras (testáveis); o estado fica no aparelho (localStorage) e é passado como parâmetro.
 */
(function (root) {
  'use strict';

  // passos: ['tema', id] | ['formula', id] | ['caso', id] | ['quiz', area]
  var TRILHAS = [
    { id: 'critico', icon: '🫀', nome: 'Paciente crítico: do choque à ventilação', desc: 'Perfusão, vasoativos, oxigenação e ventilação protetora', cor: '#0ea5e9',
      passos: [['tema', 'choque'], ['tema', 'hemodinamica'], ['tema', 'receptores'], ['formula', 'infusao'], ['caso', 'sepse'], ['tema', 'oxigenacao'], ['tema', 'vm'], ['formula', 'dp'], ['caso', 'vm-sdra'], ['quiz', 'uti']] },
    { id: 'emergencia', icon: '🚨', nome: 'Emergência e reanimação', desc: 'RCP de qualidade, ECG, via aérea, trauma e AVC', cor: '#ef4444',
      passos: [['tema', 'rcp'], ['tema', 'ecg'], ['caso', 'pcr-fv'], ['caso', 'anafilaxia'], ['tema', 'via-aerea'], ['caso', 'trauma'], ['tema', 'avc-fisio'], ['caso', 'avc'], ['quiz', 'emergencia']] },
    { id: 'farmaco', icon: '💊', nome: 'Farmacologia segura', desc: 'Cinética, compatibilidade, alta vigilância e cálculo', cor: '#a855f7',
      passos: [['tema', 'farmacocinetica'], ['tema', 'compatibilidade'], ['tema', 'antimicrobianos-farmaco'], ['tema', 'insulina'], ['tema', 'coagulacao'], ['caso', 'dva-bomba'], ['caso', 'dose-ped'], ['caso', 'kcl'], ['quiz', 'farmaco'], ['quiz', 'seguranca']] },
    { id: 'metabolico', icon: '⚖️', nome: 'Ácido-base, eletrólitos e rim', desc: 'Gasometria, sódio, potássio e lesão renal', cor: '#14b8a6',
      passos: [['tema', 'acidobase'], ['formula', 'ag'], ['formula', 'winter'], ['tema', 'sodio'], ['tema', 'potassio'], ['caso', 'hiperk'], ['tema', 'lra'], ['caso', 'cad'], ['quiz', 'clinica']] },
    { id: 'materno', icon: '🤰', nome: 'Materno-infantil', desc: 'Gestação, obstetrícia de risco e a criança grave', cor: '#ec4899',
      passos: [['tema', 'gestacao-fisio'], ['caso', 'eclampsia'], ['caso', 'hpp'], ['quiz', 'obstetricia'], ['tema', 'crianca-fisio'], ['formula', 'holliday'], ['caso', 'desidratacao'], ['caso', 'bronquiolite'], ['quiz', 'pediatria']] },
    { id: 'integral', icon: '🩹', nome: 'Pele, dor e infecção', desc: 'Cicatrização, queimaduras, dor e controle de infecção', cor: '#f97316',
      passos: [['tema', 'cicatrizacao'], ['caso', 'lpp'], ['tema', 'queimadura-fisio'], ['caso', 'queimado'], ['tema', 'dor'], ['tema', 'cadeia-transmissao'], ['caso', 'tb'], ['quiz', 'infeccao'], ['quiz', 'feridas']] },
    { id: 'neuro', icon: '🧠', nome: 'Neurológico', desc: 'Pressão intracraniana, AVC, delirium e convulsão', cor: '#06b6d4',
      passos: [['tema', 'pic'], ['formula', 'ppc'], ['caso', 'tce'], ['tema', 'avc-fisio'], ['tema', 'delirium-fisio'], ['caso', 'delirium'], ['caso', 'estado-mal'], ['quiz', 'neuro']] }
  ];

  // ctx: { temasLidos: [ids], formulasUsadas: [ids], casos: {id: …}, quiz: {area: …} }
  function passoFeito(p, ctx) {
    if (p[0] === 'tema') return (ctx.temasLidos || []).indexOf(p[1]) >= 0;
    if (p[0] === 'formula') return (ctx.formulasUsadas || []).indexOf(p[1]) >= 0;
    if (p[0] === 'caso') return !!(ctx.casos || {})[p[1]];
    if (p[0] === 'quiz') return !!(ctx.quiz || {})[p[1]];
    return false;
  }
  function progressoTrilha(t, ctx) {
    var feitos = t.passos.filter(function (p) { return passoFeito(p, ctx); }).length;
    var prox = t.passos.filter(function (p) { return !passoFeito(p, ctx); })[0] || null;
    return { feitos: feitos, total: t.passos.length, pct: Math.round(feitos / t.passos.length * 100), proximo: prox };
  }

  // ---------- flashcards ----------
  var BARALHOS = [['siglas', '🔤', 'Siglas e termos'], ['formulas', '🧮', 'Fórmulas'], ['valores', '📏', 'Valores e parâmetros'], ['quiz', '❓', 'Perguntas do quiz']];
  function cartas(deck, CI, SIM) {
    if (deck === 'siglas') return CI.GLOSSARIO.map(function (g) { return { id: 'siglas:' + g[0], frente: g[0], verso: g[1] }; });
    if (deck === 'formulas') return CI.FORMULAS.map(function (f) { return { id: 'formulas:' + f.id, frente: f.nome, verso: f.expr, extra: 'Referência: ' + f.ref }; });
    if (deck === 'valores') {
      var out = [];
      CI.TEMAS.forEach(function (t) { t.valores.forEach(function (v) { out.push({ id: 'valores:' + t.id + ':' + v[0], frente: v[0], verso: v[1], extra: t.nome }); }); });
      return out;
    }
    if (deck === 'quiz') {
      var q = [];
      SIM.AREAS.forEach(function (a) { SIM.QUIZ[a[0]].q.forEach(function (x) { q.push({ id: 'quiz:' + x[0], frente: x[0], verso: x[1][x[2]], extra: x[3] }); }); });
      return q;
    }
    return [];
  }
  var INTERVALOS = [0, 0, 1, 3, 7, 21]; // dias até a próxima revisão, por caixa (1 a 5); índice 0 não usado
  function addDias(iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function responder(estado, acertou, hoje) {
    var cx = estado && estado.cx ? estado.cx : 1;
    cx = acertou ? Math.min(5, cx + 1) : 1;
    return { cx: cx, prox: addDias(hoje, acertou ? INTERVALOS[cx] : 0), visto: hoje };
  }
  function devida(estado, hoje) { return !estado || !estado.prox || estado.prox <= hoje; }
  function sessao(lista, estados, hoje, limite) {
    var novas = [], revisar = [];
    lista.forEach(function (c) { var e = estados[c.id]; if (!e) novas.push(c); else if (devida(e, hoje)) revisar.push(c); });
    revisar.sort(function (a, b) { return (estados[a.id].cx - estados[b.id].cx) || (estados[a.id].prox < estados[b.id].prox ? -1 : 1); });
    return revisar.concat(novas).slice(0, limite || 20);
  }
  function resumoBaralho(lista, estados, hoje) {
    var r = { total: lista.length, novas: 0, devidas: 0, dominadas: 0 };
    lista.forEach(function (c) { var e = estados[c.id]; if (!e) r.novas++; else { if (devida(e, hoje)) r.devidas++; if (e.cx >= 4) r.dominadas++; } });
    return r;
  }

  // ---------- sequência de dias de estudo ----------
  function registrarDia(dias, hoje) { var d = (dias || []).filter(function (x) { return x !== hoje; }); d.push(hoje); d.sort(); return d.slice(-120); }
  function sequencia(dias, hoje) {
    var set = {}; (dias || []).forEach(function (d) { set[d] = 1; });
    var n = 0, d = set[hoje] ? hoje : addDias(hoje, -1);
    while (set[d]) { n++; d = addDias(d, -1); }
    return n;
  }

  var api = { TRILHAS: TRILHAS, passoFeito: passoFeito, progressoTrilha: progressoTrilha, BARALHOS: BARALHOS, cartas: cartas, responder: responder, devida: devida, sessao: sessao, resumoBaralho: resumoBaralho, registrarDia: registrarDia, sequencia: sequencia, addDias: addDias };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Estudo = api;
})(this);
