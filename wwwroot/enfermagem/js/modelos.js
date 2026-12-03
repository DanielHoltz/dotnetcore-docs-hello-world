/*
 * Plantonista — modelos de texto do plantão: evoluções por cenário (texto próprio, para preencher os ___)
 * e encaminhamento com resumo clínico. Os modelos do usuário ficam só no aparelho.
 */
(function (root) {
  'use strict';

  var EVOLUCOES = [
    { id: 'enf-rotina', nome: 'Enfermagem — evolução de rotina', icon: '🩺', texto:
      'EVOLUÇÃO DE ENFERMAGEM — ___/___ às ___h\n' +
      'Paciente em ___ dia de internação por ___. Consciente, orientado(a), Glasgow ___. Comunicativo(a), colaborativo(a).\n' +
      'Sinais vitais: PA ___ mmHg, FC ___ bpm, FR ___ irpm, T ___ °C, SpO₂ ___% em ___ (ar ambiente / O₂ ___ L/min). Dor: ___/10.\n' +
      'Respiração: eupneico(a) / dispneico(a), ___. Ausculta: ___.\n' +
      'Acesso venoso: ___ em ___, inserido em ___/___, sem sinais flogísticos / com ___.\n' +
      'Alimentação: dieta ___, aceitação ___. Eliminações: diurese ___ (aspecto ___), evacuação ___.\n' +
      'Pele: íntegra / lesão ___ em ___, curativo ___. Braden ___. Risco de queda (Morse) ___.\n' +
      'Mobilidade: deambula / restrito ao leito, mudança de decúbito a cada ___ h.\n' +
      'Intercorrências: ___.\n' +
      'Conduta: ___. Mantidos os cuidados prescritos.' },
    { id: 'enf-admissao', nome: 'Enfermagem — admissão', icon: '🛏️', texto:
      'ADMISSÃO DE ENFERMAGEM — ___/___ às ___h\n' +
      'Admitido(a) na unidade ___, procedente de ___, em ___ (cadeira de rodas / maca / deambulando), acompanhado(a) por ___.\n' +
      'Motivo da internação: ___. Comorbidades: ___. Alergias: ___. Medicações de uso contínuo: ___.\n' +
      'Estado geral ___, consciente / ___, Glasgow ___.\n' +
      'Sinais vitais: PA ___ mmHg, FC ___ bpm, FR ___ irpm, T ___ °C, SpO₂ ___%, glicemia capilar ___ mg/dL. Peso ___ kg, altura ___ cm.\n' +
      'Dispositivos: ___. Pele: ___.\n' +
      'Escalas: Braden ___, Morse ___, dor ___/10.\n' +
      'Orientado(a) quanto às rotinas da unidade, identificação (pulseira) e prevenção de quedas. Pertences: ___.' },
    { id: 'soap', nome: 'Evolução médica — SOAP', icon: '📋', texto:
      'EVOLUÇÃO — ___/___ — ___º dia de internação\n' +
      'Diagnósticos: 1) ___ 2) ___\n' +
      'S: ___\n' +
      'O: Estado geral ___, ___. PA ___ mmHg, FC ___ bpm, FR ___ irpm, T ___ °C, SpO₂ ___%. Diurese ___ mL/24 h.\n' +
      'ACV: ___. AR: ___. ABD: ___. Neuro: ___. Extremidades: ___.\n' +
      'Exames: ___\n' +
      'A: ___\n' +
      'P: ___' },
    { id: 'uti', nome: 'UTI — por sistemas', icon: '🫁', texto:
      'EVOLUÇÃO UTI — ___/___ — D___ de UTI\n' +
      'Diagnósticos: ___\n' +
      'Neuro: RASS ___ / Glasgow ___. Sedação: ___. Analgesia: ___. Pupilas ___. CAM-ICU ___.\n' +
      'Respiratório: VM ___ (modo ___, VC ___ mL, PEEP ___, FiO₂ ___%) / O₂ ___. SpO₂ ___%. Gasometria: ___.\n' +
      'Hemodinâmico: PAM ___ mmHg, FC ___ bpm. Drogas vasoativas: ___. Lactato ___. Perfusão ___.\n' +
      'Renal: diurese ___ mL/24 h (___ mL/kg/h). Balanço ___. Ureia ___, creatinina ___. K ___, Na ___, Mg ___.\n' +
      'Infeccioso: T máx ___ °C. Leucócitos ___. Antimicrobianos: ___ (D___). Culturas: ___.\n' +
      'Gastro/nutrição: dieta ___ a ___ mL/h, meta ___ kcal. Glicemias ___. Evacuação ___.\n' +
      'Hematológico: Hb ___, plaquetas ___. Profilaxia de TEV: ___. Profilaxia de úlcera de estresse: ___.\n' +
      'Dispositivos: ___ (data de inserção ___).\n' +
      'Plano: ___' },
    { id: 'pos-op', nome: 'Pós-operatório', icon: '🩹', texto:
      'EVOLUÇÃO PÓS-OPERATÓRIA — ___/___ — ___º PO de ___\n' +
      'Queixas: ___. Dor ___/10. Náuseas / vômitos: ___.\n' +
      'PA ___ mmHg, FC ___ bpm, FR ___ irpm, T ___ °C, SpO₂ ___%.\n' +
      'Ferida operatória: ___ (secreção ___, sinais flogísticos ___). Curativo ___.\n' +
      'Drenos: ___ — débito ___ mL, aspecto ___.\n' +
      'Diurese ___. Flatos / evacuação: ___. Dieta ___, aceitação ___.\n' +
      'Deambulação: ___. Profilaxia de TEV: ___.\n' +
      'Conduta: ___' },
    { id: 'ped', nome: 'Pediatria', icon: '🧸', texto:
      'EVOLUÇÃO PEDIÁTRICA — ___/___\n' +
      'Idade ___, peso ___ kg. Acompanhante: ___.\n' +
      'Queixas / relato do acompanhante: ___.\n' +
      'Estado geral ___, ativo(a) / reativo(a), hidratado(a), corado(a), acianótico(a), afebril.\n' +
      'FC ___ bpm, FR ___ irpm, T ___ °C, SpO₂ ___%. Sinais de esforço respiratório: ___.\n' +
      'Aceitação alimentar ___. Diurese ___ (fraldas ___). Evacuações ___.\n' +
      'Exame: ___\n' +
      'Conduta: ___' },
    { id: 'alta', nome: 'Alta', icon: '🏠', texto:
      'ALTA — ___/___ às ___h\n' +
      'Paciente recebe alta ___ (melhorado / a pedido / transferência), em ___, acompanhado(a) por ___.\n' +
      'Estado na alta: consciente, ___. PA ___ mmHg, FC ___ bpm, SpO₂ ___%.\n' +
      'Dispositivos retirados: ___ (acesso venoso retirado, sem intercorrências).\n' +
      'Orientações fornecidas sobre medicações, sinais de alerta, retorno e curativos: ___. Paciente e acompanhante referem compreensão.\n' +
      'Documentos entregues: receita, resumo de alta, ___.' }
  ];

  var ESPECIALIDADES = ['Cardiologia', 'Cirurgia geral', 'Cirurgia vascular', 'Dermatologia', 'Endocrinologia', 'Fisioterapia', 'Fonoaudiologia', 'Gastroenterologia', 'Geriatria', 'Ginecologia e obstetrícia', 'Hematologia', 'Infectologia', 'Mastologia',
    'Nefrologia', 'Neurologia', 'Neurocirurgia', 'Nutrição', 'Oftalmologia', 'Oncologia', 'Ortopedia', 'Otorrinolaringologia', 'Pediatria', 'Pneumologia', 'Psicologia', 'Psiquiatria', 'Reumatologia', 'Urologia', 'Serviço social', 'Estomaterapia (feridas)'];

  /** Texto do encaminhamento. e: { para, paciente, idade, motivo, resumo, exames, medicacoes, hipotese, cid, cidAutorizado, urgencia } */
  function encaminhamento(e) {
    var L = [];
    L.push('Ao serviço de ' + (e.para || '______________') + (e.urgencia === 'urgente' ? ' — URGENTE' : e.urgencia === 'prioritario' ? ' — prioritário' : ''));
    L.push('');
    L.push('Encaminho ' + (e.paciente ? e.paciente : 'o(a) paciente') + (e.idade ? ', ' + e.idade : '') + ', para avaliação e conduta' + (e.motivo ? ' por ' + e.motivo.replace(/[.\s]+$/, '') : '') + '.');
    if (e.resumo) { L.push(''); L.push('Resumo clínico: ' + e.resumo.trim()); }
    if (e.exames) { L.push(''); L.push('Exames realizados: ' + e.exames.trim()); }
    if (e.medicacoes) { L.push(''); L.push('Medicações em uso: ' + e.medicacoes.trim()); }
    if (e.hipotese || (e.cid && e.cidAutorizado)) { L.push(''); L.push('Hipótese diagnóstica: ' + [e.hipotese, e.cid && e.cidAutorizado ? 'CID-10 ' + e.cid : ''].filter(Boolean).join(' — ')); }
    L.push(''); L.push('Agradeço a atenção e coloco-me à disposição.');
    return L.join('\n');
  }

  function evolucao(id) { for (var i = 0; i < EVOLUCOES.length; i++) if (EVOLUCOES[i].id === id) return EVOLUCOES[i]; return null; }

  /** Lista de modelos do usuário agrupada por pasta (ordem alfabética, "Sem pasta" por último). */
  function porPasta(lista) {
    var m = {}; (lista || []).forEach(function (x, i) { var p = (x.pasta || '').trim() || 'Sem pasta'; (m[p] = m[p] || []).push({ i: i, m: x }); });
    return Object.keys(m).sort(function (a, b) { return a === 'Sem pasta' ? 1 : b === 'Sem pasta' ? -1 : a.localeCompare(b, 'pt-BR'); }).map(function (k) {
      return { pasta: k, itens: m[k].sort(function (a, b) { return String(a.m.titulo).localeCompare(String(b.m.titulo), 'pt-BR'); }) };
    });
  }

  var api = { EVOLUCOES: EVOLUCOES, ESPECIALIDADES: ESPECIALIDADES, encaminhamento: encaminhamento, evolucao: evolucao, porPasta: porPasta };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Modelos = api;
})(this);
