/*
 * EnfCalc — urgência, emergência e UTI: ventilação mecânica, gasometria, queimados, códigos de emergência e treino.
 * Funções puras (testáveis no Node). Modelos simplificados para apoio e ensino; condutas seguem o protocolo da instituição.
 */
(function (root) {
  'use strict';

  // ======================= Ventilação mecânica =======================
  // Modelo monocompartimental: Paw = PEEP + V/C + R·fluxo. C em mL/cmH2O, R em cmH2O/L/s.
  function pesoPredito(alturaCm, sexo) {
    if (!(alturaCm > 0) || (sexo !== 'm' && sexo !== 'f')) return null;
    return Math.max(0, (sexo === 'm' ? 50 : 45.5) + 0.91 * (alturaCm - 152.4));
  }
  var PULMOES = {
    normal: { nome: 'Pulmão normal', C: 50, R: 10 },
    sdra: { nome: 'SDRA (complacência baixa)', C: 25, R: 12 },
    obstrutivo: { nome: 'DPOC/asma (resistência alta)', C: 60, R: 25 },
    obeso: { nome: 'Obesidade (parede rígida)', C: 35, R: 14 }
  };
  // p: { modo: 'vcv'|'pcv', vt (mL), pinsp (cmH2O acima da PEEP), fr, ti (s), peep, fio2, C, R, pausa (s, VCV) }
  function ventilar(p) {
    if (!(p.fr > 0) || !(p.ti > 0) || !(p.C > 0) || !(p.R > 0)) return null;
    var T = 60 / p.fr, ti = Math.min(p.ti, T * 0.9), pausa = p.modo === 'vcv' ? Math.min(p.pausa || 0, ti * 0.4) : 0;
    var te = T - ti, Cl = p.C / 1000, tau = p.R * Cl, r = { T: T, ti: ti, te: te, tau: tau, pausa: pausa, modo: p.modo, peep: p.peep || 0 };
    if (p.modo === 'pcv') {
      if (!(p.pinsp > 0)) return null;
      r.vt = p.C * p.pinsp * (1 - Math.exp(-ti / tau));
      r.ppico = r.peep + p.pinsp; r.pplat = r.peep + r.vt / p.C; r.fluxoPico = p.pinsp / p.R * 60;   // L/min
    } else {
      if (!(p.vt > 0)) return null;
      var tf = ti - pausa, fluxo = (p.vt / 1000) / tf;                       // L/s
      r.vt = p.vt; r.fluxo = fluxo; r.fluxoPico = fluxo * 60;
      r.pplat = r.peep + p.vt / p.C; r.ppico = r.pplat + p.R * fluxo;
    }
    r.dp = r.pplat - r.peep; r.cst = r.dp > 0 ? r.vt / r.dp : null;
    r.ve = r.vt * p.fr / 1000; r.ie = te / ti;
    r.expIncompleta = te < 3 * tau;                                              // fluxo não volta a zero → auto-PEEP
    r.volResidual = r.vt * Math.exp(-te / tau);
    return r;
  }
  // Valores instantâneos no tempo t (s) dentro do ciclo: { paw, fluxo (L/min), vol (mL) }
  function amostra(p, r, t) {
    t = ((t % r.T) + r.T) % r.T;
    var Cl = p.C / 1000;
    if (t < r.ti) {
      if (r.modo === 'pcv') {
        var v = p.C * p.pinsp * (1 - Math.exp(-t / r.tau));
        return { paw: r.peep + p.pinsp, fluxo: p.pinsp / p.R * Math.exp(-t / r.tau) * 60, vol: v };
      }
      var tf = r.ti - r.pausa;
      if (t < tf) { var vv = r.fluxo * t * 1000; return { paw: r.peep + vv / p.C + p.R * r.fluxo, fluxo: r.fluxo * 60, vol: vv }; }
      return { paw: r.pplat, fluxo: 0, vol: r.vt };
    }
    var te = t - r.ti, ve = r.vt * Math.exp(-te / r.tau);
    return { paw: r.peep, fluxo: -(ve / 1000) / r.tau * 60, vol: ve };
  }
  function alarmesVent(r, pesoP) {
    var a = [];
    if (pesoP > 0) {
      var vk = r.vt / pesoP;
      if (vk > 8) a.push(['bad', 'Volume corrente ' + vk.toFixed(1) + ' mL/kg de peso predito (> 8): risco de lesão pulmonar. Meta protetora 6 mL/kg (4–8).']);
      else if (vk < 4) a.push(['warn', 'Volume corrente ' + vk.toFixed(1) + ' mL/kg (< 4): risco de hipoventilação.']);
    }
    if (r.pplat > 30) a.push(['bad', 'Pressão de platô ' + Math.round(r.pplat) + ' cmH₂O (> 30): reduzir volume corrente.']);
    if (r.dp > 15) a.push(['bad', 'Driving pressure ' + Math.round(r.dp) + ' cmH₂O (> 15): associada a maior mortalidade na SDRA.']);
    if (r.ppico > 40) a.push(['warn', 'Pressão de pico ' + Math.round(r.ppico) + ' cmH₂O: avaliar secreção, broncoespasmo, tubo dobrado ou mordido.']);
    if (r.ppico - r.pplat > 10 && r.modo === 'vcv') a.push(['warn', 'Pico − platô = ' + Math.round(r.ppico - r.pplat) + ' cmH₂O: resistência de vias aéreas elevada.']);
    if (r.expIncompleta) a.push(['warn', 'Expiração incompleta (tempo expiratório < 3 constantes de tempo): risco de auto-PEEP. Reduzir FR ou tempo inspiratório.']);
    if (r.ie < 1) a.push(['warn', 'Relação I:E invertida (inspiração maior que expiração).']);
    return a;
  }
  // Tabela PEEP/FiO2 — ARDSNet (estratégia de PEEP baixa)
  var PEEP_FIO2 = [[0.3, '5'], [0.4, '5–8'], [0.5, '8–10'], [0.6, '10'], [0.7, '10–14'], [0.8, '14'], [0.9, '14–18'], [1.0, '18–24']];
  function frParaPaCO2(fr, paco2, alvo) { if (!(fr > 0) || !(paco2 > 0) || !(alvo > 0)) return null; return fr * paco2 / alvo; }
  function irrs(fr, vtMl) { if (!(fr > 0) || !(vtMl > 0)) return null; return fr / (vtMl / 1000); }   // índice de respiração rápida e superficial
  var DOPE = [['D', 'Deslocamento do tubo', 'Capnografia, ausculta, marcação do tubo na rima labial; extubação acidental ou seletiva.'],
    ['O', 'Obstrução', 'Secreção, tubo dobrado ou mordido: aspirar, passar sonda de aspiração, cânula de Guedel.'],
    ['P', 'Pneumotórax', 'Murmúrio assimétrico, pressão de pico alta, hipotensão: chamar médico; descompressão.'],
    ['E', 'Equipamento', 'Desconectar do ventilador e ventilar com bolsa-válvula com O₂ 100%; checar circuito, fonte de O₂ e alarmes.']];
  var DESMAME = ['Causa da insuficiência respiratória em resolução', 'PaO₂/FiO₂ ≥ 150–200 com PEEP ≤ 5–8 e FiO₂ ≤ 0,4–0,5', 'Estabilidade hemodinâmica, sem vasopressor ou em dose baixa e estável',
    'Nível de consciência adequado e drive respiratório presente', 'Tosse eficaz e secreção controlável', 'Sem acidose relevante (pH > 7,30)'];

  // ======================= Gasometria arterial =======================
  // g: { ph, paco2, hco3, na, cl, alb, pao2, fio2 }
  function gasometria(g) {
    if (!(g.ph > 6.5 && g.ph < 8) || !(g.paco2 > 5) || !(g.hco3 > 1)) return null;
    var r = { passos: [], primario: null, achados: [] };
    var acid = g.ph < 7.35, alc = g.ph > 7.45;
    r.passos.push(['pH ' + g.ph.toFixed(2), acid ? 'Acidemia' : alc ? 'Alcalemia' : 'pH normal']);
    var mAc = g.hco3 < 22, mAl = g.hco3 > 26, rAc = g.paco2 > 45, rAl = g.paco2 < 35;
    if (acid) r.primario = mAc ? 'acidose-metabolica' : rAc ? 'acidose-respiratoria' : null;
    else if (alc) r.primario = mAl ? 'alcalose-metabolica' : rAl ? 'alcalose-respiratoria' : null;
    else {
      if (rAc && mAl) r.primario = g.ph < 7.40 ? 'acidose-respiratoria' : 'alcalose-metabolica';
      else if (rAl && mAc) r.primario = g.ph < 7.40 ? 'acidose-metabolica' : 'alcalose-respiratoria';
      else if (rAc && mAc) r.primario = 'mista-acidose';
      else if (rAl && mAl) r.primario = 'mista-alcalose';
    }
    if (acid && mAc && rAc) r.primario = 'mista-acidose';
    if (alc && mAl && rAl) r.primario = 'mista-alcalose';
    var NOMES = { 'acidose-metabolica': 'Acidose metabólica', 'acidose-respiratoria': 'Acidose respiratória', 'alcalose-metabolica': 'Alcalose metabólica', 'alcalose-respiratoria': 'Alcalose respiratória',
      'mista-acidose': 'Acidose mista (metabólica + respiratória)', 'mista-alcalose': 'Alcalose mista (metabólica + respiratória)' };
    r.nome = r.primario ? NOMES[r.primario] : 'Sem distúrbio ácido-base evidente';
    r.passos.push(['PaCO₂ ' + Math.round(g.paco2) + ' · HCO₃⁻ ' + g.hco3.toFixed(1), r.nome]);
    var p = r.primario, e;
    if (p === 'acidose-metabolica') {
      e = 1.5 * g.hco3 + 8;
      r.passos.push(['Compensação esperada (Winter)', 'PaCO₂ esperada ' + (e - 2).toFixed(0) + '–' + (e + 2).toFixed(0) + ' mmHg']);
      if (g.paco2 > e + 2) r.achados.push('Acidose respiratória associada (PaCO₂ acima do esperado).');
      else if (g.paco2 < e - 2) r.achados.push('Alcalose respiratória associada (PaCO₂ abaixo do esperado).');
      else r.achados.push('Compensação respiratória adequada.');
    } else if (p === 'alcalose-metabolica') {
      e = 0.7 * (g.hco3 - 24) + 40;
      r.passos.push(['Compensação esperada', 'PaCO₂ esperada ≈ ' + (e - 2).toFixed(0) + '–' + (e + 2).toFixed(0) + ' mmHg']);
      if (g.paco2 > e + 2) r.achados.push('Acidose respiratória associada.'); else if (g.paco2 < e - 2) r.achados.push('Alcalose respiratória associada.'); else r.achados.push('Compensação respiratória adequada.');
    } else if (p === 'acidose-respiratoria') {
      var d = g.paco2 - 40, ag = 24 + 0.1 * d, cr = 24 + 0.35 * d;
      r.passos.push(['Compensação esperada', 'HCO₃⁻ aguda ≈ ' + ag.toFixed(1) + ' · crônica ≈ ' + cr.toFixed(1) + ' mEq/L']);
      r.achados.push(g.hco3 < ag - 2 ? 'Acidose metabólica associada.' : g.hco3 > cr + 2 ? 'Alcalose metabólica associada.' : g.hco3 <= ag + 1.5 ? 'Padrão agudo.' : g.hco3 >= cr - 1.5 ? 'Padrão crônico (compensado).' : 'Padrão entre agudo e crônico (crônico agudizado?).');
    } else if (p === 'alcalose-respiratoria') {
      var d2 = 40 - g.paco2, ag2 = 24 - 0.2 * d2, cr2 = 24 - 0.4 * d2;
      r.passos.push(['Compensação esperada', 'HCO₃⁻ aguda ≈ ' + ag2.toFixed(1) + ' · crônica ≈ ' + cr2.toFixed(1) + ' mEq/L']);
      r.achados.push(g.hco3 > ag2 + 2 ? 'Alcalose metabólica associada.' : g.hco3 < cr2 - 2 ? 'Acidose metabólica associada.' : g.hco3 >= ag2 - 1.5 ? 'Padrão agudo.' : 'Padrão crônico (compensado).');
    }
    if (g.na > 0 && g.cl > 0) {
      var aGap = g.na - (g.cl + g.hco3), corr = g.alb > 0 ? aGap + 2.5 * (4 - g.alb) : aGap;
      r.ag = aGap; r.agCorr = corr;
      r.passos.push(['Ânion gap', aGap.toFixed(0) + (g.alb > 0 ? ' (corrigido pela albumina: ' + corr.toFixed(0) + ')' : '') + ' mEq/L — ' + (corr > 12 ? 'ELEVADO' : 'normal')]);
      if (corr > 12) {
        var dr = (corr - 12) / Math.max(0.1, 24 - g.hco3);
        r.delta = dr;
        r.passos.push(['Delta/delta', dr.toFixed(1)]);
        r.achados.push('Acidose com ânion gap elevado (pensar: cetoacidose, lactato, insuficiência renal, intoxicações).');
        if (dr < 0.4) r.achados.push('Delta < 0,4: componente hiperclorêmico (AG normal) predominante.');
        else if (dr < 0.8) r.achados.push('Delta 0,4–0,8: acidose AG elevado + AG normal associadas.');
        else if (dr > 2) r.achados.push('Delta > 2: alcalose metabólica associada (ou acidose respiratória crônica prévia).');
      } else if (p === 'acidose-metabolica') r.achados.push('Acidose com ânion gap normal (hiperclorêmica: diarreia, soro fisiológico em excesso, acidose tubular renal).');
    }
    if (g.pao2 > 0 && g.fio2 > 0) {
      var f = g.fio2 > 1 ? g.fio2 / 100 : g.fio2, pf = g.pao2 / f;
      r.pf = pf;
      r.passos.push(['Oxigenação (PaO₂/FiO₂)', Math.round(pf) + (pf < 100 ? ' — hipoxemia grave' : pf < 200 ? ' — moderada' : pf < 300 ? ' — leve' : ' — adequada')]);
    }
    return r;
  }
  // Casos de treino (valores coerentes com cada distúrbio)
  var CASOS_GASO = [
    { ph: 7.21, paco2: 24, hco3: 9.5, na: 138, cl: 102, resp: 'acidose-metabolica', dica: 'Cetoacidose diabética: AG elevado, compensação adequada.' },
    { ph: 7.28, paco2: 58, hco3: 26.5, resp: 'acidose-respiratoria', dica: 'Hipoventilação aguda (ex.: opioide): HCO₃⁻ subiu pouco.' },
    { ph: 7.36, paco2: 65, hco3: 33, resp: 'acidose-respiratoria', dica: 'DPOC retentor crônico compensado.' },
    { ph: 7.52, paco2: 28, hco3: 22.5, resp: 'alcalose-respiratoria', dica: 'Hiperventilação aguda (dor, ansiedade, TEP).' },
    { ph: 7.50, paco2: 47, hco3: 36, resp: 'alcalose-metabolica', dica: 'Vômitos/SNG aberta, diurético: compensação respiratória.' },
    { ph: 7.10, paco2: 50, hco3: 15, resp: 'mista-acidose', dica: 'PCR/choque: acidose lática + hipoventilação.' },
    { ph: 7.30, paco2: 30, hco3: 14.5, na: 140, cl: 115, resp: 'acidose-metabolica', dica: 'AG normal (hiperclorêmica): diarreia ou excesso de SF 0,9%.' },
    { ph: 7.58, paco2: 30, hco3: 28, resp: 'mista-alcalose', dica: 'Vômitos + hiperventilação.' },
    { ph: 7.44, paco2: 22, hco3: 15, resp: 'alcalose-respiratoria', dica: 'Alcalose respiratória crônica compensada (gestação, hepatopatia).' },
    { ph: 7.25, paco2: 28, hco3: 12, na: 135, cl: 100, resp: 'acidose-metabolica', dica: 'Choque séptico com hiperlactatemia: AG elevado.' }
  ];

  // ======================= Queimados =======================
  var REGIOES_QUEIM = [
    // id, rótulo, % adulto, % criança (regra dos nove pediátrica)
    ['cabeca', 'Cabeça e pescoço', 9, 18], ['tronco-a', 'Tronco anterior', 18, 18], ['tronco-p', 'Tronco posterior', 18, 18],
    ['msd', 'Membro superior direito', 9, 9], ['mse', 'Membro superior esquerdo', 9, 9], ['mid', 'Membro inferior direito', 18, 14], ['mie', 'Membro inferior esquerdo', 18, 14], ['perineo', 'Períneo/genitais', 1, 0]
  ];
  // marcadas: { id: fração 0..1 } → % SCQ
  function scq(marcadas, crianca) {
    var t = 0;
    REGIOES_QUEIM.forEach(function (r) { var f = marcadas[r[0]] || 0; t += f * (crianca ? r[3] : r[2]); });
    return Math.round(t * 10) / 10;
  }
  function gravidadeQueim(pct, crianca) {
    if (!(pct > 0)) return '';
    if (crianca ? pct >= 10 : pct >= 20) return 'Grande queimado: reposição volêmica (Parkland), centro de queimados.';
    return crianca ? 'Queimadura < 10% em criança: avaliar local, profundidade e necessidade de internação.' : 'Queimadura < 20%: avaliar locais especiais (face, mãos, pés, genitais, articulações) e profundidade.';
  }

  // ======================= Códigos de emergência =======================
  // passos: [id, rótulo, meta em minutos a partir do início (ou null), detalhe]
  var CODIGOS = {
    sepse: { nome: 'Código Sepse', icon: '🦠', inicio: 'Hora zero: suspeita de sepse (triagem positiva)', prot: 'sepse', fonte: 'ILAS / Surviving Sepsis Campaign — pacote da 1ª hora',
      passos: [['lactato', 'Lactato colhido', 60, 'Repetir em 2–4 h se > 2 mmol/L.'], ['hemo', 'Hemoculturas (2 pares) antes do antibiótico', 60, 'Não atrasar o antibiótico pela coleta.'],
        ['atb', 'Antibiótico de amplo espectro administrado', 60, 'Registrar o horário exato da 1ª dose.'], ['volume', 'Cristaloide 30 mL/kg (se hipotensão ou lactato ≥ 4)', 180, 'Iniciar na 1ª hora; reavaliar responsividade a volume.'],
        ['vaso', 'Vasopressor se PAM < 65 mmHg após volume', 60, 'Noradrenalina: pode iniciar em acesso periférico calibroso enquanto se obtém o central.'], ['relactato', 'Lactato repetido (se inicial > 2)', 240, '']],
      extras: ['Monitorizar PAM, diurese (≥ 0,5 mL/kg/h), perfusão e nível de consciência.', 'Foco infeccioso: comunicar necessidade de controle (drenagem, retirada de cateter).'] },
    avc: { nome: 'Código AVC', icon: '🧠', inicio: 'Hora zero: chegada ao hospital (porta)', ultimoBem: true, prot: 'avc', fonte: 'AHA/ASA 2019; Ministério da Saúde — Linha de cuidado do AVC',
      passos: [['glicemia', 'Glicemia capilar', 10, 'Hipoglicemia simula AVC.'], ['avaliacao', 'Avaliação médica e NIHSS', 10, ''], ['ativacao', 'Time de AVC acionado', 15, ''],
        ['tc', 'Tomografia de crânio realizada', 25, ''], ['laudo', 'Tomografia interpretada', 45, ''], ['trombolise', 'Trombolítico iniciado (se indicado)', 60, 'Meta porta-agulha ≤ 60 min; PA < 185/110 antes.'],
        ['trombectomia', 'Avaliação para trombectomia (oclusão de grande vaso)', 90, '']],
      extras: ['Não baixar a PA agressivamente sem orientação; jejum até avaliar deglutição.', 'Janelas: trombólise até 4,5 h do último momento visto bem; trombectomia até 6 h (selecionados até 24 h).'] },
    iam: { nome: 'Código IAM (SCA com supra)', icon: '❤️', inicio: 'Hora zero: chegada com dor torácica', prot: 'sca', fonte: 'SBC / AHA / ESC — SCA com supradesnivelamento do ST',
      passos: [['ecg', 'ECG de 12 derivações realizado e mostrado ao médico', 10, ''], ['aas', 'AAS mastigado (se sem contraindicação)', 20, ''], ['acesso', 'Acesso venoso, monitorização, troponina colhida', 20, ''],
        ['fibrinolise', 'Fibrinolítico (se sem hemodinâmica disponível em 120 min)', 30, 'Meta porta-agulha ≤ 30 min.'], ['balao', 'Angioplastia primária (balão)', 90, 'Meta porta-balão ≤ 90 min (≤ 120 se transferência).']],
      extras: ['Morfina e nitrato conforme prescrição e PA; nitrato contraindicado com inibidor de PDE-5 e infarto de VD.', 'Desfibrilador por perto: risco de arritmia.'] },
    trauma: { nome: 'Código Trauma (XABCDE)', icon: '🚑', inicio: 'Hora zero: momento do trauma (ou chegada)', prot: 'trauma-xabcde', fonte: 'PHTLS / ATLS; CRASH-2',
      passos: [['x', 'X — hemorragia exsanguinante contida (compressão, torniquete)', 5, ''], ['a', 'A — via aérea pérvia com proteção da coluna cervical', 5, ''], ['b', 'B — ventilação e oxigenação avaliadas', 10, ''],
        ['c', 'C — circulação: 2 acessos calibrosos, controle de sangramento', 15, ''], ['txa', 'Ácido tranexâmico (se hemorragia significativa)', 180, 'Até 3 h do trauma (quanto antes melhor).'], ['d', 'D — Glasgow e pupilas', 15, ''], ['e', 'E — exposição e prevenção de hipotermia', 20, '']],
      extras: ['Hipotensão permissiva conforme protocolo (exceto TCE).', 'Transfusão maciça: acionar o banco de sangue precocemente.'] }
  };
  function statusMeta(minDecorridos, metaMin, feitoEm) {
    if (metaMin == null) return feitoEm != null ? 'ok' : 'pend';
    if (feitoEm != null) return feitoEm <= metaMin ? 'ok' : 'atraso';
    return minDecorridos > metaMin ? 'atraso' : minDecorridos > metaMin * 0.75 ? 'alerta' : 'pend';
  }

  // ======================= Treino de cálculos =======================
  function rnd(rng, a, b, passo) { var n = Math.floor((b - a) / passo + 1); return a + Math.floor(rng() * n) * passo; }
  function questaoCalculo(rng) {
    rng = rng || Math.random;
    var tipo = Math.floor(rng() * 4);
    if (tipo === 0) { var vol = rnd(rng, 250, 1000, 250), h = rnd(rng, 4, 12, 2); return { tipo: 'Gotejamento', enun: 'Prescrição: ' + vol + ' mL de SF 0,9% em ' + h + ' h, equipo macrogotas (20 gts/mL). Quantas gotas por minuto?', resp: vol * 20 / (h * 60), unid: 'gts/min', dica: 'gts/min = volume × 20 ÷ (horas × 60)' }; }
    if (tipo === 1) { var vol2 = rnd(rng, 100, 500, 50), h2 = rnd(rng, 1, 8, 1); return { tipo: 'Bomba de infusão', enun: 'Infundir ' + vol2 + ' mL em ' + h2 + ' h em bomba. Qual a vazão?', resp: vol2 / h2, unid: 'mL/h', dica: 'mL/h = volume ÷ horas' }; }
    if (tipo === 2) { var apr = [[500, 2], [1000, 2], [80, 2], [40, 1], [10, 2]][Math.floor(rng() * 5)], dose = apr[0] * rnd(rng, 2, 8, 1) / 10; return { tipo: 'Regra de três', enun: 'Ampola de ' + apr[0] + ' mg/' + apr[1] + ' mL. Prescrição: ' + dose + ' mg. Quantos mL aspirar?', resp: dose * apr[1] / apr[0], unid: 'mL', dica: 'mL = dose × volume da ampola ÷ mg da ampola' }; }
    var peso = rnd(rng, 50, 100, 10), d = [0.05, 0.1, 0.2, 0.3][Math.floor(rng() * 4)];
    return { tipo: 'Droga vasoativa', enun: 'Noradrenalina 16 mg em 250 mL (64 mcg/mL). Paciente de ' + peso + ' kg, dose ' + String(d).replace('.', ',') + ' mcg/kg/min. Quantos mL/h?', resp: d * peso * 60 / 64, unid: 'mL/h', dica: 'mL/h = dose × peso × 60 ÷ concentração (mcg/mL)' };
  }
  function confereResposta(resp, dado, tol) { if (!(dado >= 0) || !isFinite(dado)) return false; return Math.abs(dado - resp) <= Math.max(0.05, Math.abs(resp) * (tol || 0.03)); }

  var api = { pesoPredito: pesoPredito, PULMOES: PULMOES, ventilar: ventilar, amostra: amostra, alarmesVent: alarmesVent, PEEP_FIO2: PEEP_FIO2, frParaPaCO2: frParaPaCO2, irrs: irrs, DOPE: DOPE, DESMAME: DESMAME,
    gasometria: gasometria, CASOS_GASO: CASOS_GASO, REGIOES_QUEIM: REGIOES_QUEIM, scq: scq, gravidadeQueim: gravidadeQueim, CODIGOS: CODIGOS, statusMeta: statusMeta,
    questaoCalculo: questaoCalculo, confereResposta: confereResposta };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.UTI = api;
})(this);
