/*
 * Plantonista — recursos de estudo: trilhas guiadas, flashcards com revisão espaçada (caixas de Leitner) e sequência de dias de estudo.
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
  var cartas = function (deck, CI, SIM) {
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

  // ---------- baralhos extras a partir do conteúdo de consulta ----------
  BARALHOS.push(['drogas', '💊', 'Medicamentos: classe e diluição'], ['escalas', '📋', 'Escalas: para que servem'], ['protocolos', '📑', 'Protocolos em uma frase']);
  var cartasBase = cartas;
  cartas = function (deck, CI, SIM, X) {
    X = X || {};
    if (deck === 'drogas') return (X.drogas || []).map(function (d) { var dil = d.diluicao ? String(d.diluicao) : ''; return { id: 'drogas:' + d.id, frente: d.nome, verso: d.classe, extra: dil ? 'Diluição: ' + (dil.length > 180 ? dil.slice(0, 180) + '…' : dil) : '' }; });
    if (deck === 'escalas') return (X.escalas || []).map(function (s) { return { id: 'escalas:' + s.id, frente: s.nome, verso: s.desc }; });
    if (deck === 'protocolos') return (X.protocolos || []).map(function (p) { return { id: 'protocolos:' + p.id, frente: p.nome, verso: p.resumo }; });
    return cartasBase(deck, CI, SIM);
  };

  // ---------- modo prova (simulado) ----------
  function montarProva(SIM, n, areas, rnd) {
    var r = rnd || Math.random, pool = [];
    SIM.AREAS.forEach(function (a) { if (!areas || !areas.length || areas.indexOf(a[0]) >= 0) SIM.QUIZ[a[0]].q.forEach(function (q) { pool.push({ area: a[0], q: q }); }); });
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    return pool.slice(0, Math.min(n, pool.length));
  }
  // respostas[i] = índice da alternativa original escolhida (ou null)
  function corrigirProva(itens, respostas) {
    var porArea = {}, acertos = 0;
    itens.forEach(function (it, i) {
      var ok = respostas[i] === it.q[2]; if (ok) acertos++;
      var pa = porArea[it.area] || (porArea[it.area] = { a: 0, t: 0 }); pa.t++; if (ok) pa.a++;
    });
    return { acertos: acertos, total: itens.length, pct: itens.length ? Math.round(acertos / itens.length * 100) : 0, porArea: porArea };
  }

  // ---------- calendário de estudo (mapa de calor) ----------
  function calendario(dias, hoje, semanas) {
    var set = {}; (dias || []).forEach(function (d) { set[d] = 1; });
    var dt = new Date(hoje + 'T12:00:00Z'), dow = dt.getUTCDay(), fim = addDias(hoje, 6 - dow), ini = addDias(fim, -(7 * (semanas || 12)) + 1), out = [], sem = [];
    for (var d = ini; d <= fim; d = addDias(d, 1)) { sem.push({ data: d, ativo: !!set[d], futuro: d > hoje }); if (sem.length === 7) { out.push(sem); sem = []; } }
    return out;
  }

  // ---------- backup do estudo ----------
  var CHAVES_ESTUDO = ['notas', 'flash', 'estudoDias', 'temasLidos', 'simProg', 'treino', 'ciFormVals', 'provas'];
  function ehObj(o) { return o && typeof o === 'object' && !Array.isArray(o); }
  function limparEstudo(e) {
    var o = {};
    if (!ehObj(e)) return o;
    if (ehObj(e.notas)) { o.notas = {}; Object.keys(e.notas).slice(0, 200).forEach(function (k) { var n = e.notas[k]; if (ehObj(n) && typeof n.t === 'string' && k.length <= 60) o.notas[k] = { t: n.t.slice(0, 20000), d: typeof n.d === 'string' ? n.d.slice(0, 30) : '' }; }); }
    if (ehObj(e.flash)) { o.flash = {}; Object.keys(e.flash).slice(0, 5000).forEach(function (k) { var f = e.flash[k]; if (ehObj(f) && f.cx >= 1 && f.cx <= 5 && /^\d{4}-\d{2}-\d{2}$/.test(f.prox || '')) o.flash[k.slice(0, 300)] = { cx: Math.round(f.cx), prox: f.prox, visto: /^\d{4}-\d{2}-\d{2}$/.test(f.visto || '') ? f.visto : f.prox }; }); }
    ['estudoDias'].forEach(function (k) { if (Array.isArray(e[k])) o[k] = e[k].filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); }).slice(-400); });
    if (Array.isArray(e.temasLidos)) o.temasLidos = e.temasLidos.filter(function (x) { return typeof x === 'string' && x.length <= 60; }).slice(0, 300);
    if (ehObj(e.simProg) && ehObj(e.simProg.quiz) && ehObj(e.simProg.casos)) o.simProg = { quiz: num2(e.simProg.quiz), casos: num2(e.simProg.casos) };
    if (ehObj(e.treino)) o.treino = num2(e.treino);
    if (ehObj(e.ciFormVals)) { o.ciFormVals = {}; Object.keys(e.ciFormVals).slice(0, 200).forEach(function (k) { var v = e.ciFormVals[k]; if (ehObj(v)) { o.ciFormVals[k] = {}; Object.keys(v).slice(0, 10).forEach(function (c) { if (typeof v[c] === 'number' && isFinite(v[c])) o.ciFormVals[k][c] = v[c]; }); } }); }
    if (Array.isArray(e.provas)) o.provas = e.provas.filter(ehObj).slice(-30).map(function (p) { return { data: String(p.data || '').slice(0, 30), n: +p.n || 0, acertos: +p.acertos || 0, pct: +p.pct || 0, seg: +p.seg || 0 }; });
    return o;
  }
  function num2(obj) { var o = {}; Object.keys(obj).slice(0, 300).forEach(function (k) { var r = obj[k]; if (ehObj(r)) { o[k] = {}; Object.keys(r).forEach(function (c) { if (typeof r[c] === 'number' && isFinite(r[c])) o[k][c] = r[c]; else if (typeof r[c] === 'string' && r[c].length <= 30) o[k][c] = r[c]; }); } }); return o; }
  function maiorPor(a, b, campo) { var o = {}; Object.keys(a || {}).forEach(function (k) { o[k] = a[k]; }); Object.keys(b || {}).forEach(function (k) { if (!o[k] || (+b[k][campo] || 0) > (+o[k][campo] || 0)) o[k] = b[k]; }); return o; }
  // mescla o estudo importado com o do aparelho sem perder nada: une listas, fica com o melhor resultado e com a revisão/anotação mais recente
  function mesclarEstudo(local, ent) {
    local = local || {}; ent = limparEstudo(ent); var o = {};
    o.estudoDias = uniao(local.estudoDias, ent.estudoDias).sort().slice(-400);
    o.temasLidos = uniao(local.temasLidos, ent.temasLidos);
    o.notas = {}; [local.notas || {}, ent.notas || {}].forEach(function (n) { Object.keys(n).forEach(function (k) { if (!o.notas[k] || (n[k].d || '') > (o.notas[k].d || '')) o.notas[k] = n[k]; }); });
    o.flash = {}; [local.flash || {}, ent.flash || {}].forEach(function (f) { Object.keys(f).forEach(function (k) { if (!o.flash[k] || (f[k].visto || '') > (o.flash[k].visto || '')) o.flash[k] = f[k]; }); });
    var ls = local.simProg || { quiz: {}, casos: {} }, es = ent.simProg || { quiz: {}, casos: {} };
    o.simProg = { quiz: maiorPor(ls.quiz, es.quiz, 'best'), casos: maiorPor(ls.casos, es.casos, 'best') };
    o.treino = maiorPor(local.treino, ent.treino, 'best');
    o.ciFormVals = {}; [ent.ciFormVals || {}, local.ciFormVals || {}].forEach(function (f) { Object.keys(f).forEach(function (k) { o.ciFormVals[k] = f[k]; }); });
    o.provas = (local.provas || []).concat((ent.provas || []).filter(function (p) { return !(local.provas || []).some(function (q) { return q.data === p.data; }); })).sort(function (a, b) { return a.data < b.data ? -1 : 1; }).slice(-30);
    return o;
  }
  function uniao(a, b) { var o = (a || []).slice(); (b || []).forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); }); return o; }

  var api = { TRILHAS: TRILHAS, passoFeito: passoFeito, progressoTrilha: progressoTrilha, BARALHOS: BARALHOS, cartas: cartas, responder: responder, devida: devida, sessao: sessao, resumoBaralho: resumoBaralho, registrarDia: registrarDia, sequencia: sequencia, addDias: addDias, montarProva: montarProva, corrigirProva: corrigirProva, calendario: calendario, CHAVES_ESTUDO: CHAVES_ESTUDO, limparEstudo: limparEstudo, mesclarEstudo: mesclarEstudo };
  api.cartas = function () { return cartas.apply(null, arguments); };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Estudo = api;
})(this);
