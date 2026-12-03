/*
 * Plantonista — conservação após o preparo: extrai do texto de estabilidade das fichas os pontos práticos
 * (tempo após diluição, proteção da luz, refrigeração, uso imediato) para destaque à beira do leito.
 * A fonte continua sendo o texto da ficha; o status de conferência com a bula da Anvisa é registrado em CONFERIDO_ANVISA.
 */
(function (root) {
  'use strict';

  // conferência com a bula Anvisa: { id: { data: 'AAAA-MM-DD', por: 'Nome — registro', obs: '' } }
  // Preencher SOMENTE após conferir o texto da bula vigente no Bulário Eletrônico da Anvisa.
  var CONFERIDO_ANVISA = {};

  function analisar(texto) {
    var t = String(texto || ''), chips = [];
    if (/proteg\w*\s+(da|contra a)\s+luz|ao abrigo da luz|fotossens/i.test(t)) chips.push(['luz', '☀️', 'Proteger da luz']);
    if (/n[ãa]o\s+refriger|n[ãa]o\s+(colocar|guardar)\s+(na|em)\s+geladeira/i.test(t)) chips.push(['nao-geladeira', '🚫', 'Não refrigerar']);
    else if (/refriger|geladeira|2\s*(a|–|-)\s*8\s*°?\s*c/i.test(t)) chips.push(['geladeira', '❄️', 'Há prazo refrigerado']);
    if (/usar imediatamente|administrar logo|uso imediato|imediatamente ap[óo]s/i.test(t)) chips.push(['imediato', '⏱️', 'Usar logo após o preparo']);
    if (/precipit|cristaliz/i.test(t)) chips.push(['precip', '⚗️', 'Risco de precipitação']);
    if (/sem PVC|PVC|DEHP|polietileno/i.test(t)) chips.push(['pvc', '🧪', 'Atenção ao material (PVC)']);
    var horas = [], re = /(\d+(?:[.,]\d+)?)\s*(h|horas?|dias?|min)\b/gi, m;
    while ((m = re.exec(t))) horas.push(m[1].replace('.', ',') + ' ' + m[2].replace(/^horas?$/i, 'h'));
    return { chips: chips, prazos: horas, luz: chips.some(function (c) { return c[0] === 'luz'; }) };
  }
  function status(id) { var c = CONFERIDO_ANVISA[id]; return c ? { ok: true, txt: 'Conferido com a bula Anvisa em ' + c.data.split('-').reverse().join('/') + (c.por ? ' — ' + c.por : '') } : { ok: false, txt: 'Conferência com a bula da Anvisa: pendente' }; }

  var api = { CONFERIDO_ANVISA: CONFERIDO_ANVISA, analisar: analisar, status: status };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Conservacao = api;
})(this);
