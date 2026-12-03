/*
 * Plantonista — cardioversão elétrica sincronizada: energia inicial por ritmo (adulto e pediatria)
 * e checklist da equipe antes, durante e depois do choque. Texto próprio do Plantonista.
 * Fontes: AHA 2020 (algoritmo de taquicardia com pulso no adulto; PALS), AHA 2023 (atualização focada do ACLS).
 */
(function (root) {
  'use strict';

  var RITMOS = [
    { id: 'tsv', nome: 'QRS estreito regular (TSV)', adulto: [50, 100], sinc: true, obs: 'Se não reverter, aumentar a energia de forma escalonada.' },
    { id: 'flutter', nome: 'Flutter atrial', adulto: [50, 100], sinc: true, obs: 'Se não reverter, aumentar a energia de forma escalonada.' },
    { id: 'fa', nome: 'Fibrilação atrial', adulto: [120, 200], sinc: true, obs: 'Bifásico 120–200 J (monofásico 200 J). A atualização da AHA de 2023 considera razoável iniciar com pelo menos 200 J bifásico.' },
    { id: 'tv', nome: 'TV monomórfica com pulso (QRS largo regular)', adulto: [100, 100], sinc: true, obs: 'Se não reverter, aumentar a energia de forma escalonada.' },
    { id: 'tvpoli', nome: 'QRS largo irregular / TV polimórfica', adulto: null, sinc: false, obs: 'NÃO sincronizar: o aparelho pode não reconhecer os complexos. Usar a energia de desfibrilação (a recomendada pelo fabricante; se desconhecida, a maior disponível).' }
  ];
  var INSTAVEL = ['Hipotensão', 'Alteração aguda do nível de consciência', 'Sinais de choque', 'Dor torácica isquêmica', 'Insuficiência cardíaca aguda'];

  var ETAPAS = [
    { id: 'antes', t: 'Antes do choque', ic: '🧰', itens: [
      ['ritmo', 'Instabilidade causada pela taquicardia confirmada e ritmo registrado (tira ou ECG)'],
      ['explicar', 'Paciente e família orientados, quando possível'],
      ['acesso', 'Acesso venoso funcionando'],
      ['monit', 'Monitor, oxímetro e pressão arterial; oxigênio e pré-oxigenação'],
      ['material', 'Bolsa-válvula-máscara, aspirador, material de via aérea e carrinho de emergência ao lado'],
      ['sedacao', 'Sedação e analgesia conforme a prescrição'],
      ['pas', 'Pás ou eletrodos bem posicionados (anterolateral ou anteroposterior), pele seca, sem adesivos de medicamento e afastados de marcapasso'],
      ['sinc', 'Modo SINCRONIZADO ligado, com o marcador em cada QRS (ajustar derivação ou ganho se não marcar)'],
      ['energia', 'Energia selecionada conforme o ritmo']] },
    { id: 'choque', t: 'No choque', ic: '⚡', itens: [
      ['o2', 'Fonte de oxigênio afastada do tórax'],
      ['afastar', '“Afastar!” — ninguém encostando no paciente ou na cama'],
      ['segurar', 'Manter o botão pressionado até a descarga (no modo sincronizado há uma pequena espera)']] },
    { id: 'depois', t: 'Depois do choque', ic: '🔁', itens: [
      ['checar', 'Ritmo e pulso conferidos; se FV ou TV sem pulso, desfibrilar sem sincronizar e iniciar RCP'],
      ['resinc', 'Para novo choque, conferir se o SINC continua ligado (muitos aparelhos voltam ao modo não sincronizado)'],
      ['vigiar', 'PA, SpO₂ e nível de consciência vigiados até recuperar da sedação; ECG de 12 derivações'],
      ['registro', 'Registro de energias, horários, ritmo antes e depois e resposta do paciente']] }
  ];
  function itens() { var o = []; ETAPAS.forEach(function (e) { e.itens.forEach(function (i) { o.push(i[0]); }); }); return o; }
  function ritmo(id) { for (var i = 0; i < RITMOS.length; i++) if (RITMOS[i].id === id) return RITMOS[i]; return null; }

  /** Energia inicial em J. Pediatria: 0,5–1 J/kg, depois 2 J/kg (sem passar da dose de adulto). */
  function energia(id, ped, peso) {
    var r = ritmo(id); if (!r) return null;
    if (!r.sinc) return { sinc: false, txt: 'Desfibrilação (não sincronizada)', obs: r.obs };
    if (ped) {
      if (!(peso > 0)) return { sinc: true, txt: '0,5–1 J/kg', obs: 'Informe o peso para calcular. Se não reverter: 2 J/kg.' };
      var a = Math.round(0.5 * peso), b = Math.round(Math.min(1 * peso, 100)), c = Math.round(Math.min(2 * peso, 200));
      return { sinc: true, j: [a, b], txt: (a === b ? a : a + '–' + b) + ' J', obs: 'Pediatria: 0,5–1 J/kg; se não reverter, 2 J/kg (' + c + ' J).' };
    }
    return { sinc: true, j: r.adulto, txt: (r.adulto[0] === r.adulto[1] ? r.adulto[0] : r.adulto[0] + '–' + r.adulto[1]) + ' J', obs: r.obs };
  }

  /** Texto para o registro: ritmo, energia, horários dos itens marcados. */
  function registro(st, hora) {
    var r = ritmo(st.ritmo), e = energia(st.ritmo, st.ped, st.peso), L = ['CARDIOVERSÃO ELÉTRICA' + (st.inicio ? ' — início ' + hora(st.inicio) : '')];
    if (r) L.push('Ritmo: ' + r.nome + (e ? ' · ' + (e.sinc ? 'sincronizada, ' : '') + e.txt : ''));
    if (st.ped) L.push('Paciente pediátrico' + (st.peso ? ', ' + st.peso + ' kg' : ''));
    ETAPAS.forEach(function (et) {
      var m = et.itens.filter(function (i) { return st.marcados && st.marcados[i[0]]; });
      if (m.length) { L.push(et.t + ':'); m.forEach(function (i) { L.push('• ' + hora(st.marcados[i[0]]) + ' — ' + i[1]); }); }
    });
    (st.choques || []).forEach(function (c, n) { L.push('Choque ' + (n + 1) + ': ' + hora(c.h) + ' · ' + c.j + ' J'); });
    return L.join('\n');
  }

  var FONTES = [
    'Panchal AR et al. Part 3: Adult Basic and Advanced Life Support — 2020 American Heart Association Guidelines. Circulation 2020;142(16 Suppl 2):S366–S468 (algoritmo de taquicardia com pulso).',
    'Perman SM et al. 2023 AHA Focused Update on Adult Advanced Cardiovascular Life Support. Circulation 2024;149:e254–e273.',
    'Topjian AA et al. Part 4: Pediatric Basic and Advanced Life Support — 2020 AHA Guidelines. Circulation 2020;142(16 Suppl 2):S469–S523.'
  ];

  var api = { RITMOS: RITMOS, INSTAVEL: INSTAVEL, ETAPAS: ETAPAS, itens: itens, ritmo: ritmo, energia: energia, registro: registro, FONTES: FONTES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Cardioversao = api;
})(this);
