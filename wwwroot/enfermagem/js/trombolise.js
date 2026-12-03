/*
 * Plantonista — trombólise (fibrinólise) no AVC isquêmico, no IAM com supra de ST e no TEP de alto risco:
 * doses pelo peso, contraindicações em lista de checagem e cuidados de enfermagem. Texto próprio do Plantonista.
 */
(function (root) {
  'use strict';

  function r1(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }

  /** Doses pelo peso (kg). Cada item: { droga, total, partes: [texto], obs }. */
  var INDICACOES = [
    { id: 'avc', nome: 'AVC isquêmico', icon: '🧠', janela: 'Até 4,5 h do início dos sintomas (ou do último momento visto bem), após TC sem hemorragia.',
      doses: function (p) {
        var at = Math.min(0.9 * p, 90), bn = Math.round(at * 1) / 10, b = r1(bn), tnk = Math.min(0.25 * p, 25);
        return [
          { droga: 'Alteplase', total: r1(at) + ' mg', partes: [b + ' mg em bolus EV em 1 min', r1(at - bn) + ' mg em infusão nos 60 min seguintes'], obs: '0,9 mg/kg, máximo de 90 mg (10% em bolus).' },
          { droga: 'Tenecteplase', total: r1(tnk) + ' mg', partes: [r1(tnk) + ' mg em bolus EV único (5–10 s)'], obs: '0,25 mg/kg, máximo de 25 mg — alternativa à alteplase onde o protocolo institucional adota.' }
        ];
      },
      contra: {
        abs: ['Hemorragia intracraniana na tomografia (ou história de hemorragia intracraniana)', 'Início dos sintomas há mais de 4,5 h ou desconhecido (fora de protocolo de imagem avançada)', 'AVC isquêmico ou TCE grave nos últimos 3 meses', 'Cirurgia intracraniana ou raquimedular nos últimos 3 meses',
          'Neoplasia gastrointestinal ou sangramento gastrointestinal nos últimos 21 dias', 'Plaquetas < 100.000/mm³, INR > 1,7, TTPa ou TP prolongados', 'Heparina de baixo peso em dose plena nas últimas 24 h', 'Anticoagulante oral direto nas últimas 48 h (sem exames que excluam efeito)',
          'Suspeita de dissecção de aorta ou endocardite infecciosa', 'PA ≥ 185/110 mmHg que não baixa com tratamento', 'Glicemia < 50 mg/dL (corrigir e reavaliar: pode simular AVC)'],
        rel: ['Cirurgia de grande porte ou trauma grave nos últimos 14 dias', 'Punção arterial em local não compressível nos últimos 7 dias', 'Sintomas leves e não incapacitantes ou em rápida melhora', 'Convulsão no início do quadro', 'Gestação', 'Infarto do miocárdio nos últimos 3 meses']
      },
      enf: ['Dois acessos venosos antes do início; evitar punção arterial, sondas e injeções IM nas primeiras 24 h, se possível.', 'PA e escala neurológica (NIHSS) a cada 15 min nas 2 primeiras horas, a cada 30 min nas 6 h seguintes e a cada hora até completar 24 h.',
        'Manter PA < 180/105 mmHg durante e nas 24 h após a trombólise.', 'Piora neurológica, cefaleia intensa, vômitos ou hipertensão aguda: parar a infusão e comunicar (suspeita de hemorragia).', 'Observar angioedema de língua e lábios (maior risco com IECA).',
        'Não iniciar antiagregante ou anticoagulante nas primeiras 24 h, até TC de controle.'],
      fontes: ['Powers WJ et al. Guidelines for the Early Management of Patients With Acute Ischemic Stroke: 2019 Update. Stroke 2019;50:e344–e418 (AHA/ASA).', 'Alamowitch S et al. European Stroke Organisation (ESO) expedited recommendation on tenecteplase for acute ischaemic stroke. Eur Stroke J 2023;8(1):8–54.', 'Ministério da Saúde. Protocolo Clínico e Diretrizes Terapêuticas — Trombólise no AVC isquêmico agudo (Portaria SAS/MS nº 664/2012).'] },

    { id: 'iam', nome: 'IAM com supra de ST', icon: '❤️', janela: 'Até 12 h do início dos sintomas, quando a angioplastia primária não for possível em até 120 min do diagnóstico. Iniciar em até 10 min do diagnóstico.',
      doses: function (p, idoso) {
        var a2 = Math.min(0.75 * p, 50), a3 = Math.min(0.5 * p, 35), tnk = p < 60 ? 30 : p < 70 ? 35 : p < 80 ? 40 : p < 90 ? 45 : 50;
        return [
          { droga: 'Tenecteplase', total: (idoso ? tnk / 2 : tnk) + ' mg', partes: [(idoso ? tnk / 2 : tnk) + ' mg em bolus EV único (5–10 s)'], obs: 'Por faixa de peso: < 60 kg 30 mg · 60–69 kg 35 mg · 70–79 kg 40 mg · 80–89 kg 45 mg · ≥ 90 kg 50 mg.' + (idoso ? ' Paciente com 75 anos ou mais: metade da dose.' : '') },
          { droga: 'Alteplase (esquema acelerado)', total: r1(15 + a2 + a3) + ' mg', partes: ['15 mg em bolus EV', r1(a2) + ' mg em 30 min (0,75 mg/kg, máx. 50 mg)', r1(a3) + ' mg em 60 min (0,5 mg/kg, máx. 35 mg)'], obs: 'Total máximo de 100 mg em 90 min.' },
          { droga: 'Estreptoquinase', total: '1.500.000 UI', partes: ['1.500.000 UI EV em 30–60 min'], obs: 'Não repetir se já usada (anticorpos). Observar hipotensão e reação alérgica.' }
        ];
      },
      contra: {
        abs: ['AVC hemorrágico ou de causa desconhecida em qualquer época', 'AVC isquêmico nos últimos 6 meses', 'Lesão do sistema nervoso central, neoplasia ou malformação arteriovenosa', 'Trauma, cirurgia ou TCE de grande porte no último mês', 'Sangramento gastrointestinal no último mês',
          'Distúrbio hemorrágico conhecido (exceto menstruação)', 'Dissecção de aorta', 'Punção não compressível nas últimas 24 h (ex.: biópsia hepática, punção lombar)'],
        rel: ['AIT nos últimos 6 meses', 'Anticoagulação oral', 'Gestação ou primeira semana após o parto', 'Hipertensão refratária (PAS > 180 e/ou PAD > 110 mmHg)', 'Doença hepática avançada', 'Endocardite infecciosa', 'Úlcera péptica ativa', 'Reanimação prolongada ou traumática']
      },
      enf: ['ECG de 12 derivações antes e 60–90 min depois: resolução do supra ≥ 50% sugere reperfusão.', 'Monitor cardíaco contínuo e desfibrilador ao lado: arritmias de reperfusão são comuns.', 'Dois acessos; evitar punções arteriais e IM.',
        'Sinais vitais a cada 15 min na primeira hora; vigiar sangramentos, queda do nível de consciência e hipotensão.', 'Encaminhar para angiografia (estratégia fármaco-invasiva) entre 2 e 24 h, ou de imediato se não houver reperfusão.'],
      fontes: ['Ibanez B et al. 2017 ESC Guidelines for the management of acute myocardial infarction in patients presenting with ST-segment elevation. Eur Heart J 2018;39:119–177.', 'Byrne RA et al. 2023 ESC Guidelines for the management of acute coronary syndromes. Eur Heart J 2023;44:3720–3826.', 'Sociedade Brasileira de Cardiologia. Diretriz sobre Tratamento do Infarto Agudo do Miocárdio com Supradesnível do Segmento ST. Arq Bras Cardiol 2015;105(2 Supl 1).'] },

    { id: 'tep', nome: 'TEP de alto risco', icon: '🫁', janela: 'TEP com instabilidade hemodinâmica (choque, PAS < 90 mmHg ou PCR). Benefício maior nas primeiras 48 h; pode ser útil até 14 dias.',
      doses: function (p) {
        var ac = Math.min(0.6 * p, 50);
        return [
          { droga: 'Alteplase', total: '100 mg', partes: ['100 mg EV em 2 h'], obs: 'Esquema padrão.' },
          { droga: 'Alteplase (acelerado)', total: r1(ac) + ' mg', partes: [r1(ac) + ' mg EV em 15 min'], obs: '0,6 mg/kg, máximo de 50 mg — em instabilidade grave ou PCR.' }
        ];
      },
      contra: {
        abs: ['AVC hemorrágico ou de causa desconhecida em qualquer época', 'AVC isquêmico nos últimos 6 meses', 'Neoplasia do sistema nervoso central', 'Trauma, cirurgia ou TCE de grande porte nas últimas 3 semanas', 'Diátese hemorrágica', 'Sangramento ativo'],
        rel: ['AIT nos últimos 6 meses', 'Anticoagulação oral', 'Gestação ou primeira semana após o parto', 'Punção não compressível', 'Reanimação traumática', 'Hipertensão refratária (PAS > 180 mmHg)', 'Doença hepática avançada', 'Endocardite infecciosa', 'Úlcera péptica ativa']
      },
      enf: ['Na PCR por TEP presumido, a trombólise é considerada; manter a reanimação por 60–90 min após a dose.', 'A heparina não fracionada pode ser suspensa durante a infusão de alteplase e retomada depois, conforme protocolo.',
        'Monitor, oximetria e PA a cada 15 min; vigiar sangramentos e nível de consciência.', 'Evitar punções arteriais e injeções IM.'],
      fontes: ['Konstantinides SV et al. 2019 ESC Guidelines for the diagnosis and management of acute pulmonary embolism. Eur Heart J 2020;41:543–603.', 'Panchal AR et al. Part 3: Adult Basic and Advanced Life Support — 2020 AHA Guidelines. Circulation 2020;142(16 Suppl 2):S366–S468.'] }
  ];

  function indicacao(id) { for (var i = 0; i < INDICACOES.length; i++) if (INDICACOES[i].id === id) return INDICACOES[i]; return null; }
  function doses(id, peso, idoso) { var x = indicacao(id); return x && peso > 0 && peso < 400 ? x.doses(peso, !!idoso) : null; }

  var api = { INDICACOES: INDICACOES, indicacao: indicacao, doses: doses };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Trombolise = api;
})(this);
