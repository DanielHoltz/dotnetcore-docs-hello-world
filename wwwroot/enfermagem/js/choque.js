/*
 * Plantonista — checklist rápido do choque (texto próprio).
 * Reúne o que os protocolos do app já trazem (sepse, choque hipovolêmico, anafilaxia, SCA, TEP, trauma)
 * num roteiro único: reconhecer → estabilizar → identificar o tipo → tratar → reavaliar.
 * Valores-alvo citados: os mesmos dos protocolos do app (Surviving Sepsis Campaign 2021, ATLS).
 */
(function (root) {
  'use strict';

  var ETAPAS = [
    { id: 'reconhecer', t: 'Reconhecer a hipoperfusão', ic: '👁️', itens: [
      ['hipotensao', 'Hipotensão: PAS < 90 mmHg ou PAM < 65 mmHg (ou queda importante da PA habitual)'],
      ['taqui', 'Taquicardia; índice de choque (FC ÷ PAS) > 1 sugere choque significativo'],
      ['pele', 'Pele fria, pegajosa ou moteada; tempo de enchimento capilar lento'],
      ['diurese', 'Oligúria (diurese < 0,5 mL/kg/h)'],
      ['consciencia', 'Alteração do nível de consciência (agitação, confusão, sonolência)'],
      ['lactato', 'Lactato > 2 mmol/L']
    ] },
    { id: 'estabilizar', t: 'Primeiros minutos', ic: '⏱️', itens: [
      ['ajuda', 'Chamar ajuda: médico / time de resposta rápida; registrar o horário'],
      ['abc', 'Via aérea e respiração; O₂ se SpO₂ baixa'],
      ['monitor', 'Monitorizar PA (preferir PA média), FC, ECG, SpO₂ e diurese'],
      ['acessos', 'Dois acessos venosos calibrosos (ou intraósseo)'],
      ['exames', 'Coletar lactato, gasometria, hemograma, eletrólitos, função renal; tipagem se sangramento; culturas se suspeita de infecção'],
      ['glicemia', 'Glicemia capilar']
    ] },
    { id: 'tratar', t: 'Tratamento inicial (conforme o tipo e a prescrição)', ic: '💉', itens: [
      ['volume', 'Volume em bolus com reavaliação após cada um (na sepse com hipotensão ou lactato ≥ 4: cristaloide 30 mL/kg nas primeiras 3 h)'],
      ['sangramento', 'Sangramento: controlar a fonte, hemoderivados precoces e limitar cristaloide'],
      ['vasopressor', 'PAM < 65 mmHg apesar do volume: noradrenalina (1ª escolha), titulando para PAM ≥ 65'],
      ['antibiotico', 'Suspeita de sepse: antibiótico na 1ª hora, após as culturas (sem atrasá-lo)'],
      ['causa', 'Tratar a causa: foco infeccioso, alérgeno, coronária, TEP, pneumotórax, tamponamento'],
      ['hipotermia', 'Prevenir hipotermia (soros aquecidos, mantas)']
    ] },
    { id: 'reavaliar', t: 'Metas e reavaliação', ic: '🎯', itens: [
      ['pam65', 'PAM ≥ 65 mmHg'],
      ['diurese05', 'Diurese ≥ 0,5 mL/kg/h'],
      ['lactato2', 'Lactato em queda (repetir em 2–4 h se o inicial > 2 mmol/L)'],
      ['perfusao', 'Melhora da consciência, da pele e do enchimento capilar'],
      ['sobrecarga', 'Sinais de sobrecarga após volume: crepitações, queda de SpO₂, turgência jugular']
    ] }
  ];

  var TIPOS = [
    { id: 'hipovolemico', nome: 'Hipovolêmico / hemorrágico', ic: '🩸', pistas: 'Perda de sangue ou líquidos (trauma, sangramento digestivo, diarreia, queimadura); jugulares colabadas.',
      conduta: 'Controlar o sangramento, volume e hemoderivados; acionar transfusão maciça quando indicado.', links: [['#/protocolo/choque-hipo', 'Choque hipovolêmico'], ['#/protocolo/trauma-xabcde', 'Trauma XABCDE'], ['#/protocolo/hda', 'Hemorragia digestiva']] },
    { id: 'septico', nome: 'Distributivo — séptico', ic: '🦠', pistas: 'Suspeita de infecção com disfunção orgânica; febre ou hipotermia; pele quente no início.',
      conduta: 'Pacote da 1ª hora: lactato, culturas, antibiótico, volume e noradrenalina se PAM < 65.', links: [['#/protocolo/sepse', 'Sepse e choque séptico'], ['#/codigo/sepse', 'Código Sepse (cronômetro)']] },
    { id: 'anafilatico', nome: 'Distributivo — anafilático', ic: '⚠️', pistas: 'Exposição a alérgeno; urticária, angioedema, broncoespasmo, estridor.',
      conduta: 'Adrenalina IM é a prioridade; volume e suporte de via aérea.', links: [['#/protocolo/anafilaxia', 'Anafilaxia']] },
    { id: 'cardiogenico', nome: 'Cardiogênico', ic: '❤️', pistas: 'Dor torácica, IAM, arritmia, insuficiência cardíaca; congestão pulmonar, turgência jugular.',
      conduta: 'Cuidado com volume; ECG precoce; tratar a causa (reperfusão, arritmia); suporte inotrópico/vasopressor conforme a equipe.', links: [['#/protocolo/sca', 'Síndrome coronariana aguda'], ['#/protocolo/eap', 'Edema agudo de pulmão'], ['#/codigo/iam', 'Código IAM']] },
    { id: 'obstrutivo', nome: 'Obstrutivo', ic: '🫁', pistas: 'TEP, pneumotórax hipertensivo ou tamponamento cardíaco; turgência jugular com pulmões limpos ou murmúrio abolido de um lado.',
      conduta: 'Tratar a obstrução (descompressão, drenagem, trombólise conforme a equipe).', links: [['#/protocolo/tep', 'TEP'], ['#/protocolo/trauma-xabcde', 'Trauma XABCDE']] },
    { id: 'neurogenico', nome: 'Distributivo — neurogênico', ic: '🧠', pistas: 'Lesão medular alta; hipotensão com bradicardia e pele quente.',
      conduta: 'Imobilização, volume com cautela e vasopressor conforme a equipe.', links: [['#/protocolo/trauma-xabcde', 'Trauma XABCDE']] }
  ];

  var FONTES = [
    'Evans L, et al. Surviving Sepsis Campaign: International Guidelines for Management of Sepsis and Septic Shock 2021. Crit Care Med. 2021.',
    'American College of Surgeons. ATLS — Advanced Trauma Life Support, 10ª ed. 2018.',
    'Manual MSD — Choque e reanimação volêmica (versão para profissionais).',
    'Instituto Latino-Americano de Sepse (ILAS) — Protocolo gerenciado de sepse.'
  ];

  /** Todos os ids de itens, na ordem. */
  function itens() { var o = []; ETAPAS.forEach(function (e) { e.itens.forEach(function (i) { o.push(i[0]); }); }); return o; }
  function volumeSepse(pesoKg) { return pesoKg > 0 ? 30 * pesoKg : null; } // 30 mL/kg — Surviving Sepsis Campaign 2021
  function indiceChoque(fc, pas) { return fc > 0 && pas > 0 ? fc / pas : null; }

  /** Texto do registro: horário de início e de cada item marcado. */
  function registro(st, fmtHora) {
    var L = ['Registro do atendimento ao choque — Plantonista'];
    if (st.inicio) L.push('Início: ' + fmtHora(st.inicio));
    var tipo = TIPOS.filter(function (t) { return t.id === st.tipo; })[0];
    if (tipo) L.push('Tipo provável: ' + tipo.nome);
    ETAPAS.forEach(function (e) {
      var feitos = e.itens.filter(function (i) { return st.marcados && st.marcados[i[0]]; });
      if (!feitos.length) return;
      L.push(''); L.push(e.t + ':');
      feitos.forEach(function (i) { L.push('• ' + fmtHora(st.marcados[i[0]]) + ' — ' + i[1]); });
    });
    L.push(''); L.push('Gerado no Plantonista. Roteiro de apoio; seguir o protocolo da instituição e a conduta da equipe.');
    return L.join('\n');
  }

  var api = { ETAPAS: ETAPAS, TIPOS: TIPOS, FONTES: FONTES, itens: itens, volumeSepse: volumeSepse, indiceChoque: indiceChoque, registro: registro };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Choque = api;
})(this);
