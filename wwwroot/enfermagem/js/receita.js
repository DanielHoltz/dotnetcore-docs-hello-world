/*
 * Plantonista — receituário (consultório, pronto atendimento e alta hospitalar).
 * Monta a posologia a partir de campos (quantidade, forma, via, intervalo, duração),
 * calcula a quantidade total e separa a receita pelo tipo exigido na legislação:
 *   • receita simples;
 *   • antimicrobianos: receita em 2 vias, retenção da 1ª e validade de 10 dias (RDC Anvisa nº 471/2021);
 *   • Receita de Controle Especial em 2 vias para a lista C1 e para os adendos da lista A2 (Portaria SVS/MS nº 344/1998);
 *   • listas A e B: Notificação de Receita (talonário numerado da Vigilância Sanitária) — o app não imprime.
 * A lista de medicamentos traz só nome, concentração e forma farmacêutica (sem doses sugeridas):
 * a posologia é do prescritor. Classificação das listas: confira sempre a atualização vigente da Portaria 344.
 */
(function (root) {
  'use strict';

  // [id, nome, apresentação, forma, via, classe terapêutica, grupo (alergia/duplicidade), id no banco de doses, controle]
  var LISTA = [
    ['dipirona-500-comp', 'Dipirona', '500 mg comprimido', 'comprimido', 'VO', 'analgesia', 'dipirona', 'dipirona'],
    ['dipirona-gotas', 'Dipirona', '500 mg/mL solução oral (gotas)', 'gota', 'VO', 'analgesia', 'dipirona', 'dipirona'],
    ['paracetamol-500', 'Paracetamol', '500 mg comprimido', 'comprimido', 'VO', 'analgesia'],
    ['paracetamol-750', 'Paracetamol', '750 mg comprimido', 'comprimido', 'VO', 'analgesia'],
    ['paracetamol-gotas', 'Paracetamol', '200 mg/mL solução oral (gotas)', 'gota', 'VO', 'analgesia'],
    ['ibuprofeno-600', 'Ibuprofeno', '600 mg comprimido', 'comprimido', 'VO', 'analgesia', 'aine'],
    ['ibuprofeno-gotas', 'Ibuprofeno', '50 mg/mL suspensão oral (gotas)', 'gota', 'VO', 'analgesia', 'aine'],
    ['tramadol-50', 'Tramadol', '50 mg cápsula', 'cápsula', 'VO', 'analgesia', 'opioide', 'tramadol', 'A2'],
    ['amoxicilina-500', 'Amoxicilina', '500 mg cápsula', 'cápsula', 'VO', 'antimicrobianos', 'penicilina', '', 'atb'],
    ['amoxicilina-susp', 'Amoxicilina', '250 mg/5 mL suspensão oral', 'mL', 'VO', 'antimicrobianos', 'penicilina', '', 'atb'],
    ['amoxi-clav-875', 'Amoxicilina + clavulanato de potássio', '875 mg + 125 mg comprimido', 'comprimido', 'VO', 'antimicrobianos', 'penicilina', '', 'atb'],
    ['azitromicina-500', 'Azitromicina', '500 mg comprimido', 'comprimido', 'VO', 'antimicrobianos', 'macrolideo', '', 'atb'],
    ['azitromicina-susp', 'Azitromicina', '200 mg/5 mL suspensão oral', 'mL', 'VO', 'antimicrobianos', 'macrolideo', '', 'atb'],
    ['cefalexina-500', 'Cefalexina', '500 mg cápsula', 'cápsula', 'VO', 'antimicrobianos', 'cefalosporina', '', 'atb'],
    ['cefalexina-susp', 'Cefalexina', '250 mg/5 mL suspensão oral', 'mL', 'VO', 'antimicrobianos', 'cefalosporina', '', 'atb'],
    ['ciprofloxacino-500', 'Ciprofloxacino', '500 mg comprimido', 'comprimido', 'VO', 'antimicrobianos', 'quinolona', 'ciprofloxacino', 'atb'],
    ['levofloxacino-500', 'Levofloxacino', '500 mg comprimido', 'comprimido', 'VO', 'antimicrobianos', 'quinolona', 'levofloxacino', 'atb'],
    ['smx-tmp-comp', 'Sulfametoxazol + trimetoprima', '400 mg + 80 mg comprimido', 'comprimido', 'VO', 'antimicrobianos', 'sulfa', 'smx-tmp', 'atb'],
    ['nitrofurantoina-100', 'Nitrofurantoína', '100 mg cápsula', 'cápsula', 'VO', 'antimicrobianos', '', '', 'atb'],
    ['metronidazol-400', 'Metronidazol', '400 mg comprimido', 'comprimido', 'VO', 'antimicrobianos', 'imidazol', 'metronidazol', 'atb'],
    ['clindamicina-300', 'Clindamicina', '300 mg cápsula', 'cápsula', 'VO', 'antimicrobianos', 'lincosamida', 'clindamicina', 'atb'],
    ['doxiciclina-100', 'Doxiciclina', '100 mg comprimido', 'comprimido', 'VO', 'antimicrobianos', '', '', 'atb'],
    ['penicilina-benzatina-amb', 'Benzilpenicilina benzatina', '1.200.000 UI pó para suspensão injetável', 'frasco-ampola', 'IM', 'antimicrobianos', 'penicilina', 'penicilina-benzatina', 'atb'],
    ['fluconazol-150', 'Fluconazol', '150 mg cápsula', 'cápsula', 'VO', 'antimicrobianos', 'azol', 'fluconazol'],
    ['ondansetrona-4', 'Ondansetrona', '4 mg comprimido orodispersível', 'comprimido', 'VO', 'antiemeticos', '', 'ondansetrona'],
    ['ondansetrona-8', 'Ondansetrona', '8 mg comprimido orodispersível', 'comprimido', 'VO', 'antiemeticos', '', 'ondansetrona'],
    ['metoclopramida-10', 'Metoclopramida', '10 mg comprimido', 'comprimido', 'VO', 'antiemeticos', '', 'metoclopramida'],
    ['bromoprida-10', 'Bromoprida', '10 mg cápsula', 'cápsula', 'VO', 'antiemeticos', '', 'bromoprida'],
    ['omeprazol-20', 'Omeprazol', '20 mg cápsula', 'cápsula', 'VO', 'antiemeticos', '', 'omeprazol'],
    ['pantoprazol-40', 'Pantoprazol', '40 mg comprimido', 'comprimido', 'VO', 'antiemeticos', '', 'pantoprazol'],
    ['escopolamina-10', 'Butilbrometo de escopolamina', '10 mg comprimido', 'comprimido', 'VO', 'antiemeticos', '', 'escopolamina'],
    ['simeticona-gotas', 'Simeticona', '75 mg/mL emulsão oral (gotas)', 'gota', 'VO', 'antiemeticos'],
    ['sro', 'Sais para reidratação oral', 'pó para solução oral (envelope)', 'envelope', 'VO', 'antiemeticos'],
    ['loperamida-2', 'Loperamida', '2 mg comprimido', 'comprimido', 'VO', 'antiemeticos'],
    ['loratadina-10', 'Loratadina', '10 mg comprimido', 'comprimido', 'VO', 'alergia'],
    ['loratadina-xarope', 'Loratadina', '1 mg/mL xarope', 'mL', 'VO', 'alergia'],
    ['dexclorfeniramina-2', 'Dexclorfeniramina', '2 mg comprimido', 'comprimido', 'VO', 'alergia'],
    ['prednisona-20', 'Prednisona', '20 mg comprimido', 'comprimido', 'VO', 'hormonios'],
    ['prednisona-5', 'Prednisona', '5 mg comprimido', 'comprimido', 'VO', 'hormonios'],
    ['prednisolona-sol', 'Prednisolona', '3 mg/mL solução oral', 'mL', 'VO', 'hormonios'],
    ['dexametasona-4', 'Dexametasona', '4 mg comprimido', 'comprimido', 'VO', 'hormonios', '', 'dexametasona'],
    ['metformina-850', 'Metformina', '850 mg comprimido', 'comprimido', 'VO', 'hormonios'],
    ['glibenclamida-5', 'Glibenclamida', '5 mg comprimido', 'comprimido', 'VO', 'hormonios'],
    ['levotiroxina-50', 'Levotiroxina', '50 mcg comprimido', 'comprimido', 'VO', 'hormonios'],
    ['losartana-50', 'Losartana', '50 mg comprimido', 'comprimido', 'VO', 'cardio'],
    ['enalapril-10', 'Enalapril', '10 mg comprimido', 'comprimido', 'VO', 'cardio'],
    ['anlodipino-5', 'Anlodipino', '5 mg comprimido', 'comprimido', 'VO', 'cardio'],
    ['hidroclorotiazida-25', 'Hidroclorotiazida', '25 mg comprimido', 'comprimido', 'VO', 'cardio'],
    ['atenolol-50', 'Atenolol', '50 mg comprimido', 'comprimido', 'VO', 'cardio'],
    ['carvedilol-625', 'Carvedilol', '6,25 mg comprimido', 'comprimido', 'VO', 'cardio'],
    ['furosemida-40', 'Furosemida', '40 mg comprimido', 'comprimido', 'VO', 'cardio', '', 'furosemida'],
    ['espironolactona-25', 'Espironolactona', '25 mg comprimido', 'comprimido', 'VO', 'cardio'],
    ['aas-100', 'Ácido acetilsalicílico', '100 mg comprimido', 'comprimido', 'VO', 'coagulacao'],
    ['sinvastatina-20', 'Sinvastatina', '20 mg comprimido', 'comprimido', 'VO', 'cardio'],
    ['atorvastatina-20', 'Atorvastatina', '20 mg comprimido', 'comprimido', 'VO', 'cardio'],
    ['salbutamol-spray', 'Salbutamol', '100 mcg/dose aerossol oral', 'jato', 'inalatória', 'respiratorio'],
    ['beclometasona-spray', 'Beclometasona', '250 mcg/dose aerossol oral', 'jato', 'inalatória', 'respiratorio'],
    ['clonazepam-2', 'Clonazepam', '2 mg comprimido', 'comprimido', 'VO', 'neuro', 'benzodiazepinico', '', 'B1'],
    ['clonazepam-gotas', 'Clonazepam', '2,5 mg/mL solução oral (gotas)', 'gota', 'VO', 'neuro', 'benzodiazepinico', '', 'B1'],
    ['diazepam-10', 'Diazepam', '10 mg comprimido', 'comprimido', 'VO', 'neuro', 'benzodiazepinico', 'diazepam', 'B1'],
    ['sertralina-50', 'Sertralina', '50 mg comprimido', 'comprimido', 'VO', 'neuro', '', '', 'C1'],
    ['fluoxetina-20', 'Fluoxetina', '20 mg cápsula', 'cápsula', 'VO', 'neuro', '', '', 'C1'],
    ['amitriptilina-25', 'Amitriptilina', '25 mg comprimido', 'comprimido', 'VO', 'neuro', '', '', 'C1'],
    ['carbamazepina-200', 'Carbamazepina', '200 mg comprimido', 'comprimido', 'VO', 'neuro', '', '', 'C1'],
    ['haloperidol-5', 'Haloperidol', '5 mg comprimido', 'comprimido', 'VO', 'neuro', '', 'haloperidol', 'C1'],
    ['sulfato-ferroso', 'Sulfato ferroso', '40 mg de ferro elementar comprimido', 'comprimido', 'VO', 'outros'],
    ['acido-folico-5', 'Ácido fólico', '5 mg comprimido', 'comprimido', 'VO', 'outros'],
    ['neomicina-bacitracina', 'Neomicina + bacitracina', 'pomada dermatológica', 'aplicação', 'tópica', 'outros'],
    ['miconazol-creme', 'Miconazol', '2% creme dermatológico', 'aplicação', 'tópica', 'outros']
  ].map(function (x) {
    return { id: 'amb:' + x[0], nome: x[1], apres: x[2], forma: x[3], via: x[4], cls: x[5], grupo: x[6] || '', ref: x[7] || '', ctrl: x[8] || '', classe: x[2] };
  });

  // Medicamentos do bulário hospitalar sujeitos a controle (Portaria SVS/MS nº 344/1998 e atualizações)
  var CONTROLE_HOSP = { morfina: 'A1', fentanil: 'A1', tramadol: 'A2', diazepam: 'B1', midazolam: 'B1', haloperidol: 'C1', cetamina: 'C1', fenitoina: 'C1' };

  var TIPOS = {
    simples: { nome: 'Receita simples', vias: 1, validade: '', obs: '' },
    atb: { nome: 'Receita de antimicrobiano', vias: 2, validade: '10 dias', obs: 'Antimicrobiano: receita em 2 vias, a 1ª fica retida na farmácia; validade de 10 dias a partir da emissão (RDC Anvisa nº 471/2021).' },
    especial: { nome: 'Receituário de Controle Especial', vias: 2, validade: '30 dias', obs: 'Controle especial (Portaria SVS/MS nº 344/1998, lista C1 e adendos da A2): 2 vias, 1ª retida na farmácia; validade de 30 dias; quantidade para até 60 dias de tratamento.' },
    notificacao: { nome: 'Notificação de Receita', vias: 0, validade: '30 dias', obs: 'Listas A (amarela) e B (azul): exigem a Notificação de Receita do talonário numerado da Vigilância Sanitária. O app não emite este documento.' }
  };
  var LISTA_NOME = { A1: 'Lista A1 — Notificação de Receita A (amarela)', A2: 'Lista A2', B1: 'Lista B1 — Notificação de Receita B (azul)', C1: 'Lista C1 — Receita de Controle Especial', atb: 'Antimicrobiano — RDC 471/2021' };

  var FORMAS = {
    comprimido: ['comprimido', 'comprimidos', 'Tomar', true], 'cápsula': ['cápsula', 'cápsulas', 'Tomar', true], gota: ['gota', 'gotas', 'Tomar', false],
    mL: ['mL', 'mL', 'Tomar', false], envelope: ['envelope', 'envelopes', 'Tomar', true], jato: ['jato', 'jatos', 'Inalar', false],
    'aplicação': ['aplicação', 'aplicações', 'Aplicar', false], ampola: ['ampola', 'ampolas', 'Aplicar', true], 'frasco-ampola': ['frasco-ampola', 'frascos-ampola', 'Aplicar', true]
  };
  var VIA_TXT = { VO: 'por via oral', SL: 'por via sublingual', IM: 'por via intramuscular', SC: 'por via subcutânea', EV: 'por via endovenosa', 'inalatória': 'por via inalatória', nasal: 'por via nasal', 'tópica': 'na região afetada', 'oftálmica': 'no(s) olho(s) afetado(s)', retal: 'por via retal' };
  var VIAS = ['VO', 'SL', 'IM', 'SC', 'EV', 'inalatória', 'nasal', 'tópica', 'oftálmica', 'retal'];
  // texto e número de doses por dia (null = não dá para calcular a quantidade)
  var INTERVALOS = [
    ['de 4 em 4 horas', 6], ['de 6 em 6 horas', 4], ['de 8 em 8 horas', 3], ['de 12 em 12 horas', 2], ['1 vez ao dia', 1], ['2 vezes ao dia', 2], ['3 vezes ao dia', 3],
    ['1 vez ao dia, pela manhã', 1], ['1 vez ao dia, à noite', 1], ['em dose única', 'unica'], ['se dor ou febre', null], ['se náuseas ou vômitos', null], ['se necessário', null]
  ];
  var USOS = [['oral', 'Uso oral', ['VO', 'SL']], ['injetavel', 'Uso injetável', ['IM', 'SC', 'EV']], ['inalatorio', 'Uso inalatório e nasal', ['inalatória', 'nasal']], ['topico', 'Uso tópico', ['tópica', 'oftálmica', 'retal']]];

  function porId(id) { for (var i = 0; i < LISTA.length; i++) if (LISTA[i].id === id) return LISTA[i]; return null; }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : NaN; }
  function fmtN(n) { return String(Math.round(n * 100) / 100).replace('.', ','); }
  function plural(forma, q) { var f = FORMAS[forma]; if (!f) return forma; return q > 1 ? f[1] : f[0]; }

  /** Tipo de controle de um item: 'A1' | 'A2' | 'B1' | 'C1' | 'atb' | ''. */
  function controleDe(it, ehAntibiotico) {
    if (!it) return '';
    if (it.ctrl) return it.ctrl;
    var a = porId(it.id); if (a) return a.ctrl;
    if (CONTROLE_HOSP[it.id]) return CONTROLE_HOSP[it.id];
    return ehAntibiotico && ehAntibiotico(it.id) ? 'atb' : '';
  }
  /** Em que documento o item vai: simples, atb, especial ou notificacao. A2 em comprimido/cápsula (adendo) vai na especial. */
  function tipoDoc(ctrl) { return ctrl === 'atb' ? 'atb' : ctrl === 'C1' || ctrl === 'A2' ? 'especial' : ctrl === 'A1' || ctrl === 'B1' ? 'notificacao' : 'simples'; }

  /** Quantidade total para formas contáveis: quantidade por dose × doses/dia × dias. */
  function quantidade(it) {
    var f = FORMAS[it.forma], q = num(it.qtdDose), iv = INTERVALOS.filter(function (x) { return x[0] === it.intervalo; })[0];
    if (!f || !f[3] || !(q > 0) || !iv) return null;
    if (iv[1] === 'unica') return { n: q, txt: fmtN(q) + ' ' + plural(it.forma, q) };
    var d = num(it.duracao);
    if (!(iv[1] > 0) || !(d > 0)) return null;
    var n = Math.ceil(q * iv[1] * d);
    return { n: n, txt: n + ' ' + plural(it.forma, n) };
  }

  /** Posologia em texto corrido, ex.: "Tomar 1 comprimido por via oral de 8 em 8 horas, por 7 dias." */
  function posologia(it) {
    var f = FORMAS[it.forma], q = num(it.qtdDose), partes = [];
    var verbo = f ? f[2] : 'Usar';
    if (it.via === 'IM' || it.via === 'SC' || it.via === 'EV') verbo = 'Aplicar';
    if (it.via === 'nasal') verbo = 'Aplicar';
    var qtd = q > 0 ? fmtN(q) + ' ' + plural(it.forma, q) : '';
    partes.push(verbo + (qtd ? ' ' + qtd : ''));
    if (it.via && VIA_TXT[it.via]) partes.push(VIA_TXT[it.via]);
    if (it.intervalo) partes.push(it.intervalo);
    var s = partes.join(' ');
    if (it.continuo) s += ', uso contínuo';
    else if (num(it.duracao) > 0 && it.intervalo !== 'em dose única') s += ', por ' + fmtN(num(it.duracao)) + (num(it.duracao) === 1 ? ' dia' : ' dias');
    s += '.';
    if (it.instrucoes) s += ' ' + it.instrucoes.charAt(0).toUpperCase() + it.instrucoes.slice(1) + (/[.!?]$/.test(it.instrucoes) ? '' : '.');
    return s;
  }

  function usoDe(via) {
    var v = /^EV/.test(via || '') ? 'EV' : via;
    for (var i = 0; i < USOS.length; i++) if (USOS[i][2].indexOf(v) >= 0) return USOS[i];
    return USOS[0];
  }
  /** Posologia do item de receita, ou a descrição do item no formato hospitalar (dose, via, diluição, intervalo). */
  function descricao(it) {
    if (it.posologia) return it.posologia;
    var p = [];
    if (it.via) p.push(it.via);
    if (it.diluicao) p.push('diluído ' + it.diluicao);
    if (it.tempo) p.push('infundir em ' + it.tempo);
    if (it.intervalo) p.push(it.intervalo);
    var s = p.join(', ');
    if (it.obs) s += (s ? '. ' : '') + it.obs;
    return s ? s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.') : '';
  }

  /**
   * Separa os itens nos documentos exigidos: [{ tipo, nome, vias, validade, obs, grupos: [{ uso, itens }] }].
   * Itens das listas A1/B1 ficam em `notificacao` (não impressos).
   */
  function separar(itens, ehAntibiotico) {
    var docs = {}, ordem = ['simples', 'atb', 'especial', 'notificacao'];
    itens.forEach(function (it, i) {
      var c = controleDe(it, ehAntibiotico), t = tipoDoc(c);
      (docs[t] = docs[t] || []).push({ it: it, n: i, ctrl: c });
    });
    return ordem.filter(function (t) { return docs[t]; }).map(function (t) {
      var g = USOS.map(function (u) { return { uso: u[1], itens: docs[t].filter(function (x) { return usoDe(x.it.via)[0] === u[0]; }) }; }).filter(function (x) { return x.itens.length; });
      return { tipo: t, nome: TIPOS[t].nome, vias: TIPOS[t].vias, validade: TIPOS[t].validade, obs: TIPOS[t].obs, grupos: g };
    });
  }

  function linhaReceita(it) { return it.nome + (it.apres ? ' ' + it.apres : '') + (!it.posologia && it.dose ? ' ' + it.dose : '') + (it.quantidade ? ' — ' + it.quantidade : ''); }

  /** Texto para enviar ao paciente (WhatsApp, e-mail). */
  function texto(itens, prescritor, opts) {
    opts = opts || {};
    var L = [], p = prescritor || {}, n = 0;
    L.push('Receita' + (opts.paciente ? ' — ' + opts.paciente : ''));
    if (p.nome) L.push(p.nome + (p.conselho && p.registro ? ' · ' + p.conselho + ' ' + p.registro + (p.uf ? '/' + p.uf : '') : ''));
    USOS.forEach(function (u) {
      var its = itens.filter(function (it) { return usoDe(it.via)[0] === u[0]; });
      if (!its.length) return;
      L.push(''); L.push(u[1].toUpperCase());
      its.forEach(function (it) { n++; L.push(n + '. ' + linhaReceita(it)); L.push('   ' + descricao(it)); });
    });
    L.push('');
    L.push((opts.data || new Date()).toLocaleDateString('pt-BR'));
    L.push('Texto de apoio gerado no Plantonista. A receita válida é a assinada pelo prescritor.');
    return L.join('\n');
  }

  var api = { LISTA: LISTA, CONTROLE_HOSP: CONTROLE_HOSP, TIPOS: TIPOS, LISTA_NOME: LISTA_NOME, FORMAS: FORMAS, VIAS: VIAS, INTERVALOS: INTERVALOS, USOS: USOS,
    porId: porId, controleDe: controleDe, tipoDoc: tipoDoc, quantidade: quantidade, posologia: posologia, usoDe: usoDe, separar: separar, linhaReceita: linhaReceita, descricao: descricao, texto: texto, plural: plural };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Receita = api;
})(this);
