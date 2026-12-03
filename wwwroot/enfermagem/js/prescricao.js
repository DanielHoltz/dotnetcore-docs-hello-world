/*
 * Plantonista — montar e validar uma prescrição (Medicina e Farmácia).
 * Só usa os dados que o app já tem: interações e incompatibilidades (doses.js → INTERACOES),
 * grupos de classe (GRUPOS), alergias (ALERGIAS), ajuste renal (DOSES[id].renal),
 * via exclusiva (VIA_EXCLUSIVA), antídotos (ANTIDOTOS) e a marcação de alta vigilância do bulário.
 * Não sugere doses novas nem decide conduta: aponta o que conferir.
 * Fica só no aparelho; nunca inclui nome, leito ou documento do paciente.
 */
(function (root) {
  'use strict';

  var GRUPO_NOME = {
    penicilina: 'penicilinas', cefalosporina: 'cefalosporinas', carbapenem: 'carbapenêmicos', aminoglicosideo: 'aminoglicosídeos',
    quinolona: 'quinolonas', opioide: 'opioides', benzodiazepinico: 'benzodiazepínicos', dipirona: 'dipirona', glicopeptideo: 'glicopeptídeos',
    lincosamida: 'lincosamidas', imidazol: 'imidazólicos', sulfa: 'sulfonamidas', aine: 'anti-inflamatórios não esteroides (AINE)',
    macrolideo: 'macrolídeos', oxazolidinona: 'oxazolidinonas', azol: 'antifúngicos azólicos'
  };
  var PESO = { grave: 0, moderada: 1, info: 2 };
  var VIAS = ['EV', 'EV contínuo', 'IM', 'SC', 'VO', 'SNE/SNG', 'Inalatória', 'Retal', 'Tópica'];

  function grupoDe(id, GRUPOS) { for (var g in GRUPOS) if (GRUPOS[g].indexOf(id) >= 0) return g; return null; }
  function ehEV(it) { return /^EV/.test(it.via || ''); }

  /**
   * itens: [{ id, nome, dose, via, intervalo, diluicao?, tempo?, obs? }]
   * ctx:   { clcr?: número, alergias?: [ids de DB.ALERGIAS] }
   * opts:  { P: Paciente, hv: fn(id) → bool, nome: fn(id) → texto }
   * → [{ sev: 'grave'|'moderada'|'info', tipo, txt, ids: [] }]
   */
  function validar(itens, ctx, DB, opts) {
    opts = opts || {}; ctx = ctx || {};
    var P = opts.P || root.Paciente, nome = opts.nome || function (id) { return id; }, out = [];
    function gr(id) { return grupoDe(id, DB.GRUPOS) || (opts.grupo ? opts.grupo(id) || null : null); }
    var comId = itens.filter(function (it) { return !!it.id; });
    var ids = []; comId.forEach(function (it) { if (it.id && ids.indexOf(it.id) < 0) ids.push(it.id); });

    // 1. alergias do paciente
    (ctx.alergias || []).forEach(function (aid) {
      var a = DB.ALERGIAS.filter(function (x) { return x.id === aid; })[0];
      if (!a) return;
      ids.forEach(function (id) {
        var g = gr(id);
        if (!g) return;
        if (a.grupos.indexOf(g) >= 0) out.push({ sev: 'grave', tipo: 'Alergia', txt: 'Paciente alérgico a ' + a.nome.toLowerCase() + ': ' + nome(id) + ' pertence ao grupo. Não liberar sem reavaliação do prescritor.', ids: [id] });
        else if (a.cruzada && a.cruzada.grupos.indexOf(g) >= 0) out.push({ sev: 'moderada', tipo: 'Alergia (reação cruzada)', txt: nome(id) + ' — ' + a.cruzada.txt, ids: [id] });
      });
    });

    // 2. duplicidade: mesmo medicamento ou mesmo grupo
    var vistos = {};
    comId.forEach(function (it) { if (it.id) vistos[it.id] = (vistos[it.id] || 0) + 1; });
    Object.keys(vistos).forEach(function (id) {
      if (vistos[id] > 1) out.push({ sev: 'grave', tipo: 'Duplicidade', txt: nome(id) + ' aparece ' + vistos[id] + ' vezes na prescrição. Confirmar se é intencional (ex.: dose de ataque + manutenção).', ids: [id] });
    });
    var porGrupo = {};
    ids.forEach(function (id) { var g = gr(id); if (g) (porGrupo[g] = porGrupo[g] || []).push(id); });
    Object.keys(porGrupo).forEach(function (g) {
      if (porGrupo[g].length > 1) out.push({ sev: 'moderada', tipo: 'Duplicidade terapêutica', txt: 'Mais de um medicamento do grupo ' + (GRUPO_NOME[g] || g) + ': ' + porGrupo[g].map(nome).join(', ') + '. Confirmar a indicação de cada um.', ids: porGrupo[g].slice() });
    });

    // 3. interações e incompatibilidades cadastradas
    if (P && ids.length > 1) P.interacoesMaleta(ids, DB).forEach(function (r) {
      var envolvidos = r.a.concat(r.b).filter(function (x, i, arr) { return arr.indexOf(x) === i; });
      out.push({ sev: r.sev === 'grave' ? 'grave' : r.sev === 'info' ? 'info' : 'moderada', tipo: r.tipo, txt: (r.mesmoGrupo ? r.a.map(nome).join(' + ') : r.a.map(nome).join(', ') + ' + ' + r.b.map(nome).join(', ')) + ': ' + r.txt, ids: envolvidos });
    });

    // 4. função renal
    var semClcr = [];
    ids.forEach(function (id) {
      var d = DB.DOSES[id]; if (!d || !d.renal) return;
      if (ctx.clcr > 0) { if (ctx.clcr < d.renal.clcr) out.push({ sev: 'moderada', tipo: 'Ajuste renal', txt: nome(id) + ' (ClCr ≈ ' + Math.round(ctx.clcr) + ' mL/min): ' + d.renal.txt, ids: [id] }); }
      else semClcr.push(id);
    });
    if (semClcr.length) out.push({ sev: 'info', tipo: 'Função renal', txt: 'Informe o ClCr para conferir o ajuste de: ' + semClcr.map(nome).join(', ') + '.', ids: semClcr });

    // 5. via exclusiva (só importa se houver outro EV)
    var ev = itens.filter(ehEV);
    if (ev.length > 1) ev.forEach(function (it) {
      if (it.id && DB.VIA_EXCLUSIVA[it.id]) out.push({ sev: 'moderada', tipo: 'Via exclusiva', txt: nome(it.id) + ': ' + DB.VIA_EXCLUSIVA[it.id], ids: [it.id] });
    });

    // 6. alta vigilância
    var hv = opts.hv ? ids.filter(opts.hv) : [];
    if (hv.length) out.push({ sev: 'info', tipo: 'Alta vigilância', txt: hv.map(nome).join(', ') + ': dupla checagem independente no preparo e na administração.', ids: hv });

    // 7. antídotos e reversores
    ids.forEach(function (id) {
      var a = DB.ANTIDOTOS[id];
      if (typeof a === 'string' && ids.indexOf(a) < 0) out.push({ sev: 'info', tipo: 'Antídoto', txt: nome(id) + ': antídoto/reversor ' + nome(a) + ' — confirmar disponibilidade no setor.', ids: [id] });
      else if (a && a.nome) out.push({ sev: 'info', tipo: 'Antídoto', txt: nome(id) + ': reversor ' + a.nome + ' — confirmar disponibilidade no serviço.', ids: [id] });
    });

    return out.sort(function (a, b) { return PESO[a.sev] - PESO[b.sev]; });
  }

  // Classes terapêuticas para navegar na hora de prescrever (a ordem das regras importa)
  var CLASSES = [
    { id: 'antimicrobianos', ic: '🦠', nome: 'Antibióticos e antimicrobianos', re: /antibi|antimicrob|antif[uú]ng|antiviral/i },
    { id: 'analgesia', ic: '💊', nome: 'Analgésicos, opioides e anti-inflamatórios', re: /analg|aine|opioide/i },
    { id: 'antiemeticos', ic: '🤢', nome: 'Antieméticos e gastrointestinais', re: /antiem|bomba de pr[oó]tons|antiespasm/i },
    { id: 'sedacao', ic: '😴', nome: 'Sedação, anestesia e bloqueio neuromuscular', re: /benzodiaz|sedativo|hipn[oó]tico|dissociativo|bloqueador neuro/i },
    { id: 'cardio', ic: '🫀', nome: 'Cardiovascular e vasoativos', re: /vasopress|inotr|vasodilat|anti-hipert|antiarr|anticolin|diur[eé]tico/i },
    { id: 'coagulacao', ic: '🩸', nome: 'Anticoagulação e hemostasia', re: /anticoag|antifibrin/i },
    { id: 'eletrolitos', ic: '🧂', nome: 'Eletrólitos e soluções', re: /eletr[oó]lito|alcalin|hipert[oô]nico/i },
    { id: 'hormonios', ic: '🧬', nome: 'Corticoides, insulina e hormônios', re: /corticos|hipoglic|uterot/i },
    { id: 'neuro', ic: '🧠', nome: 'Neurologia e saúde mental', re: /anticonvuls|antipsic|antidepress/i },
    { id: 'alergia', ic: '🤧', nome: 'Antialérgicos', re: /anti-?histam/i },
    { id: 'respiratorio', ic: '🫁', nome: 'Respiratório (asma e DPOC)', re: /broncodilat/i },
    { id: 'antidotos', ic: '🛟', nome: 'Antídotos e reversores', re: /ant[ií]doto/i },
    { id: 'outros', ic: '📦', nome: 'Outros', re: /.*/ }
  ];
  /** Classe terapêutica de um medicamento do bulário, pela descrição da classe. */
  function classeDe(classe) {
    var c = String(classe || '');
    var ordem = ['coagulacao', 'antidotos'].concat(CLASSES.map(function (x) { return x.id; }));  // reversores antes das classes que eles revertem
    for (var i = 0; i < ordem.length; i++) { var k = CLASSES.filter(function (x) { return x.id === ordem[i]; })[0]; if (k.re.test(c)) return k; }
    return CLASSES[CLASSES.length - 1];
  }
  /** Agrupa os medicamentos por classe terapêutica, na ordem de CLASSES, sem grupos vazios. */
  function porClasse(drugs) {
    return CLASSES.map(function (c) {
      return { id: c.id, ic: c.ic, nome: c.nome, itens: drugs.filter(function (d) { return ((d.cls ? CLASSES.filter(function (k) { return k.id === d.cls; })[0] : null) || classeDe(d.classe)) === c; }) };
    }).filter(function (g) { return g.itens.length; });
  }

  function contar(alertas) {
    var c = { grave: 0, moderada: 0, info: 0 };
    alertas.forEach(function (a) { c[a.sev]++; });
    return c;
  }

  /** Drogas com ajuste renal no app; ajustar = true quando o ClCr está abaixo do limite. */
  function ajusteRenal(clcr, DB, nome) {
    nome = nome || function (id) { return id; };
    return Object.keys(DB.DOSES).filter(function (id) { return DB.DOSES[id].renal; }).map(function (id) {
      var r = DB.DOSES[id].renal;
      return { id: id, nome: nome(id), limite: r.clcr, txt: r.txt, ajustar: clcr > 0 ? clcr < r.clcr : null };
    }).sort(function (a, b) {
      if (a.ajustar !== b.ajustar) return a.ajustar ? -1 : 1;
      return a.nome.localeCompare(b.nome, 'pt-BR');
    });
  }

  /** Estágio KDIGO pela taxa de filtração (aproximação pelo ClCr). */
  function estagioRenal(clcr) {
    if (!(clcr > 0)) return null;
    return clcr >= 90 ? 'G1 (≥ 90)' : clcr >= 60 ? 'G2 (60–89)' : clcr >= 45 ? 'G3a (45–59)' : clcr >= 30 ? 'G3b (30–44)' : clcr >= 15 ? 'G4 (15–29)' : 'G5 (< 15)';
  }

  function dataHora(agora) {
    var d = agora || new Date();
    return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
  function linhaItem(it, i) {
    if (it.posologia) return (i + 1) + '. ' + it.nome + (it.apres ? ' ' + it.apres : '') + (it.quantidade ? ' — ' + it.quantidade : '') + ': ' + it.posologia;
    return (i + 1) + '. ' + it.nome + (it.dose ? ' ' + it.dose : '') + (it.via ? ' ' + it.via : '') +
      (it.diluicao ? ', diluído ' + it.diluicao : '') + (it.tempo ? ', infundir em ' + it.tempo : '') +
      (it.intervalo ? ' — ' + it.intervalo : '') + '.' + (it.obs ? ' ' + it.obs + (/[.!?]$/.test(it.obs) ? '' : '.') : '');
  }

  var TITULO = { medicina: 'Prescrição sugerida', farmacia: 'Resumo para validação farmacêutica', enfermagem: 'Conferência da prescrição', estudante: 'Estudo da prescrição' };

  /** Texto pronto da prescrição no formato da área. */
  function texto(itens, alertas, formatoId, ctx, agora, nomesAlergia) {
    var f = TITULO[formatoId] ? formatoId : 'medicina', L = [], c = contar(alertas);
    ctx = ctx || {};
    L.push(TITULO[f] + ' — ' + itens.length + ' ' + (itens.length === 1 ? 'item' : 'itens'));
    var al = (nomesAlergia || []).length ? 'Alergias: ' + nomesAlergia.join(', ') : 'Alergias: nenhuma informada';
    if (f === 'farmacia') {
      L.push('Paciente: ' + (ctx.clcr > 0 ? 'ClCr ≈ ' + Math.round(ctx.clcr) + ' mL/min' + (ctx.clcrMetodo ? ' (' + ctx.clcrMetodo + ')' : '') : 'ClCr não informado') + ' · ' + al);
    } else L.push(al);
    L.push('');
    itens.forEach(function (it, i) { L.push(linhaItem(it, i)); });
    var relevantes = alertas.filter(function (a) { return a.sev !== 'info' || f !== 'medicina'; });
    if (f === 'medicina') {
      if (c.grave || c.moderada) { L.push(''); L.push('Conferir antes de assinar:'); relevantes.forEach(function (a) { L.push('• ' + a.tipo + ': ' + a.txt); }); }
      L.push(''); L.push('Assinatura e carimbo: ____________________');
    } else if (f === 'farmacia') {
      L.push('');
      L.push('Triagem: ' + c.grave + ' grave(s), ' + c.moderada + ' moderada(s), ' + c.info + ' informativa(s).');
      relevantes.forEach(function (a) { L.push('• [' + (a.sev === 'grave' ? 'GRAVE' : a.sev === 'moderada' ? 'Moderada' : 'Info') + '] ' + a.tipo + ': ' + a.txt); });
      L.push('Intervenção farmacêutica: ____________________');
      L.push('Situação: ( ) Validada  ( ) Validada com ressalvas  ( ) Aguardando o prescritor');
      L.push('Validado por: ____________________');
    } else if (f === 'enfermagem') {
      if (relevantes.length) { L.push(''); L.push('Pontos de atenção:'); relevantes.forEach(function (a) { L.push('• ' + a.tipo + ': ' + a.txt); }); }
      L.push('Conferido por: ____________  Horário: ____');
    } else {
      L.push(''); L.push('O que foi checado e por quê:');
      relevantes.forEach(function (a) { L.push('• ' + a.tipo + ' — ' + a.txt); });
      L.push('• Duplicidade, alergia, interação, função renal, via exclusiva e alta vigilância são as checagens básicas da validação farmacêutica.');
    }
    L.push('');
    L.push('Gerado no Plantonista em ' + dataHora(agora) + '. Apoio à conferência; não substitui a avaliação do prescritor e do farmacêutico.');
    return L.join('\n');
  }

  var api = { VIAS: VIAS, CLASSES: CLASSES, classeDe: classeDe, porClasse: porClasse, GRUPO_NOME: GRUPO_NOME, validar: validar, contar: contar, ajusteRenal: ajusteRenal, estagioRenal: estagioRenal, texto: texto, linhaItem: linhaItem };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Prescricao = api;
})(this);
