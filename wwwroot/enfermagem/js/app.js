/* Plantonista — interface (SPA com rotas por hash) */
(function () {
  'use strict';

  var C = window.Calc, D = window.DATA, M = window.Maletas, P = window.Paciente, DB = window.DOSES, R = window.Revisoes, B = window.Bulario, AP = window.Apresentacoes, BX = window.BularioExtra, PR = window.Protocolos, MOD = window.Modulos, CT = window.Catalogo;
  var $app = document.getElementById('app');
  var $title = document.getElementById('page-title');
  var $back = document.getElementById('btn-back');

  // ---------- utilitários ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Leitura estrita de números digitados (pt-BR). Retorna { v, erro } — erro: 'invalido' | 'ambiguo' | ''.
  // Aceita: 12 · 12,5 · 1.234,5 · 5.000.000 · 12.5 · 0.25. Rejeita sufixos (2mg) e o caso ambíguo 1.234 (milhar ou decimal?).
  var numInfo = C.numInfo;
  function num(s) { return numInfo(s).v; }
  var MSG_NUM = { invalido: 'Valor inválido: digite só o número (ex.: 1,5).', ambiguo: 'Ambíguo: é mil ou um decimal? Escreva 1234 ou 1,234.' };
  function fmt(n, d) {
    if (n == null || !isFinite(n)) return '—';
    if (d == null) d = Math.abs(n) >= 100 ? 1 : Math.abs(n) >= 1 ? 2 : 3;
    var a = Math.abs(n);
    // nunca mostrar zero para um valor não nulo: usa algarismos significativos ou notação científica
    if (a > 0 && a < 0.5 * Math.pow(10, -d)) {
      if (a >= 1e-6) return n.toLocaleString('pt-BR', { maximumSignificantDigits: 3 });
      var e = Math.floor(Math.log10(a)), m = n / Math.pow(10, e);
      return (+m.toPrecision(3)).toLocaleString('pt-BR') + ' × 10' + String(e).split('').map(function (c) { return c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.charAt(+c); }).join('');
    }
    return n.toLocaleString('pt-BR', { maximumFractionDigits: d });
  }
  function fmtHM(min) {
    if (!isFinite(min)) return '—';
    var t = Math.round(min);
    var h = Math.floor(t / 60), m = t % 60;
    return (h ? h + ' h ' : '') + m + ' min';
  }
  function fmtDate(d) { return d.toLocaleDateString('pt-BR'); }
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  var store = {
    get: function (k, def) { try { var v = localStorage.getItem('enfcalc.' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
    // devolve true se gravou; false se o navegador bloqueou ou o espaço acabou
    set: function (k, v) { try { localStorage.setItem('enfcalc.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del: function (k) { try { localStorage.removeItem('enfcalc.' + k); return localStorage.getItem('enfcalc.' + k) == null; } catch (e) { return false; } },
    trySet: function (k, v) { try { localStorage.setItem('enfcalc.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };

  // ---------- definições das calculadoras ----------
  var MASS_UNITS = ['mcg', 'mg', 'g', 'UI', 'mEq'];
  var CATS = [
    { id: 'infusao', nome: 'Infusão e gotejamento', icon: '💧' },
    { id: 'medicacao', nome: 'Preparo de medicação', icon: '💉' },
    { id: 'solucoes', nome: 'Soluções e eletrólitos', icon: '🧪' },
    { id: 'pediatria', nome: 'Pediatria', icon: '👶' },
    { id: 'clinico', nome: 'Avaliação clínica', icon: '🩺' },
    { id: 'reabilitacao', nome: 'Fisioterapia e reabilitação', icon: '🏃' },
    { id: 'nutricao', nome: 'Nutrição', icon: '🥗' },
    { id: 'trauma', nome: 'Trauma e pré-hospitalar', icon: '🚑' },
    { id: 'conversoes', nome: 'Conversões', icon: '🔁' }
  ];

  var CALCS = [
    { id: 'gotejamento', cat: 'infusao', icon: '💧', title: 'Gotejamento', desc: 'Gotas/min, microgotas/min e mL/h',
      fields: [
        { id: 'vol', label: 'Volume a infundir', unit: 'mL', def: 500, chips: [100, 250, 500, 1000] },
        { id: 'h', label: 'Tempo (horas)', unit: 'h', def: 8, chips: [1, 2, 4, 6, 8, 12, 24] },
        { id: 'min', label: 'Tempo adicional (minutos)', unit: 'min', def: 0 },
        { id: 'eq', label: 'Equipo', type: 'seg', options: [['20', 'Macrogotas (20 gts/mL)'], ['60', 'Microgotas (60 mcgts/mL)']], def: '20' }
      ],
      compute: function (v) {
        var t = (v.h || 0) * 60 + (v.min || 0), f = +v.eq;
        var r = C.gotejamento(v.vol, t, f);
        if (!r) return null;
        var out = [
          { label: f === 60 ? 'Microgotas por minuto' : 'Gotas por minuto', value: fmt(Math.round(r.gotasMin), 0), unit: f === 60 ? 'mcgts/min' : 'gts/min', main: true, sub: 'Valor exato: ' + fmt(r.gotasMin, 2) },
          { label: 'Vazão em bomba de infusão', value: fmt(r.mlH, 1), unit: 'mL/h' },
          { label: 'Intervalo entre gotas', value: fmt(r.segPorGota, 1), unit: 's/gota' }
        ];
        var notes = ['Fórmula: ' + (f === 60 ? 'mcgts/min = V ÷ T(h)' : 'gts/min = V ÷ (T(h) × 3)') + '. Arredonde para o inteiro mais próximo.'];
        return { results: out, notes: notes };
      } },

    { id: 'tempo-infusao', cat: 'infusao', icon: '⏱️', title: 'Tempo de infusão', desc: 'Quanto tempo leva com o gotejamento atual',
      fields: [
        { id: 'vol', label: 'Volume', unit: 'mL', def: 500, chips: [100, 250, 500, 1000] },
        { id: 'gts', label: 'Gotejamento atual', unit: 'gotas/min', def: 21 },
        { id: 'eq', label: 'Equipo', type: 'seg', options: [['20', 'Macrogotas'], ['60', 'Microgotas']], def: '20' }
      ],
      compute: function (v) {
        var r = C.tempoInfusao(v.vol, v.gts, +v.eq);
        if (!r) return null;
        var fim = new Date(Date.now() + r.minutos * 60000);
        return { results: [
          { label: 'Tempo total', value: fmtHM(r.minutos), main: true },
          { label: 'Término previsto (se iniciar agora)', value: fim.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) },
          { label: 'Equivale em bomba a', value: fmt(r.mlH, 1), unit: 'mL/h' }
        ] };
      } },

    { id: 'vazao-bomba', cat: 'infusao', icon: '⚙️', title: 'Vazão em bomba (mL/h)', desc: 'Volume e tempo → mL/h',
      fields: [
        { id: 'vol', label: 'Volume', unit: 'mL', def: 100, chips: [50, 100, 250, 500] },
        { id: 'min', label: 'Tempo de infusão', unit: 'min', def: 30, chips: [15, 30, 60, 120] }
      ],
      compute: function (v) {
        if (!(v.vol > 0) || !(v.min > 0)) return null;
        var mlh = v.vol / (v.min / 60);
        return { results: [
          { label: 'Programar a bomba em', value: fmt(mlh, 1), unit: 'mL/h', main: true },
          { label: 'Em macrogotas', value: fmt(Math.round(mlh / 3), 0), unit: 'gts/min' },
          { label: 'Em microgotas', value: fmt(Math.round(mlh), 0), unit: 'mcgts/min' }
        ] };
      } },

    { id: 'dose', cat: 'medicacao', icon: '💉', title: 'Dose (regra de três)', desc: 'Quantos mL aspirar da apresentação disponível',
      fields: [
        { id: 'apr', label: 'Medicamento e apresentação de mercado', type: 'apres', map: 'qtd:qtd,vol:vol' },
        { id: 'dose', label: 'Dose prescrita', units: MASS_UNITS, defU: 'mg', def: 250 },
        { id: 'qtd', label: 'Apresentação: quantidade', units: MASS_UNITS, defU: 'mg', def: 500 },
        { id: 'vol', label: 'Apresentação: em volume de', unit: 'mL', def: 2 }
      ],
      compute: function (v) {
        if (!C.sameClass(v.dose_u, v.qtd_u)) return { error: 'As unidades da dose e da apresentação não são compatíveis (' + v.dose_u + ' × ' + v.qtd_u + ').' };
        var ml = C.volumeDose(v.dose, v.dose_u, v.qtd, v.qtd_u, v.vol);
        if (ml == null) return null;
        var warns = [];
        if (ml > v.vol) warns.push('A dose é maior que o conteúdo de uma unidade da apresentação (' + fmt(ml / v.vol, 2) + ' unidades).');
        return { results: [
          { label: 'Aspirar', value: fmt(ml, 2), unit: 'mL', main: true },
          { label: 'Concentração da apresentação', value: fmt(v.qtd / v.vol, 3), unit: v.qtd_u + '/mL' }
        ], warns: warns, notes: ['Fórmula: mL = dose prescrita × volume ÷ quantidade disponível.'] };
      } },

    { id: 'reconstituicao', cat: 'medicacao', icon: '🧴', title: 'Reconstituição de pó', desc: 'Frasco-ampola: concentração, volume e infusão',
      fields: [
        { id: 'apr', label: 'Frasco-ampola de mercado', type: 'apres', map: 'qtd:qtd,vol:dil', po: true },
        { id: 'qtd', label: 'Conteúdo do frasco', units: MASS_UNITS, defU: 'mg', def: 1000 },
        { id: 'dil', label: 'Diluente adicionado', unit: 'mL', def: 10, chips: [2, 3, 5, 10, 20] },
        { id: 'desl', label: 'Volume ocupado pelo pó (se informado na bula)', unit: 'mL', def: 0, hint: 'Deixe 0 se desconhecido' },
        { id: 'dose', label: 'Dose prescrita', units: MASS_UNITS, defU: 'mg', def: 500 },
        { id: 'diluir', label: 'Diluir depois em (opcional)', unit: 'mL', def: 100, optional: true, chips: [50, 100, 250] },
        { id: 'tempo', label: 'Tempo de infusão (opcional)', unit: 'min', def: 30, optional: true, chips: [15, 30, 60, 120] }
      ],
      compute: function (v) {
        if (!C.sameClass(v.dose_u, v.qtd_u)) return { error: 'Unidades incompatíveis entre dose e frasco.' };
        var r = C.reconstituicao(v.qtd, v.dil, v.desl);
        if (!r || !(v.dose > 0)) return null;
        var ml = C.convert(v.dose, v.dose_u, v.qtd_u) / r.conc;
        var out = [
          { label: 'Aspirar do frasco', value: fmt(ml, 2), unit: 'mL', main: true },
          { label: 'Concentração após reconstituir', value: fmt(r.conc, 2), unit: v.qtd_u + '/mL' },
          { label: 'Volume final no frasco', value: fmt(r.volFinal, 1), unit: 'mL' }
        ];
        var warns = [];
        if (ml > r.volFinal) warns.push('A dose excede um frasco: serão necessários ' + fmt(Math.ceil(ml / r.volFinal), 0) + ' frascos.');
        if (v.diluir > 0) {
          var tot = v.diluir + ml;
          out.push({ label: 'Volume total da solução final', value: fmt(tot, 1), unit: 'mL' });
          out.push({ label: 'Concentração final', value: fmt(C.convert(v.dose, v.dose_u, v.qtd_u) / tot, 3), unit: v.qtd_u + '/mL' });
          if (v.tempo > 0) {
            out.push({ label: 'Bomba de infusão', value: fmt(tot / (v.tempo / 60), 1), unit: 'mL/h' });
            out.push({ label: 'Gotejamento (macrogotas)', value: fmt(Math.round(tot * 20 / v.tempo), 0), unit: 'gts/min' });
            out.push({ label: 'Gotejamento (microgotas)', value: fmt(Math.round(tot * 60 / v.tempo), 0), unit: 'mcgts/min' });
          }
        }
        return { results: out, warns: warns };
      } },

    { id: 'penicilina', cat: 'medicacao', icon: '🧫', title: 'Penicilina cristalina', desc: 'Frasco em UI com volume do pó',
      fields: [
        { id: 'ui', label: 'Frasco', type: 'select', options: [['5000000', '5.000.000 UI'], ['10000000', '10.000.000 UI'], ['1000000', '1.000.000 UI']], def: '5000000' },
        { id: 'dil', label: 'Diluente (AD)', unit: 'mL', def: 8, chips: [6, 8, 10] },
        { id: 'desl', label: 'Volume ocupado pelo pó', unit: 'mL', def: 2, hint: '≈ 2 mL no frasco de 5.000.000 UI (confira a bula)' },
        { id: 'dose', label: 'Dose prescrita', unit: 'UI', def: 2000000 }
      ],
      compute: function (v) {
        var r = C.reconstituicao(+v.ui, v.dil, v.desl);
        if (!r || !(v.dose > 0)) return null;
        var ml = v.dose / r.conc, warns = [];
        if (ml > r.volFinal) warns.push('Dose maior que um frasco.');
        return { results: [
          { label: 'Aspirar', value: fmt(ml, 2), unit: 'mL', main: true },
          { label: 'Concentração', value: fmt(r.conc, 0), unit: 'UI/mL' },
          { label: 'Volume final no frasco', value: fmt(r.volFinal, 1), unit: 'mL' }
        ], warns: warns, notes: ['Em seguida, diluir em 50–100 mL de SF 0,9% ou SG 5% e infundir em 30–60 min (confira protocolo).'] };
      } },

    { id: 'transformacao-soro', cat: 'solucoes', icon: '🔬', title: 'Transformação de soro', desc: 'Ex.: SG 5% → SG 10% com glicose 50%',
      fields: [
        { id: 'vol', label: 'Volume do soro disponível', unit: 'mL', def: 500, chips: [250, 500, 1000] },
        { id: 'c1', label: 'Concentração atual', unit: '%', def: 5, chips: [5, 10] },
        { id: 'c2', label: 'Concentração desejada', unit: '%', def: 10, chips: [7.5, 10, 12.5, 15, 20] },
        { id: 'ca', label: 'Concentração da ampola', unit: '%', def: 50, chips: [25, 50] },
        { id: 'va', label: 'Volume de cada ampola', unit: 'mL', def: 10, chips: [10, 20] },
        { id: 'met', label: 'Método', type: 'seg', options: [['adicionar', 'Apenas adicionar'], ['substituir', 'Desprezar e repor']], def: 'adicionar' }
      ],
      compute: function (v) {
        if (v.c2 <= v.c1) return { error: 'A concentração desejada deve ser maior que a atual.' };
        if (v.ca <= v.c2) return { error: 'A ampola precisa ser mais concentrada que a solução desejada.' };
        var r = C.transformacaoSoro(v.vol, v.c1, v.c2, v.ca, v.met);
        if (!r) return null;
        var out = [{ label: 'Adicionar de glicose ' + fmt(v.ca) + '%', value: fmt(r.volHipertonico, 1), unit: 'mL', main: true }];
        if (v.va > 0) out.push({ label: 'Em ampolas de ' + fmt(v.va) + ' mL', value: fmt(r.volHipertonico / v.va, 1), unit: 'ampolas' });
        if (v.met === 'substituir') out.push({ label: 'Desprezar antes do soro', value: fmt(r.desprezar, 1), unit: 'mL' });
        out.push({ label: 'Volume final', value: fmt(r.volFinal, 1), unit: 'mL' });
        out.push({ label: 'Glicose total na solução', value: fmt(r.gramasFinal, 1), unit: 'g' });
        return { results: out, notes: ['Atenção: % = g/100 mL. Ex.: glicose 50% tem 5 g em cada ampola de 10 mL.'] };
      } },

    { id: 'eletrolitos', cat: 'solucoes', icon: '⚡', title: 'Eletrólitos (mEq ↔ mL)', desc: 'KCl, NaCl, bicarbonato, cálcio, magnésio',
      fields: [
        { id: 'sol', label: 'Solução', type: 'select', options: D.ELECTROLYTES.map(function (e) { return [e.id, e.nome]; }), def: 'kcl191' },
        { id: 'modo', label: 'Calcular', type: 'seg', options: [['meq', 'mEq → mL'], ['ml', 'mL → mEq']], def: 'meq' },
        { id: 'val', label: 'Valor', unit: 'mEq ou mL', def: 10 }
      ],
      compute: function (v) {
        var e = D.ELECTROLYTES.filter(function (x) { return x.id === v.sol; })[0];
        if (!e || !(v.val > 0)) return null;
        var ml = v.modo === 'meq' ? v.val / e.meqMl : v.val;
        var meq = v.modo === 'meq' ? v.val : v.val * e.meqMl;
        var out = v.modo === 'meq'
          ? [{ label: 'Volume', value: fmt(ml, 2), unit: 'mL', main: true }, { label: 'Equivale a', value: fmt(ml * e.mgMl / 1000, 2), unit: 'g de sal' }]
          : [{ label: 'Quantidade', value: fmt(meq, 2), unit: 'mEq', main: true }, { label: 'Equivale a', value: fmt(ml * e.mgMl / 1000, 2), unit: 'g de sal' }];
        out.push({ label: 'Concentração da solução', value: fmt(e.meqMl, 3), unit: 'mEq/mL' });
        return { results: out, warns: e.alerta ? [e.alerta] : [] };
      } },

    { id: 'reposicao-k', cat: 'solucoes', icon: '🔋', title: 'Reposição de potássio (KCl EV)', desc: 'mEq prescritos → mL de KCl, concentração e velocidade, com limites do acesso',
      fields: [
        { id: 'sol', label: 'Apresentação', type: 'select', options: D.ELECTROLYTES.filter(function (e) { return /^kcl/.test(e.id); }).map(function (e) { return [e.id, e.nome + ' (' + String(e.meqMl).replace('.', ',') + ' mEq/mL)']; }), def: 'kcl191' },
        { id: 'meq', label: 'Dose prescrita de potássio', unit: 'mEq', def: 10, chips: [10, 20, 30, 40] },
        { id: 'vol', label: 'Volume do soro (SF 0,9% ou SG 5%)', unit: 'mL', def: 100, chips: [100, 250, 500, 1000] },
        { id: 'h', label: 'Tempo de infusão', unit: 'h', def: 1, chips: [1, 2, 4, 6, 8, 12] },
        { id: 'acesso', label: 'Acesso venoso', type: 'seg', options: [['periferico', 'Periférico'], ['central', 'Central (CVC/PICC)']], def: 'periferico' }
      ],
      compute: function (v) {
        var e = D.ELECTROLYTES.filter(function (x) { return x.id === v.sol; })[0];
        if (!e || !(v.meq > 0) || !(v.vol > 0) || !(v.h > 0)) return null;
        var r = C.reposicaoK(v.meq, e.meqMl, v.vol, v.h);
        var w = [], per = v.acesso === 'periferico';
        if (per && r.mEq100 > 10 + 1e-9) w.push('Concentração acima de 10 mEq/100 mL, o limite para acesso periférico usado no app: aumente o volume do soro ou use acesso central.');
        if (per && r.mEqH > 10 + 1e-9) w.push('Velocidade acima de 10 mEq/h, o máximo para acesso periférico: aumente o tempo de infusão.');
        if (!per && r.mEqH > 40 + 1e-9) w.push('Velocidade acima de 40 mEq/h, maior que o máximo citado nos protocolos do app. Confirme a prescrição.');
        else if (!per && r.mEqH > 20 + 1e-9) w.push('Acima de 20 mEq/h (limite da bula): só com protocolo institucional e monitorização cardíaca contínua.');
        w.push('Nunca EV direto nem em bolus: sempre diluído e em bomba de infusão. Alta vigilância: dupla checagem.');
        return { results: [
          { label: 'Aspirar de ' + e.nome, value: fmt(r.mlKcl, 1), unit: 'mL', main: true, sub: '≈ ' + fmt(r.mlKcl / 10, 1) + ' ampola(s) de 10 mL' },
          { label: 'Volume final da solução', value: fmt(r.volFinal, 0), unit: 'mL' },
          { label: 'Concentração', value: fmt(r.mEq100, 1), unit: 'mEq/100 mL', sub: fmt(r.mEqL, 0) + ' mEq/L' },
          { label: 'Velocidade de reposição', value: fmt(r.mEqH, 1), unit: 'mEq/h' },
          { label: 'Programar a bomba em', value: fmt(r.mlH, 1), unit: 'mL/h' }
        ], warns: w, notes: ['mL de KCl = mEq ÷ ' + fmt(e.meqMl, 2) + ' mEq/mL; concentração = mEq ÷ volume final; mEq/h = mEq ÷ horas. O volume final soma o KCl ao soro.',
          'Durante a reposição EV: dosar o potássio a cada 2–4 h, corrigir também o magnésio se baixo e monitorizar o ritmo cardíaco nas reposições rápidas.',
          'Limites do app (protocolo de hipopotassemia e ficha do KCl): periférico até 10 mEq/100 mL e 10 mEq/h; central até 20 mEq/h pela bula, ou 20–40 mEq/h com protocolo e monitorização. Fontes: Manual MSD (Hipopotassemia), bula do cloreto de potássio 19,1% e ISMP Brasil (medicamentos potencialmente perigosos). Siga o protocolo da instituição.'] };
      } },

    { id: 'percentual', cat: 'solucoes', icon: '％', title: 'Solução percentual', desc: '% → mg/mL e gramas no volume',
      fields: [
        { id: 'pct', label: 'Concentração', unit: '%', def: 0.9, chips: [0.45, 0.9, 3, 5, 10, 20, 50] },
        { id: 'vol', label: 'Volume', unit: 'mL', def: 500, chips: [100, 250, 500, 1000] }
      ],
      compute: function (v) {
        if (!(v.pct > 0)) return null;
        var out = [{ label: 'Concentração', value: fmt(v.pct * 10, 2), unit: 'mg/mL', main: true }];
        if (v.vol > 0) out.push({ label: 'Soluto no volume', value: fmt(v.pct * v.vol / 100, 2), unit: 'g' });
        return { results: out, notes: ['x% = x g em 100 mL = x × 10 mg/mL.'] };
      } },

    { id: 'dose-peso', cat: 'pediatria', icon: '⚖️', title: 'Dose por peso (mg/kg)', desc: 'Dose pediátrica e volume a administrar',
      fields: [
        { id: 'apr', label: 'Medicamento e apresentação de mercado', type: 'apres', map: 'qtd:qtd,vol:vol', soMg: true },
        { id: 'peso', label: 'Peso', unit: 'kg', def: 12 },
        { id: 'dpk', label: 'Dose prescrita/recomendada', unit: 'mg/kg', def: 15 },
        { id: 'tipo', label: 'A dose em mg/kg é', type: 'seg', options: [['dose', 'Por dose'], ['dia', 'Por dia (dividir)']], def: 'dose' },
        { id: 'nx', label: 'Doses por dia', unit: 'vezes', def: 4, chips: [1, 2, 3, 4, 6] },
        { id: 'qtd', label: 'Apresentação: mg', unit: 'mg', def: 200 },
        { id: 'vol', label: 'Apresentação: em mL', unit: 'mL', def: 5 },
        { id: 'max', label: 'Dose máxima por dose (opcional)', unit: 'mg', optional: true }
      ],
      compute: function (v) {
        if (!(v.peso > 0) || !(v.dpk > 0)) return null;
        if (v.tipo === 'dia' && !(v.nx > 0 && isFinite(v.nx))) return { error: 'Informe quantas doses por dia (número maior que zero) para dividir a dose diária.' };
        var porDose = v.tipo === 'dia' ? v.peso * v.dpk / v.nx : v.peso * v.dpk;
        var warns = [];
        if (v.max > 0 && porDose > v.max) { warns.push('Dose calculada (' + fmt(porDose) + ' mg) excede a máxima informada. Usando ' + fmt(v.max) + ' mg.'); porDose = v.max; }
        var out = [{ label: 'Dose por administração', value: fmt(porDose, 2), unit: 'mg', main: v.qtd > 0 && v.vol > 0 ? false : true }];
        if (v.qtd > 0 && v.vol > 0) out.unshift({ label: 'Volume por dose', value: fmt(porDose * v.vol / v.qtd, 2), unit: 'mL', main: true });
        if (v.nx > 0) out.push({ label: 'Dose diária total', value: fmt(porDose * v.nx, 1), unit: 'mg/dia' });
        if (v.nx > 0) out.push({ label: 'Intervalo', value: 'de ' + fmt(24 / v.nx, 1) + ' em ' + fmt(24 / v.nx, 1) + ' h' });
        return { results: out, warns: warns };
      } },

    { id: 'aprazamento', cat: 'medicacao', icon: '🕒', title: 'Aprazamento', desc: 'Horários das doses a partir do início e do intervalo',
      fields: [
        { id: 'ini', label: 'Horário da 1ª dose', type: 'time', def: '08:00' },
        { id: 'int', label: 'Intervalo', type: 'select', def: '8', options: [['2', 'de 2 em 2 h (12x/dia)'], ['3', 'de 3 em 3 h (8x/dia)'], ['4', 'de 4 em 4 h (6x/dia)'], ['6', 'de 6 em 6 h (4x/dia)'], ['8', 'de 8 em 8 h (3x/dia)'], ['12', 'de 12 em 12 h (2x/dia)'], ['24', '1x ao dia']] }
      ],
      compute: function (v) {
        if (!/^\d{2}:\d{2}$/.test(v.ini || '')) return null;
        var p = v.ini.split(':'), lista = C.aprazamento(+p[0] * 60 + +p[1], +v.int);
        if (!lista) return null;
        var agora = new Date(), am = agora.getHours() * 60 + agora.getMinutes();
        var prox = lista.map(function (x) { return x.min; }).sort(function (a, b) { return ((a - am + 1440) % 1440) - ((b - am + 1440) % 1440); })[0];
        return { results: [
          { label: 'Horários em 24 h', value: lista.map(function (x) { return C.hhmm(x.min) + (x.diaSeguinte ? '*' : ''); }).join(' · '), main: true, sub: lista.some(function (x) { return x.diaSeguinte; }) ? '* dia seguinte' : '' },
          { label: 'Doses por dia', value: String(lista.length) },
          { label: 'Próxima dose (a partir de agora)', value: C.hhmm(prox) }
        ], notes: ['Ajuste ao padrão de horários da instituição e evite, quando possível, horários que interrompam o sono sem necessidade.'] };
      } },

    { id: 'holliday', cat: 'pediatria', icon: '🍼', title: 'Hidratação de manutenção', desc: 'Holliday-Segar (regra 4-2-1)',
      fields: [{ id: 'peso', label: 'Peso', unit: 'kg', def: 15 }],
      compute: function (v) {
        var r = C.holliday(v.peso);
        if (!r) return null;
        return { results: [
          { label: 'Volume em 24 h', value: fmt(r.mlDia, 0), unit: 'mL/dia', main: true },
          { label: 'Vazão', value: fmt(r.mlH, 1), unit: 'mL/h' },
          { label: 'Microgotas', value: fmt(Math.round(r.mlH), 0), unit: 'mcgts/min' }
        ], notes: ['100 mL/kg até 10 kg; +50 mL/kg de 10–20 kg; +20 mL/kg acima de 20 kg.'] };
      } },

    { id: 'imc', cat: 'clinico', icon: '📏', title: 'IMC e superfície corporal', desc: 'Índice de massa corporal e SC (Mosteller)',
      fields: [{ id: 'peso', label: 'Peso', unit: 'kg', def: 70 }, { id: 'alt', label: 'Altura', unit: 'cm', def: 170 }],
      compute: function (v) {
        var i = C.imc(v.peso, v.alt);
        if (i == null) return null;
        return { results: [
          { label: 'IMC', value: fmt(i, 1), unit: 'kg/m²', main: true, sub: C.classificaImc(i) },
          { label: 'Superfície corporal', value: fmt(C.superficieCorporal(v.peso, v.alt), 2), unit: 'm²' }
        ] };
      } },

    { id: 'pam', cat: 'clinico', icon: '❤️', title: 'Pressão arterial média', desc: 'PAM = (PAS + 2×PAD) ÷ 3',
      fields: [{ id: 'pas', label: 'PA sistólica', unit: 'mmHg', def: 120 }, { id: 'pad', label: 'PA diastólica', unit: 'mmHg', def: 80 }],
      compute: function (v) {
        var p = C.pam(v.pas, v.pad);
        if (p == null) return null;
        var warns = p < 65 ? ['PAM < 65 mmHg: hipoperfusão — comunicar equipe.'] : [];
        return { results: [{ label: 'PAM', value: fmt(p, 0), unit: 'mmHg', main: true }, { label: 'Pressão de pulso', value: fmt(v.pas - v.pad, 0), unit: 'mmHg' }], warns: warns };
      } },

    { id: 'clearance', cat: 'clinico', icon: '🫘', title: 'Clearance de creatinina', desc: 'Cockcroft-Gault',
      fields: [
        { id: 'idade', label: 'Idade', unit: 'anos', def: 60 },
        { id: 'peso', label: 'Peso', unit: 'kg', def: 70 },
        { id: 'cr', label: 'Creatinina sérica', unit: 'mg/dL', def: 1.0 },
        { id: 'sexo', label: 'Sexo', type: 'seg', options: [['m', 'Masculino'], ['f', 'Feminino']], def: 'm' }
      ],
      compute: function (v) {
        var r = C.cockcroftGault(v.idade, v.peso, v.cr, v.sexo === 'f');
        if (r == null) return null;
        var est = r >= 90 ? 'Normal' : r >= 60 ? 'Redução leve' : r >= 30 ? 'Redução moderada' : r >= 15 ? 'Redução grave' : 'Falência renal';
        return { results: [{ label: 'ClCr estimado', value: fmt(r, 0), unit: 'mL/min', main: true, sub: est }] };
      } },

    { id: 'ganzoni', cat: 'clinico', icon: '🩸', title: 'Déficit de ferro (Ganzoni)', desc: 'Dose total de ferro EV e nº de ampolas',
      fields: [
        { id: 'peso', label: 'Peso', unit: 'kg', def: 70 },
        { id: 'hb', label: 'Hemoglobina atual', unit: 'g/dL', def: 9 },
        { id: 'alvo', label: 'Hemoglobina alvo', unit: 'g/dL', def: 15, hint: 'Ganzoni: 15 g/dL se ≥ 35 kg; 13 g/dL se < 35 kg (ou conforme prescrição)' }
      ],
      compute: function (v) {
        var r = C.ganzoni(v.peso, v.hb, v.alvo);
        if (!r) return null;
        return { results: [
          { label: 'Déficit total de ferro', value: fmt(r.total, 0), unit: 'mg', main: true, sub: 'Hemoglobina: ' + fmt(r.hb, 0) + ' mg + reservas: ' + fmt(r.reservas, 0) + ' mg' },
          { label: 'Ampolas de 100 mg (sacarato férrico)', value: fmt(Math.ceil(r.total / 100), 0), unit: 'ampolas' },
          { label: 'Aplicações de 200 mg', value: fmt(Math.ceil(r.total / 200), 0), unit: 'aplicações' }
        ], notes: ['Fórmula de Ganzoni: peso × (Hb alvo − Hb atual) × 2,4 + reservas. A dose por aplicação e o intervalo seguem a prescrição e a bula.'] };
      } },

    { id: 'adrogue', cat: 'solucoes', icon: '🧂', title: 'Correção de sódio (Adrogué-Madias)', desc: 'Quanto 1 L de cada solução muda o sódio sérico',
      fields: [
        { id: 'na', label: 'Sódio sérico atual', unit: 'mEq/L', def: 118 },
        { id: 'peso', label: 'Peso', unit: 'kg', def: 70 },
        { id: 'pac', label: 'Paciente', type: 'select', def: '0.6', options: [['0.6', 'Homem adulto / criança (60%)'], ['0.5', 'Mulher adulta ou homem idoso (50%)'], ['0.45', 'Mulher idosa (45%)']] },
        { id: 'sol', label: 'Solução', type: 'select', def: '513', options: [['513', 'NaCl 3% (513 mEq/L)'], ['154', 'SF 0,9% (154 mEq/L)'], ['130', 'Ringer lactato (130 mEq/L)'], ['77', 'NaCl 0,45% (77 mEq/L)'], ['0', 'SG 5% (0 mEq/L)']] },
        { id: 'k', label: 'Potássio adicionado por litro (opcional)', unit: 'mEq/L', def: 0, optional: true }
      ],
      compute: function (v) {
        var r = C.adrogueMadias(v.na, +v.sol, v.k || 0, v.peso, +v.pac);
        if (!r) return null;
        var warns = [];
        if (Math.abs(r.deltaPorLitro) * 1 > 8) warns.push('Um litro já ultrapassaria 8 mEq/L — fracionar e infundir lentamente.');
        return { results: [
          { label: 'Variação do Na com 1 L', value: (r.deltaPorLitro > 0 ? '+' : '') + fmt(r.deltaPorLitro, 1), unit: 'mEq/L', main: true },
          { label: 'Volume que muda o Na em 8 mEq/L (limite de 24 h)', value: r.litrosPara8 ? fmt(r.litrosPara8 * 1000, 0) : '—', unit: 'mL' },
          { label: 'Água corporal total estimada', value: fmt(r.act, 1), unit: 'L' }
        ], warns: warns, notes: ['Limite de correção: até 8 mEq/L nas primeiras 24 h (risco de desmielinização osmótica). A fórmula é estimativa — dosar o sódio a cada 2–4 h. Fonte: Manual MSD — Hiponatremia.'] };
      } },

    { id: 'sodio-corrigido', cat: 'clinico', icon: '🍭', title: 'Sódio corrigido pela glicemia', desc: 'Hiperglicemia (cetoacidose, estado hiperosmolar)',
      fields: [{ id: 'na', label: 'Sódio medido', unit: 'mEq/L', def: 130 }, { id: 'gli', label: 'Glicemia', unit: 'mg/dL', def: 600 }],
      compute: function (v) {
        var r = C.sodioCorrigido(v.na, v.gli);
        if (!r) return null;
        return { results: [{ label: 'Sódio corrigido (Katz, 1,6)', value: fmt(r.katz, 1), unit: 'mEq/L', main: true }, { label: 'Sódio corrigido (Hillier, 2,4)', value: fmt(r.hillier, 1), unit: 'mEq/L' }],
          notes: ['Soma 1,6 (Katz) ou 2,4 (Hillier) mEq/L para cada 100 mg/dL de glicose acima de 100. Fonte: Manual MSD — Complicações agudas do diabetes.'] };
      } },

    { id: 'anion-gap', cat: 'clinico', icon: '⚖️', title: 'Ânion gap', desc: 'Investigação de acidose metabólica',
      fields: [{ id: 'na', label: 'Sódio', unit: 'mEq/L', def: 140 }, { id: 'cl', label: 'Cloro', unit: 'mEq/L', def: 100 }, { id: 'hco3', label: 'Bicarbonato', unit: 'mEq/L', def: 14 },
        { id: 'alb', label: 'Albumina (opcional)', unit: 'g/dL', optional: true }],
      compute: function (v) {
        var r = C.anionGap(v.na, v.cl, v.hco3, v.alb);
        if (!r) return null;
        var ref = r.corrigido != null ? r.corrigido : r.ag;
        return { results: [{ label: 'Ânion gap', value: fmt(r.ag, 1), unit: 'mEq/L', main: true, sub: ref > 12 ? 'Elevado (referência usual 8–12)' : 'Dentro da referência usual (8–12)' }]
          .concat(r.corrigido != null ? [{ label: 'Corrigido pela albumina', value: fmt(r.corrigido, 1), unit: 'mEq/L' }] : []),
          notes: ['AG = Na − (Cl + HCO₃). Elevado sugere cetoacidose, acidose lática, insuficiência renal ou intoxicações. Referência varia entre laboratórios.'] };
      } },

    { id: 'vig', cat: 'pediatria', icon: '🍼', title: 'VIG — velocidade de infusão de glicose', desc: 'Neonatologia: mg/kg/min da solução glicosada',
      fields: [{ id: 'mlh', label: 'Vazão da solução', unit: 'mL/h', def: 10 }, { id: 'conc', label: 'Concentração de glicose da solução', unit: '%', def: 10, chips: [5, 10, 12.5] }, { id: 'peso', label: 'Peso', unit: 'kg', def: 3 }],
      compute: function (v) {
        var r = C.vig(v.mlh, v.conc, v.peso); if (r == null) return null;
        return { results: [{ label: 'VIG', value: fmt(r, 1), unit: 'mg/kg/min', main: true }],
          warns: v.conc > 12.5 ? ['Concentração acima de 12,5%: em geral exige acesso central (conferir protocolo da unidade).'] : [],
          notes: ['VIG = vazão (mL/h) × concentração (%) ÷ (6 × peso). Faixas-alvo e ajustes conforme o protocolo neonatal e a glicemia.'] };
      } },

    { id: 'carboplatina', cat: 'medicacao', icon: '🎗️', title: 'Carboplatina — fórmula de Calvert', desc: 'Dose em mg pela AUC alvo e a função renal',
      fields: [{ id: 'auc', label: 'AUC alvo (prescrita)', unit: 'mg/mL·min', def: 5, chips: [4, 5, 6] }, { id: 'tfg', label: 'TFG / clearance estimado', unit: 'mL/min', def: 90 },
        { id: 'teto', label: 'Limitar TFG a 125 mL/min', type: 'seg', options: [['sim', 'Sim (recomendado)'], ['nao', 'Não']], def: 'sim' }],
      compute: function (v) {
        var r = C.calvert(v.auc, v.tfg, v.teto === 'sim'); if (!r) return null;
        return { results: [{ label: 'Dose de carboplatina', value: fmt(r.dose, 0), unit: 'mg', main: true }, { label: 'TFG usada no cálculo', value: fmt(r.tfgUsada, 0), unit: 'mL/min' }],
          warns: ['Quimioterápico — alta vigilância: dupla checagem independente com a prescrição e o protocolo oncológico.'],
          notes: ['Calvert: dose (mg) = AUC × (TFG + 25). A FDA recomenda limitar a TFG a 125 mL/min (dose máxima = AUC × 150). Arredondamento conforme o serviço.'] };
      } },

    { id: 'dose-m2', cat: 'medicacao', icon: '📐', title: 'Dose por superfície corporal (mg/m²)', desc: 'Mosteller, com teto de SC opcional',
      fields: [{ id: 'dm2', label: 'Dose prescrita', unit: 'mg/m²', def: 100 }, { id: 'peso', label: 'Peso', unit: 'kg', def: 70 }, { id: 'alt', label: 'Altura', unit: 'cm', def: 170 },
        { id: 'teto', label: 'Teto de superfície corporal (opcional, conforme protocolo)', unit: 'm²', optional: true, chips: [2, 2.2] }],
      compute: function (v) {
        var r = C.dosePorM2(v.dm2, v.peso, v.alt, v.teto); if (!r) return null;
        return { results: [{ label: 'Dose', value: fmt(r.dose, 1), unit: 'mg', main: true }, { label: 'Superfície corporal', value: fmt(r.sc, 2), unit: 'm²', sub: r.scUsada < r.sc ? 'Limitada a ' + fmt(r.scUsada, 2) + ' m² (teto)' : '' }],
          warns: ['Quimioterápicos e drogas de alta vigilância: dupla checagem com a prescrição e o protocolo.'],
          notes: ['SC (Mosteller) = √(peso × altura / 3600). Uso de teto de SC e arredondamento seguem o protocolo da instituição.'] };
      } },

    { id: 'kcal-np', cat: 'clinico', icon: '🧃', title: 'Calorias da nutrição parenteral', desc: 'kcal de glicose, aminoácidos e lipídios',
      fields: [{ id: 'g', label: 'Glicose na bolsa', unit: 'g', def: 200 }, { id: 'a', label: 'Aminoácidos na bolsa', unit: 'g', def: 70 }, { id: 'l', label: 'Lipídios na bolsa', unit: 'g', def: 50 }, { id: 'peso', label: 'Peso (opcional)', unit: 'kg', optional: true }],
      compute: function (v) {
        var r = C.kcalNP(v.g, v.a, v.l, v.peso); if (!r) return null;
        var out = [{ label: 'Total', value: fmt(r.total, 0), unit: 'kcal', main: true }, { label: 'Não proteicas', value: fmt(r.naoProteica, 0), unit: 'kcal' },
          { label: 'Glicose / aminoácidos / lipídios', value: fmt(r.glic, 0) + ' / ' + fmt(r.aa, 0) + ' / ' + fmt(r.lip, 0), unit: 'kcal' }];
        if (r.porKg) out.push({ label: 'Por kg', value: fmt(r.porKg, 1) + ' kcal/kg · ' + fmt(r.protKg, 2) + ' g de proteína/kg' });
        return { results: out, notes: ['Glicose 3,4 kcal/g; aminoácidos 4 kcal/g; lipídios 9 kcal/g (emulsões a 20% ≈ 2 kcal/mL incluindo o glicerol). Metas conforme a equipe de terapia nutricional (BRASPEN).'] };
      } },

    { id: 'rox', cat: 'clinico', icon: '💨', title: 'Índice ROX (cateter de alto fluxo)', desc: 'Prediz sucesso ou falha do alto fluxo',
      fields: [{ id: 'spo2', label: 'SpO₂', unit: '%', def: 92 }, { id: 'fio2', label: 'FiO₂', unit: '%', def: 60 }, { id: 'fr', label: 'Frequência respiratória', unit: 'irpm', def: 28 },
        { id: 'h', label: 'Tempo em alto fluxo', type: 'seg', options: [['2', '2 h'], ['6', '6 h'], ['12', '12 h']], def: '2' }],
      compute: function (v) {
        var r = window.UTI.rox(v.spo2, v.fio2, v.fr, +v.h); if (!r) return null;
        return { results: [{ label: 'Índice ROX', value: fmt(r.valor, 2), main: true, sub: r.txt }], notes: ['ROX = (SpO₂ ÷ FiO₂) ÷ FR. ≥ 4,88 indica sucesso; abaixo de 2,85 (2 h), 3,47 (6 h) ou 3,85 (12 h), alto risco de falha. Fonte: Roca et al., 2019.'] };
      } },

    { id: 'calcio-corrigido', cat: 'clinico', icon: '🦴', title: 'Cálcio corrigido pela albumina', desc: 'Hipoalbuminemia altera o cálcio total',
      fields: [{ id: 'ca', label: 'Cálcio total', unit: 'mg/dL', def: 7.8 }, { id: 'alb', label: 'Albumina', unit: 'g/dL', def: 2.5 }],
      compute: function (v) {
        var r = C.calcioCorrigido(v.ca, v.alb);
        if (r == null) return null;
        return { results: [{ label: 'Cálcio corrigido', value: fmt(r, 1), unit: 'mg/dL', main: true, sub: r < 8.5 ? 'Abaixo da referência usual (8,5–10,5)' : r > 10.5 ? 'Acima da referência usual (8,5–10,5)' : 'Dentro da referência usual (8,5–10,5)' }],
          notes: ['Ca corrigido = Ca + 0,8 × (4 − albumina). Estimativa: em pacientes graves prefira o cálcio iônico. Fonte: Manual MSD — Hipocalcemia.'] };
      } },

    { id: 'agua-livre', cat: 'solucoes', icon: '💧', title: 'Déficit de água livre', desc: 'Hipernatremia: quanto de água falta',
      fields: [{ id: 'peso', label: 'Peso', unit: 'kg', def: 70 }, { id: 'na', label: 'Sódio sérico', unit: 'mEq/L', def: 160 },
        { id: 'fat', label: 'Paciente', type: 'select', def: '0.6', options: [['0.6', 'Homem adulto (0,6)'], ['0.5', 'Mulher adulta ou homem idoso (0,5)'], ['0.45', 'Mulher idosa (0,45)']] }],
      compute: function (v) {
        var r = C.deficitAguaLivre(v.peso, v.na, parseFloat(v.fat));
        if (r == null) return null;
        if (r <= 0) return { results: [{ label: 'Déficit de água livre', value: '0', unit: 'L', main: true, sub: 'Sódio ≤ 140: sem déficit pela fórmula' }] };
        return { results: [{ label: 'Déficit de água livre', value: fmt(r, 1), unit: 'L', main: true }],
          warns: ['Corrigir lentamente: em geral não reduzir o sódio mais que 10 mEq/L em 24 h na hipernatremia crônica (risco de edema cerebral).'],
          notes: ['Déficit = fator × peso × (Na/140 − 1). Some as perdas contínuas. Use também a calculadora de Adrogué-Madias para estimar o efeito de cada solução. Fonte: Manual MSD — Hipernatremia.'] };
      } },

    { id: 'corticoides', cat: 'conversoes', icon: '💊', title: 'Equivalência de corticoides', desc: 'Converter dose entre corticoides (efeito anti-inflamatório)',
      fields: [{ id: 'dose', label: 'Dose atual', unit: 'mg', def: 40 },
        { id: 'de', label: 'De', type: 'select', def: 'prednisona', options: Object.keys(C.CORTICOIDES).map(function (k) { return [k, k.charAt(0).toUpperCase() + k.slice(1) + ' (' + String(C.CORTICOIDES[k]).replace('.', ',') + ' mg)']; }) },
        { id: 'para', label: 'Para', type: 'select', def: 'dexametasona', options: Object.keys(C.CORTICOIDES).map(function (k) { return [k, k.charAt(0).toUpperCase() + k.slice(1) + ' (' + String(C.CORTICOIDES[k]).replace('.', ',') + ' mg)']; }) }],
      compute: function (v) {
        var r = C.equivCorticoide(v.dose, v.de, v.para);
        if (r == null) return null;
        return { results: [{ label: 'Dose equivalente', value: fmt(r, 2), unit: 'mg de ' + v.para, main: true }],
          notes: ['Equivalência anti-inflamatória aproximada (hidrocortisona 20 = prednisona 5 = metilprednisolona 4 = dexametasona 0,75 mg). Não considera efeito mineralocorticoide nem duração de ação. Fonte: Manual MSD — Corticosteroides.'] };
      } },

    { id: 'debito-urinario', cat: 'clinico', icon: '🚽', title: 'Débito urinário', desc: 'Diurese em mL/kg/h',
      fields: [{ id: 'vol', label: 'Diurese no período', unit: 'mL', def: 300, chips: [100, 200, 300, 500, 1000] }, { id: 'h', label: 'Período', unit: 'h', def: 6, chips: [1, 6, 12, 24] },
        { id: 'peso', label: 'Peso', unit: 'kg', def: 70 }, { id: 'tipo', label: 'Paciente', type: 'seg', options: [['a', 'Adulto'], ['c', 'Criança']], def: 'a' }],
      compute: function (v) {
        if (!(v.vol >= 0) || !(v.h > 0) || !(v.peso > 0)) return null;
        var r = v.vol / v.h / v.peso, lim = v.tipo === 'c' ? 1 : 0.5;
        return { results: [{ label: 'Débito urinário', value: fmt(r, 2), unit: 'mL/kg/h', main: true, sub: r < lim ? 'Abaixo de ' + fmt(lim, 1) + ' mL/kg/h (oligúria)' : 'Adequado (≥ ' + fmt(lim, 1) + ' mL/kg/h)' },
          { label: 'Média por hora', value: fmt(v.vol / v.h, 0), unit: 'mL/h' }],
          warns: r < lim ? ['Débito urinário baixo: avaliar perfusão, hidratação e sonda; comunicar a equipe.'] : [] };
      } },

    { id: 'indice-choque', cat: 'clinico', icon: '📉', title: 'Índice de choque', desc: 'FC ÷ PAS — triagem de hipovolemia e hemorragia',
      fields: [{ id: 'fc', label: 'Frequência cardíaca', unit: 'bpm', def: 110 }, { id: 'pas', label: 'PA sistólica', unit: 'mmHg', def: 100 },
        { id: 'tipo', label: 'Contexto', type: 'seg', options: [['g', 'Geral'], ['o', 'Obstétrico']], def: 'g' }],
      compute: function (v) {
        if (!(v.fc > 0) || !(v.pas > 0)) return null;
        var ic = v.fc / v.pas, lim = v.tipo === 'o' ? 0.9 : 1;
        return { results: [{ label: 'Índice de choque', value: fmt(ic, 2), main: true, sub: ic >= lim ? 'Elevado (≥ ' + fmt(lim, 1) + ')' : 'Abaixo de ' + fmt(lim, 1) }],
          warns: ic >= lim ? [v.tipo === 'o' ? 'Índice de choque obstétrico ≥ 0,9: perda sanguínea importante provável — acionar protocolo de hemorragia pós-parto.' : 'Índice ≥ 1: sugere choque — avaliar sangramento e perfusão.'] : [],
          notes: ['Referência: valores normais em torno de 0,5–0,7. O índice obstétrico usa o ponto de corte 0,9 (OPAS/OMS).'] };
      } },

    { id: 'relacao-pf', cat: 'clinico', icon: '🫁', title: 'Relação PaO₂/FiO₂', desc: 'Oxigenação e classificação da SDRA',
      fields: [{ id: 'pao2', label: 'PaO₂ (gasometria arterial)', unit: 'mmHg', def: 80 }, { id: 'fio2', label: 'FiO₂', unit: '%', def: 40, chips: [21, 30, 40, 50, 60, 80, 100] }],
      compute: function (v) {
        if (!(v.pao2 > 0) || !(v.fio2 >= 21 && v.fio2 <= 100)) return { error: 'Informe a PaO₂ e a FiO₂ entre 21% e 100%.' };
        var pf = v.pao2 / (v.fio2 / 100);
        var cl = pf > 300 ? 'Acima de 300' : pf > 200 ? 'SDRA leve (200–300)' : pf > 100 ? 'SDRA moderada (100–200)' : 'SDRA grave (≤ 100)';
        return { results: [{ label: 'PaO₂/FiO₂', value: fmt(pf, 0), main: true, sub: cl }],
          notes: ['A classificação de SDRA (Berlim) vale com PEEP ≥ 5 cmH₂O e quadro compatível; a relação isolada não faz o diagnóstico.'] };
      } },

    { id: 'osmolalidade', cat: 'solucoes', icon: '🧂', title: 'Osmolalidade sérica calculada', desc: '2 × Na + glicose/18 + ureia/6',
      fields: [{ id: 'na', label: 'Sódio', unit: 'mEq/L', def: 140 }, { id: 'gli', label: 'Glicemia', unit: 'mg/dL', def: 100 }, { id: 'ur', label: 'Ureia', unit: 'mg/dL', def: 30 }],
      compute: function (v) {
        if (!(v.na > 0) || !(v.gli > 0) || !(v.ur >= 0)) return null;
        var o = 2 * v.na + v.gli / 18 + v.ur / 6, ef = 2 * v.na + v.gli / 18;
        return { results: [{ label: 'Osmolalidade calculada', value: fmt(o, 0), unit: 'mOsm/kg', main: true, sub: o < 275 ? 'Baixa (< 275)' : o > 295 ? 'Elevada (> 295)' : 'Referência usual 275–295' },
          { label: 'Osmolalidade efetiva (tonicidade)', value: fmt(ef, 0), unit: 'mOsm/kg', sub: ef > 300 ? '> 300: compatível com estado hiperosmolar se hiperglicemia grave' : '' }],
          notes: ['Com ureia em mg/dL divide-se por 6 (equivale a BUN ÷ 2,8). Referências variam entre laboratórios.'] };
      } },

    { id: 'peso-predito', cat: 'clinico', icon: '📐', title: 'Peso predito e volume corrente', desc: 'Ventilação protetora: 6–8 mL/kg de peso predito',
      fields: [{ id: 'alt', label: 'Altura', unit: 'cm', def: 170 }, { id: 'sexo', label: 'Sexo', type: 'seg', options: [['m', 'Masculino'], ['f', 'Feminino']], def: 'm' }],
      compute: function (v) {
        if (!(v.alt >= 120 && v.alt <= 230)) return { error: 'Informe a altura em centímetros (120–230).' };
        var pp = (v.sexo === 'f' ? 45.5 : 50) + 0.91 * (v.alt - 152.4);
        return { results: [{ label: 'Peso predito', value: fmt(pp, 1), unit: 'kg', main: true },
          { label: 'Volume corrente 6 mL/kg', value: fmt(pp * 6, 0), unit: 'mL' }, { label: '7 mL/kg', value: fmt(pp * 7, 0), unit: 'mL' }, { label: '8 mL/kg', value: fmt(pp * 8, 0), unit: 'mL' }],
          notes: ['Fórmula ARDSNet: homem 50 + 0,91 × (altura − 152,4); mulher 45,5 + 0,91 × (altura − 152,4). Use a altura, não o peso real.'] };
      } },

    { id: 'mecanica-resp', cat: 'reabilitacao', icon: '📈', title: 'Mecânica respiratória', desc: 'Complacência estática, pressão de distensão e resistência (volume controlado)',
      fields: [{ id: 'vt', label: 'Volume corrente', unit: 'mL', def: 420 }, { id: 'ppico', label: 'Pressão de pico', unit: 'cmH₂O', def: 28 },
        { id: 'pplat', label: 'Pressão de platô (pausa inspiratória)', unit: 'cmH₂O', def: 22 }, { id: 'peep', label: 'PEEP', unit: 'cmH₂O', def: 8 },
        { id: 'fluxo', label: 'Fluxo inspiratório (onda quadrada)', unit: 'L/min', def: 50, optional: true, hint: 'Necessário só para a resistência' }],
      compute: function (v) {
        if (!(v.vt > 0) || !(v.pplat > 0) || !(v.peep >= 0)) return { error: 'Informe volume corrente, platô e PEEP.' };
        if (v.pplat <= v.peep) return { error: 'O platô precisa ser maior que a PEEP.' };
        if (v.ppico > 0 && v.ppico < v.pplat) return { error: 'A pressão de pico não pode ser menor que o platô.' };
        var dp = v.pplat - v.peep, cst = v.vt / dp, out = [
          { label: 'Complacência estática', value: fmt(cst, 1), unit: 'mL/cmH₂O', main: true },
          { label: 'Pressão de distensão (driving pressure)', value: fmt(dp, 0), unit: 'cmH₂O', sub: dp > 15 ? 'Acima de 15' : 'Até 15' }], w = [];
        if (v.ppico > 0 && v.fluxo > 0) out.push({ label: 'Resistência das vias aéreas', value: fmt((v.ppico - v.pplat) / (v.fluxo / 60), 1), unit: 'cmH₂O/L/s' });
        if (dp > 15) w.push('Pressão de distensão acima de 15 cmH₂O: associada a maior mortalidade na SDRA — rever volume corrente e PEEP com a equipe.');
        if (v.pplat > 30) w.push('Platô acima de 30 cmH₂O: acima do limite da ventilação protetora.');
        return { results: out, warns: w,
          notes: ['Complacência estática = VC ÷ (platô − PEEP). Resistência = (pico − platô) ÷ fluxo em L/s — válida só com fluxo constante (onda quadrada) e paciente sem esforço inspiratório.',
            'Referências: ARDSNet, NEJM 2000 (platô ≤ 30); Amato MBP et al., NEJM 2015 (pressão de distensão); Diretrizes Brasileiras de Ventilação Mecânica, AMIB/SBPT 2013.'] };
      } },

    { id: 'tobin', cat: 'reabilitacao', icon: '⏱️', title: 'Índice de Tobin (desmame)', desc: 'Respiração rápida e superficial: FR ÷ VC em litros',
      fields: [{ id: 'fr', label: 'Frequência respiratória', unit: 'irpm', def: 24 }, { id: 'vt', label: 'Volume corrente espontâneo', unit: 'mL', def: 350 }],
      compute: function (v) {
        if (!(v.fr > 0) || !(v.vt > 0)) return { error: 'Informe a frequência respiratória e o volume corrente.' };
        var ix = v.fr / (v.vt / 1000);
        return { results: [{ label: 'Índice de respiração rápida e superficial', value: fmt(ix, 0), unit: 'irpm/L', main: true, sub: ix < 105 ? 'Abaixo de 105: favorável ao desmame' : '105 ou mais: maior chance de falha' }],
          warns: ix >= 105 ? ['Índice ≥ 105: reavaliar a causa da respiração rápida e superficial antes de novo teste de respiração espontânea.'] : [],
          notes: ['Medir com o paciente em respiração espontânea (ex.: tubo T ou PSV mínima), no 1º minuto. É um preditor: a decisão de extubar considera o teste de respiração espontânea, tosse, secreção e nível de consciência.',
            'Referências: Yang KL & Tobin MJ, NEJM 1991; Diretrizes Brasileiras de Ventilação Mecânica, AMIB/SBPT 2013.'] };
      } },

    { id: 'pimax', cat: 'reabilitacao', icon: '💨', title: 'PImáx e PEmáx previstas', desc: 'Força muscular respiratória (valores de referência brasileiros)',
      fields: [{ id: 'idade', label: 'Idade', unit: 'anos', def: 50 }, { id: 'sexo', label: 'Sexo', type: 'seg', options: [['m', 'Masculino'], ['f', 'Feminino']], def: 'm' },
        { id: 'pi', label: 'PImáx medida (em módulo)', unit: 'cmH₂O', optional: true, hint: 'Ex.: −60 → digite 60' },
        { id: 'pe', label: 'PEmáx medida', unit: 'cmH₂O', optional: true }],
      compute: function (v) {
        if (!(v.idade >= 20 && v.idade <= 80)) return { error: 'As equações foram feitas com adultos de 20 a 80 anos.' };
        var m = v.sexo !== 'f', pi = m ? 155.3 - 0.80 * v.idade : 110.4 - 0.49 * v.idade, pe = m ? 165.3 - 0.81 * v.idade : 115.6 - 0.61 * v.idade;
        var out = [{ label: 'PImáx prevista', value: '−' + fmt(pi, 0), unit: 'cmH₂O', main: true }, { label: 'PEmáx prevista', value: fmt(pe, 0), unit: 'cmH₂O' }];
        if (v.pi > 0) out.push({ label: 'PImáx medida', value: fmt(v.pi / pi * 100, 0), unit: '% do previsto' });
        if (v.pe > 0) out.push({ label: 'PEmáx medida', value: fmt(v.pe / pe * 100, 0), unit: '% do previsto' });
        return { results: out,
          notes: ['Equações de Neder JA et al., Braz J Med Biol Res 1999 (adultos brasileiros saudáveis, 20–80 anos). A medida depende da técnica: ao menos 3 manobras aceitáveis, considerar a maior.',
            'Na desconexão da ventilação, PImáx mais negativa que −30 cmH₂O foi associada a sucesso (Sahn & Lakshminarayan, 1973) — usar junto com outros critérios.'] };
      } },

    { id: 'tc6', cat: 'reabilitacao', icon: '🚶', title: 'Teste de caminhada de 6 minutos', desc: 'Distância prevista e porcentagem atingida',
      fields: [{ id: 'idade', label: 'Idade', unit: 'anos', def: 60 }, { id: 'sexo', label: 'Sexo', type: 'seg', options: [['m', 'Masculino'], ['f', 'Feminino']], def: 'm' },
        { id: 'alt', label: 'Altura', unit: 'cm', def: 170 }, { id: 'peso', label: 'Peso', unit: 'kg', def: 75 }, { id: 'dist', label: 'Distância percorrida', unit: 'm', optional: true }],
      compute: function (v) {
        if (!(v.idade >= 40 && v.idade <= 80)) return { error: 'A equação foi feita com adultos de 40 a 80 anos.' };
        if (!(v.alt >= 120 && v.alt <= 220) || !(v.peso > 20)) return { error: 'Informe altura (cm) e peso (kg).' };
        var m = v.sexo !== 'f', prev = m ? 7.57 * v.alt - 5.02 * v.idade - 1.76 * v.peso - 309 : 2.11 * v.alt - 2.29 * v.peso - 5.78 * v.idade + 667, lin = prev - (m ? 153 : 139);
        var out = [{ label: 'Distância prevista', value: fmt(prev, 0), unit: 'm', main: true }, { label: 'Limite inferior da normalidade', value: fmt(lin, 0), unit: 'm' }], w = [];
        if (v.dist > 0) {
          out.push({ label: 'Distância atingida', value: fmt(v.dist / prev * 100, 0), unit: '% do previsto' });
          if (v.dist < lin) w.push('Distância abaixo do limite inferior da normalidade.');
        }
        return { results: out, warns: w,
          notes: ['Equações de Enright PL & Sherrill DL, Am J Respir Crit Care Med 1998. Há equações para a população brasileira (ex.: Britto RR et al., 2013), que podem ser mais adequadas.',
            'Siga o protocolo padronizado: corredor de 30 m, frases de incentivo padronizadas, SpO₂, FC e dispneia antes e depois; interrompa se dor torácica, dispneia intolerável ou dessaturação importante (ATS 2002; ERS/ATS 2014).'] };
      } },

    { id: 'tug', cat: 'reabilitacao', icon: '🪑', title: 'Timed Up and Go (TUG)', desc: 'Mobilidade funcional e risco de quedas em idosos',
      fields: [{ id: 't', label: 'Tempo para levantar, andar 3 m, voltar e sentar', unit: 's', def: 12 }],
      compute: function (v) {
        if (!(v.t > 0)) return { error: 'Informe o tempo em segundos.' };
        var alto = v.t >= 13.5;
        return { results: [{ label: 'Tempo', value: fmt(v.t, 1), unit: 's', main: true, sub: alto ? '13,5 s ou mais: maior risco de quedas' : 'Abaixo de 13,5 s' }],
          warns: alto ? ['TUG ≥ 13,5 s: maior risco de quedas em idosos da comunidade — avaliar equilíbrio, marcha, medicamentos e ambiente.'] : [],
          notes: ['Cadeira com braços, calçado habitual e dispositivo de marcha habitual; cronometrar do “já” até sentar de novo, em ritmo seguro e confortável.',
            'Referências: Podsiadlo D & Richardson S, J Am Geriatr Soc 1991; Shumway-Cook A et al., Phys Ther 2000 (ponto de corte de 13,5 s).'] };
      } },

    { id: 'karvonen', cat: 'reabilitacao', icon: '❤️', title: 'Frequência cardíaca de treino', desc: 'Fórmula de Karvonen (FC de reserva)',
      fields: [{ id: 'idade', label: 'Idade', unit: 'anos', def: 55 }, { id: 'fcr', label: 'FC de repouso', unit: 'bpm', def: 75 },
        { id: 'int', label: 'Intensidade', unit: '%', def: 60, chips: [40, 50, 60, 70, 80] },
        { id: 'fcmax', label: 'FC máxima medida (teste de esforço)', unit: 'bpm', optional: true, hint: 'Se não houver, usa 220 − idade' }],
      compute: function (v) {
        if (!(v.idade > 0) || !(v.fcr > 0) || !(v.int > 0 && v.int <= 100)) return { error: 'Informe idade, FC de repouso e intensidade (1–100%).' };
        var max = v.fcmax > 0 ? v.fcmax : 220 - v.idade;
        if (max <= v.fcr) return { error: 'A FC máxima precisa ser maior que a de repouso.' };
        var alvo = v.fcr + (v.int / 100) * (max - v.fcr);
        return { results: [{ label: 'FC de treino', value: fmt(alvo, 0), unit: 'bpm', main: true, sub: v.int + '% da FC de reserva' },
          { label: 'FC máxima usada', value: fmt(max, 0), unit: 'bpm', sub: v.fcmax > 0 ? 'Medida' : 'Estimada (220 − idade)' }, { label: 'FC de reserva', value: fmt(max - v.fcr, 0), unit: 'bpm' }],
          warns: v.fcmax > 0 ? [] : ['FC máxima estimada pela idade tem erro grande; com betabloqueador ou cardiopatia, prefira a FC do teste de esforço e a percepção de esforço.'],
          notes: ['FC de treino = FC repouso + intensidade × (FC máxima − FC repouso). Karvonen MJ et al., 1957; Diretriz Brasileira de Reabilitação Cardiovascular, SBC 2020.'] };
      } },

    { id: 'gasto-energetico', cat: 'nutricao', icon: '🔥', title: 'Gasto energético e proteína', desc: 'Mifflin-St Jeor, Harris-Benedict e kcal/kg',
      fields: [{ id: 'peso', label: 'Peso atual', unit: 'kg', def: 70 }, { id: 'alt', label: 'Altura', unit: 'cm', def: 170 }, { id: 'idade', label: 'Idade', unit: 'anos', def: 50 },
        { id: 'sexo', label: 'Sexo', type: 'seg', options: [['m', 'Masculino'], ['f', 'Feminino']], def: 'm' }],
      compute: function (v) {
        if (!(v.peso > 20 && v.peso < 400) || !(v.alt >= 120 && v.alt <= 230) || !(v.idade >= 18 && v.idade <= 110)) return { error: 'Para adultos: informe peso (kg), altura (cm) e idade (18 anos ou mais).' };
        var m = v.sexo !== 'f', imc = v.peso / Math.pow(v.alt / 100, 2);
        var mif = 10 * v.peso + 6.25 * v.alt - 5 * v.idade + (m ? 5 : -161);
        var hb = m ? 66.473 + 13.7516 * v.peso + 5.0033 * v.alt - 6.755 * v.idade : 655.0955 + 9.5634 * v.peso + 1.8496 * v.alt - 4.6756 * v.idade;
        var w = imc >= 30 ? ['IMC ' + fmt(imc, 1) + ' kg/m²: na obesidade, as diretrizes usam outros pesos de referência e metas diferentes (ASPEN/SCCM 2016) — não aplique kcal/kg ao peso atual.'] : [];
        return { results: [{ label: 'Gasto energético de repouso (Mifflin-St Jeor)', value: fmt(mif, 0), unit: 'kcal/dia', main: true },
          { label: 'Gasto energético basal (Harris-Benedict)', value: fmt(hb, 0), unit: 'kcal/dia' },
          { label: 'Estimativa simplificada 25–30 kcal/kg', value: fmt(25 * v.peso, 0) + '–' + fmt(30 * v.peso, 0), unit: 'kcal/dia' },
          { label: 'Proteína 1,2–2,0 g/kg (paciente crítico)', value: fmt(1.2 * v.peso, 0) + '–' + fmt(2 * v.peso, 0), unit: 'g/dia' }], warns: w,
          notes: ['As equações estimam o gasto em repouso; a meta final considera fator de atividade/estresse, a fase da doença e a evolução. Na UTI, a calorimetria indireta é o padrão quando disponível.',
            'Referências: Mifflin MD et al., Am J Clin Nutr 1990; Harris JA & Benedict FG, 1919; McClave SA et al., ASPEN/SCCM, JPEN 2016.'] };
      } },

    { id: 'dieta-enteral', cat: 'nutricao', icon: '🧃', title: 'Dieta enteral: volume e vazão', desc: 'Da meta calórica ao mL/h da bomba',
      fields: [{ id: 'meta', label: 'Meta calórica', unit: 'kcal/dia', def: 1800 }, { id: 'dens', label: 'Densidade da fórmula', unit: 'kcal/mL', def: 1.5, chips: [1, 1.2, 1.5, 2] },
        { id: 'h', label: 'Tempo de infusão', unit: 'h/dia', def: 22, chips: [24, 22, 20, 18] },
        { id: 'ptn', label: 'Proteína da fórmula (rótulo)', unit: 'g/L', optional: true }, { id: 'agua', label: 'Água da fórmula (rótulo)', unit: '%', optional: true, hint: 'Ex.: 76' }],
      compute: function (v) {
        if (!(v.meta > 0) || !(v.dens > 0) || !(v.h > 0 && v.h <= 24)) return { error: 'Informe meta, densidade e horas de infusão (até 24).' };
        var vol = v.meta / v.dens, out = [{ label: 'Vazão', value: fmt(vol / v.h, 0), unit: 'mL/h', main: true, sub: 'por ' + fmt(v.h, 0) + ' h' }, { label: 'Volume da dieta', value: fmt(vol, 0), unit: 'mL/dia' }];
        if (v.ptn > 0) out.push({ label: 'Proteína oferecida', value: fmt(vol / 1000 * v.ptn, 0), unit: 'g/dia' });
        if (v.agua > 0 && v.agua < 100) out.push({ label: 'Água livre da fórmula', value: fmt(vol * v.agua / 100, 0), unit: 'mL/dia', sub: 'some a água das lavagens e das diluições' });
        return { results: out,
          notes: ['Volume = meta ÷ densidade; vazão = volume ÷ horas. Confira a progressão, as pausas e a meta no protocolo da instituição e com a equipe de terapia nutricional.', 'Use os valores do rótulo da fórmula em uso.'] };
      } },

    { id: 'peso-ajustado', cat: 'nutricao', icon: '⚖️', title: 'Peso ideal e peso ajustado', desc: 'Peso de referência para cálculos nutricionais',
      fields: [{ id: 'peso', label: 'Peso atual', unit: 'kg', def: 110 }, { id: 'alt', label: 'Altura', unit: 'cm', def: 170 }],
      compute: function (v) {
        if (!(v.peso > 20) || !(v.alt >= 120 && v.alt <= 230)) return { error: 'Informe peso (kg) e altura (cm).' };
        var h2 = Math.pow(v.alt / 100, 2), pi = 22 * h2, imc = v.peso / h2, aj = (v.peso - pi) * 0.25 + pi;
        var out = [{ label: 'IMC', value: fmt(imc, 1), unit: 'kg/m²' }, { label: 'Peso ideal (IMC 22)', value: fmt(pi, 1), unit: 'kg', main: true, sub: 'faixa de IMC 18,5–24,9: ' + fmt(18.5 * h2, 0) + '–' + fmt(24.9 * h2, 0) + ' kg' },
          { label: 'Adequação do peso', value: fmt(v.peso / pi * 100, 0), unit: '% do ideal' }];
        if (v.peso > pi) out.push({ label: 'Peso ajustado', value: fmt(aj, 1), unit: 'kg', sub: 'PI + 0,25 × (peso atual − PI)' });
        return { results: out,
          notes: ['O peso ajustado costuma ser usado quando o peso atual passa de cerca de 120% do ideal. O peso de referência e o IMC-alvo variam entre serviços e diretrizes — siga o protocolo local.',
            'Referência: Mahan LK & Raymond JL, Krause — Alimentos, Nutrição e Dietoterapia.'] };
      } },

    { id: 'perda-peso', cat: 'nutricao', icon: '📉', title: 'Perda de peso não intencional', desc: 'Percentual e gravidade pelo período',
      fields: [{ id: 'usual', label: 'Peso habitual', unit: 'kg', def: 70 }, { id: 'atual', label: 'Peso atual', unit: 'kg', def: 65 },
        { id: 'per', label: 'Período', type: 'seg', options: [['s', '1 semana'], ['m1', '1 mês'], ['m3', '3 meses'], ['m6', '6 meses']], def: 'm1' }],
      compute: function (v) {
        if (!(v.usual > 0) || !(v.atual > 0)) return { error: 'Informe o peso habitual e o atual.' };
        var pct = (v.usual - v.atual) / v.usual * 100, lim = { s: 2, m1: 5, m3: 7.5, m6: 10 }[v.per], baixo = v.per === 's' ? 1 : lim;
        if (pct <= 0) return { results: [{ label: 'Perda de peso', value: '0', unit: '%', main: true, sub: 'Sem perda de peso' }] };
        var cl = pct > lim ? 'Perda grave (acima de ' + fmt(lim, 1) + '% no período)' : pct >= baixo ? 'Perda significativa' : 'Abaixo do ponto de corte do período';
        return { results: [{ label: 'Perda de peso', value: fmt(pct, 1), unit: '%', main: true, sub: cl }, { label: 'Perda em kg', value: fmt(v.usual - v.atual, 1), unit: 'kg' }],
          warns: pct > lim ? ['Perda de peso grave para o período: risco nutricional — triagem completa (ex.: NRS-2002) e avaliação do nutricionista.'] : [],
          notes: ['Pontos de corte (Blackburn & Bistrian, 1977): 1 semana — 1–2% significativa, > 2% grave; 1 mês — 5% significativa, > 5% grave; 3 meses — 7,5% significativa, > 7,5% grave; 6 meses — 10% significativa, > 10% grave.'] };
      } },

    { id: 'start', cat: 'trauma', icon: '🏷️', title: 'Triagem START (múltiplas vítimas)', desc: 'Cor de prioridade em menos de 1 minuto por vítima',
      fields: [{ id: 'anda', label: 'Anda sozinho?', type: 'seg', options: [['s', 'Sim'], ['n', 'Não']], def: 'n' },
        { id: 'resp', label: 'Respira?', type: 'seg', options: [['s', 'Sim'], ['va', 'Só após abrir via aérea'], ['n', 'Não, mesmo com via aérea aberta']], def: 's' },
        { id: 'fr', label: 'Frequência respiratória acima de 30/min?', type: 'seg', options: [['n', 'Não'], ['s', 'Sim']], def: 'n' },
        { id: 'perf', label: 'Enchimento capilar > 2 s ou sem pulso radial?', type: 'seg', options: [['n', 'Não'], ['s', 'Sim']], def: 'n' },
        { id: 'cmd', label: 'Obedece a comandos simples?', type: 'seg', options: [['s', 'Sim'], ['n', 'Não']], def: 's' }],
      compute: function (v) {
        var c, d, por;
        if (v.anda === 's') { c = '🟢 VERDE'; d = 'Pode aguardar'; por = 'Anda sozinho.'; }
        else if (v.resp === 'n') { c = '⚫ PRETO'; d = 'Óbito ou sem chance de sobrevida'; por = 'Não respira mesmo após abrir a via aérea.'; }
        else if (v.resp === 'va') { c = '🔴 VERMELHO'; d = 'Imediato'; por = 'Só respira após abrir a via aérea.'; }
        else if (v.fr === 's') { c = '🔴 VERMELHO'; d = 'Imediato'; por = 'Frequência respiratória acima de 30/min.'; }
        else if (v.perf === 's') { c = '🔴 VERMELHO'; d = 'Imediato'; por = 'Perfusão inadequada.'; }
        else if (v.cmd === 'n') { c = '🔴 VERMELHO'; d = 'Imediato'; por = 'Não obedece a comandos.'; }
        else { c = '🟡 AMARELO'; d = 'Urgente — pode aguardar pouco'; por = 'Respira < 30/min, perfusão adequada e obedece a comandos.'; }
        return { results: [{ label: 'Prioridade', value: c, main: true, sub: d + '. ' + por }],
          notes: ['Sequência: marcha → respiração (abrir via aérea) → frequência respiratória → perfusão (controle de hemorragia grave) → nível de consciência. Reavalie as vítimas com frequência.',
            'Para crianças, existe a adaptação JumpSTART. Referências: Benson M, Koenig KL & Schultz CH, Prehosp Disaster Med 1996; Portaria GM/MS nº 2.048/2002.'] };
      } },

    { id: 'rts', cat: 'trauma', icon: '🩹', title: 'Escore de trauma revisado (RTS)', desc: 'Glasgow, pressão sistólica e frequência respiratória',
      fields: [{ id: 'gcs', label: 'Glasgow', unit: 'pontos', def: 15 }, { id: 'pas', label: 'Pressão sistólica', unit: 'mmHg', def: 120 }, { id: 'fr', label: 'Frequência respiratória', unit: 'irpm', def: 18 }],
      compute: function (v) {
        if (!(v.gcs >= 3 && v.gcs <= 15) || !(v.pas >= 0) || !(v.fr >= 0)) return { error: 'Glasgow de 3 a 15; pressão e frequência a partir de 0.' };
        var g = v.gcs >= 13 ? 4 : v.gcs >= 9 ? 3 : v.gcs >= 6 ? 2 : v.gcs >= 4 ? 1 : 0;
        var p = v.pas > 89 ? 4 : v.pas >= 76 ? 3 : v.pas >= 50 ? 2 : v.pas >= 1 ? 1 : 0;
        var r = v.fr > 29 ? 3 : v.fr >= 10 ? 4 : v.fr >= 6 ? 2 : v.fr >= 1 ? 1 : 0;
        var t = g + p + r, rts = 0.9368 * g + 0.7326 * p + 0.2908 * r;
        return { results: [{ label: 'RTS de triagem (T-RTS)', value: String(t), unit: 'de 12', main: true, sub: t < 12 ? 'Abaixo de 12: considerar centro de trauma' : '12: sem alteração dos parâmetros' },
          { label: 'RTS ponderado', value: fmt(rts, 2), unit: 'de 7,84' }, { label: 'Valores codificados (Glasgow / PAS / FR)', value: g + ' / ' + p + ' / ' + r }],
          notes: ['Codificação: Glasgow 13–15 = 4, 9–12 = 3, 6–8 = 2, 4–5 = 1, 3 = 0; PAS > 89 = 4, 76–89 = 3, 50–75 = 2, 1–49 = 1; FR 10–29 = 4, > 29 = 3, 6–9 = 2, 1–5 = 1. RTS = 0,9368 G + 0,7326 P + 0,2908 R.',
            'Referência: Champion HR et al., J Trauma 1989. Siga também os critérios de acionamento e a regulação médica local.'] };
      } },

    { id: 'balanco', cat: 'clinico', icon: '📊', title: 'Balanço hídrico', desc: 'Entradas − saídas',
      fields: [
        { id: 'ev', label: 'Entradas: endovenosas', unit: 'mL', def: 1500 },
        { id: 'vo', label: 'Entradas: via oral / enteral', unit: 'mL', def: 800 },
        { id: 'oe', label: 'Entradas: outras', unit: 'mL', def: 0 },
        { id: 'diu', label: 'Saídas: diurese', unit: 'mL', def: 1600 },
        { id: 'dre', label: 'Saídas: drenos / sondas', unit: 'mL', def: 0 },
        { id: 'vom', label: 'Saídas: vômitos / evacuações', unit: 'mL', def: 0 },
        { id: 'peso', label: 'Peso p/ perdas insensíveis (opcional)', unit: 'kg', optional: true, hint: 'Estimativa: 0,5 mL/kg/h' },
        { id: 'horas', label: 'Período', unit: 'h', def: 24 }
      ],
      compute: function (v) {
        var ent = (v.ev || 0) + (v.vo || 0) + (v.oe || 0);
        var pi = v.peso > 0 ? v.peso * 0.5 * (v.horas || 24) : 0;
        var sai = (v.diu || 0) + (v.dre || 0) + (v.vom || 0) + pi;
        var bal = ent - sai;
        var out = [
          { label: 'Balanço', value: (bal > 0 ? '+' : '') + fmt(bal, 0), unit: 'mL', main: true, sub: bal > 0 ? 'Positivo' : bal < 0 ? 'Negativo' : 'Zerado' },
          { label: 'Total de entradas', value: fmt(ent, 0), unit: 'mL' },
          { label: 'Total de saídas', value: fmt(sai, 0), unit: 'mL' }
        ];
        if (pi) out.push({ label: 'Perdas insensíveis estimadas', value: fmt(pi, 0), unit: 'mL' });
        if (v.peso > 0 && v.horas > 0) out.push({ label: 'Débito urinário', value: fmt((v.diu || 0) / v.peso / v.horas, 2), unit: 'mL/kg/h' });
        var warns = (v.peso > 0 && v.horas > 0 && (v.diu || 0) / v.peso / v.horas < 0.5) ? ['Diurese < 0,5 mL/kg/h: oligúria.'] : [];
        return { results: out, warns: warns };
      } },

    { id: 'parkland', cat: 'clinico', icon: '🔥', title: 'Queimados (Parkland)', desc: 'Reposição volêmica nas primeiras 24 h',
      fields: [
        { id: 'peso', label: 'Peso', unit: 'kg', def: 70 },
        { id: 'scq', label: 'Superfície corporal queimada (2º e 3º graus)', unit: '%', def: 30 },
        { id: 'f', label: 'Fórmula', type: 'seg', options: [['4', 'Parkland (4 mL)'], ['2', 'ATLS adulto (2 mL)'], ['3', 'Criança (3 mL)']], def: '4' }
      ],
      compute: function (v) {
        var r = C.parkland(v.peso, v.scq, +v.f);
        if (!r) return null;
        return { results: [
          { label: 'Volume em 24 h (Ringer lactato)', value: fmt(r.total, 0), unit: 'mL', main: true },
          { label: '1ª metade nas primeiras 8 h', value: fmt(r.mlH8, 0), unit: 'mL/h', sub: fmt(r.primeiras8h, 0) + ' mL' },
          { label: '2ª metade nas 16 h seguintes', value: fmt(r.mlH16, 0), unit: 'mL/h', sub: fmt(r.seguintes16h, 0) + ' mL' }
        ], notes: ['Contar as 8 h a partir do momento da queimadura. Ajustar pelo débito urinário (adulto 0,5 mL/kg/h; criança 1 mL/kg/h).'] };
      } },

    { id: 'dpp', cat: 'clinico', icon: '🤰', title: 'Idade gestacional e DPP', desc: 'Regra de Naegele a partir da DUM',
      fields: [{ id: 'dum', label: 'Data da última menstruação (DUM)', type: 'date' }],
      compute: function (v) {
        if (!v.dum) return null;
        var p = v.dum.split('-');
        var r = C.naegele(new Date(+p[0], +p[1] - 1, +p[2]), new Date());
        if (!r) return null;
        if (r.totalDias < 0) return { error: 'A DUM está no futuro.' };
        return { results: [
          { label: 'Idade gestacional hoje', value: r.semanas + ' sem ' + r.dias + ' d', main: true },
          { label: 'Data provável do parto', value: fmtDate(r.dpp) }
        ] };
      } },

    { id: 'oxigenio', cat: 'clinico', icon: '🫁', title: 'Duração do cilindro de O₂', desc: 'Autonomia para transporte',
      fields: [
        { id: 'cap', label: 'Capacidade hidráulica do cilindro', unit: 'L', def: 10, hint: 'Volume interno (água) — veja o cilindro' },
        { id: 'p', label: 'Pressão no manômetro', unit: 'kgf/cm²', def: 150 },
        { id: 'res', label: 'Reserva de segurança', unit: 'kgf/cm²', def: 20 },
        { id: 'fl', label: 'Fluxo', unit: 'L/min', def: 5, chips: [1, 2, 3, 5, 10, 15] }
      ],
      compute: function (v) {
        var r = C.oxigenioCilindro(v.cap, v.p, v.res, v.fl);
        if (!r) return null;
        return { results: [
          { label: 'Autonomia estimada', value: fmtHM(r.minutos), main: true },
          { label: 'Volume de O₂ utilizável', value: fmt(r.litros, 0), unit: 'L' }
        ], notes: ['Estimativa: litros ≈ capacidade × (pressão − reserva). 1 kgf/cm² ≈ 1 bar.'] };
      } },

    { id: 'conversao', cat: 'conversoes', icon: '🔁', title: 'Conversão de unidades', desc: 'g, mg, mcg, ng, L, mL, UI',
      fields: [
        { id: 'val', label: 'Valor', units: ['g', 'mg', 'mcg', 'ng', 'L', 'mL', 'UI', 'mUI'], defU: 'mg', def: 1 },
        { id: 'para', label: 'Converter para', type: 'select', options: [['g', 'g'], ['mg', 'mg'], ['mcg', 'mcg'], ['ng', 'ng'], ['L', 'L'], ['mL', 'mL'], ['UI', 'UI'], ['mUI', 'mUI']], def: 'mcg' }
      ],
      compute: function (v) {
        if (!(v.val >= 0)) return null;
        if (!C.sameClass(v.val_u, v.para)) return { error: 'Não é possível converter ' + v.val_u + ' em ' + v.para + '.' };
        return { results: [{ label: fmt(v.val, 6) + ' ' + v.val_u + ' =', value: fmt(C.convert(v.val, v.val_u, v.para), 6), unit: v.para, main: true }] };
      } },

    { id: 'temperatura', cat: 'conversoes', icon: '🌡️', title: 'Temperatura e peso', desc: '°C ↔ °F e kg ↔ lb',
      fields: [
        { id: 'c', label: 'Celsius', unit: '°C', optional: true, def: 37 },
        { id: 'f', label: 'Fahrenheit', unit: '°F', optional: true },
        { id: 'kg', label: 'Quilogramas', unit: 'kg', optional: true },
        { id: 'lb', label: 'Libras', unit: 'lb', optional: true }
      ],
      compute: function (v) {
        var out = [];
        if (isFinite(v.c)) out.push({ label: fmt(v.c, 1) + ' °C', value: fmt(C.celsiusParaF(v.c), 1), unit: '°F', main: true });
        if (isFinite(v.f)) out.push({ label: fmt(v.f, 1) + ' °F', value: fmt(C.fParaCelsius(v.f), 1), unit: '°C' });
        if (isFinite(v.kg)) out.push({ label: fmt(v.kg) + ' kg', value: fmt(v.kg * 2.20462, 2), unit: 'lb' });
        if (isFinite(v.lb)) out.push({ label: fmt(v.lb) + ' lb', value: fmt(v.lb / 2.20462, 2), unit: 'kg' });
        return out.length ? { results: out } : null;
      } }
  ];

  // ---------- favoritos ----------
  function favs() { return store.get('favs', []); }
  function isFav(k) { return favs().indexOf(k) >= 0; }
  function toggleFav(k) {
    var f = favs(), i = f.indexOf(k);
    if (i >= 0) f.splice(i, 1); else f.push(k);
    store.set('favs', f);
    return i < 0;
  }
  function favButton(key) {
    var on = isFav(key);
    return '<button class="fav' + (on ? ' on' : '') + '" data-fav="' + esc(key) + '" aria-pressed="' + on + '" aria-label="Favoritar">' + (on ? '★' : '☆') + '</button>';
  }

  // ---------- componentes ----------
  function fieldHtml(f, prefix) {
    var id = (prefix || 'f') + '-' + f.id;
    var lab = '<label for="' + id + '">' + esc(f.label) + '</label>';
    if (f.type === 'seg') {
      return '<div class="field"><span class="lbl">' + esc(f.label) + '</span><div class="seg" role="radiogroup">' +
        f.options.map(function (o) {
          return '<label class="seg-opt"><input type="radio" name="' + id + '" data-k="' + f.id + '" value="' + esc(o[0]) + '"' + (o[0] === f.def ? ' checked' : '') + '><span>' + esc(o[1]) + '</span></label>';
        }).join('') + '</div></div>';
    }
    if (f.type === 'select') {
      return '<div class="field">' + lab + '<select id="' + id + '" data-k="' + f.id + '">' +
        f.options.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === f.def ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') +
        '</select></div>';
    }
    if (f.type === 'apres') {
      var grupos = Object.keys(AP.AP).map(function (k) { return { id: k, nome: nomeMed(k), l: AP.lista(k) }; })
        .concat(BX.EXTRAS.filter(function (x) { return x.ap && !AP.AP[x.id]; }).map(function (x) { return { id: x.id, nome: x.nome, l: x.ap.map(function (a) { return { rot: a[0], qtd: a[1], u: a[2], vol: a[3] }; }) }; }))
        .map(function (g) { g.l = g.l.filter(function (a) { return (!f.soMg || a.u === 'mg') && (!f.po || /p[óo]|FA /i.test(a.rot)); }); return g; })
        .filter(function (g) { return g.l.length; }).sort(function (a, b) { return a.nome.localeCompare(b.nome); });
      return '<div class="field">' + lab + '<select id="' + id + '" data-apres="' + esc(f.map) + '"><option value="">— Escolher (ou digite abaixo) —</option>' +
        grupos.map(function (g) {
          return '<optgroup label="' + esc(g.nome) + '">' + g.l.map(function (a) { return '<option value="' + esc(JSON.stringify([a.qtd, a.u, a.vol])) + '">' + esc(g.nome + ' — ' + a.rot) + '</option>'; }).join('') + '</optgroup>';
        }).join('') + '</select><small>Preenche a apresentação automaticamente. Confira o rótulo do produto.</small></div>';
    }
    if (f.type === 'date' || f.type === 'time') {
      return '<div class="field">' + lab + '<input type="' + f.type + '" id="' + id + '" data-k="' + f.id + '" value="' + esc(f.def || '') + '"></div>';
    }
    var unit = f.units
      ? '<select class="unit" data-k="' + f.id + '_u" aria-label="Unidade">' + f.units.map(function (u) { return '<option' + (u === f.defU ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select>'
      : (f.unit ? '<span class="unit">' + esc(f.unit) + '</span>' : '');
    return '<div class="field">' + lab + '<div class="input-wrap"><input id="' + id + '" data-k="' + f.id + '" type="text" inputmode="decimal" autocomplete="off" value="' +
      (f.def != null ? esc(String(f.def).replace('.', ',')) : '') + '" placeholder="' + (f.optional ? 'opcional' : '') + '">' + unit + '</div>' +
      (f.chips ? '<div class="qchips">' + f.chips.map(function (c) { return '<button type="button" class="qchip" data-qv="' + c + '">' + esc(fmt(c, 2)) + '</button>'; }).join('') + '</div>' : '') +
      (f.hint ? '<small>' + esc(f.hint) + '</small>' : '') + '</div>';
  }
  function nomeMed(id) {
    var d = D.DRUGS.filter(function (x) { return x.id === id; })[0] || BX.EXTRAS.filter(function (x) { return x.id === id; })[0];
    return d ? d.nome : id;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-scroll]');
    if (!b) return;
    var alvo = document.getElementById(b.getAttribute('data-scroll'));
    if (alvo) {
      var aba = alvo.closest('[role=tabpanel]');
      if (aba && aba.hidden) { var t = document.getElementById('tab-' + aba.id.replace('pane-', '')); if (t) t.click(); alvo = document.getElementById(b.getAttribute('data-scroll')); }
      alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
  // Toque rápido nos valores de mercado e escolha de apresentação (calculadoras)
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.qchip');
    if (!b) return;
    var inp = b.closest('.field').querySelector('input[type=text]');
    inp.value = fmtIn(+b.getAttribute('data-qv'));
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });
  document.addEventListener('change', function (e) {
    var sel = e.target;
    if (!sel.matches || !sel.matches('select[data-apres]') || !sel.value) return;
    var a = JSON.parse(sel.value), form = sel.form || sel.closest('form');
    sel.getAttribute('data-apres').split(',').forEach(function (par) {
      var kv = par.split(':'), alvo = form.querySelector('input[data-k="' + kv[1] + '"]');
      if (!alvo) return;
      alvo.value = fmtIn(kv[0] === 'qtd' ? a[0] : a[2]);
      if (kv[0] === 'qtd') {
        var u = form.querySelector('[data-k="' + kv[1] + '_u"]');
        if (u && Array.prototype.some.call(u.options, function (o) { return o.value === a[1] || o.text === a[1]; })) u.value = a[1];
      }
    });
    form.dispatchEvent(new Event('input'));
  });

  // Marca campos numéricos com texto inválido/ambíguo; retorna quantos estão inválidos
  function validarCampo(i) {
    var inf = numInfo(i.value), campo = i.closest('.field') || i.parentNode, msg = campo.querySelector('.num-err');
    i.classList.toggle('inv', !!inf.erro); i.setAttribute('aria-invalid', inf.erro ? 'true' : 'false');
    if (inf.erro) { if (!msg) { msg = document.createElement('small'); msg.className = 'num-err'; msg.setAttribute('role', 'alert'); campo.appendChild(msg); } msg.textContent = MSG_NUM[inf.erro]; }
    else if (msg) msg.remove();
    return !inf.erro;
  }
  function validarNumeros(form) {
    var n = 0;
    form.querySelectorAll('input[inputmode="decimal"]').forEach(function (i) { if (!validarCampo(i)) n++; });
    return n;
  }
  function readValues(form, fields) {
    var v = {};
    fields.forEach(function (f) {
      if (f.type === 'apres') return;
      if (f.type === 'seg') {
        var r = form.querySelector('input[data-k="' + f.id + '"]:checked');
        v[f.id] = r ? r.value : f.def;
      } else if (f.type === 'select' || f.type === 'date' || f.type === 'time') {
        v[f.id] = form.querySelector('[data-k="' + f.id + '"]').value;
      } else {
        v[f.id] = num(form.querySelector('input[data-k="' + f.id + '"]').value);
        var u = form.querySelector('[data-k="' + f.id + '_u"]');
        if (u) v[f.id + '_u'] = u.value;
      }
    });
    return v;
  }

  function resultsHtml(r) {
    if (!r) return '<div class="result empty">Preencha os campos para ver o resultado.</div>';
    if (r.error) return '<div class="alert bad">' + esc(r.error) + '</div>';
    var h = '<div class="result">' + r.results.map(function (x) {
      return '<div class="res' + (x.main ? ' main' : '') + '"><span class="res-l">' + esc(x.label) + '</span><span class="res-v">' + esc(x.value) +
        (x.unit ? ' <small>' + esc(x.unit) + '</small>' : '') + '</span>' + (x.sub ? '<span class="res-s">' + esc(x.sub) + '</span>' : '') + '</div>';
    }).join('') + '</div>';
    (r.warns || []).forEach(function (w) { h += '<div class="alert warn">⚠️ ' + esc(w) + '</div>'; });
    (r.notes || []).forEach(function (n) { h += '<p class="note">' + esc(n) + '</p>'; });
    return h;
  }

  function bindLiveForm(form, fields, compute, out) {
    function run() {
      var r, invalidos = validarNumeros(form);
      if (invalidos) r = { error: 'Corrija ' + (invalidos > 1 ? 'os ' + invalidos + ' campos destacados' : 'o campo destacado') + ' para ver o resultado.' };
      else { try { r = compute(readValues(form, fields)); } catch (e) { r = { error: e.message }; } }
      out.innerHTML = resultsHtml(r);
    }
    form.addEventListener('input', run);
    form.addEventListener('change', run);
    run();
    return run;
  }

  // ---------- views ----------
  function setHeader(title, back) {
    $title.textContent = title;
    $back.hidden = !back;
    document.title = title === 'Plantonista' ? 'Plantonista — cálculos, medicamentos, protocolos e estudo para o plantão' : title + ' · Plantonista';
    var anun = document.getElementById('sr-rota'); if (anun && anun.textContent !== title) anun.textContent = title;
    var pcrSt = store.get('pcr', null), pb = document.getElementById('pcr-btn');
    if (pb) pb.classList.toggle('on', !!(pcrSt && pcrSt.inicio && !pcrSt.fim));
    var hash = location.hash || '#/';
    document.querySelectorAll('.tabbar a').forEach(function (a) {
      var rs = a.getAttribute('data-route').split(' ');
      var ativo = rs.some(function (r) { return r === '#/' ? (hash === '#/' || hash === '#' || hash === '#/sobre') : hash.indexOf(r) === 0; });
      a.classList.toggle('active', ativo);
      if (ativo) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    var largo = window.matchMedia && matchMedia('(min-width: 760px)').matches;
    if (largo && document.querySelector('.tabbar a.nav-extra.active')) document.querySelectorAll('.tabbar a.active:not(.nav-extra)').forEach(function (a) { a.classList.remove('active'); a.removeAttribute('aria-current'); });
  }

  // Acessibilidade aplicada após cada tela: grupos de opções com rótulo e seletores de unidade com nome do campo
  var A11Y_N = 0;
  function acessibilidade() {
    $app.querySelectorAll('.seg').forEach(function (g) {
      g.setAttribute('role', 'radiogroup');
      var lbl = g.previousElementSibling;
      if (lbl && lbl.classList.contains('lbl') && !g.hasAttribute('aria-labelledby')) { if (!lbl.id) lbl.id = 'lbl-a11y-' + (++A11Y_N); g.setAttribute('aria-labelledby', lbl.id); }
    });
    $app.querySelectorAll('select.unit').forEach(function (u) {
      var campo = u.closest('.field'), l = campo && campo.querySelector('label, .lbl');
      if (l) u.setAttribute('aria-label', 'Unidade de ' + l.textContent.trim().replace(/\s+/g, ' ').toLowerCase());
    });
  }

  function travado(href) { return !!(window.Conta && href && href.charAt(0) === '#' && !window.Conta.liberado(href)); }
  function card(href, icon, title, desc, favKey) {
    return '<a class="card' + (travado(href) ? ' travado' : '') + '" href="' + href + '"><span class="card-ic">' + icon + '</span><span class="card-t"><b>' + esc(title) + '</b><small>' + esc(desc) + '</small></span>' +
      (favKey && isFav(favKey) ? '<span class="star">★</span>' : '') + '<span class="chev">›</span></a>';
  }

  // ---- Nomes comerciais e tipo (referência, genérico, similar...) ----
  var TIPO_NOME = { R: 'Referência', N: 'Novo', B: 'Biológico', E: 'Específico', S: 'Similar', F: 'Fitoterápico', O: 'Outro', G: 'Genérico' };
  var TIPO_ORD = ['R', 'N', 'B', 'E', 'S', 'F', 'O'];
  var TIPO_PLURAL = { N: 'Novos', B: 'Biológicos', E: 'Específicos', S: 'Similares', F: 'Fitoterápicos', O: 'Outros' };
  function nomesMarcas(ms) { return (ms || []).map(function (m) { return m[0]; }); }
  function marcasDe(id) { var m = CT.mercado(id); return (m ? nomesMarcas(m.marcas).concat(m.nomes).join(' ') : '') + ' ' + (R.BUSCA_ANVISA[id] || ''); }
  // Nome que corresponde ao que foi digitado (nome principal, nome comercial ou variação)
  function nomeBuscado(nome, marcas, nomes, t, words) {
    var cands = [{ n: nome, k: 'p' }].concat((marcas || []).map(function (m) { return { n: m[0], k: m[1] }; }), (nomes || []).map(function (n) { return { n: n, k: 'v' }; }));
    function sc(c) {
      var nn = norm(c.n);
      if (nn === t) return 0;
      if (nn.indexOf(t) === 0) return 1;
      if (words.every(function (w) { return nn.indexOf(w) >= 0; })) return 2;
      var d = parecido(nn, words); return d >= 0 ? 3 + d : 99;
    }
    var best = null, bs = 99;
    cands.forEach(function (c) {
      var v = sc(c);
      if (c.k === 'v' && c.n.indexOf('+') >= 0 && v > 0) return;   // variação de associação só se exata
      v += c.k === 'p' ? 0 : 0.1;
      if (v < bs || (v === bs && best && c.n.length < best.n.length)) { bs = v; best = c; }
    });
    if (!best || best.k === 'p' || bs >= 99) return null;
    return { n: best.n.charAt(0).toUpperCase() + best.n.slice(1), k: best.k };
  }
  function hrefAlias(id, al) { return '#/droga/' + id + (al ? '/' + encodeURIComponent(al.n) : ''); }
  function descAlias(al, classe) { return (al.k === 'v' ? 'Mesmo medicamento, outro nome' : TIPO_NOME[al.k] || 'Nome comercial') + ' · ' + classe; }
  // Cabeçalho quando a ficha é aberta por um nome comercial ou variação
  function aliasTopo(alias, nomePrincipal, mk) {
    if (!alias || norm(alias) === norm(nomePrincipal)) return '';
    var m = mk && mk.marcas.filter(function (x) { return norm(x[0]) === norm(alias); })[0];
    var tipo = m ? (TIPO_NOME[m[1]] || 'Nome comercial') : 'Outro nome';
    return '<div class="alias-box"><b>' + esc(alias) + '</b> <span class="tipo tipo-' + (m ? m[1] : 'O') + '">' + (m && m[1] === 'R' ? '⭐ ' : '') + esc(tipo) + '</span>' +
      '<br><small>Princípio ativo: <b>' + esc(nomePrincipal) + '</b> — as informações abaixo valem para ' + esc(alias) + '.</small></div>';
  }
  function outrosNomesHtml(mk) {
    return mk && mk.nomes && mk.nomes.length ? '<p class="marcas-linha">🔤 <b>Também chamado:</b> ' + esc(mk.nomes.join(' · ')) + '</p>' : '';
  }
  function marcasCurtas(ms, n) { return (ms || []).slice(0, n).map(function (m) { return m[0] + (m[1] === 'R' ? ' (ref.)' : ''); }).join(', '); }
  function marcasHtml(mk) {
    var grupos = TIPO_ORD.map(function (t) { return [t, mk.marcas.filter(function (m) { return m[1] === t; })]; }).filter(function (g) { return g[1].length; });
    return '<div class="marcas">' + grupos.map(function (g) {
      var nm = nomesMarcas(g[1]), lab = '<span class="tipo tipo-' + g[0] + '">' + (g[0] === 'R' ? '⭐ ' : '') + (g[1].length > 1 && g[0] !== 'R' ? TIPO_PLURAL[g[0]] : TIPO_NOME[g[0]]) + ' (' + nm.length + ')</span> ';
      return nm.length > 15 ? '<p>' + lab + esc(nm.slice(0, 15).join(', ')) + '</p><details class="mais"><summary>ver todos os ' + nm.length + '</summary><p>' + esc(nm.join(', ')) + '</p></details>'
        : '<p>' + lab + esc(nm.join(', ')) + '</p>';
    }).join('') + (mk.gen ? '<p><span class="tipo tipo-G">Genérico</span> ' + mk.gen + ' fabricante' + (mk.gen > 1 ? 's' : '') + ' (o nome na caixa é o do princípio ativo)</p>' : '') + '</div>';
  }
  function marcasLinha(mk) {
    if (!mk || (!mk.marcas.length && !mk.gen)) return outrosNomesHtml(mk);
    return '<p class="marcas-linha">🏷️ <b>Nomes comerciais' + (mk.marcas.length > 6 ? ' (' + mk.marcas.length + ')' : '') + ':</b> ' + esc(marcasCurtas(mk.marcas, 6) || '—') + (mk.marcas.length > 6 ? '… <button type="button" class="linklike" data-scroll="mercado">ver todos</button>' : '') + (mk.gen ? ' · <span class="tipo tipo-G">Genérico</span>' : '') + '</p>' + outrosNomesHtml(mk);
  }
  // Busca tolerante a erros de digitação (ex.: "sivastatina" → sinvastatina)
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    var v = []; for (var j = 0; j <= b.length; j++) v[j] = j;
    for (var i = 1; i <= a.length; i++) {
      var prev = v[0]; v[0] = i;
      for (var k = 1; k <= b.length; k++) { var tmp = v[k]; v[k] = Math.min(v[k] + 1, v[k - 1] + 1, prev + (a[i - 1] === b[k - 1] ? 0 : 1)); prev = tmp; }
    }
    return v[b.length];
  }
  // Distância total da busca ao texto (-1 = não parecido); menor = mais parecido
  function parecido(texto, words) {
    var toks = texto.split(/[^a-z0-9]+/), tot = 0;
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (texto.indexOf(w) >= 0) continue;
      if (w.length < 4) return -1;
      var lim = w.length >= 7 ? 2 : 1, best = 9;
      toks.forEach(function (t) {
        if (t.length < 3) return;
        var d = lev(w, t);
        if (t.length > w.length && w.length >= 5) d = Math.min(d, lev(w, t.slice(0, w.length)) + 0.5);
        if (d < best) best = d;
      });
      if (best > lim) return -1;
      tot += best;
    }
    return tot;
  }
  function aproximados(lista, txt, words, nomeDe) {
    return lista.map(function (x) { var d = parecido(txt(x), words); return [x, d < 0 ? d : d + (nomeDe && nomeDe(x).indexOf('+') >= 0 ? 0.3 : 0)]; }).filter(function (p) { return p[1] >= 0; })
      .sort(function (a, b) { return a[1] - b[1] || txt(a[0]).length - txt(b[0]).length; }).map(function (p) { return p[0]; });
  }
  function allEntries() {
    var e = [];
    e.push({ key: 'view:pcr', href: '#/pcr', icon: '🚨', title: 'Modo PCR', desc: 'Parada cardiorrespiratória: cronômetro e registro', search: 'pcr parada reanimacao rcp adrenalina choque' });
    e.push({ key: 'view:emergped', href: '#/emergencia-ped', icon: '👶', title: 'Emergência pediátrica', desc: 'Doses e materiais por peso/idade', search: 'pediatria pals crianca tubo canula desfibrilacao peso estimado' });
    e.push({ key: 'view:compat', href: '#/compatibilidade', icon: '🔗', title: 'Interações e compatibilidade', desc: 'Checar medicamentos juntos', search: 'interacao compatibilidade y incompatibilidade' });
    MOD.MODULOS.forEach(function (m) { e.push({ key: 'mod:' + m.id, href: '#/modulo/' + m.id, icon: m.icon, title: 'Módulo ' + m.nome, desc: m.desc, search: 'modulo area ' + m.nome + ' ' + m.desc }); });
    PR.PROTOCOLOS.forEach(function (p) { e.push({ key: 'prot:' + p.id, href: '#/protocolo/' + p.id, icon: '📑', title: p.nome, desc: 'Protocolo · ' + p.resumo, search: textoProtocolo(p) + ' protocolo conduta' }); });
    e.push({ key: 'view:prescricao', href: '#/prescricao', icon: '📝', title: 'Prescrição e receita', desc: 'Receita de consultório e alta, prescrição hospitalar e validação', search: 'prescricao prescrever receita receituario controle especial antimicrobiano imprimir pdf validacao farmaceutica triagem interacao duplicidade terapeutica alergia ajuste renal farmacia medico' });
    e.push({ key: 'view:exames', href: '#/exames', icon: '🧪', title: 'Pedido de exames', desc: 'Solicitação de exames para imprimir, com modelos', search: 'pedido solicitacao exames laboratorio imagem hemograma requisicao sadt' });
    e.push({ key: 'view:atestado', href: '#/atestado', icon: '📄', title: 'Atestado e declarações', desc: 'Afastamento, comparecimento e acompanhante', search: 'atestado medico afastamento declaracao comparecimento acompanhante cid' });
    e.push({ key: 'view:historico-receitas', href: '#/historico-receitas', icon: '🗂️', title: 'Histórico de documentos', desc: 'Receitas, exames e atestados por paciente (opcional, no aparelho)', search: 'historico receitas pacientes repetir receita uso continuo' });
    e.push({ key: 'view:ajuste-renal', href: '#/ajuste-renal', icon: '🫘', title: 'Ajuste renal de doses', desc: 'Clearance de creatinina e medicamentos que pedem ajuste', search: 'ajuste renal clearance creatinina cockcroft gault insuficiencia renal dose kdigo farmacia' });
    e.push({ key: 'view:alta-vigilancia', href: '#/alta-vigilancia', icon: '🔴', title: 'Medicamentos de alta vigilância', desc: 'Lista do app, antídotos e barreiras de segurança', search: 'alta vigilancia mpp potencialmente perigosos ismp dupla checagem antidoto farmacia' });
    e.push({ key: 'view:urgencias', href: '#/urgencias', icon: '🚑', title: 'Urgências por sistema', desc: 'Ferramentas e protocolos: via aérea, cardio, neuro, metabólico…', search: 'urgencias emergencia por sistema via aerea cardiovascular neurologico metabolico intoxicacao pediatria obstetricia' });
    e.push({ key: 'view:trombolise', href: '#/trombolise', icon: '💥', title: 'Trombólise (AVC, IAM, TEP)', desc: 'Dose pelo peso e contraindicações', search: 'trombolise fibrinolise alteplase tenecteplase estreptoquinase rtpa avc iam supra tep embolia contraindicacoes' });
    e.push({ key: 'view:modelos', href: '#/modelos', icon: '📝', title: 'Modelos de texto', desc: 'Evoluções, encaminhamento e meus modelos', search: 'modelos textos evolucao evolucoes soap encaminhamento referencia contrarreferencia meus modelos admissao alta pos operatorio' });
    e.push({ key: 'view:evolucoes', href: '#/modelos/evolucao', icon: '🩺', title: 'Evoluções — modelos', desc: 'Enfermagem, SOAP, UTI, pós-operatório, pediatria, alta', search: 'evolucao enfermagem soap uti sistemas pos operatorio pediatria alta admissao' });
    e.push({ key: 'view:encaminhamento', href: '#/modelos/encaminhamento', icon: '📨', title: 'Encaminhamento', desc: 'Com resumo clínico e CID', search: 'encaminhamento especialista referencia guia' });
    e.push({ key: 'view:meus-modelos', href: '#/modelos/meus', icon: '🗂️', title: 'Meus modelos', desc: 'Seus textos em pastas', search: 'meus modelos textos pastas salvos' });
    e.push({ key: 'view:diluicoes', href: '#/diluicoes', icon: '🧴', title: 'Diluições', desc: 'Drogas vasoativas, anticoagulantes, antiarrítmicos e soluções', search: 'diluicao diluicoes solucoes padronizadas personalizada heparina amiodarona insulina bomba' });
    e.push({ key: 'view:conversores', href: '#/conversores', icon: '🔄', title: 'Conversores de unidades', desc: 'mg↔mcg, mEq↔mg, gotas↔mL/h, °F↔°C, exames', search: 'conversor conversao unidades mg mcg mEq mmol gotas microgotas ml/h temperatura fahrenheit celsius mmhg kpa cmh2o glicose mmol creatinina umol ureia bun hemoglobina calcio magnesio libra polegada porcentagem razao 1:1000' });
    e.push({ key: 'view:cid', href: '#/cid', icon: '📖', title: 'CID-10', desc: 'Busca de códigos por nome ou código (DATASUS)', search: 'cid cid10 cid-10 codigo diagnostico classificacao internacional doencas datasus' });
    e.push({ key: 'view:minha-escala', href: '#/minha-escala', icon: '📅', title: 'Minha escala de plantões', desc: 'Calendário de plantões, 12x36, horas do mês', search: 'escala de plantoes plantao calendario 12x36 24x48 24x72 jornada folga horas mes agenda ics' });
    e.push({ key: 'view:cardioversao', href: '#/cardioversao', icon: '⚡', title: 'Cardioversão elétrica', desc: 'Energia por ritmo e checklist da equipe', search: 'cardioversao eletrica sincronizada sinc choque taquicardia fa flutter tsv tv energia joules checklist' });
    e.push({ key: 'view:choque', href: '#/choque', icon: '🩸', title: 'Choque — checklist rápido', desc: 'Reconhecer, estabilizar, tipo, tratar e reavaliar', search: 'choque checklist hipotensao hipoperfusao septico hipovolemico cardiogenico obstrutivo anafilatico indice de choque lactato pam noradrenalina' });
    e.push({ key: 'view:sri', href: '#/sri', icon: '🫁', title: 'Intubação — sequência rápida', desc: 'Doses por peso em mg e mL', search: 'intubacao sri iot etomidato cetamina rocuronio succinilcolina via aerea' });
    e.push({ key: 'view:hipo', href: '#/hipodermoclise', icon: '💧', title: 'Hipodermóclise', desc: 'Via subcutânea: hidratação e medicamentos', search: 'hipodermoclise subcutanea sc paliativo domiciliar' });
    Object.keys(CT.CLASSES).forEach(function (k) { e.push({ key: 'classe:' + k, href: '#/classe/' + k, icon: '🧭', title: CT.CLASSES[k], desc: 'Classe de medicamentos · ' + k, search: 'classe ' + CT.CLASSES[k] + ' ' + k }); });
    e.push({ key: 'view:classes', href: '#/classes', icon: '🧭', title: 'Classes de medicamentos', desc: 'Por sistema do corpo e classe terapêutica', search: 'classes classe terapeutica mecanismo atuacao farmacologica' });
    e.push({ key: 'view:scanner', href: '#/scanner', icon: '📷', title: 'Ler código de barras da caixa', desc: 'Identifica o medicamento pelo EAN', search: 'codigo de barras ean caixa camera scanner leitor' });
    e.push({ key: 'view:plantao', href: '#/plantao', icon: '🗓️', title: 'Agenda de medicações do plantão', desc: 'Horários por leito, checagem e lembretes', search: 'agenda aprazamento horarios checagem plantao lembrete' });
    e.push({ key: 'view:sbar', href: '#/sbar', icon: '📝', title: 'Passagem de plantão (SBAR)', desc: 'Com NEWS2 automático', search: 'passagem plantao sbar news2 handover' });
    CO.POPS.forEach(function (p) { e.push({ key: 'pop:' + p.id, href: '#/pop/' + p.id, icon: p.icon, title: p.nome, desc: 'POP · ' + p.cat, search: p.nome + ' ' + p.cat + ' pop procedimento tecnica ' + p.passos.join(' ') }); });
    e.push({ key: 'view:pe', href: '#/processo-enfermagem', icon: '🧾', title: 'Processo de Enfermagem', desc: 'Plano de cuidados e prescrição de enfermagem', search: 'processo de enfermagem sae sistematizacao diagnostico prescricao evolucao plano de cuidados cofen 736 ' + CO.FOCOS.map(function (f) { return f.nome; }).join(' ') });
    e.push({ key: 'view:lab', href: '#/laboratorio', icon: '🧪', title: 'Valores laboratoriais', desc: 'Faixas de referência de exames', search: 'exames laboratorio valores referencia normais ' + CO.LAB.map(function (l) { return l[1]; }).join(' ') });
    e.push({ key: 'view:ecg', href: '#/ecg', icon: '📈', title: 'ECG básico', desc: 'Valores normais e ritmos', search: 'ecg eletrocardiograma ritmo arritmia ' + CO.RITMOS_ECG.map(function (r) { return r.nome; }).join(' ') });
    e.push({ key: 'view:avm', href: '#/assistente-vm', icon: '🫁', title: 'Assistente de ventilação inicial', desc: 'Invasiva, VNI e alto fluxo → parâmetros, doses e alertas', search: 'vni ventilacao nao invasiva bipap cpap ipap epap cateter nasal alto fluxo cnaf rox hacor edema agudo assistente ventilacao inicial parametros iniciais ventilador intubacao sedacao analgesia midazolam fentanil propofol succinilcolina rocuronio peep peso predito sdra dpoc asma' });
    e.push({ key: 'view:vent', href: '#/ventilador', icon: '🎓', title: 'Simulador: ventilação mecânica', desc: 'Simulação para estudo — curvas, mecânica, alarmes, DOPE, desmame', search: 'ventilador ventilacao mecanica vm curvas pressao platô plato driving peep fio2 volume corrente sdra dope desmame tre irrs paco2' });
    e.push({ key: 'view:codigos', href: '#/codigos', icon: '⏱️', title: 'Códigos de emergência', desc: 'Sepse, AVC, IAM e Trauma com metas de tempo', search: 'codigo sepse avc iam infarto trauma porta agulha porta balao trombolise janela cronometro metas' });
    Object.keys(window.UTI.CODIGOS).forEach(function (k) { var c = window.UTI.CODIGOS[k]; e.push({ key: 'cod:' + k, href: '#/codigo/' + k, icon: c.icon, title: c.nome, desc: 'Código de emergência com metas de tempo', search: c.nome + ' codigo cronometro metas ' + k }); });
    [['view:uti', '#/uti', '🏥', 'Aba UTI', 'Simuladores e assistente de ventilação'], ['view:emergencia', '#/emergencia', '🧰', 'Central de emergência', 'PCR, códigos e atalhos'], ['view:pops', '#/pops', '📘', 'POPs de enfermagem', 'Procedimentos passo a passo'],
      ['view:escalas', '#/escalas', '📋', 'Escalas clínicas', 'Todas as escalas'], ['view:turno', '#/turno', '🩺', 'Painel do plantão', 'Tudo do turno em um lugar'], ['view:calculadoras', '#/calculadoras', '🧮', 'Calculadoras', 'Todas as calculadoras'],
      ['view:drogas', '#/drogas', '💊', 'Bulário', 'Busca de medicamentos'], ['view:protocolos', '#/protocolos', '📑', 'Protocolos', 'Condutas resumidas'], ['view:maletas', '#/maletas', '🧰', 'Minhas maletas', 'Kits, validade e conferência']
    ].forEach(function (v) { e.push({ key: v[0], href: v[1], icon: v[2], title: v[3], desc: v[4], search: v[3] + ' ' + v[4] }); });
    e.push({ key: 'view:gaso', href: '#/gasometria', icon: '🧪', title: 'Interpretar gasometria', desc: 'Distúrbio, compensação, ânion gap', search: 'gasometria acidose alcalose metabolica respiratoria winter anion gap ph paco2 hco3 bicarbonato' });
    e.push({ key: 'view:queim', href: '#/queimados', icon: '🔥', title: 'Queimados: mapa corporal', desc: 'Regra dos nove e Parkland', search: 'queimado queimadura regra dos nove scq superficie corporal queimada parkland' });
    e.push({ key: 'view:monitor', href: '#/monitor', icon: '🎓', title: 'Simulador: monitor cardíaco', desc: 'Simulação para estudo — 14 ritmos', search: 'monitor ecg ritmo arritmia fibrilacao taquicardia bav assistolia simulador' });
    e.push({ key: 'view:treino', href: '#/treino', icon: '🎓', title: 'Treino', desc: 'Simulação para estudo — ritmos, gasometria e cálculos com pontuação' });
    window.Simulacao.CASOS.forEach(function (c) { e.push({ key: 'simcaso:' + c.id, href: '#/sim/caso/' + c.id, icon: '🎓', title: 'Caso simulado: ' + c.nome, desc: 'Simulação · ' + c.resumo, search: 'caso clinico simulacao treino ' + c.id + ' ' + c.nome + ' ' + c.resumo + ' ' + c.area }); });
    window.Simulacao.AREAS.forEach(function (a) { e.push({ key: 'simquiz:' + a[0], href: '#/sim/quiz/' + a[0], icon: '🎓', title: 'Quiz: ' + a[2], desc: 'Simulação · ' + window.Simulacao.QUIZ[a[0]].q.length + ' questões com explicação', search: 'quiz questoes prova estudo treino simulacao ' + a[2] }); });
    window.Ciencia.TEMAS.forEach(function (t) { e.push({ key: 'ciencia:' + t.id, href: '#/ciencia/tema/' + t.id, icon: t.icon, title: t.nome, desc: 'Base científica · ' + t.resumo, search: 'fisiologia fisiopatologia ciencia fundamento ' + t.nome + ' ' + t.resumo + ' ' + t.fundamentos.join(' ') }); });
    window.Ciencia.FORMULAS.forEach(function (f) { e.push({ key: 'formula:' + f.id, href: '#/ciencia/formula/' + f.id, icon: '🧮', title: 'Fórmula: ' + f.nome, desc: f.expr, search: 'formula calculo ' + f.nome + ' ' + f.expr }); });
    e.push({ key: 'view:ciencia', href: '#/ciencia', icon: '📚', title: 'Base técnico-científica', desc: 'Fisiologia, fisiopatologia, farmacologia e referências', search: 'ciencia cientifico tecnico fisiologia estudo base teorica bibliografia referencias' });
    e.push({ key: 'view:formulas', href: '#/ciencia/formulas', icon: '🧮', title: 'Fórmulas clínicas interativas', desc: window.Ciencia.FORMULAS.length + ' fórmulas com explicação', search: 'formulas equacoes calculo pam pf anion gap clearance' });
    e.push({ key: 'view:glossario', href: '#/ciencia/glossario', icon: '🔤', title: 'Glossário de siglas', desc: 'Siglas e termos técnicos', search: 'glossario siglas abreviaturas termos significado' });
    window.Estudo.TRILHAS.forEach(function (t) { e.push({ key: 'trilha:' + t.id, href: '#/ciencia/trilha/' + t.id, icon: t.icon, title: 'Trilha: ' + t.nome, desc: t.desc, search: 'trilha estudo guiado ' + t.nome + ' ' + t.desc }); });
    PFS.PERFIS.forEach(function (p) { e.push({ key: 'perfil:' + p.id, href: '#/perfil/' + p.id, icon: p.icon, title: 'Área: ' + p.nome, desc: p.desc, search: 'perfil profissao area de atuacao para voce ' + p.nome + ' ' + p.curto + ' ' + p.desc }); });
    e.push({ key: 'view:trilhas', href: '#/ciencia/trilhas', icon: '🧭', title: 'Trilhas de estudo', desc: 'Sequências guiadas de temas, casos e quiz', search: 'trilhas estudo guiado roteiro' });
    e.push({ key: 'view:caderno', href: '#/ciencia/caderno', icon: '📝', title: 'Meu caderno', desc: 'Anotações de estudo', search: 'caderno anotacoes notas resumo' });
    e.push({ key: 'view:prova', href: '#/sim/prova', icon: '📝', title: 'Modo prova (simulado)', desc: 'Questões sorteadas com tempo e nota por área', search: 'prova simulado concurso residencia teste exame questoes' });
    e.push({ key: 'view:flash', href: '#/sim/flash', icon: '🃏', title: 'Flashcards', desc: 'Revisão espaçada de siglas, fórmulas e valores', search: 'flashcards cartoes revisao memorizacao estudo anki' });
    e.push({ key: 'view:aplicacao', href: '#/aplicacao', icon: '💉', title: 'Aplicação de medicamentos', desc: 'Vias, técnica, 9 certos, sonda, agulhas e conversões', search: 'aplicacao administracao medicamento via im sc id ev intramuscular subcutanea intradermica endovenosa angulo agulha volume certos cateter cores calibre conversao gotas' });
    e.push({ key: 'view:conserv', href: '#/aplicacao/conserv', icon: '🗓️', title: 'Estabilidade e proteção da luz', desc: 'Conservação após diluição das fichas completas', search: 'estabilidade apos diluicao reconstituicao proteger da luz fotossensivel geladeira refrigerar validade preparo conservacao' });
    e.push({ key: 'view:triturar', href: '#/aplicacao/sonda', icon: '🧷', title: 'Posso triturar? (medicamento por sonda)', desc: 'Análise por apresentação registrada na Anvisa', search: 'triturar sonda sne gastrostomia macerar abrir capsula liberacao prolongada' });
    e.push({ key: 'view:sims', href: '#/simuladores', icon: '🎓', title: 'Simulação e treino', desc: 'Simuladores de ventilação e monitor, casos e quiz', search: 'simulacao simulador treino estudo ventilador monitor quiz casos', search: 'treino quiz estudo simulado exercicio pratica pontuacao' });
    e.push({ key: 'view:antimicrobianos', href: '#/antimicrobianos', icon: '🦠', title: 'Antibióticos e resistência', desc: 'Tipo de infecção, bactéria e antibiograma → indicações', search: 'antibiotico antimicrobiano resistencia bacteria antibiograma mrsa vre esbl kpc ndm carbapenem pseudomonas acinetobacter clostridium infeccao cultura isolamento precaucao contato' });
    e.push({ key: 'view:infusao', href: '#/infusao', icon: '🫀', title: 'Infusão contínua / DVA', desc: 'mcg/kg/min ↔ mL/h', search: 'droga vasoativa noradrenalina dobutamina sedacao bomba' });
    CALCS.forEach(function (c) { e.push({ key: 'calc:' + c.id, href: '#/calc/' + c.id, icon: c.icon, title: c.title, desc: c.desc, search: c.title + ' ' + c.desc }); });
    BX.EXTRAS.forEach(function (x) { var mk = CT.mercado(x.id); e.push({ id: x.id, marcas: mk ? mk.marcas : [], nomes: mk ? mk.nomes : [], key: 'droga:' + x.id, href: '#/droga/' + x.id, icon: '📄', title: x.nome, desc: x.classe + ' · ficha resumida', search: x.nome + ' ' + x.classe + ' ' + x.ind + ' bula ' + marcasDe(x.id) }); });
    CT.CAT.forEach(function (a) { var mc = marcasCurtas(a[9], 3); e.push({ id: a[0], marcas: a[9], nomes: a[13] || [], classe: a[4], key: 'droga:' + a[0], href: '#/droga/' + a[0], icon: '📚', title: a[1], desc: (mc ? '🏷️ ' + mc + ' · ' : '') + a[4] + ' · catálogo', search: a[1] + ' ' + a[2] + ' ' + a[4] + ' ' + nomesMarcas(a[9]).join(' ') + ' ' + (a[13] || []).join(' ') }); });
    D.DRUGS.forEach(function (d) { var bu = B.bula(d.id), mk = CT.mercado(d.id); e.push({ id: d.id, marcas: mk ? mk.marcas : [], nomes: (mk ? mk.nomes : []).concat(R.BUSCA_ANVISA[d.id] ? [R.BUSCA_ANVISA[d.id]] : []), key: 'droga:' + d.id, href: '#/droga/' + d.id, icon: '💊', title: d.nome, desc: d.classe, search: d.nome + ' ' + d.classe + ' diluicao bula ' + (bu ? bu.ind : '') + ' ' + marcasDe(d.id) }); });
    loadMaletas().forEach(function (m) { e.push({ key: 'maleta:' + m.id, href: '#/maleta/' + m.id, icon: m.icon, title: m.nome, desc: 'Maleta · ' + m.itens.length + ' medicamentos', search: m.nome + ' ' + m.local + ' maleta kit' }); });
    D.SCALES.forEach(function (s) { e.push({ key: 'escala:' + s.id, href: '#/escala/' + s.id, icon: '📋', title: s.nome, desc: s.desc, search: s.nome + ' ' + s.desc + ' escala' }); });
    return e;
  }

  function homeMaletas() {
    var ms = loadMaletas(), t = totalAlertas();
    return '<a class="kit-banner" href="#/maletas"><span class="kit-ic">🧰</span><span class="card-t"><b>Minhas maletas</b><small>' +
      (ms.length ? ms.length + ' maleta' + (ms.length > 1 ? 's' : '') + ' · ' + ms.map(function (m) { return esc(m.nome); }).join(', ') : 'Monte maletas com os medicamentos do seu local de trabalho') +
      '</small>' + (t.vencidos || t.vencendo ? '<span class="badges">' + badges(t) + '</span>' : '') + '</span><span class="chev">›</span></a>';
  }

  function addRecente(key) {
    var r = store.get('recentes', []).filter(function (k) { return k !== key; });
    r.unshift(key); store.set('recentes', r.slice(0, 8));
  }
  function homeRecentes(entries) {
    var r = store.get('recentes', []);
    var es = r.map(function (k) { return entries.filter(function (e) { return e.key === k; })[0]; }).filter(Boolean).slice(0, 6);
    if (!es.length) return '';
    return secT('Recentes') + '<div class="rec-row">' + es.map(function (e) { return '<a class="rec" href="' + e.href + '"><span>' + e.icon + '</span>' + esc(e.title) + '</a>'; }).join('') + '</div>';
  }
  function homePaciente() {
    var pf = P.perfil(loadPaciente());
    return '<a class="pac-home" href="#/maleta/lib/atender"><span class="pac-ic">👤</span><span class="card-t"><b>' + (pf.completo ? 'Paciente em atendimento' : 'Atender paciente') + '</b><small>' +
      (pf.completo ? esc(pacienteResumo(pf)) + ' · toque para doses e preparos' : 'Informe peso e idade e veja dose, diluição e alertas de qualquer medicamento') + '</small></span><span class="chev">›</span></a>';
  }

  // Mini-monitor de ECG para carregamentos
  function ecgCarregando(texto) {
    var d = 'M0 25 H45 l4 -3 l4 3 H62 l3 -20 l5 34 l4 -18 l2 4 H90 l6 -5 l6 5 H160';
    return '<div class="ecg-load" role="status" aria-live="polite"><svg viewBox="0 0 160 40" preserveAspectRatio="none" aria-hidden="true"><path class="t" d="' + d + '"/><path class="l" d="' + d + '"/></svg><small>' + esc(texto || 'Carregando…') + '</small></div>';
  }
  // ---- Busca rápida (paleta): abre em qualquer tela com / ou Ctrl+K ----
  function rankBusca(entries, txt) {
    var t = norm(txt.trim()); if (!t) return { hits: [], t: t, words: [] };
    var words = t.split(/\s+/);
    var hits = entries.filter(function (e) { var x = norm(e.search + ' ' + e.title); return words.every(function (w) { return x.indexOf(w) >= 0; }); });
    var relH = function (e) {
      var ns = [e.title].concat(nomesMarcas(e.marcas), e.nomes || []).map(norm);
      return (ns.some(function (n) { return n === t; }) ? 0 : ns.some(function (n) { return n.indexOf(t) === 0; }) ? 1 : 2) * 10 + (e.title.indexOf('+') >= 0 ? 5 : 0);
    };
    hits = hits.map(function (e, i) { return [e, relH(e), i]; }).sort(function (a, b) { return a[1] - b[1] || a[2] - b[2]; }).map(function (x) { return x[0]; });
    var aprox = false;
    if (!hits.length && t.length >= 4) { hits = aproximados(entries, function (e) { return norm(e.title + ' ' + e.search); }, words, function (e) { return e.title; }); aprox = hits.length > 0; }
    return { hits: hits, t: t, words: words, aprox: aprox };
  }
  function cartaoBusca(e, t, words) {
    var al = e.id ? nomeBuscado(e.title, e.marcas, e.nomes, t, words) : null;
    return al ? card(hrefAlias(e.id, al), al.k === 'v' ? '💊' : '🏷️', al.n, descAlias(al, e.classe || e.desc.replace(/^🏷️ [^·]*· /, ''))) : card(e.href, e.icon, e.title, e.desc);
  }
  var PALETA_SUG = [['#/pcr', '🚨', 'Modo PCR', 'Cronômetro e doses'], ['#/codigos', '⏱️', 'Códigos de emergência', 'Sepse, AVC, IAM, Trauma'], ['#/assistente-vm', '🫁', 'Assistente de ventilação', 'Paciente → parâmetros e doses'], ['#/ventilador', '🫁', 'Ventilador mecânico', 'Curvas e alarmes'], ['#/maleta/lib/atender', '👤', 'Atender paciente', 'Dose e preparo pelo peso'], ['#/infusao', '🫀', 'Infusão contínua / DVA', 'mcg/kg/min ↔ mL/h'],
    ['#/calc/gotejamento', '💧', 'Gotejamento', 'Gotas/min e mL/h'], ['#/antimicrobianos', '🦠', 'Antibióticos e resistência', 'MRSA, ESBL, KPC…'], ['#/processo-enfermagem', '🧾', 'Processo de Enfermagem', 'Plano de cuidados'], ['#/pops', '📘', 'POPs', 'Procedimentos'], ['#/escalas', '📋', 'Escalas', 'Glasgow, NEWS2, Braden…'], ['#/scanner', '📷', 'Ler caixa', 'Código de barras']];
  var paletaSoltar = null;
  function abrirPaleta() {
    if (document.getElementById('paleta')) return;
    var entries = null;
    var w = document.createElement('div'); w.id = 'paleta'; w.className = 'paleta';
    w.innerHTML = '<div class="pal-box" role="dialog" aria-modal="true" aria-label="Busca rápida"><div class="pal-in"><span>🔍</span><input id="pal-q" type="search" autocomplete="off" placeholder="Buscar medicamento, nome comercial, cálculo, escala ou protocolo…" aria-label="Buscar"><button type="button" class="pal-x" aria-label="Fechar">Esc</button></div><div class="pal-res" id="pal-res"></div><p class="pal-dica">↑ ↓ para navegar · Enter para abrir · Esc para fechar</p></div>';
    document.body.appendChild(w); document.body.classList.add('pal-aberta');
    var soltar = prenderFoco(w); paletaSoltar = soltar;
    var q = w.querySelector('#pal-q'), res = w.querySelector('#pal-res'), sel = 0;
    addVoz(q);
    function itens() { return [].slice.call(res.querySelectorAll('a.card')); }
    function marca() { itens().forEach(function (a, i) { a.classList.toggle('sel', i === sel); if (i === sel) a.scrollIntoView({ block: 'nearest' }); }); }
    function render() {
      if (!entries) return;
      var r = rankBusca(entries, q.value); sel = 0;
      if (!r.t) {
        var rec = store.get('recentes', []).map(function (k) { return entries.filter(function (e) { return e.key === k; })[0]; }).filter(Boolean).slice(0, 5);
        res.innerHTML = (rec.length ? '<h3 class="sub-h">Recentes</h3><div class="list">' + rec.map(function (e) { return card(e.href, e.icon, e.title, e.desc); }).join('') + '</div>' : '') +
          '<h3 class="sub-h">Atalhos</h3><div class="list">' + PALETA_SUG.map(function (x) { return card(x[0], x[1], x[2], x[3]); }).join('') + '</div>';
      } else res.innerHTML = r.hits.length ? (r.aprox ? '<p class="note">Você quis dizer:</p>' : '<p class="note">' + r.hits.length.toLocaleString('pt-BR') + ' resultado' + (r.hits.length > 1 ? 's' : '') + '</p>') + '<div class="list">' + r.hits.slice(0, 30).map(function (e) { return cartaoBusca(e, r.t, r.words); }).join('') + '</div>'
        : '<p class="empty-msg">Nada encontrado para “' + esc(q.value) + '”.</p>';
      marca();
    }
    function fechar() { document.removeEventListener('keydown', tecla); w.remove(); document.body.classList.remove('pal-aberta'); paletaSoltar = null; soltar(); }
    function tecla(e) {
      var its = itens();
      if (e.key === 'Escape') { fechar(); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(its.length - 1, sel + 1); marca(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); marca(); }
      if (e.key === 'Enter' && its[sel]) { e.preventDefault(); location.hash = its[sel].getAttribute('href'); fechar(); }
    }
    document.addEventListener('keydown', tecla);
    q.addEventListener('input', render);
    res.addEventListener('click', function (e) { if (e.target.closest('a')) fechar(); });
    w.addEventListener('click', function (e) { if (e.target === w || e.target.closest('.pal-x')) fechar(); });
    res.innerHTML = ecgCarregando('Preparando a busca');
    setTimeout(function () { entries = allEntries(); render(); }, 30); setTimeout(function () { q.focus(); }, 30);
  }

  // ---- Início: organizado por tarefa ----
  // ---- início: pilares da plataforma e destaques do dia ----
  function homePilares(nDrog) {
    var CI2 = window.Ciencia, S2 = window.Simulacao;
    var P = [
      ['pratica', '🩺', 'Prática', 'Ferramentas de plantão e beira-leito', CALCS.length + 2 + ' cálculos · PCR · códigos', [['#/calculadoras', 'Cálculos'], ['#/aplicacao', 'Aplicação'], ['#/pops', 'POPs'], ['#/turno', 'Plantão']], '#/turno'],
      ['info', '📖', 'Informação', 'Consulta rápida e confiável', nDrog + ' medicamentos · ' + PR.PROTOCOLOS.length + ' protocolos', [['#/drogas', 'Bulário'], ['#/protocolos', 'Protocolos'], ['#/escalas', 'Escalas'], ['#/aplicacao/sonda', 'Posso triturar?']], '#/drogas'],
      ['conhec', '🔬', 'Conhecimento', 'Fisiologia, fisiopatologia e o porquê', CI2.TEMAS.length + ' temas · ' + CI2.FORMULAS.length + ' fórmulas', [['#/ciencia', 'Temas'], ['#/ciencia/formulas', 'Fórmulas'], ['#/ciencia/trilhas', 'Trilhas'], ['#/ciencia/caderno', 'Caderno']], '#/ciencia'],
      ['estudo', '🎓', 'Estudo', 'Simulação, casos e quiz', S2.CASOS.length + ' casos · ' + S2.AREAS.reduce(function (t, a) { return t + S2.QUIZ[a[0]].q.length; }, 0) + ' questões', [['#/sim/casos', 'Casos'], ['#/sim/quiz', 'Quiz'], ['#/sim/flash', 'Flashcards'], ['#/sim/simuladores', 'Simular']], '#/simuladores']
    ];
    return '<div class="pilares">' + P.map(function (p) {
      return '<section class="pilar pilar-' + p[0] + '"><a class="pilar-top" href="' + p[6] + '"><span class="pilar-ic">' + p[1] + '</span><span class="pilar-t"><b>' + p[2] + '</b><small>' + esc(p[3]) + '</small></span><span class="chev">›</span></a>' +
        '<p class="pilar-n">' + esc(p[4]) + '</p><div class="pilar-links">' + p[5].map(function (l) { return '<a href="' + l[0] + '">' + esc(l[1]) + '</a>'; }).join('') + '</div></section>';
    }).join('') + '</div>';
  }
  function homeDoDia() {
    var CI2 = window.Ciencia, S2 = window.Simulacao, d = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
    var t = CI2.TEMAS[d % CI2.TEMAS.length], c = S2.CASOS[d % S2.CASOS.length], f = CI2.FORMULAS[d % CI2.FORMULAS.length];
    return '<section class="dia" aria-label="Para hoje"><div class="dia-cab"><span class="ci-tag">HOJE</span><b>Para estudar em 5 minutos</b>' + seqHtml() + '</div>' +
      '<a class="dia-i" href="#/ciencia/tema/' + t.id + '"><span class="dia-ic">' + t.icon + '</span><span><small>Tema do dia</small><b>' + esc(t.nome) + '</b><i>' + esc(t.fundamentos[0]) + '</i></span></a>' +
      '<a class="dia-i" href="#/sim/caso/' + c.id + '"><span class="dia-ic">' + c.icon + '</span><span><small>Caso clínico do dia</small><b>' + esc(c.nome) + '</b><i>' + esc(c.resumo) + '</i></span></a>' +
      '<a class="dia-i" href="#/ciencia/formula/' + f.id + '"><span class="dia-ic">🧮</span><span><small>Fórmula do dia</small><b>' + esc(f.nome) + '</b><i class="mono">' + esc(f.expr) + '</i></span></a></section>';
  }
  function saudacao() { var h = new Date().getHours(); return h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }
  function qa(href, ic, t, cls) { return '<a class="qa-b ' + (cls || '') + '" href="' + href + '"><span class="qa-ic">' + ic + '</span>' + esc(t) + '</a>'; }
  function tileG(href, ic, t, d, cor) { return '<a class="tile' + (travado(href) ? ' travado' : '') + '" href="' + href + '" style="--c:' + cor + '"><span class="tile-ic">' + ic + '</span><b>' + esc(t) + '</b><small>' + esc(d) + '</small></a>'; }
  function secT(t, extra) { return '<div class="sec-t"><h2>' + esc(t) + '</h2>' + (extra || '') + '</div>'; }
  function painelTurno(semMaletas) {
    var pl = loadPlantao(), dia = hojeISO(), ds = dosesDoDia(pl, dia), r = resumoPlantao();
    var prox = ds.filter(function (d) { var s = statusDose(d, dia); return s === 'agora' || s === 'futuro'; })[0];
    var pf = P.perfil(loadPaciente()), t = totalAlertas(), ms = loadMaletas();
    var linhas = [];
    linhas.push('<a class="turno-l" href="#/plantao"><span class="turno-ic">🗓️</span><span class="card-t"><b>Agenda de medicações</b><small>' +
      (r.total ? (r.atrasado ? '<span class="txt-bad">⏰ ' + r.atrasado + ' atrasada' + (r.atrasado > 1 ? 's' : '') + '</span> · ' : '') + r.feito + ' de ' + r.total + ' checadas' +
        (prox ? ' · próxima ' + esc(prox.h) + ' — ' + esc(prox.it.med) + (prox.it.leito ? ' (leito ' + esc(prox.it.leito) + ')' : '') : '')
        : 'Cadastre horários por leito e receba alertas') + '</small></span><span class="chev">›</span></a>');
    linhas.push('<a class="turno-l" href="#/maleta/lib/atender"><span class="turno-ic">👤</span><span class="card-t"><b>' + (pf.completo ? 'Paciente em atendimento' : 'Atender paciente') + '</b><small>' +
      (pf.completo ? esc(pacienteResumo(pf)) : 'Peso e idade → dose, preparo e alertas') + '</small></span><span class="chev">›</span></a>');
    if (ms.length && !semMaletas) linhas.push('<a class="turno-l" href="#/maletas"><span class="turno-ic">🧰</span><span class="card-t"><b>Maletas</b><small>' + ms.length + ' maleta' + (ms.length > 1 ? 's' : '') + (t.vencidos || t.vencendo ? '' : ' · validade em dia') + '</small>' + (t.vencidos || t.vencendo ? '<span class="badges">' + badges(t) + '</span>' : '') + '</span><span class="chev">›</span></a>');
    return '<section class="turno">' + linhas.join('') + '</section>';
  }

  // ---- perfil profissional (área de atuação) ----
  var PFS = window.Profissao;
  // Um usuário só: todo o conteúdo fica aberto para qualquer profissional. As áreas (Enfermagem, Medicina, Farmácia,
  // Fisioterapia, Estudo) são páginas de atalhos, não um perfil que esconde o resto. A escolha antiga vira só o formato de texto preferido.
  function profissao() { return null; }
  (function () { var ant = store.get('profissao', null), pa = ant && PFS && PFS.porId(ant); if (pa && !store.get('formato', null)) store.set('formato', pa.id); store.del('profissao'); store.del('profissaoVista'); })();
  function areasHtml() {
    return '<div class="pf-areas">' + PFS.PERFIS.map(function (p) {
      return '<a class="pf-area" href="#/perfil/' + p.id + '" style="--c:' + p.cor + '"><span class="pf-ic">' + p.icon + '</span><b>' + esc(p.nome) + '</b><small>' + esc(p.sub.replace(/ — em um só lugar\.$/, '')) + '</small></a>';
    }).join('') + '</div>';
  }
  function homeProfissao() {
    return secT('Por profissão', '<a class="sec-a" href="#/perfil">Ver todas ›</a>') + areasHtml();
  }

  function viewHome() {
    setHeader('Plantonista', false);
    var entries = allEntries();
    var f = favs();
    var mapaH = {}; entries.forEach(function (e) { if (!mapaH[e.key]) mapaH[e.key] = e; });
    var favEntries = f.map(function (k) { return mapaH[k]; }).filter(Boolean);
    var nDrog = (D.DRUGS.length + BX.EXTRAS.length + CT.total).toLocaleString('pt-BR');
    var hoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    var pf = profissao(), aba = store.get('homeAba', 'conteudo') === 'plantao' ? 'plantao' : 'conteudo', vista = store.get('homeVista', 'grade') === 'lista' ? 'lista' : 'grade';
    $app.innerHTML =
      '<section class="home-hero"><svg class="ecg" viewBox="0 0 600 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 34 H170 l10 -4 l8 4 H220 l8 -26 l10 48 l9 -30 l6 8 H330 l12 -6 l10 6 H600"/></svg>' +
        (window.Vivo ? '<a class="hh-arte" href="#/calc/gotejamento" aria-label="Calcular gotejamento" title="Calcular gotejamento">' + window.Vivo.soro() + '</a>' : '') +
        '<div class="hh-top"><span id="hh-status" class="hh-status on" role="status" aria-live="polite">Online</span>' + contaChip() + '<span class="hh-clock" id="hh-clock">' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '</span></div>' +
        (loadInst() ? '<p class="hh-inst">🏥 ' + esc(loadInst().nome) + '</p>' : '') + '<p class="hh-data">' + esc(hoje) + '</p><h2 class="hh-t">' + saudacao() + '!</h2><p class="hh-sub">' + esc(pf ? pf.sub : 'Cálculos, medicamentos, protocolos e estudo para o seu plantão — em um só lugar.') + '</p>' +
        '<div class="faixa" role="radiogroup" aria-label="Paciente">' + [['a', '🧑', 'Adulto'], ['p', '🧒', 'Pediatria']].map(function (x) { var on = (faixaPed() ? 'p' : 'a') === x[0]; return '<button type="button" role="radio" data-faixa="' + x[0] + '" aria-checked="' + on + '"' + (on ? ' class="on"' : '') + '>' + x[1] + ' ' + x[2] + '</button>'; }).join('') + '</div>' +
        '<button type="button" class="hh-search" id="hh-search"><span>🔍</span><span class="hh-ph">Medicamento, nome comercial, cálculo, protocolo…</span><kbd>/</kbd></button>' +
        (function () { var cs = store.get('codigos', {}); return '<div class="emerg-strip" aria-label="Emergência">' + [['#/pcr', '🚨', 'PCR', 'pcr'], ['#/codigo/sepse', '🦠', 'Sepse', 'sepse'], ['#/codigo/avc', '🧠', 'AVC', 'avc'], ['#/codigo/iam', '❤️', 'IAM', 'iam'], ['#/codigo/trauma', '🚑', 'Trauma', 'trauma'], ['#/protocolo/cad', '🩸', 'CAD', '']].map(function (x) {
          var at = x[3] === 'pcr' ? (function () { var p = store.get('pcr', null); return p && p.inicio && !p.fim; })() : (cs[x[3]] && cs[x[3]].inicio && !cs[x[3]].fim);
          return '<a href="' + x[0] + '"' + (at ? ' class="ativo"' : '') + '><span>' + x[1] + '</span>' + x[2] + '</a>'; }).join('') + '</div>'; })() +
        '<div class="hh-stats"><span><b data-count="' + (D.DRUGS.length + BX.EXTRAS.length + CT.total) + '">' + nDrog + '</b> medicamentos</span><span><b data-count="' + PR.PROTOCOLOS.length + '">' + PR.PROTOCOLOS.length + '</b> protocolos</span><span><b data-count="' + D.SCALES.length + '">' + D.SCALES.length + '</b> escalas</span><span><b data-count="' + (CALCS.length + 2) + '">' + (CALCS.length + 2) + '</b> cálculos</span></div></section>' +
      '<div id="search-res"></div>' +
      '<div class="home-tabs" role="tablist" aria-label="Início">' + [['conteudo', '▦', 'Conteúdo'], ['plantao', '🩺', 'Meu plantão']].map(function (x) {
        return '<button type="button" role="tab" id="ht-' + x[0] + '" data-aba="' + x[0] + '" aria-selected="' + (aba === x[0]) + '" aria-controls="hp-' + x[0] + '"' + (aba === x[0] ? ' class="on"' : '') + '><span aria-hidden="true">' + x[1] + '</span> ' + x[2] + '</button>'; }).join('') + '</div>' +
      '<div id="home-main" class="home-grid"><div class="home-col">' +
      '<section id="hp-conteudo" role="tabpanel" aria-labelledby="ht-conteudo"' + (aba !== 'conteudo' ? ' hidden' : '') + '>' +
        '<div class="cat-head"><h2>Categorias</h2><div class="vista" role="radiogroup" aria-label="Exibir como">' + [['lista', '☰', 'Lista'], ['grade', '▦', 'Grade']].map(function (x) {
          return '<button type="button" role="radio" data-vista="' + x[0] + '" aria-checked="' + (vista === x[0]) + '"' + (vista === x[0] ? ' class="on"' : '') + '>' + x[1] + ' ' + x[2] + '</button>'; }).join('') + '</div></div>' +
        '<div class="tiles cats' + (vista === 'lista' ? ' lista' : '') + '">' + homeCategorias(nDrog).map(function (c) { return tileG(c[0], c[1], c[2], c[3], c[4]); }).join('') + '</div>' +
        homeProfissao() +
        secT('Explore o Plantonista') + homePilares(nDrog) +
      '</section>' +
      '<section id="hp-plantao" role="tabpanel" aria-labelledby="ht-plantao"' + (aba !== 'plantao' ? ' hidden' : '') + '>' +
        '<div class="qa">' + qa('#/pcr', '🚨', 'PCR', 'qa-red') + qa('#/maleta/lib/atender', '👤', 'Atender') + qa('#/prescricao', '📝', 'Prescrição') + qa('#/sbar', '🔁', 'Passagem') + '</div>' +
        '<div class="list">' + proximoPlantaoHtml() + '</div>' +
        secT('Turno', '<a class="sec-a" href="#/turno">Ver tudo ›</a>') + painelTurno() +
        (favEntries.length ? secT('★ Favoritos', '<a class="sec-link" href="#/favoritos">' + (favEntries.length > 6 ? 'ver todos (' + favEntries.length + ')' : 'organizar') + '</a>') + '<div class="list">' + favEntries.slice(0, 6).map(function (e) { return card(e.href, e.icon, e.title, e.desc); }).join('') + '</div>' :
          secT('★ Favoritos') + '<p class="note">Toque na ☆ de qualquer tela para guardá-la aqui.</p>') +
        homeRecentes(entries) +
      '</section>' +
      '</div><aside class="home-aside" aria-label="Destaques">' +
      homeDoDia() +
      simBanner(true) +
      '</aside></div>' +
      '<p class="disclaimer">Plataforma de apoio à prática, informação e estudo. Confira sempre a prescrição, a bula e os protocolos da instituição. <a href="#/sobre">Sobre</a></p>';

    document.getElementById('hh-search').onclick = function () { abrirPaleta(); };
    $app.querySelectorAll('[data-aba]').forEach(function (b) { b.onclick = function () { store.set('homeAba', b.getAttribute('data-aba')); var y = window.scrollY; viewHome(); window.scrollTo(0, y); }; });
    $app.querySelectorAll('[data-vista]').forEach(function (b) { b.onclick = function () { store.set('homeVista', b.getAttribute('data-vista')); var y = window.scrollY; viewHome(); window.scrollTo(0, y); }; });
    $app.querySelectorAll('[data-faixa]').forEach(function (b) { b.onclick = function () { store.set('faixa', b.getAttribute('data-faixa')); var y = window.scrollY; viewHome(); window.scrollTo(0, y); toast(b.getAttribute('data-faixa') === 'p' ? 'Pediatria: as telas de emergência abrem no modo pediátrico.' : 'Adulto: as telas de emergência abrem no modo adulto.'); }; });
  }
  function homeCategorias(nDrog) {
    var ped = faixaPed();
    return [
      ['#/drogas', '💊', 'Bulário', nDrog + ' medicamentos', '#0f766e'],
      ['#/calculadoras', '🧮', 'Cálculos', CALCS.length + 2 + ' calculadoras', '#2563eb'],
      ['#/protocolos', '📑', 'Protocolos', PR.PROTOCOLOS.length + ' condutas', '#7c3aed'],
      ['#/escalas', '📋', 'Escalas clínicas', D.SCALES.length + ' escalas', '#c2410c'],
      ['#/urgencias', '🚑', 'Urgências', ped ? 'Pediatria primeiro' : 'Por sistema', '#dc2626'],
      ['#/sri', '🫁', 'Intubação', 'Sequência rápida e doses', '#be123c'],
      ['#/diluicoes', '🧴', 'Diluições', 'Drogas e soluções', '#0891b2'],
      ['#/modelos', '📝', 'Modelos', 'Evoluções e encaminhamento', '#db2777'],
      ['#/antimicrobianos', '🦠', 'Antibióticos', 'Espectro e resistência', '#15803d'],
      ['#/gasometria', '🧪', 'Gasometria', 'Interpretação passo a passo', '#9333ea'],
      ['#/ecg', '📈', 'ECG', 'Ritmos e leitura', '#e11d48'],
      ['#/laboratorio', '🔬', 'Exames', 'Valores de referência', '#0369a1'],
      ['#/conversores', '🔄', 'Conversores', 'mg, mEq, gotas, °C…', '#ea580c'],
      ['#/cid', '📖', 'CID-10', 'Busca de códigos', '#475569'],
      ['#/protocolo/intox', '☠️', 'Intoxicações', 'Conduta e antídotos', '#b45309'],
      ['#/minha-escala', '📅', 'Minha escala', 'Calendário de plantões', '#0d9488'],
      ['#/sbar', '🔁', 'Passagem', 'SBAR por local', '#4f46e5'],
      ['#/pops', '📘', 'POPs', 'Procedimentos', '#1d4ed8'],
      ['#/processo-enfermagem', '🧾', 'Processo de Enfermagem', 'Etapas e registro', '#a21caf'],
      ['#/ciencia', '🔬', 'Base científica', 'Fisiologia e fórmulas', '#0e7490'],
      ['#/ferramentas', '⚙️', 'Mais', 'Todas as ferramentas', '#64748b']
    ];
  }

  // ---- página "Para você": conteúdo da área de atuação ----
  function viewPerfil(sub) {
    if (!sub || sub === 'escolher') {
      setHeader('Por profissão', true);
      $app.innerHTML = '<p class="lead">Todo o conteúdo do Plantonista é aberto para qualquer profissional. Estas páginas reúnem, por profissão, o que mais se usa no dia a dia — use as que quiser.</p>' + areasHtml();
      return;
    }
    var pf = PFS.porId(sub);
    if (!pf) return viewNotFound();
    setHeader(pf.nome, true);
    var ES2 = window.Estudo, S2 = window.Simulacao;
    var trilhas = pf.trilhas.map(function (id) { return ES2.TRILHAS.filter(function (t) { return t.id === id; })[0]; }).filter(Boolean);
    var quiz = pf.quiz.map(function (id) { return S2.AREAS.filter(function (a) { return a[0] === id; })[0]; }).filter(Boolean);
    $app.innerHTML = '<section class="pf-hero" style="--c:' + pf.cor + '"><span class="pf-hero-ic">' + pf.icon + '</span><div><small>POR PROFISSÃO</small><h2>' + esc(pf.nome) + '</h2><p>' + esc(pf.desc) + '</p></div></section>' +
      '<div class="pf-troca">' + PFS.PERFIS.map(function (p) { return '<a href="#/perfil/' + p.id + '"' + (p.id === pf.id ? ' class="on" aria-current="page"' : '') + '>' + p.icon + ' ' + esc(p.curto) + '</a>'; }).join('') + '</div>' +
      pf.grupos.map(function (g) { return '<h3 class="sub-h">' + g.ic + ' ' + esc(g.t) + '</h3><div class="list">' + g.itens.map(function (it) { return card(it[0], it[1], it[2], it[3]); }).join('') + '</div>'; }).join('') +
      '<div class="sec"><h3>🕒 Início do plantão — checklist</h3><ul class="checks">' + pf.rotina.map(function (r) { return '<li><label><input type="checkbox"> ' + esc(r) + '</label></li>'; }).join('') + '</ul>' +
        '<p class="note">Roteiro geral de organização. Siga as rotinas e os protocolos da sua instituição.</p></div>' +
      '<h3 class="sub-h">🎓 Para estudar</h3><div class="sim-tab">' +
        trilhas.map(function (t) { return '<a href="#/ciencia/trilha/' + t.id + '" style="--c:' + t.cor + '"><span>' + t.icon + '</span><b>' + esc(t.nome) + '</b><small>Trilha de estudo</small></a>'; }).join('') +
        quiz.map(function (a) { return '<a href="#/sim/quiz/' + a[0] + '" style="--c:' + a[3] + '"><span>' + a[1] + '</span><b>Quiz: ' + esc(a[2]) + '</b><small>' + S2.QUIZ[a[0]].q.length + ' questões</small></a>'; }).join('') + '</div>' +
      '<h3 class="sub-h">🏥 Áreas de atuação</h3><div class="hscroll">' + PFS.ordenarModulos(MOD.MODULOS, pf.id).map(function (m) {
        return '<a class="mod-c" href="#/modulo/' + m.id + '"><span class="mod-ic">' + m.icon + '</span><b>' + esc(m.nome) + '</b><small>' + esc(m.desc) + '</small></a>'; }).join('') + '</div>' +
      '<details class="sec"><summary><b>⚖️ O que diz a legislação da profissão</b></summary><ul class="pcr-list">' + pf.legal.map(function (l) { return '<li><b>' + esc(l[0]) + ':</b> ' + esc(l[1]) + '</li>'; }).join('') + '</ul>' +
        '<p class="note">Resumo informativo. Consulte o texto integral das normas e o seu conselho profissional.</p></details>' +
      '<details class="sec"><summary><b>📚 Fontes</b></summary><ul class="fontes">' + PFS.FONTES.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></details>' +
      revisaoLinha('perfil:' + pf.id) +
      '<div class="ref-btns"><a class="btn sm ghost" href="#/perfil">🧭 Outras profissões</a>' + reportarHtml('Área: ' + pf.nome) + '</div>';
  }

  // ---- Prescrição: montar (Medicina) e validar (Farmácia); receituário para consultório e alta ----
  var PRX = window.Prescricao, RC = window.Receita, rxAtual = null; // rxAtual: função que devolve o item que a tela atual oferece para a prescrição
  function rxCarregar() {
    var r = store.get('prescricao', null);
    if (!r || !Array.isArray(r.itens)) {
      var pac = loadPaciente();
      r = { itens: [], idade: pac.idadeU !== 'meses' && pac.idade ? pac.idade : '', peso: pac.peso || '', creat: pac.creat || '', sexo: pac.sexo || '', clcr: '', alergias: Array.isArray(pac.alergias) ? pac.alergias.slice() : [] };
    }
    if (!Array.isArray(r.alergias)) r.alergias = [];
    if (r.modo !== 'receita' && r.modo !== 'hospitalar') r.modo = (store.get('prescritor', {}) || {}).registro ? 'receita' : 'hospitalar';
    return r;
  }
  function rxSalvar(r) { store.set('prescricao', r); }
  function rxAdicionar(item) { var r = rxCarregar(); if (!r.itens.length) r.modo = 'hospitalar'; r.itens.push(item); rxSalvar(r); return r.itens.length; } // vindo do preparo/infusão: prescrição do internado
  function rxBotao(rot) { return '<button type="button" class="btn sm ghost" id="rx-add">➕ ' + esc(rot || 'Adicionar à prescrição') + '</button>'; }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#rx-add');
    if (!b || !rxAtual) return;
    var it = rxAtual();
    if (!it) { toast('Complete a dose antes de adicionar.', true); return; }
    var n = rxAdicionar(it);
    var a = document.createElement('a'); a.className = 'btn sm'; a.href = '#/prescricao'; a.id = 'rx-ver';
    a.textContent = '✓ Adicionado — abrir a prescrição (' + n + ')';
    b.replaceWith(a);
  });
  function rxClcr(r) {
    var direto = num(String(r.clcr || '')), cg = C.cockcroftGault(num(String(r.idade || '')), num(String(r.peso || '')), num(String(r.creat || '')), r.sexo === 'f');
    if (direto > 0) return { v: direto, metodo: 'informado' };
    if (cg > 0) return { v: cg, metodo: 'Cockcroft-Gault' };
    return { v: null, metodo: '' };
  }
  function rxRenalHtml(r, pre) {
    function campo(k, rot, un) { return '<div class="field"><label for="' + pre + k + '">' + rot + '</label><div class="input-wrap"><input id="' + pre + k + '" data-rk="' + k + '" type="text" inputmode="decimal" value="' + esc(String(r[k] || '').replace('.', ',')) + '"><span class="unit">' + un + '</span></div></div>'; }
    return '<div class="row2">' + campo('idade', 'Idade', 'anos') + campo('peso', 'Peso', 'kg') + '</div><div class="row2">' + campo('creat', 'Creatinina', 'mg/dL') +
      '<div class="field"><span class="lbl">Sexo</span><div class="seg" role="radiogroup" aria-label="Sexo">' + [['m', 'Masc.'], ['f', 'Fem.']].map(function (s) {
        return '<label class="seg-opt"><input type="radio" name="' + pre + 'sexo" data-rk="sexo" value="' + s[0] + '"' + (r.sexo === s[0] ? ' checked' : '') + '><span>' + s[1] + '</span></label>';
      }).join('') + '</div></div></div>' + campo('clcr', 'Ou ClCr já calculado', 'mL/min');
  }
  function rxLerRenal(r, raiz) {
    raiz.querySelectorAll('[data-rk]').forEach(function (i) { if (i.type === 'radio') { if (i.checked) r.sexo = i.value; } else r[i.getAttribute('data-rk')] = i.value.trim(); });
  }
  function rxNome(id) { var a = RC.porId(id); return a ? a.nome : NOMES[id] || id; }
  function rxHV(id) { var d = D.DRUGS.filter(function (x) { return x.id === id; })[0]; return !!d && isHV(d); }
  function rxEhAtb(id) { var d = D.DRUGS.filter(function (x) { return x.id === id; })[0]; return !!d && /antibi/i.test(d.classe); }
  function rxCtrl(it) { return RC.controleDe(it, rxEhAtb); }
  var RX_CTRL_BADGE = { atb: ['info', 'Antimicrobiano · 2 vias'], C1: ['warn', 'Controle especial'], A2: ['warn', 'Controle especial'], A1: ['bad', 'Notificação A'], B1: ['bad', 'Notificação B'] };
  function rxBadgeCtrl(c) { var b = RX_CTRL_BADGE[c]; return b ? ' <span class="badge ' + b[0] + '">' + b[1] + '</span>' : ''; }
  function rxBotaoDroga(d) {
    if (d.apres) return '<button type="button" class="card" data-rx-d="' + esc(d.id) + '"><span class="card-ic">🧾</span><span class="card-t"><b>' + esc(d.nome) + '</b><small>' + esc(d.apres) + ' · ' + esc(d.via) + '</small>' + (d.ctrl ? '<span class="badges">' + rxBadgeCtrl(d.ctrl) + '</span>' : '') + '</span><span class="chev">＋</span></button>';
    var dd = DB.DOSES[d.id];
    return '<button type="button" class="card" data-rx-d="' + esc(d.id) + '"><span class="card-ic">' + (isHV(d) ? '🔴' : '💊') + '</span><span class="card-t"><b>' + esc(d.nome) + '</b><small>' + esc(d.classe) + (dd && dd.adulto && dd.adulto.txt ? ' · ' + esc(dd.adulto.txt) : '') + '</small></span><span class="chev">＋</span></button>';
  }
  // item como a validação enxerga: o de consultório usa o id do banco de doses quando é a mesma substância
  function rxParaValidar(it) { var a = RC.porId(it.id); return a && a.ref ? Object.assign({}, it, { id: a.ref }) : it; }
  function rxGrupo(id) { var a = RC.porId(id); return a ? a.grupo || null : null; }
  function rxPrescritor() { var p = store.get('prescritor', null); return p && typeof p === 'object' ? p : {}; }

  function viewPrescricao() {
    setHeader('Prescrição e receita', true);
    var r = rxCarregar(), editando = -1, pr = rxPrescritor();
    var hosp = D.DRUGS.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
    var amb = RC.LISTA.slice().sort(function (a, b) { return (a.nome + a.apres).localeCompare(b.nome + b.apres, 'pt-BR'); });
    function fonte() { return r.modo === 'receita' ? amb.concat(hosp) : hosp; }
    function medDe(id) { return RC.porId(id) || D.DRUGS.filter(function (x) { return x.id === id; })[0] || null; }
    function campoP(k, rot, ph) { return '<div class="field"><label for="pr-' + k + '">' + rot + '</label><input class="txt" id="pr-' + k + '" data-pr="' + k + '" type="text" value="' + esc(pr[k] || '') + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '></div>'; }
    $app.innerHTML = '<div class="head-row"><p class="lead">' + 'Monte a prescrição do internado ou a receita do consultório e da alta. A checagem de segurança (alergia, duplicidade, interações, função renal, via exclusiva, alta vigilância e antídotos) também serve para a validação farmacêutica.' + '</p>' + favButton('view:prescricao') + '</div>' +
      '<div class="seg rx-modo" role="radiogroup" aria-label="Tipo">' + [['receita', '🧾 Receita (consultório, alta)'], ['hospitalar', '🏥 Prescrição hospitalar']].map(function (m) {
        return '<label class="seg-opt"><input type="radio" name="rx-modo" value="' + m[0] + '"' + (r.modo === m[0] ? ' checked' : '') + '><span>' + m[1] + '</span></label>';
      }).join('') + '</div>' +
      '<div class="alert warn">⚕️ Apoio à prescrição e à conferência, com os dados cadastrados no app. A decisão e a assinatura são do prescritor. Nada sai do aparelho.</div>' +
      '<details class="sec rx-presc" id="rx-presc"' + (r.modo === 'receita' ? '' : ' hidden') + '><summary><b>🥼 Meus dados de prescritor</b> <small id="rx-presc-res"></small></summary>' +
        campoP('nome', 'Nome completo', 'Dra. Ana Souza') +
        '<div class="row2"><div class="field"><label for="pr-conselho">Conselho</label><select id="pr-conselho" data-pr="conselho">' + ['CRM', 'CRO', 'COREN', 'CRMV'].map(function (c) { return '<option' + ((pr.conselho || 'CRM') === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>' +
        campoP('registro', 'Número', '12345') + '</div><div class="row2">' + campoP('uf', 'UF', 'SC') + campoP('rqe', 'RQE (se houver)', '') + '</div>' +
        campoP('especialidade', 'Especialidade', 'Clínica médica') + campoP('endereco', 'Endereço do consultório ou serviço', 'Rua, número — bairro') +
        '<div class="row2">' + campoP('cidade', 'Cidade', 'Joinville') + campoP('telefone', 'Telefone', '(47) 0000-0000') + '</div>' +
        '<p class="note">Fica só neste aparelho e aparece no cabeçalho da receita impressa.</p></details>' +
      '<details class="sec rx-pac"' + (r.itens.length ? '' : ' open') + '><summary><b>👤 Paciente (sem identificação)</b> <small id="rx-pac-res"></small></summary>' +
        rxRenalHtml(r, 'rx-') +
        '<span class="lbl">Alergias</span><div class="am-chips rx-al">' + DB.ALERGIAS.map(function (a) {
          return '<button type="button" class="am-chip' + (r.alergias.indexOf(a.id) >= 0 ? ' on' : '') + '" data-rx-al="' + esc(a.id) + '" aria-pressed="' + (r.alergias.indexOf(a.id) >= 0) + '"><b>' + esc(a.nome) + '</b></button>';
        }).join('') + '</div><p class="note">O nome do paciente só é digitado na hora de imprimir e não fica salvo.</p></details>' +
      '<h2>Itens <small id="rx-n"></small></h2><div id="rx-itens"></div><div id="rx-acoes"></div>' +
      '<div class="ref-btns rx-outros" id="rx-outros"><a class="btn sm ghost" href="#/exames">🧪 Pedido de exames</a><a class="btn sm ghost" href="#/atestado">📄 Atestado e declarações</a><a class="btn sm ghost" href="#/historico-receitas">🗂️ Histórico</a></div>' +
      '<div class="sec rx-novo"><h3>➕ Adicionar medicamento</h3><div id="rx-rec"></div><div class="search"><input id="rx-q" type="search" placeholder="Buscar medicamento (ex.: amoxicilina)…" autocomplete="off" aria-label="Buscar medicamento"></div><div class="list" id="rx-res"></div>' +
        '<form class="form" id="rx-form" onsubmit="return false" hidden></form>' +
        '<div id="rx-cls"></div></div>' +
      '<details class="sec rx-mod"><summary><b>📁 Modelos de prescrição</b> <small id="rx-mod-n"></small></summary><div id="rx-mod"></div></details>' +
      '<h2>' + '🛡️ Validação: o que conferir' + '</h2><div id="rx-val" aria-live="polite"></div>' +
      '<div id="rx-tp"></div>' +
      '<div class="ref-btns"><a class="btn sm ghost" href="#/ajuste-renal">🫘 Ajuste renal</a><a class="btn sm ghost" href="#/alta-vigilancia">🔴 Alta vigilância</a><a class="btn sm ghost" href="#/compatibilidade">🔀 Interações</a><a class="btn sm ghost" href="#/antimicrobianos">🦠 Antimicrobianos</a></div>' +
      '<button type="button" class="btn ghost dangerb" id="rx-limpar">Nova prescrição (apaga os itens)</button>' +
      '<details class="sec"><summary><b>📚 Fontes e regras</b></summary><ul class="fontes"><li>Interações, incompatibilidades, vias exclusivas e antídotos: os mesmos da tela de Interações e compatibilidade do app.</li>' +
        '<li>Ajuste renal: limites de ClCr cadastrados nas doses de referência do app; ClCr por Cockcroft-Gault (Cockcroft & Gault, Nephron 1976).</li>' +
        '<li>Alta vigilância: lista de medicamentos potencialmente perigosos do ISMP Brasil, conforme marcada no bulário do app.</li>' +
        '<li>Tipos de receita: Portaria SVS/MS nº 344/1998 (listas A, B e C; Receita de Controle Especial e Notificação de Receita) e RDC Anvisa nº 471/2021 (antimicrobianos). Confira a atualização vigente das listas.</li>' +
        '<li>Medicamentos de consultório: nome, concentração e forma farmacêutica conforme as apresentações disponíveis no Brasil (Relação Nacional de Medicamentos Essenciais — RENAME). O app não sugere posologia: ela é do prescritor.</li>' +
        '<li>Etapas da triagem: Resolução CFF nº 585/2013 e RDC Anvisa nº 36/2013.</li></ul>' +
        '<p class="note">“Nenhum alerta” não garante segurança: a checagem cobre só o que está cadastrado no app.</p></details>' +
      revisaoLinha('prescricao') + '<div class="ref-btns">' + reportarHtml('Prescrição e receita') + '</div>';

    var $res = document.getElementById('rx-res'), $q = document.getElementById('rx-q'), $form = document.getElementById('rx-form');
    function ctx() { var c = rxClcr(r); return { clcr: c.v, clcrMetodo: c.metodo, alergias: r.alergias }; }
    function bindDrogas(raiz) { raiz.querySelectorAll('[data-rx-d]').forEach(function (b) { b.onclick = function () { abrirForm(b.getAttribute('data-rx-d'), -1); }; }); }
    function renderFonte() {
      var cls = document.getElementById('rx-cls');
      cls.innerHTML = '<p class="note">Ou escolha pela classe:</p>' + PRX.porClasse(fonte()).map(function (g) {
        return '<details class="rx-cl" data-rx-cl="' + g.id + '"><summary><span>' + g.ic + '</span> <b>' + esc(g.nome) + '</b> <small>' + g.itens.length + '</small></summary><div class="list">' + g.itens.map(rxBotaoDroga).join('') + '</div></details>';
      }).join('');
      bindDrogas(cls);
      var rec = store.get('rxRecentes', []).filter(function (x) { return x && x.modo === r.modo; }).slice(0, 8);
      document.getElementById('rx-rec').innerHTML = rec.length ? '<span class="lbl">Usados recentemente</span><div class="pchips rx-recs">' + rec.map(function (x, i) {
        return '<button type="button" class="pchip" data-rx-rec="' + i + '">' + esc(x.nome + (x.apres ? ' ' + x.apres.split(' ')[0] + ' ' + (x.apres.split(' ')[1] || '') : '')) + '</button>';
      }).join('') + '</div>' : '';
      document.querySelectorAll('[data-rx-rec]').forEach(function (b) { b.onclick = function () { var x = rec[+b.getAttribute('data-rx-rec')]; abrirForm(x.id, -1, x.id ? '' : x.nome, x); }; });
      $q.placeholder = r.modo === 'receita' ? 'Buscar medicamento (ex.: amoxicilina)…' : 'Buscar no bulário (ex.: ceftriaxona)…';
      document.getElementById('rx-presc').hidden = r.modo !== 'receita'; document.getElementById('rx-outros').hidden = r.modo !== 'receita';
    }
    function renderModelos() {
      var ms = store.get('rxModelos', []);
      document.getElementById('rx-mod-n').textContent = ms.length ? '(' + ms.length + ')' : '';
      document.getElementById('rx-mod').innerHTML = (ms.length ? '<div class="list">' + ms.map(function (m, i) {
        return '<div class="rx-modl"><span class="card-t"><b>' + esc(m.nome) + '</b><small>' + (m.modo === 'receita' ? '🧾 ' : '🏥 ') + esc(m.itens.map(function (x) { return x.nome; }).join(', ')) + '</small></span>' +
          '<button type="button" class="btn sm" data-rx-mu="' + i + '">Usar</button><button type="button" class="icon-btn" data-rx-mx="' + i + '" aria-label="Excluir modelo ' + esc(m.nome) + '">🗑️</button></div>';
      }).join('') + '</div>' : '<p class="note">Salve prescrições que você repete (ex.: “Amigdalite adulto”, “Pós-operatório”) e use com um toque.</p>') +
        '<button type="button" class="btn sm ghost" id="rx-msalvar"' + (r.itens.length ? '' : ' disabled') + '>💾 Salvar os itens atuais como modelo</button>';
      document.querySelectorAll('[data-rx-mu]').forEach(function (b) { b.onclick = function () {
        var m = ms[+b.getAttribute('data-rx-mu')]; m.itens.forEach(function (x) { r.itens.push(Object.assign({}, x)); });
        if (m.modo && m.modo !== r.modo) { r.modo = m.modo; document.querySelector('input[name=rx-modo][value=' + m.modo + ']').checked = true; renderFonte(); }
        render(); toast('Modelo “' + m.nome + '” aplicado');
      }; });
      document.querySelectorAll('[data-rx-mx]').forEach(function (b) { b.onclick = function () {
        var i = +b.getAttribute('data-rx-mx');
        ask({ titulo: 'Excluir modelo', msg: 'Excluir o modelo “' + ms[i].nome + '”?', ok: 'Excluir' }).then(function (ok) { if (!ok) return; ms.splice(i, 1); store.set('rxModelos', ms); renderModelos(); });
      }; });
      document.getElementById('rx-msalvar').onclick = function () {
        ask({ titulo: 'Salvar modelo', msg: 'Nome do modelo (sem dados do paciente):', input: true, ph: 'ex.: Amigdalite adulto', ok: 'Salvar' }).then(function (nome) {
          nome = (nome || '').trim(); if (!nome) return;
          ms.unshift({ nome: nome, modo: r.modo, itens: r.itens.map(function (x) { return Object.assign({}, x); }) });
          store.set('rxModelos', ms.slice(0, 50)); renderModelos(); toast('Modelo salvo');
        });
      };
    }
    function render() {
      rxSalvar(r);
      var c = ctx(), al = r.alergias.map(function (id) { var a = DB.ALERGIAS.filter(function (x) { return x.id === id; })[0]; return a ? a.nome : id; });
      document.getElementById('rx-pac-res').textContent = (c.clcr ? '· ClCr ≈ ' + Math.round(c.clcr) + ' mL/min' : '· ClCr não informado') + (al.length ? ' · alergia: ' + al.join(', ') : '');
      document.getElementById('rx-presc-res').textContent = pr.nome ? '· ' + pr.nome + (pr.registro ? ' · ' + (pr.conselho || 'CRM') + ' ' + pr.registro + (pr.uf ? '/' + pr.uf : '') : '') : '· preencha para imprimir';
      document.getElementById('rx-n').textContent = r.itens.length ? '(' + r.itens.length + ')' : '';
      var val = r.itens.map(rxParaValidar);
      var alertas = PRX.validar(val, c, DB, { P: P, hv: rxHV, nome: rxNome, grupo: rxGrupo });
      document.getElementById('rx-itens').innerHTML = r.itens.length ? '<ol class="rx-l">' + r.itens.map(function (it, i) {
        var vid = val[i].id, marcas = alertas.filter(function (a) { return a.sev !== 'info' && vid && a.ids.indexOf(vid) >= 0; });
        var pior = marcas.some(function (a) { return a.sev === 'grave'; }) ? 'bad' : marcas.length ? 'warn' : '';
        var sub = it.posologia ? (it.apres ? it.apres + (it.quantidade ? ' — ' + it.quantidade : '') + ' · ' : '') + it.posologia : PRX.linhaItem(it, i).replace(/^\d+\. /, '').replace(it.nome, '').trim();
        return '<li class="rx-i ' + pior + '"><div class="rx-t"><b>' + esc(it.nome) + '</b>' + (vid && rxHV(vid) ? ' <span class="badge bad">Alta vigilância</span>' : '') +
          (r.modo === 'receita' ? rxBadgeCtrl(rxCtrl(it)) : '') +
          (marcas.length ? ' <span class="badge ' + pior + '">' + marcas.length + (marcas.length > 1 ? ' alertas' : ' alerta') + '</span>' : '') +
          '<small>' + esc(sub) + '</small></div>' +
          '<span class="rx-ac"><button type="button" class="icon-btn" data-rx-ed="' + i + '" aria-label="Editar ' + esc(it.nome) + '">✏️</button><button type="button" class="icon-btn" data-rx-rm="' + i + '" aria-label="Remover ' + esc(it.nome) + '">🗑️</button></span></li>';
      }).join('') + '</ol>' : '<div class="empty-box">📝<p>Nenhum item ainda. Busque abaixo, escolha pela classe, use um modelo ou o botão “Adicionar à prescrição” do preparo e da infusão.</p></div>';
      var docs = r.modo === 'receita' && r.itens.length ? RC.separar(r.itens, rxEhAtb) : [];
      document.getElementById('rx-acoes').innerHTML = r.modo === 'receita' && r.itens.length ?
        '<div class="rx-docs-res">' + docs.map(function (d) { var n = d.grupos.reduce(function (a, g) { return a + g.itens.length; }, 0); return '<span class="badge ' + (d.tipo === 'notificacao' ? 'bad' : d.tipo === 'simples' ? '' : 'warn') + '">' + esc(d.nome) + ' · ' + n + '</span>'; }).join('') + '</div>' +
        '<div class="ref-btns"><a class="btn" href="#/receita" id="rx-gerar">🖨️ Gerar receita (imprimir ou PDF)</a><button type="button" class="btn ghost" id="rx-enviar">📤 Enviar texto ao paciente</button></div>' : '';
      var en = document.getElementById('rx-enviar'); if (en) en.onclick = function () { compartilharTexto(RC.texto(r.itens, pr), 'Receita'); };
      var cont = PRX.contar(alertas);
      document.getElementById('rx-val').innerHTML = r.itens.length ?
        '<div class="rx-tri"><span class="badge bad">' + cont.grave + ' grave' + (cont.grave === 1 ? '' : 's') + '</span><span class="badge warn">' + cont.moderada + ' moderado' + (cont.moderada === 1 ? '' : 's') + '</span><span class="badge info">' + cont.info + ' informativo' + (cont.info === 1 ? '' : 's') + '</span></div>' +
        (alertas.length ? alertas.map(function (a) { return '<div class="int-item ' + sevClass(a.sev) + '"><b>' + sevIcon(a.sev) + ' ' + esc(a.tipo) + '</b><p>' + esc(a.txt) + '</p></div>'; }).join('')
          : '<div class="alert ok-box">✅ Nenhum alerta cadastrado para estes itens.</div>') : '';
      if (r.modo === 'receita') porTexto(document.getElementById('rx-tp'), r.itens.length ? RC.texto(r.itens, pr) : '', true);
      else porTexto(document.getElementById('rx-tp'), r.itens.length ? PRX.texto(val.map(function (x, i) { return Object.assign({}, x, { nome: r.itens[i].nome }); }), alertas, formatoTexto(), c, new Date(), al) : '');
      $app.querySelectorAll('[data-rx-rm]').forEach(function (b) { b.onclick = function () { var i = +b.getAttribute('data-rx-rm'), it = r.itens[i]; r.itens.splice(i, 1); if (editando === i) fecharForm(); render(); toast(it.nome + ' removido'); }; });
      $app.querySelectorAll('[data-rx-ed]').forEach(function (b) { b.onclick = function () { abrirForm(null, +b.getAttribute('data-rx-ed')); }; });
      var ms = document.getElementById('rx-msalvar'); if (ms) ms.disabled = !r.itens.length;
    }
    tpRerender = render;
    function buscar() {
      var t = norm($q.value.trim());
      document.getElementById('rx-cls').hidden = !!t;
      if (!t) { $res.innerHTML = ''; return; }
      var ok = fonte().filter(function (d) { return norm(d.nome + ' ' + (d.apres || d.classe)).indexOf(t) >= 0; }).slice(0, 10);
      $res.innerHTML = ok.length ? ok.map(rxBotaoDroga).join('') : '<p class="empty-msg">Nenhum medicamento. Você pode digitar um item livre:</p>';
      $res.innerHTML += '<button type="button" class="btn sm ghost" id="rx-livre">➕ Adicionar “' + esc($q.value.trim()) + '” como item livre</button>';
      bindDrogas($res);
      document.getElementById('rx-livre').onclick = function () { abrirForm('', -1, $q.value.trim()); };
    }
    function fecharForm() { editando = -1; $form.hidden = true; $form.innerHTML = ''; $form.oninput = $form.onchange = null; }
    function inp(k, rot, v, ph, extra) { return '<div class="field"><label for="rx-' + k + '">' + rot + '</label><input class="txt" id="rx-' + k + '" type="text" value="' + esc(v == null ? '' : String(v)) + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + (extra || '') + '></div>'; }
    function sel(k, rot, ops, v) { return '<div class="field"><label for="rx-' + k + '">' + rot + '</label><select id="rx-' + k + '">' + ops.map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></div>'; }
    function abrirForm(id, idx, livre, base) {
      editando = idx;
      var it = idx >= 0 ? r.itens[idx] : base || null;
      if (idx >= 0) id = it.id;
      var med = id ? medDe(id) : null;
      var nomeIt = it ? it.nome : med ? med.nome : livre;
      if (r.modo === 'receita' && (idx < 0 || it.posologia || !it.dose)) return formReceita(id, med, nomeIt, it, idx >= 0);
      $form.oninput = $form.onchange = null;
      var dd = id ? DB.DOSES[id] : null;
      var viaSug = idx >= 0 || base ? it.via : dd && dd.via === 'continua' ? 'EV contínuo' : dd && (dd.via === 'infusao' || dd.via === 'bolus') ? 'EV' : dd && /IM/.test(dd.viaTxt || '') ? 'IM' : '';
      var dilSug = it ? it.diluicao || '' : dd && dd.diluente && dd.volDil ? 'em ' + dd.volDil + ' mL de ' + dd.diluente : '';
      var tempoSug = it ? it.tempo || '' : dd && dd.tempo ? dd.tempo + ' min' : '';
      $form.innerHTML = '<h3>' + (idx >= 0 ? '✏️ Editar' : '➕') + ' ' + esc(nomeIt) + '</h3>' +
        (dd && dd.adulto && dd.adulto.txt ? '<p class="note">Referência do app (adulto): ' + esc(dd.adulto.txt) + (dd.freq ? ' · ' + esc(dd.freq) : '') + (dd.renal ? ' · ajuste se ClCr < ' + dd.renal.clcr + ' mL/min' : '') + '</p>' : '') +
        inp('dose', 'Dose', it ? it.dose : '', 'ex.: 1 g') +
        sel('via', 'Via', [''].concat(PRX.VIAS), viaSug) +
        inp('intervalo', 'Intervalo', it ? it.intervalo : dd && dd.freq ? dd.freq : '', 'ex.: a cada 12 h') +
        '<div class="row2">' + inp('diluicao', 'Diluição', dilSug, 'ex.: em 100 mL de SF 0,9%') + inp('tempo', 'Tempo de infusão', tempoSug, 'ex.: 30 min') + '</div>' +
        inp('obs', 'Observação', it ? it.obs : '', 'ex.: se dor, se febre') +
        '<div class="ref-btns"><button type="button" class="btn" id="rx-ok">' + (idx >= 0 ? 'Salvar alteração' : 'Adicionar') + '</button><button type="button" class="btn ghost" id="rx-cancel">Cancelar</button></div>';
      mostrarForm('rx-dose', function (v) {
        var novo = { id: id || '', nome: nomeIt, dose: v('dose'), via: v('via'), intervalo: v('intervalo'), diluicao: /^EV/.test(v('via')) ? v('diluicao') : '', tempo: /^EV/.test(v('via')) ? v('tempo') : '', obs: v('obs') };
        if (!novo.dose) { toast('Informe a dose.', true); document.getElementById('rx-dose').focus(); return null; }
        return novo;
      });
    }
    function formReceita(id, med, nomeIt, it, editar) {
      var a = id ? RC.porId(id) : null;
      if (!it && id) it = store.get('rxRecentes', []).filter(function (x) { return x && x.id === id && x.modo === 'receita'; })[0] || null;
      var lembrou = !editar && it && it.posologia;
      var forma = it && it.forma || (a ? a.forma : med ? 'ampola' : 'comprimido');
      var via = it && it.via || (a ? a.via : med && DB.DOSES[id] && /IM/.test(DB.DOSES[id].viaTxt || '') ? 'IM' : med ? 'EV' : 'VO');
      var ivs = RC.INTERVALOS.map(function (x) { return x[0]; }), ivAtual = it && it.intervalo || '';
      $form.innerHTML = '<h3>' + (editar ? '✏️ Editar' : '➕') + ' ' + esc(nomeIt) + '</h3>' +
        (lembrou ? '<p class="note">↩️ Preenchido com a última posologia que você usou para este medicamento.</p>' : '') +
        (a && a.ctrl ? '<div class="alert ' + (a.ctrl === 'A1' || a.ctrl === 'B1' ? 'bad' : 'warn') + '">' + esc(RC.LISTA_NOME[a.ctrl] || a.ctrl) + (a.ctrl === 'A1' || a.ctrl === 'B1' ? ': precisa do talonário de Notificação de Receita; o app lista o item, mas não imprime este documento.' : '') + '</div>' : '') +
        inp('apres', 'Apresentação', it && it.apres != null ? it.apres : a ? a.apres : '', 'ex.: 500 mg comprimido') +
        '<div class="row2">' + inp('qtd', 'Quantidade por dose', it && it.qtdDose != null ? String(it.qtdDose).replace('.', ',') : '', 'ex.: 1', ' inputmode="decimal"') + sel('forma', 'Unidade', Object.keys(RC.FORMAS), forma) + '</div>' +
        '<div class="row2">' + sel('via', 'Via', RC.VIAS, via) +
          '<div class="field"><label for="rx-iv">Intervalo</label><select id="rx-iv">' + ['', ].concat(ivs).concat(['outro…']).map(function (o) { return '<option' + (o === ivAtual || (o === 'outro…' && ivAtual && ivs.indexOf(ivAtual) < 0) ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></div></div>' +
        '<div id="rx-ivo-w"' + (ivAtual && ivs.indexOf(ivAtual) < 0 ? '' : ' hidden') + '>' + inp('ivo', 'Intervalo (texto livre)', ivs.indexOf(ivAtual) < 0 ? ivAtual : '', 'ex.: antes do café da manhã') + '</div>' +
        '<div class="row2">' + inp('dur', 'Duração (dias)', it && it.duracao || '', 'ex.: 7', ' inputmode="numeric"') +
          '<div class="field"><span class="lbl">&nbsp;</span><label class="rx-cont"><input type="checkbox" id="rx-cont"' + (it && it.continuo ? ' checked' : '') + '> Uso contínuo</label></div></div>' +
        inp('qt', 'Quantidade total a dispensar', it && it.quantidade || '', 'calculada quando possível — ex.: 1 frasco') +
        inp('instr', 'Orientações ao paciente', it && it.instrucoes || '', 'ex.: após as refeições') +
        '<div class="rx-prev" id="rx-prev" aria-live="polite"></div>' +
        '<div class="ref-btns"><button type="button" class="btn" id="rx-ok">' + (editar ? 'Salvar alteração' : 'Adicionar à receita') + '</button><button type="button" class="btn ghost" id="rx-cancel">Cancelar</button></div>';
      var qtManual = !!(it && it.quantidade && editar);
      function ler() {
        function v(k) { return document.getElementById('rx-' + k).value.trim(); }
        var iv = v('iv') === 'outro…' ? v('ivo') : v('iv');
        var o = { modo: 'receita', id: id || '', nome: nomeIt, apres: v('apres'), forma: v('forma'), qtdDose: v('qtd'), via: v('via'), intervalo: iv, duracao: document.getElementById('rx-cont').checked ? '' : v('dur'), continuo: document.getElementById('rx-cont').checked, instrucoes: v('instr') };
        if (a && a.ctrl) o.ctrl = a.ctrl;
        var q = RC.quantidade(o);
        if (!qtManual) { document.getElementById('rx-qt').value = q ? q.txt : ''; }
        o.quantidade = v('qt');
        o.posologia = RC.posologia(o);
        return o;
      }
      function prev() { var o = ler(); document.getElementById('rx-prev').innerHTML = '<small>Como vai sair na receita</small><b>' + esc(RC.linhaReceita(o)) + '</b><span>' + esc(o.posologia) + '</span>'; }
      $form.oninput = function (e) { if (e.target.id === 'rx-qt') qtManual = !!e.target.value; prev(); };
      $form.onchange = function (e) { if (e.target.id === 'rx-iv') document.getElementById('rx-ivo-w').hidden = e.target.value !== 'outro…'; if (e.target.id === 'rx-cont') document.getElementById('rx-dur').disabled = e.target.checked; prev(); };
      document.getElementById('rx-dur').disabled = !!(it && it.continuo);
      mostrarForm('rx-qtd', function () {
        var o = ler();
        if (!o.qtdDose && o.forma !== 'aplicação') { toast('Informe a quantidade por dose.', true); document.getElementById('rx-qtd').focus(); return null; }
        if (!o.intervalo) { toast('Escolha o intervalo.', true); document.getElementById('rx-iv').focus(); return null; }
        var rec = store.get('rxRecentes', []).filter(function (x) { return x && !(x.id === o.id && x.nome === o.nome && x.modo === 'receita'); });
        rec.unshift(o); store.set('rxRecentes', rec.slice(0, 20));
        return o;
      });
      prev();
    }
    function mostrarForm(foco, montar) {
      $form.hidden = false;
      document.getElementById(foco).focus();
      document.getElementById('rx-cancel').onclick = fecharForm;
      document.getElementById('rx-ok').onclick = function () {
        function v(k) { return document.getElementById('rx-' + k).value.trim(); }
        var novo = montar(v); if (!novo) return;
        var era = editando;
        if (era >= 0) r.itens[era] = novo; else r.itens.push(novo);
        fecharForm(); $q.value = ''; buscar(); render(); renderFonte();
        toast(era >= 0 ? 'Item alterado' : novo.nome + ' adicionado');
      };
      $form.scrollIntoView({ block: 'nearest' });
    }
    $q.oninput = buscar; addVoz($q);
    $app.querySelectorAll('input[name=rx-modo]').forEach(function (i) { i.onchange = function () { r.modo = i.value; fecharForm(); renderFonte(); buscar(); render(); }; });
    var $presc = document.getElementById('rx-presc');
    $presc.addEventListener('input', function () { $presc.querySelectorAll('[data-pr]').forEach(function (i) { pr[i.getAttribute('data-pr')] = i.value.trim(); }); store.set('prescritor', pr); render(); });
    $presc.addEventListener('change', function () { $presc.querySelectorAll('[data-pr]').forEach(function (i) { pr[i.getAttribute('data-pr')] = i.value.trim(); }); store.set('prescritor', pr); render(); });
    var $pac = $app.querySelector('.rx-pac');
    $pac.addEventListener('input', function () { rxLerRenal(r, $pac); render(); });
    $pac.addEventListener('change', function () { rxLerRenal(r, $pac); render(); });
    $app.querySelectorAll('[data-rx-al]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-rx-al'), k = r.alergias.indexOf(id);
        if (k >= 0) r.alergias.splice(k, 1); else r.alergias.push(id);
        b.classList.toggle('on', k < 0); b.setAttribute('aria-pressed', String(k < 0)); render();
      };
    });
    document.getElementById('rx-limpar').onclick = function () {
      ask({ titulo: 'Nova prescrição', msg: 'Apagar os itens da prescrição atual neste aparelho? Os dados do paciente, os modelos e seus dados de prescritor continuam.', ok: 'Apagar' }).then(function (ok) { if (!ok) return; r.itens = []; fecharForm(); render(); toast('Prescrição apagada'); });
    };
    renderFonte(); renderModelos(); render();
  }

  // ---- Documentos do prescritor: cabeçalho, assinatura e histórico opcional ----
  var DOCS = window.Documentos, rxPacTransito = '', rxAtTransito = null; // vindos do histórico ("repetir"); só em memória
  var ROTAS_DOC = ['prescricao', 'receita', 'exames', 'atestado'];
  function rxCab(pr) {
    return '<header class="rc-cab"><b>' + esc(pr.nome || '________________________') + '</b><span>' + esc([pr.especialidade, (pr.conselho || 'CRM') + ' ' + (pr.registro || '______') + (pr.uf ? '/' + pr.uf : ''), pr.rqe ? 'RQE ' + pr.rqe : ''].filter(Boolean).join(' · ')) + '</span>' +
      (pr.endereco || pr.telefone ? '<span>' + esc([pr.endereco, pr.cidade, pr.telefone].filter(Boolean).join(' · ')) + '</span>' : '') + '</header>';
  }
  function rxDataExtenso(iso) { var dt = iso ? new Date(iso + 'T12:00:00') : new Date(); return dt.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }); }
  function rxAssinatura(pr, iso) {
    return '<p>' + esc((pr.cidade ? pr.cidade + ', ' : '') + rxDataExtenso(iso)) + '</p><div class="rc-ass"><span></span>' + esc(pr.nome || 'Assinatura e carimbo') +
      (pr.registro ? '<small>' + esc((pr.conselho || 'CRM') + ' ' + pr.registro + (pr.uf ? '/' + pr.uf : '')) + '</small>' : '') + '</div>';
  }
  function rxAvisoPrescritor(pr) { return !pr.nome || !pr.registro ? '<div class="alert warn">🥼 Preencha seus dados de prescritor (nome e registro no conselho) na tela de prescrição, modo Receita, para o cabeçalho sair completo. <a href="#/prescricao">Preencher</a></div>' : ''; }
  function rxHistLigado() { return !!store.get('histConsent', false) && !!store.get('histOn', false); }
  function rxHistHtml() { return '<label class="rx-cont rc-hist"><input type="checkbox" id="rc-hist"' + (rxHistLigado() ? ' checked' : '') + '> Guardar no histórico deste aparelho, com o nome do paciente</label>'; }
  function rxHistConsentir() {
    return ask({ titulo: 'Histórico de pacientes', ok: 'Concordo e ativar',
      msg: 'Nome do paciente e documentos emitidos ficam guardados só neste aparelho (não vão para nenhum servidor). São dados de saúde, sensíveis pela LGPD (Lei nº 13.709/2018, art. 11): proteja o aparelho com senha, não compartilhe o acesso e apague o que não precisar mais. Você pode apagar tudo a qualquer momento em Histórico.' })
      .then(function (ok) { if (ok) { store.set('histConsent', true); store.set('histOn', true); } return !!ok; });
  }
  function rxHistBind() {
    var c = document.getElementById('rc-hist'); if (!c) return;
    c.onchange = function () {
      if (!c.checked) { store.set('histOn', false); return; }
      if (store.get('histConsent', false)) { store.set('histOn', true); return; }
      c.checked = false; rxHistConsentir().then(function (ok) { c.checked = ok; });
    };
  }
  /** Guarda no histórico se ligado; evita duplicar quando imprime o mesmo documento de novo. */
  function rxHistSalvar(tipo, paciente, resumo, dados) {
    if (!rxHistLigado()) return false;
    paciente = String(paciente || '').trim();
    if (!paciente) { toast('Digite o nome do paciente para guardar no histórico.', true); return false; }
    var h = store.get('historico', []), reg = { id: Date.now().toString(36), quando: new Date().toISOString(), paciente: paciente, tipo: tipo, resumo: resumo, dados: dados };
    if (h[0] && h[0].tipo === tipo && DOCS.chave(h[0].paciente) === DOCS.chave(paciente) && JSON.stringify(h[0].dados) === JSON.stringify(dados)) h = h.slice(1);
    store.set('historico', DOCS.registrar(h, reg, 300));
    return true;
  }
  function rxImprimir(tipo, paciente, resumo, dados) { if (rxHistSalvar(tipo, paciente, resumo, dados)) toast('Guardado no histórico do aparelho'); setTimeout(function () { window.print(); }, 50); }

  // ---- Solicitação de exames ----
  function viewExames() {
    setHeader('Solicitação de exames', true);
    var pr = rxPrescritor(), st = store.get('exames', null) || {}, nome = rxPacTransito; rxPacTransito = '';
    st = { sel: Array.isArray(st.sel) ? st.sel : [], extra: st.extra || '', indicacao: st.indicacao || '', cid: st.cid || '', cidAutorizado: !!st.cidAutorizado };
    document.body.classList.add('rc-imprimir');
    var dataIso = new Date().toISOString().slice(0, 10);
    $app.innerHTML = '<div class="rc-ctrl no-print">' + rxAvisoPrescritor(pr) +
        '<div class="field"><label for="rc-nome">Nome do paciente</label><input class="txt" id="rc-nome" type="text" autocomplete="off" value="' + esc(nome) + '" placeholder="Só é guardado se o histórico estiver ligado"></div>' +
        '<div id="ex-mods"></div>' +
        '<h3 class="sub-h">🧪 Exames <small id="ex-n"></small></h3><div class="search"><input id="ex-q" type="search" placeholder="Filtrar exames…" aria-label="Filtrar exames"></div>' +
        DOCS.EXAMES.map(function (g) {
          return '<details class="rx-cl ex-g" data-ex-g="' + g.id + '"><summary><span>' + g.ic + '</span> <b>' + esc(g.nome) + '</b> <small data-ex-c="' + g.id + '"></small></summary><div class="list">' +
            g.itens.map(function (x) { return '<label class="pick" data-name="' + esc(norm(x)) + '"><input type="checkbox" value="' + esc(x) + '"' + (st.sel.indexOf(x) >= 0 ? ' checked' : '') + '><span class="card-t"><b>' + esc(x) + '</b></span></label>'; }).join('') + '</div></details>';
        }).join('') +
        '<div class="field"><label for="ex-extra">Outros exames (um por linha)</label><textarea id="ex-extra" rows="3" placeholder="ex.: Radiografia de joelho direito (AP e perfil)">' + esc(st.extra) + '</textarea></div>' +
        '<div class="field"><label for="ex-ind">Indicação clínica</label><input class="txt" id="ex-ind" type="text" value="' + esc(st.indicacao) + '" placeholder="ex.: investigação de anemia"></div>' +
        '<div class="row2"><div class="field"><label for="ex-cid">CID-10 (opcional)</label><input class="txt" id="ex-cid" type="text" value="' + esc(st.cid) + '" placeholder="ex.: D64.9"></div>' +
          '<div class="field"><span class="lbl">&nbsp;</span><label class="rx-cont"><input type="checkbox" id="ex-cida"' + (st.cidAutorizado ? ' checked' : '') + '> Paciente autorizou o CID</label></div></div>' +
        '<div class="field"><label for="rc-data">Data</label><input id="rc-data" type="date" value="' + dataIso + '"></div>' + rxHistHtml() +
        '<div class="ref-btns"><button type="button" class="btn" id="rc-print">🖨️ Imprimir ou salvar PDF</button><button type="button" class="btn ghost" id="ex-enviar">📤 Enviar texto</button>' +
          '<button type="button" class="btn ghost" id="ex-msalvar">💾 Salvar como modelo</button><button type="button" class="btn ghost" id="ex-limpar">Limpar</button></div>' +
        '<p class="note">Lista só com nomes de exames: a indicação é do solicitante. Para convênios, alguns exigem a guia própria (padrão TISS).</p>' +
      '</div><div class="rc-docs" id="rc-docs"></div>';
    var $nome = document.getElementById('rc-nome');
    function ler() {
      st.sel = [].map.call($app.querySelectorAll('.ex-g input:checked'), function (i) { return i.value; });
      st.extra = document.getElementById('ex-extra').value; st.indicacao = document.getElementById('ex-ind').value.trim();
      st.cid = document.getElementById('ex-cid').value.trim(); st.cidAutorizado = document.getElementById('ex-cida').checked;
      store.set('exames', st);
    }
    function render() {
      ler();
      var lista = DOCS.listaExames(st), data = document.getElementById('rc-data').value;
      document.getElementById('ex-n').textContent = lista.length ? '(' + lista.length + ')' : '';
      DOCS.EXAMES.forEach(function (g) { var n = g.itens.filter(function (x) { return st.sel.indexOf(x) >= 0; }).length; document.querySelector('[data-ex-c="' + g.id + '"]').textContent = n ? n + ' marcado' + (n > 1 ? 's' : '') : g.itens.length; });
      document.getElementById('rc-docs').innerHTML = lista.length ? '<section class="rc-folha">' + rxCab(pr) + '<h2 class="rc-tit">Solicitação de exames</h2>' +
        '<div class="rc-pac"><span>Paciente: <b>' + esc($nome.value.trim() || '__________________________________') + '</b></span></div>' +
        '<p class="rc-sol">Solicito:</p><ol class="rc-itens">' + lista.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' +
        (st.indicacao ? '<p class="rc-ind"><b>Indicação clínica:</b> ' + esc(st.indicacao) + '</p>' : '') +
        (st.cid && st.cidAutorizado ? '<p class="rc-ind"><b>CID-10:</b> ' + esc(st.cid) + '</p>' : '') +
        '<footer class="rc-pe">' + rxAssinatura(pr, data) + '</footer></section>' : '<div class="empty-box no-print">🧪<p>Marque os exames ou digite em “Outros exames”.</p></div>';
      if (st.cid && !st.cidAutorizado) document.getElementById('rc-docs').insertAdjacentHTML('afterbegin', '<div class="alert warn no-print">O CID só sai no documento com a autorização do paciente.</div>');
    }
    function renderMods() {
      var ms = store.get('exModelos', []);
      document.getElementById('ex-mods').innerHTML = ms.length ? '<span class="lbl">Seus modelos <small>(toque e segure para excluir)</small></span><div class="pchips rx-recs">' + ms.map(function (m, i) { return '<button type="button" class="pchip" data-ex-m="' + i + '">' + esc(m.nome) + '</button>'; }).join('') + '</div>' : '';
      document.querySelectorAll('[data-ex-m]').forEach(function (b) { b.onclick = function () {
        var m = ms[+b.getAttribute('data-ex-m')];
        $app.querySelectorAll('.ex-g input').forEach(function (i) { if (m.sel.indexOf(i.value) >= 0) i.checked = true; });
        var ex = document.getElementById('ex-extra'); if (m.extra) ex.value = (ex.value.trim() ? ex.value.trim() + '\n' : '') + m.extra;
        render(); toast('Modelo “' + m.nome + '” aplicado');
      }; b.oncontextmenu = function (e) { e.preventDefault(); var i = +b.getAttribute('data-ex-m'); ask({ titulo: 'Excluir modelo', msg: 'Excluir “' + ms[i].nome + '”?', ok: 'Excluir' }).then(function (ok) { if (ok) { ms.splice(i, 1); store.set('exModelos', ms); renderMods(); } }); }; });
    }
    $app.querySelector('.rc-ctrl').addEventListener('input', render);
    $app.querySelector('.rc-ctrl').addEventListener('change', render);
    document.getElementById('ex-q').oninput = function (e) {
      var t = norm(e.target.value.trim());
      $app.querySelectorAll('.ex-g').forEach(function (g) {
        var vis = 0; g.querySelectorAll('.pick').forEach(function (p) { var ok = !t || p.getAttribute('data-name').indexOf(t) >= 0; p.hidden = !ok; if (ok) vis++; });
        g.hidden = !vis; if (t && vis) g.open = true;
      });
    };
    document.getElementById('ex-msalvar').onclick = function () {
      ler(); if (!DOCS.listaExames(st).length) { toast('Marque os exames antes.', true); return; }
      ask({ titulo: 'Salvar modelo', msg: 'Nome do modelo (sem dados do paciente):', input: true, ph: 'ex.: Rotina de hipertensão', ok: 'Salvar' }).then(function (n) {
        n = (n || '').trim(); if (!n) return;
        var ms = store.get('exModelos', []); ms.unshift({ nome: n, sel: st.sel.slice(), extra: st.extra }); store.set('exModelos', ms.slice(0, 30)); renderMods(); toast('Modelo salvo');
      });
    };
    document.getElementById('ex-limpar').onclick = function () { $app.querySelectorAll('.ex-g input').forEach(function (i) { i.checked = false; }); ['ex-extra', 'ex-ind', 'ex-cid'].forEach(function (k) { document.getElementById(k).value = ''; }); document.getElementById('ex-cida').checked = false; render(); };
    document.getElementById('ex-enviar').onclick = function () { ler(); if (!DOCS.listaExames(st).length) return; compartilharTexto(DOCS.textoExames(Object.assign({ paciente: $nome.value.trim() }, st), pr), 'Exames'); };
    document.getElementById('rc-print').onclick = function () {
      ler(); var lista = DOCS.listaExames(st); if (!lista.length) { toast('Marque os exames antes.', true); return; }
      rxImprimir('exames', $nome.value, lista.length + ' exame' + (lista.length > 1 ? 's' : '') + ': ' + lista.slice(0, 3).join(', ') + (lista.length > 3 ? '…' : ''), JSON.parse(JSON.stringify(st)));
    };
    rxHistBind(); renderMods(); render();
  }

  // ---- Atestado e declarações ----
  function viewAtestado() {
    setHeader('Atestado e declarações', true);
    var pr = rxPrescritor(), hoje = new Date().toISOString().slice(0, 10), base = rxAtTransito || {}, nome = rxPacTransito || base.paciente || '';
    rxAtTransito = null; rxPacTransito = '';
    var a = { tipo: base.tipo || store.get('atTipo', 'afastamento'), dias: base.dias || '', inicio: hoje, data: hoje, de: '', ate: '', cid: '', cidAutorizado: false, acompanhado: '' };
    document.body.classList.add('rc-imprimir');
    $app.innerHTML = '<div class="rc-ctrl no-print">' + rxAvisoPrescritor(pr) +
        '<div class="seg" role="radiogroup" aria-label="Tipo">' + DOCS.TIPOS_ATESTADO.map(function (t) { return '<label class="seg-opt"><input type="radio" name="at-tipo" value="' + t.id + '"' + (a.tipo === t.id ? ' checked' : '') + '><span>' + esc(t.nome) + '</span></label>'; }).join('') + '</div>' +
        '<div class="field"><label for="rc-nome">Nome do paciente</label><input class="txt" id="rc-nome" type="text" autocomplete="off" value="' + esc(nome) + '" placeholder="Só é guardado se o histórico estiver ligado"></div>' +
        '<div id="at-af"><div class="row2"><div class="field"><label for="at-dias">Dias de afastamento</label><input class="txt" id="at-dias" type="text" inputmode="numeric" value="' + esc(String(a.dias)) + '" placeholder="ex.: 3"></div>' +
          '<div class="field"><label for="at-ini">A partir de</label><input id="at-ini" type="date" value="' + hoje + '"></div></div>' +
          '<div class="row2"><div class="field"><label for="at-cid">CID-10 (opcional)</label><input class="txt" id="at-cid" type="text" placeholder="ex.: J06.9"></div>' +
          '<div class="field"><span class="lbl">&nbsp;</span><label class="rx-cont"><input type="checkbox" id="at-cida"> Paciente autorizou o CID</label></div></div></div>' +
        '<div id="at-dc"><div class="field"><label for="at-data">Data do atendimento</label><input id="at-data" type="date" value="' + hoje + '"></div>' +
          '<div class="row2"><div class="field"><label for="at-de">Das</label><input id="at-de" type="time"></div><div class="field"><label for="at-ate">Às</label><input id="at-ate" type="time"></div></div>' +
          '<div class="field" id="at-acw"><label for="at-ac">Acompanhou (opcional)</label><input class="txt" id="at-ac" type="text" placeholder="ex.: seu filho"></div></div>' +
        '<div class="field"><label for="rc-data">Data de emissão</label><input id="rc-data" type="date" value="' + hoje + '"></div>' + rxHistHtml() +
        '<div class="ref-btns"><button type="button" class="btn" id="rc-print">🖨️ Imprimir ou salvar PDF</button></div>' +
        '<p class="note">O CID só entra com a autorização do paciente (Código de Ética Médica, art. 73; Res. CFM nº 1.658/2002). Confira também as regras vigentes do CFM para atestados emitidos em meio eletrônico (Res. CFM nº 2.382/2024).</p>' +
      '</div><div class="rc-docs" id="rc-docs"></div>';
    var $nome = document.getElementById('rc-nome');
    function v(id) { return document.getElementById(id).value.trim(); }
    function ler() {
      a.tipo = ($app.querySelector('input[name=at-tipo]:checked') || {}).value || 'afastamento'; store.set('atTipo', a.tipo);
      a.paciente = $nome.value.trim(); a.dias = v('at-dias'); a.inicio = v('at-ini'); a.cid = v('at-cid'); a.cidAutorizado = document.getElementById('at-cida').checked;
      a.data = v('at-data'); a.de = v('at-de'); a.ate = v('at-ate'); a.acompanhado = v('at-ac');
    }
    function render() {
      ler();
      document.getElementById('at-af').hidden = a.tipo !== 'afastamento';
      document.getElementById('at-dc').hidden = a.tipo === 'afastamento';
      document.getElementById('at-acw').hidden = a.tipo !== 'acompanhante';
      document.getElementById('rc-docs').innerHTML = (a.cid && !a.cidAutorizado && a.tipo === 'afastamento' ? '<div class="alert warn no-print">O CID só sai no documento com a autorização do paciente.</div>' : '') +
        '<section class="rc-folha">' + rxCab(pr) + '<h2 class="rc-tit">' + esc(DOCS.tipoAtestado(a.tipo).titulo) + '</h2><p class="rc-at">' + esc(DOCS.atestado(a)) + '</p>' +
        '<footer class="rc-pe">' + rxAssinatura(pr, v('rc-data')) + '</footer></section>';
    }
    $app.querySelector('.rc-ctrl').addEventListener('input', render);
    $app.querySelector('.rc-ctrl').addEventListener('change', render);
    document.getElementById('rc-print').onclick = function () {
      ler();
      if (a.tipo === 'afastamento' && !(parseInt(a.dias, 10) > 0)) { toast('Informe os dias de afastamento.', true); document.getElementById('at-dias').focus(); return; }
      rxImprimir('atestado', a.paciente, DOCS.tipoAtestado(a.tipo).nome + (a.tipo === 'afastamento' ? ' — ' + a.dias + ' dia(s)' : ''), { tipo: a.tipo, dias: a.dias });
    };
    rxHistBind(); render();
  }

  // ---- Histórico por paciente (opcional, só no aparelho) ----
  function viewHistoricoRx() {
    setHeader('Histórico de documentos', true);
    if (!store.get('histConsent', false)) {
      $app.innerHTML = '<div class="empty-box">🗂️<p>O histórico está desligado. Sem ele, o app não guarda nome de paciente.</p><p class="note">Ao ligar, as receitas, pedidos de exames e atestados que você imprimir ficam guardados neste aparelho, por paciente, para repetir com um toque. Nada vai para servidor.</p>' +
        '<button type="button" class="btn" id="hi-on">Ligar o histórico</button></div>';
      document.getElementById('hi-on').onclick = function () { rxHistConsentir().then(function (ok) { if (ok) viewHistoricoRx(); }); };
      return;
    }
    var IC = { receita: '🧾', exames: '🧪', atestado: '📄' }, NM = { receita: 'Receita', exames: 'Exames', atestado: 'Atestado' };
    $app.innerHTML = '<div class="alert info">🔒 Guardado só neste aparelho. Dados de saúde são sensíveis (LGPD): apague o que não precisar mais.</div>' +
      '<label class="rx-cont"><input type="checkbox" id="hi-liga"' + (store.get('histOn', false) ? ' checked' : '') + '> Guardar os próximos documentos impressos</label>' +
      '<div class="search"><input id="hi-q" type="search" placeholder="Buscar paciente…" aria-label="Buscar paciente" autocomplete="off"></div><div id="hi-l"></div>' +
      '<button type="button" class="btn ghost dangerb" id="hi-apagar">Apagar todo o histórico e desligar</button>';
    var q = document.getElementById('hi-q');
    function render() {
      var h = store.get('historico', []), gs = DOCS.porPaciente(h, q.value);
      document.getElementById('hi-l').innerHTML = gs.length ? gs.map(function (g) {
        return '<section class="sec hi-p"><h3>👤 ' + esc(g.paciente) + ' <small>' + g.regs.length + ' documento' + (g.regs.length > 1 ? 's' : '') + '</small></h3>' + g.regs.map(function (r) {
          return '<div class="hi-r"><span class="card-t"><b>' + IC[r.tipo] + ' ' + NM[r.tipo] + ' · ' + esc(new Date(r.quando).toLocaleDateString('pt-BR')) + '</b><small>' + esc(r.resumo || '') + '</small></span>' +
            '<button type="button" class="btn sm" data-hi-rep="' + esc(r.id) + '">' + (r.tipo === 'receita' ? 'Repetir' : 'Reabrir') + '</button><button type="button" class="icon-btn" data-hi-del="' + esc(r.id) + '" aria-label="Apagar">🗑️</button></div>';
        }).join('') + '</section>';
      }).join('') : '<p class="empty-msg">' + (h.length ? 'Nenhum paciente com esse nome.' : 'Nenhum documento guardado ainda. Ligue “Guardar no histórico” na hora de imprimir.') + '</p>';
      $app.querySelectorAll('[data-hi-del]').forEach(function (b) { b.onclick = function () {
        var id = b.getAttribute('data-hi-del');
        ask({ titulo: 'Apagar', msg: 'Apagar este documento do histórico?', ok: 'Apagar' }).then(function (ok) { if (!ok) return; store.set('historico', store.get('historico', []).filter(function (r) { return r.id !== id; })); render(); });
      }; });
      $app.querySelectorAll('[data-hi-rep]').forEach(function (b) { b.onclick = function () {
        var r = store.get('historico', []).filter(function (x) { return x.id === b.getAttribute('data-hi-rep'); })[0]; if (!r) return;
        if (r.tipo === 'exames') { store.set('exames', r.dados); rxPacTransito = r.paciente; location.hash = '#/exames'; return; }
        if (r.tipo === 'atestado') { rxAtTransito = Object.assign({ paciente: r.paciente }, r.dados); rxPacTransito = r.paciente; location.hash = '#/atestado'; return; }
        var rx = rxCarregar();
        function aplicar() { rx.itens = r.dados.map(function (x) { return Object.assign({}, x); }); rx.modo = 'receita'; rxSalvar(rx); rxPacTransito = r.paciente; location.hash = '#/prescricao'; toast('Receita de ' + r.paciente + ' carregada: revise e gere de novo'); }
        if (!rx.itens.length) aplicar();
        else ask({ titulo: 'Repetir receita', msg: 'Substituir os ' + rx.itens.length + ' itens da prescrição atual por esta receita?', ok: 'Substituir' }).then(function (ok) { if (ok) aplicar(); });
      }; });
    }
    q.oninput = render;
    document.getElementById('hi-liga').onchange = function (e) { store.set('histOn', e.target.checked); };
    document.getElementById('hi-apagar').onclick = function () {
      ask({ titulo: 'Apagar histórico', msg: 'Apagar todos os documentos e nomes de pacientes guardados neste aparelho e desligar o histórico?', ok: 'Apagar tudo', perigo: true }).then(function (ok) {
        if (!ok) return; store.del('historico'); store.set('histOn', false); store.set('histConsent', false); toast('Histórico apagado'); viewHistoricoRx();
      });
    };
    render();
  }

  // ---- Receita para imprimir (PDF) ----
  function viewReceita() {
    setHeader('Receita para imprimir', true);
    var r = rxCarregar(), pr = rxPrescritor();
    if (!r.itens.length) { $app.innerHTML = '<div class="empty-box">🧾<p>Nenhum item na prescrição.</p><a class="btn" href="#/prescricao">Montar a receita</a></div>'; return; }
    document.body.classList.add('rc-imprimir');
    var docs = RC.separar(r.itens, rxEhAtb), hoje = new Date(), pac = { nome: '', end: '' }, dataIso = hoje.toISOString().slice(0, 10);
    $app.innerHTML = '<div class="rc-ctrl no-print">' +
        (!pr.nome || !pr.registro ? '<div class="alert warn">🥼 Preencha seus dados de prescritor (nome e registro no conselho) na tela de prescrição para o cabeçalho sair completo. <a href="#/prescricao">Preencher</a></div>' : '') +
        '<div class="field"><label for="rc-nome">Nome do paciente</label><input class="txt" id="rc-nome" type="text" autocomplete="off" value="' + esc(rxPacTransito) + '" placeholder="Só é guardado se o histórico estiver ligado"></div>' +
        (docs.some(function (d) { return d.tipo === 'especial'; }) ? '<div class="field"><label for="rc-end">Endereço do paciente (obrigatório no controle especial)</label><input class="txt" id="rc-end" type="text" autocomplete="off" placeholder="Não fica salvo no aparelho"></div>' : '') +
        '<div class="field"><label for="rc-data">Data</label><input id="rc-data" type="date" value="' + dataIso + '"></div>' + rxHistHtml() +
        '<div class="ref-btns"><button type="button" class="btn" id="rc-print">🖨️ Imprimir ou salvar PDF</button><a class="btn ghost" href="#/prescricao">‹ Voltar e editar</a></div>' +
        '<p class="note">No celular, escolha “Salvar como PDF” na impressão para enviar o arquivo. A receita só vale com a sua assinatura (manuscrita, ou digital com certificado ICP-Brasil quando o arquivo for assinado em um assinador).</p>' +
      '</div><div class="rc-docs" id="rc-docs"></div>';
    function cab() { return rxCab(pr); }
    function itemHtml(x, n) {
      var it = x.it, pos = RC.descricao(it), q = RC.linhaReceita(it).split(' — ');
      return '<li value="' + n + '"><div class="rc-l"><b>' + esc(q[0]) + '</b><span class="rc-pt"></span><span>' + esc(q[1] || '') + '</span></div><p>' + esc(pos) + '</p></li>';
    }
    function folha(d, via) {
      var n = 0;
      return '<section class="rc-folha">' + cab() +
        '<h2 class="rc-tit">' + esc(d.tipo === 'especial' ? 'Receituário de Controle Especial' : 'Receituário') + '</h2>' +
        (d.vias > 1 ? '<p class="rc-via">' + (via === 1 ? '1ª via — retida na farmácia' : '2ª via — paciente') + '</p>' : '') +
        '<div class="rc-pac"><span>Paciente: <b>' + esc(pac.nome || '__________________________________') + '</b></span>' + (d.tipo === 'especial' ? '<span>Endereço: ' + esc(pac.end || '__________________________________') + '</span>' : '') + '</div>' +
        d.grupos.map(function (g) { return '<h3 class="rc-uso">' + esc(g.uso) + '</h3><ol class="rc-itens">' + g.itens.map(function (x) { n++; return itemHtml(x, n); }).join('') + '</ol>'; }).join('') +
        '<footer class="rc-pe">' + rxAssinatura(pr, document.getElementById('rc-data').value) +
          (d.tipo === 'especial' ? '<div class="rc-ident"><div><b>Identificação do comprador</b><p>Nome: ______________________</p><p>RG: __________ Órgão emissor: ______</p><p>Endereço: ______________________</p><p>Cidade: ____________ UF: ___ Telefone: __________</p></div>' +
            '<div><b>Identificação do fornecedor</b><p>Data: ___/___/______</p><p>Assinatura do farmacêutico: ______________</p></div></div>' : '') +
          (d.obs ? '<p class="rc-obs">' + esc(d.obs) + '</p>' : '') + '</footer></section>';
    }
    function render() {
      var out = '';
      docs.forEach(function (d) {
        if (d.tipo === 'notificacao') {
          out += '<div class="alert bad no-print">⛔ <b>Não incluídos (Notificação de Receita):</b> ' + esc(d.grupos.map(function (g) { return g.itens.map(function (x) { return x.it.nome + (x.it.apres ? ' ' + x.it.apres : ''); }).join(', '); }).join(', ')) + '. ' + esc(d.obs) + '</div>';
          return;
        }
        for (var v = 1; v <= Math.max(1, d.vias); v++) out += folha(d, v);
      });
      document.getElementById('rc-docs').innerHTML = out;
    }
    ['rc-nome', 'rc-end', 'rc-data'].forEach(function (k) { var e = document.getElementById(k); if (e) e.oninput = e.onchange = function () { pac.nome = (document.getElementById('rc-nome') || {}).value || ''; pac.end = (document.getElementById('rc-end') || {}).value || ''; render(); }; });
    pac.nome = rxPacTransito; rxPacTransito = '';
    document.getElementById('rc-print').onclick = function () {
      rxImprimir('receita', document.getElementById('rc-nome').value, r.itens.map(function (x) { return x.nome + (x.apres ? ' ' + x.apres.split(' ').slice(0, 2).join(' ') : ''); }).join(', '), r.itens.map(function (x) { return Object.assign({}, x); }));
    };
    rxHistBind(); render();
  }

  // ---- Ajuste renal (Farmácia/Medicina) ----
  function viewAjusteRenal() {
    setHeader('Ajuste de dose pela função renal', true);
    var r = rxCarregar();
    $app.innerHTML = '<div class="head-row"><p class="lead">Calcule o clearance de creatinina e veja quais medicamentos do app pedem ajuste de dose ou de intervalo.</p>' + favButton('view:ajuste-renal') + '</div>' +
      '<div class="alert warn">⚕️ O ajuste exato (dose e intervalo) segue a bula, a farmácia clínica e o protocolo da instituição. Em diálise, as recomendações são outras.</div>' +
      '<form class="form" id="ar-f" onsubmit="return false" autocomplete="off">' + rxRenalHtml(r, 'ar-') + '</form><div id="ar-res" aria-live="polite"></div>' +
      '<div class="search"><input id="ar-q" type="search" placeholder="Filtrar medicamento…" aria-label="Filtrar medicamento"></div><div id="ar-l"></div>' +
      '<details class="sec"><summary><b>📚 Fontes</b></summary><ul class="fontes"><li>Cockcroft DW, Gault MH. Prediction of creatinine clearance from serum creatinine. Nephron. 1976.</li>' +
        '<li>KDIGO 2012 — Clinical Practice Guideline for the Evaluation and Management of CKD (estágios por TFG).</li><li>Limites e orientações: doses de referência do app (bulas e protocolos citados em cada medicamento).</li></ul>' +
        '<p class="note">Cockcroft-Gault usa o peso real; em obesos e em extremos de idade a estimativa perde precisão. Em lesão renal aguda, a creatinina ainda não estabilizou.</p></details>' +
      revisaoLinha('ajuste-renal') + '<div class="ref-btns"><a class="btn sm ghost" href="#/prescricao">📝 Prescrição e validação</a>' + reportarHtml('Ajuste renal') + '</div>';
    var f = document.getElementById('ar-f'), q = document.getElementById('ar-q');
    function run() {
      rxLerRenal(r, f); rxSalvar(r);
      var c = rxClcr(r), lista = PRX.ajusteRenal(c.v, DB, rxNome), t = norm(q.value.trim());
      document.getElementById('ar-res').innerHTML = c.v ? resultsHtml({ results: [{ label: 'Clearance de creatinina (' + c.metodo + ')', value: fmt(c.v, 0), unit: 'mL/min', main: true, sub: 'Estágio KDIGO ' + PRX.estagioRenal(c.v) }] }) +
          '<p class="note">' + lista.filter(function (x) { return x.ajustar; }).length + ' de ' + lista.length + ' medicamentos com ajuste cadastrado pedem atenção com este ClCr.</p>'
        : '<p class="note">Informe idade, peso, creatinina e sexo (ou o ClCr já calculado).</p>';
      document.getElementById('ar-l').innerHTML = lista.filter(function (x) { return !t || norm(x.nome).indexOf(t) >= 0; }).map(function (x) {
        return '<div class="int-item ' + (x.ajustar ? 'warn' : x.ajustar === false ? 'ok' : 'info') + ' ar-i"><b>' + (x.ajustar ? '⚠️ ' : x.ajustar === false ? '✅ ' : '') + '<a href="#/droga/' + esc(x.id) + '">' + esc(x.nome) + '</a></b> <span class="badge">ClCr &lt; ' + x.limite + '</span><p>' + esc(x.txt) + '</p></div>';
      }).join('') || '<p class="empty-msg">Nenhum medicamento.</p>';
    }
    f.addEventListener('input', run); f.addEventListener('change', run); q.oninput = run;
    run();
  }

  // ---- Medicamentos de alta vigilância ----
  function viewAltaVigilancia() {
    setHeader('Alta vigilância', true);
    var hv = D.DRUGS.filter(isHV).sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
    var grupos = {};
    hv.forEach(function (d) { var g = d.classe.split(' — ')[0]; (grupos[g] = grupos[g] || []).push(d); });
    $app.innerHTML = '<div class="head-row"><p class="lead">Medicamentos potencialmente perigosos do app: erros com eles causam dano grave. Dupla checagem independente no preparo e na administração.</p>' + favButton('view:alta-vigilancia') + '</div>' +
      '<div class="sec"><h3>🛡️ Barreiras de segurança</h3><ul class="checks-t"><li>Prescrição completa: dose, unidade por extenso, via, velocidade e concentração.</li><li>Armazenamento separado e identificado; eletrólitos concentrados fora das unidades quando possível.</li>' +
        '<li>Concentrações padronizadas e bomba de infusão.</li><li>Dupla checagem independente (duas pessoas, contas feitas separadamente).</li><li>Conhecer o antídoto ou reversor e onde ele fica.</li></ul></div>' +
      '<div class="search"><input id="hv-q" type="search" placeholder="Filtrar…" aria-label="Filtrar"></div><div id="hv-l"></div>' +
      '<details class="sec"><summary><b>📚 Fontes</b></summary><ul class="fontes"><li>ISMP Brasil — Medicamentos potencialmente perigosos de uso hospitalar (lista atualizada).</li><li>Ministério da Saúde/Anvisa — Protocolo de segurança na prescrição, uso e administração de medicamentos (2013).</li></ul>' +
        '<p class="note">A lista mostra os medicamentos de alta vigilância cadastrados no bulário do app; a lista do ISMP é mais ampla. Texto resumido próprio do Plantonista.</p></details>' +
      revisaoLinha('alta-vigilancia') + '<div class="ref-btns"><a class="btn sm ghost" href="#/prescricao">📝 Prescrição e validação</a>' + reportarHtml('Alta vigilância') + '</div>';
    var q = document.getElementById('hv-q');
    function run() {
      var t = norm(q.value.trim());
      document.getElementById('hv-l').innerHTML = Object.keys(grupos).sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); }).map(function (g) {
        var ds = grupos[g].filter(function (d) { return !t || norm(d.nome + ' ' + d.classe).indexOf(t) >= 0; });
        return ds.length ? '<h3 class="sub-h">' + esc(g) + '</h3><div class="list">' + ds.map(function (d) {
          var a = DB.ANTIDOTOS[d.id], at = typeof a === 'string' ? rxNome(a) : a && a.nome ? a.nome : '';
          return card('#/droga/' + d.id, '🔴', d.nome, (at ? 'Antídoto/reversor: ' + at : 'Sem antídoto específico cadastrado') + (DB.VIA_EXCLUSIVA[d.id] ? ' · via exclusiva' : ''), 'droga:' + d.id);
        }).join('') + '</div>' : '';
      }).join('') || '<p class="empty-msg">Nenhum medicamento.</p>';
    }
    q.oninput = run; run();
  }

  // ---- Checklist rápido do choque ----
  // ---- Cardioversão elétrica sincronizada ----
  function viewCardioversao() {
    setHeader('Cardioversão elétrica', true);
    var CV = window.Cardioversao, st = store.get('cardioversao', null) || { inicio: null, marcados: {}, ritmo: 'tsv', ped: faixaPed(), peso: '', choques: [] };
    if (!st.marcados) st.marcados = {}; if (!st.choques) st.choques = [];
    function hora(iso) { return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
    function salvar() { store.set('cardioversao', st); }
    function render() {
      var total = CV.itens().length, feitos = CV.itens().filter(function (i) { return st.marcados[i]; }).length, e = CV.energia(st.ritmo, st.ped, num(st.peso)), r = CV.ritmo(st.ritmo);
      $app.innerHTML = '<div class="head-row"><p class="lead">Taquicardia com pulso e instabilidade: energia inicial pelo ritmo e checklist da equipe antes, durante e depois do choque. Cada item marcado guarda o horário.</p>' + favButton('view:cardioversao') + '</div>' +
        '<div class="alert warn">⚕️ Indicada quando a taquicardia causa instabilidade: ' + esc(CV.INSTAVEL.join(', ').toLowerCase()) + '. Sem pulso → <a href="#/pcr">Modo PCR</a>.</div>' +
        '<div class="sec"><h3>⚡ Energia inicial</h3>' +
          '<div class="field"><span class="lbl">Paciente</span><div class="seg"><label class="seg-opt"><input type="radio" name="cv-p" value="a"' + (!st.ped ? ' checked' : '') + '><span>Adulto</span></label><label class="seg-opt"><input type="radio" name="cv-p" value="p"' + (st.ped ? ' checked' : '') + '><span>Pediátrico</span></label></div></div>' +
          (st.ped ? '<div class="field"><label for="cv-peso">Peso</label><div class="input-wrap"><input id="cv-peso" type="text" inputmode="decimal" value="' + esc(st.peso || '') + '"><span class="unit">kg</span></div></div>' : '') +
          '<div class="am-chips cv-ritmos">' + CV.RITMOS.map(function (x) { return '<button type="button" class="am-chip' + (x.id === st.ritmo ? ' on' : '') + '" data-cv-r="' + x.id + '"><b>' + esc(x.nome) + '</b></button>'; }).join('') + '</div>' +
          (e ? resultsHtml({ results: [{ label: e.sinc ? 'Cardioversão SINCRONIZADA' : 'Atenção', value: e.txt, main: true, sub: r.nome }], warns: e.sinc ? [] : [e.obs], notes: e.sinc ? [e.obs] : [] }) : '') +
          '<div class="ref-btns"><button type="button" class="btn sm" id="cv-choque">⚡ Registrar choque' + (e && e.j ? ' (' + e.j[e.j.length - 1] + ' J)' : '') + '</button><a class="btn sm ghost" href="#/sri">💉 Doses de sedação (SRI)</a><a class="btn sm ghost" href="#/protocolo/taquicardia">📑 Taquicardia</a></div>' +
          (st.choques.length ? '<ul class="howto">' + st.choques.map(function (c, n) { return '<li>Choque ' + (n + 1) + ' — ' + hora(c.h) + ' · ' + c.j + ' J</li>'; }).join('') + '</ul>' : '') + '</div>' +
        '<div class="cq-topo"><span class="cq-ini">' + (st.inicio ? '⏱️ Início às <b>' + hora(st.inicio) + '</b> · ' : '') + feitos + '/' + total + ' itens</span></div>' +
        CV.ETAPAS.map(function (et) {
          return '<h3 class="sub-h">' + et.ic + ' ' + esc(et.t) + '</h3><ul class="checks cq-l">' + et.itens.map(function (i) {
            var t = st.marcados[i[0]];
            return '<li><label><input type="checkbox" data-cv="' + i[0] + '"' + (t ? ' checked' : '') + '> <span>' + esc(i[1]) + '</span>' + (t ? ' <small class="cq-h">' + hora(t) + '</small>' : '') + '</label></li>';
          }).join('') + '</ul>';
        }).join('') +
        '<div class="alert info">FA ou flutter há mais de 48 h (ou de início incerto) em paciente estável: risco de tromboembolismo — a cardioversão eletiva depende de anticoagulação ou de exclusão de trombo (decisão médica). Na instabilidade, não adiar o choque.</div>' +
        '<div id="cv-tp"></div>' +
        '<button type="button" class="btn ghost dangerb" id="cv-novo">Novo atendimento (apaga este registro)</button>' +
        '<details class="sec"><summary><b>📚 Fontes</b></summary><ul class="fontes">' + CV.FONTES.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul><p class="note">Texto resumido próprio do Plantonista. Siga o protocolo da instituição e as instruções do fabricante do cardioversor.</p></details>' +
        revisaoLinha('cardioversao') + '<div class="ref-btns">' + reportarHtml('Cardioversão elétrica') + '</div>';
      porTexto(document.getElementById('cv-tp'), feitos || st.choques.length ? CV.registro(st, hora) : '', true);
      $app.querySelectorAll('input[name=cv-p]').forEach(function (i) { i.onchange = function () { st.ped = i.value === 'p'; salvar(); render(); }; });
      var pw = document.getElementById('cv-peso'); if (pw) pw.oninput = function () { st.peso = pw.value; salvar(); var y = window.scrollY, pos = pw.selectionStart; render(); window.scrollTo(0, y); var n2 = document.getElementById('cv-peso'); n2.focus(); try { n2.setSelectionRange(pos, pos); } catch (er) {} };
      $app.querySelectorAll('[data-cv-r]').forEach(function (b) { b.onclick = function () { st.ritmo = b.getAttribute('data-cv-r'); salvar(); var y = window.scrollY; render(); window.scrollTo(0, y); }; });
      $app.querySelectorAll('[data-cv]').forEach(function (c) {
        c.onchange = function () {
          var k = c.getAttribute('data-cv');
          if (c.checked) { st.marcados[k] = new Date().toISOString(); if (!st.inicio) st.inicio = st.marcados[k]; } else delete st.marcados[k];
          salvar(); var y = window.scrollY; render(); window.scrollTo(0, y);
        };
      });
      document.getElementById('cv-choque').onclick = function () {
        var en = CV.energia(st.ritmo, st.ped, num(st.peso)), j = en && en.j ? en.j[en.j.length - 1] : '';
        ask({ titulo: 'Registrar choque', msg: 'Energia aplicada (J):', input: true, valor: String(j || ''), ok: 'Registrar' }).then(function (v) {
          if (v == null || v === false) return; var h = new Date().toISOString(); st.choques.push({ h: h, j: String(v).trim() || String(j) || '?' }); if (!st.inicio) st.inicio = h; salvar(); render();
        });
      };
      document.getElementById('cv-novo').onclick = function () {
        ask({ titulo: 'Novo atendimento', msg: 'Apagar o registro atual da cardioversão neste aparelho?', ok: 'Apagar' }).then(function (ok) { if (!ok) return; st = { inicio: null, marcados: {}, ritmo: 'tsv', ped: faixaPed(), peso: '', choques: [] }; store.del('cardioversao'); render(); });
      };
    }
    render();
  }

  // ---- Faixa etária preferida (Adulto/Pediatria): define o padrão das telas de emergência ----
  function faixaPed() { return store.get('faixa', 'a') === 'p'; }

  // ---- Conversores de unidades ----
  function fmtConv(v) {
    if (v == null || !isFinite(v)) return '—';
    var a = Math.abs(v);
    if (a === 0) return '0';
    if (a >= 1e6 || a < 1e-4) return v.toExponential(3).replace('.', ',').replace('e+', ' × 10^').replace('e-', ' × 10^-');
    var dec = a >= 100 ? 1 : a >= 1 ? 2 : 4;
    return v.toLocaleString('pt-BR', { maximumFractionDigits: dec });
  }
  function viewConversores(gid) {
    setHeader('Conversores', true);
    var CV = window.Conversores, st = store.get('conversor', null) || {};
    var g = CV.grupo(gid) || CV.grupo(st.g) || CV.GRUPOS[0];
    var de = st.g === g.id && st.de ? st.de : g.un[0][0], valor = st.g === g.id && st.v != null ? st.v : '1', ion = st.ion || 'k';
    function salvar() { store.set('conversor', { g: g.id, de: de, v: valor, ion: ion }); }
    function saida() {
      var r = CV.converter(g.id, num(String(valor)), de, ion), el = document.getElementById('cv-out');
      if (!r) { el.innerHTML = '<p class="note">Informe um valor válido.</p>'; return; }
      el.innerHTML = '<ul class="conv-l">' + r.filter(function (x) { return x.id !== de; }).map(function (x) {
        return '<li><b class="mono">' + (x.razao ? (x.v ? '1:' + fmtConv(x.v) : '—') : fmtConv(x.v)) + '</b><span>' + esc(x.razao ? 'razão' : x.rot) + '</span></li>';
      }).join('') + '</ul>';
    }
    $app.innerHTML = '<div class="head-row"><p class="lead">Converta doses, volumes, gotejamento, concentrações e exames entre as unidades mais usadas.</p>' + favButton('view:conversores') + '</div>' +
      '<div class="conv-g" role="tablist" aria-label="Tipo de conversão">' + CV.GRUPOS.map(function (x) {
        return '<a href="#/conversores/' + x.id + '" class="pill' + (x.id === g.id ? ' on' : '') + '"' + (x.id === g.id ? ' aria-current="page"' : '') + '>' + x.icon + ' ' + esc(x.nome) + '</a>';
      }).join('') + '</div>' +
      '<div class="sec"><h3>' + g.icon + ' ' + esc(g.nome) + '</h3>' +
        (g.ions ? '<div class="field"><label for="cv-ion">Substância</label><select id="cv-ion">' + CV.IONS.map(function (i) { return '<option value="' + i.id + '"' + (i.id === ion ? ' selected' : '') + '>' + esc(i.nome) + '</option>'; }).join('') + '</select></div>' : '') +
        '<div class="row2"><div class="field"><label for="cv-v">Valor</label><input id="cv-v" class="txt" type="text" inputmode="decimal" value="' + esc(String(valor)) + '"></div>' +
        '<div class="field"><label for="cv-de">De</label><select id="cv-de">' + g.un.map(function (u) { return '<option value="' + u[0] + '"' + (u[0] === de ? ' selected' : '') + '>' + esc(u[1]) + '</option>'; }).join('') + '</select></div></div>' +
        '<div id="cv-out" aria-live="polite"></div>' +
        (g.nota ? '<p class="note">' + esc(g.nota) + '</p>' : '') +
        (g.ions ? '<p class="note" id="cv-mm"></p>' : '') + '</div>' +
      '<details class="sec"><summary><b>📚 Fontes</b></summary><ul class="fontes">' + CV.FONTES.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></details>' +
      '<p class="note">Confira o resultado antes de usar em uma prescrição ou preparo.</p>' + revisaoLinha('conversores');
    var iv = document.getElementById('cv-v'), sd = document.getElementById('cv-de'), si = document.getElementById('cv-ion');
    function mm() { var e = document.getElementById('cv-mm'); if (e) { var i = CV.ion(ion); e.textContent = 'Massa molar: ' + String(i.mm).replace('.', ',') + ' g/mol · valência ' + i.val + '. 1 g = ' + fmtConv(1000 / i.mm * i.val) + ' mEq.'; } }
    iv.oninput = function () { valor = iv.value; salvar(); saida(); };
    sd.onchange = function () { de = sd.value; salvar(); saida(); };
    if (si) si.onchange = function () { ion = si.value; salvar(); saida(); mm(); };
    salvar(); saida(); mm();
  }

  // ---- CID-10 (tabela do DATASUS, carregada sob demanda e guardada para uso offline) ----
  var cidIx = null, cidCarga = null;
  function cidCarregar() {
    if (cidIx) return Promise.resolve(cidIx);
    if (!cidCarga) cidCarga = fetch('data/cid10.json').then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) { cidIx = window.CID.indice(d); return cidIx; }, function (e) { cidCarga = null; throw e; });
    return cidCarga;
  }
  function viewCID(sub, arg) {
    setHeader('CID-10', true);
    var X = window.CID;
    $app.innerHTML = '<div class="head-row"><p class="lead">Busque pelo código (J18.9, i10) ou por palavras do diagnóstico, sem precisar de acento. Toque num código para copiar.</p>' + favButton('view:cid') + '</div>' +
      '<div class="field"><label for="cid-q" class="sr-only">Buscar na CID-10</label><input id="cid-q" class="txt" type="search" placeholder="Ex.: pneumonia, infarto agudo, J18" autocomplete="off" value="' + esc(sub === 'busca' && arg ? decodeURIComponent(arg) : '') + '"></div>' +
      '<div id="cid-res" aria-live="polite">' + ecgCarregando('Carregando a CID-10') + '</div>' +
      '<details class="sec"><summary><b>📚 Fonte</b></summary><p class="note">' + esc(X.FONTE) + '</p><p class="note">Versão 2008 da tabela do DATASUS: códigos criados depois (como os de COVID-19) podem não aparecer. Confirme o código exigido pelo seu serviço.</p></details>';
    var q = document.getElementById('cid-q'), res = document.getElementById('cid-res');
    function item(c, ix) {
      var o = X.onde(ix.dados, c[0]);
      return '<li><button type="button" class="cid-i" data-cid="' + esc(c[0]) + '" data-desc="' + esc(c[1]) + '"><b class="mono">' + esc(c[0]) + '</b><span>' + esc(c[1]) + (o.cap ? '<small>Cap. ' + esc(o.cap[0]) + ' · ' + esc(o.grp ? o.grp[2] : o.cap[3]) + '</small>' : '') + '</span></button></li>';
    }
    function render(ix) {
      var t = q.value.trim();
      if (sub === 'cap' && arg && !t) {
        var c = X.capitulo(ix.dados, arg); if (!c) { res.innerHTML = '<p class="note">Capítulo não encontrado.</p>'; return; }
        res.innerHTML = '<p class="sub-h">Capítulo ' + esc(c.cap[0]) + ' · ' + esc(c.cap[1]) + '–' + esc(c.cap[2]) + ' — ' + esc(c.cap[3]) + '</p>' + c.grupos.map(function (g) {
          return '<details class="sec cid-grp"><summary><b>' + esc(g.de) + '–' + esc(g.ate) + '</b> ' + esc(g.nome) + ' <small>(' + g.itens.length + ')</small></summary><ul class="cid-l">' + g.itens.map(function (x) { return item(x, ix); }).join('') + '</ul></details>';
        }).join('') + '<a class="btn sm ghost" href="#/cid">‹ Todos os capítulos</a>';
        return;
      }
      if (!t) {
        res.innerHTML = '<h3 class="sub-h">Capítulos</h3><div class="list">' + ix.dados.cap.map(function (c) { return card('#/cid/cap/' + c[0], '<span class="cid-rom">' + c[0] + '</span>', c[3], c[1] + '–' + c[2]); }).join('') + '</div>';
        return;
      }
      var r = X.buscar(ix, t, 60);
      res.innerHTML = r.length ? '<p class="note">' + (r.length >= 60 ? 'Primeiros 60 resultados — refine a busca.' : r.length + ' resultado' + (r.length > 1 ? 's' : '')) + '</p><ul class="cid-l">' + r.map(function (c) { return item(c, ix); }).join('') + '</ul>' : '<p class="note">Nada encontrado para “' + esc(t) + '”. Tente outra palavra ou o código.</p>';
    }
    res.onclick = function (e) {
      var b = e.target.closest('[data-cid]'); if (!b) return;
      copiarTexto(b.getAttribute('data-cid') + ' — ' + b.getAttribute('data-desc'));
    };
    cidCarregar().then(function (ix) {
      if (!document.body.contains(res)) return;
      var tm = null; q.oninput = function () { clearTimeout(tm); tm = setTimeout(function () { render(ix); }, 120); };
      render(ix); if (!q.value && !(sub === 'cap')) q.focus();
    }, function () { res.innerHTML = '<div class="alert warn">Não foi possível carregar a CID-10. Conecte-se uma vez à internet para guardá-la no aparelho.</div>'; });
  }

  // ---- Minha escala de plantões (só no aparelho) ----
  function jornadaLista() { var l = store.get('jornada', []); return Array.isArray(l) ? l : []; }
  function proximoPlantaoHtml() {
    var J = window.Jornada, px = J && J.proximo(jornadaLista(), new Date());
    if (!px) return card('#/minha-escala', '📅', 'Minha escala de plantões', 'Cadastre seus plantões e veja o próximo aqui');
    var dia = px.inicio.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'numeric' }), h = function (d) { return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
    return card('#/minha-escala', '📅', px.emAndamento ? 'Plantão em andamento' : 'Próximo plantão', (px.emAndamento ? 'até ' + h(px.fim) : dia + ' · ' + h(px.inicio) + '–' + h(px.fim)) + ' · ' + px.tipo.nome + (px.item.local ? ' · ' + px.item.local : ''));
  }
  function viewMinhaEscala() {
    setHeader('Minha escala', true);
    var J = window.Jornada, hoje = new Date(), ano = hoje.getFullYear(), mes = hoje.getMonth() + 1;
    var cfg = store.get('jornadaCfg', null) || { pincel: 'D', local: '' };
    var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    function salvarCfg() { store.set('jornadaCfg', cfg); }
    function render() {
      var lista = jornadaLista(), m = {}; lista.forEach(function (x) { m[x.d] = x; });
      var prim = new Date(ano, mes - 1, 1), dias = new Date(ano, mes, 0).getDate(), hojeS = J.d2s(hoje), r = J.resumoMes(lista, ano, mes);
      var cel = []; for (var i = 0; i < prim.getDay(); i++) cel.push('<span class="jd vazio"></span>');
      for (var d = 1; d <= dias; d++) {
        var s = ano + '-' + ('0' + mes).slice(-2) + '-' + ('0' + d).slice(-2), x = m[s], t = x && J.tipo(x.t);
        cel.push('<button type="button" class="jd' + (t ? ' t-' + t.id : '') + (s === hojeS ? ' hoje' : '') + '" data-jd="' + s + '" aria-label="' + d + ' de ' + MESES[mes - 1] + (t ? ': ' + t.nome + (x.local ? ', ' + esc(x.local) : '') : ': folga') + '"><b>' + d + '</b>' + (t ? '<i>' + t.curto + '</i>' : '') + '</button>');
      }
      $app.innerHTML = '<div class="head-row"><p class="lead">Marque seus plantões no calendário ou gere a escala pelo padrão. Fica só neste aparelho.</p>' + favButton('view:minha-escala') + '</div>' +
        '<div class="list">' + proximoPlantaoHtml() + '</div>' +
        '<div class="jm-nav"><button type="button" class="icon-btn" id="jm-ant" aria-label="Mês anterior">‹</button><b>' + MESES[mes - 1].charAt(0).toUpperCase() + MESES[mes - 1].slice(1) + ' de ' + ano + '</b><button type="button" class="icon-btn" id="jm-prox" aria-label="Próximo mês">›</button></div>' +
        '<p class="jm-res" id="jm-res">' + (r.n ? '<b>' + r.n + '</b> plantõ' + (r.n > 1 ? 'es' : 'ão') + ' · <b>' + r.horas + ' h</b>' + (r.noturnos ? ' · ' + r.noturnos + ' noturno' + (r.noturnos > 1 ? 's' : '') : '') : 'Nenhum plantão neste mês') + '</p>' +
        '<div class="jcal" role="grid" aria-label="Calendário"><span class="jw">D</span><span class="jw">S</span><span class="jw">T</span><span class="jw">Q</span><span class="jw">Q</span><span class="jw">S</span><span class="jw">S</span>' + cel.join('') + '</div>' +
        '<div class="sec"><h3>✏️ Marcar ao tocar no dia</h3><div class="jp" role="radiogroup" aria-label="Tipo de plantão">' + J.TIPOS.map(function (t) {
          return '<button type="button" class="jp-b t-' + t.id + (cfg.pincel === t.id ? ' on' : '') + '" data-jp="' + t.id + '" aria-pressed="' + (cfg.pincel === t.id) + '"><i>' + t.curto + '</i>' + esc(t.nome) + ' <small>' + t.ini + ' · ' + t.h + ' h</small></button>';
        }).join('') + '<button type="button" class="jp-b' + (cfg.pincel === '' ? ' on' : '') + '" data-jp="" aria-pressed="' + (cfg.pincel === '') + '"><i>✕</i>Apagar</button></div>' +
          '<div class="field"><label for="jm-local">Local (opcional)</label><input id="jm-local" class="txt" type="text" list="jm-locais" value="' + esc(cfg.local || '') + '" placeholder="Ex.: UTI adulto, Hospital X"><datalist id="jm-locais">' +
            lista.map(function (x) { return x.local; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).map(function (v) { return '<option value="' + esc(v) + '">'; }).join('') + '</datalist></div>' +
          '<p class="note">Tocar de novo num dia com o mesmo tipo apaga o plantão.</p></div>' +
        '<details class="sec" id="jg"><summary><b>⚙️ Gerar escala pelo padrão</b></summary>' +
          '<div class="row2"><div class="field"><label for="jg-ini">Primeiro plantão</label><input id="jg-ini" type="date" value="' + J.d2s(hoje) + '"></div>' +
          '<div class="field"><label for="jg-meses">Gerar por</label><select id="jg-meses"><option value="1">1 mês</option><option value="2">2 meses</option><option value="3" selected>3 meses</option><option value="6">6 meses</option></select></div></div>' +
          '<div class="row2"><div class="field"><label for="jg-pad">Padrão</label><select id="jg-pad">' + J.PADROES.map(function (p) { return '<option value="' + p.id + '">' + esc(p.nome) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field" id="jg-tf"><label for="jg-tipo">Turno</label><select id="jg-tipo">' + J.TIPOS.filter(function (t) { return t.h >= 12; }).map(function (t) { return '<option value="' + t.id + '">' + esc(t.nome) + '</option>'; }).join('') + '</select></div></div>' +
          '<button type="button" class="btn" id="jg-ok">Gerar e juntar ao calendário</button><p class="note">Dias que já têm plantão marcado são substituídos pelo padrão.</p></details>' +
        '<div class="ref-btns"><button type="button" class="btn sm ghost" id="jm-copiar">📋 Copiar o mês</button><button type="button" class="btn sm ghost" id="jm-ics">📆 Exportar para a agenda (.ics)</button><button type="button" class="btn sm ghost dangerb" id="jm-limpar">🗑️ Limpar o mês</button></div>';
      document.getElementById('jm-ant').onclick = function () { mes--; if (mes < 1) { mes = 12; ano--; } render(); };
      document.getElementById('jm-prox').onclick = function () { mes++; if (mes > 12) { mes = 1; ano++; } render(); };
      $app.querySelectorAll('[data-jp]').forEach(function (b) { b.onclick = function () { cfg.pincel = b.getAttribute('data-jp'); salvarCfg(); var y = window.scrollY; render(); window.scrollTo(0, y); }; });
      var lc = document.getElementById('jm-local'); lc.oninput = function () { cfg.local = lc.value.trim(); salvarCfg(); };
      $app.querySelectorAll('[data-jd]').forEach(function (b) {
        b.onclick = function () {
          var s = b.getAttribute('data-jd'), l = jornadaLista().filter(function (x) { return x.d !== s; }), ant = m[s];
          if (cfg.pincel && !(ant && ant.t === cfg.pincel)) { var n = { d: s, t: cfg.pincel }; if (cfg.local) n.local = cfg.local; l = J.mesclar(l, [n]); }
          store.set('jornada', l); var y = window.scrollY; render(); window.scrollTo(0, y);
        };
      });
      var pad = document.getElementById('jg-pad'); pad.onchange = function () { document.getElementById('jg-tf').hidden = !!J.padrao(pad.value).seq; };
      document.getElementById('jg-ok').onclick = function () {
        var ini = document.getElementById('jg-ini').value; if (!ini) { toast('Informe a data do primeiro plantão.', true); return; }
        var fimD = new Date(+ini.slice(0, 4), +ini.slice(5, 7) - 1 + +document.getElementById('jg-meses').value, 0, 12);
        var novos = J.gerar(ini, J.d2s(fimD), pad.value, document.getElementById('jg-tipo').value);
        if (cfg.local) novos.forEach(function (x) { x.local = cfg.local; });
        store.set('jornada', J.mesclar(jornadaLista(), novos)); ano = +ini.slice(0, 4); mes = +ini.slice(5, 7);
        toast(novos.length + ' plantões adicionados.'); render();
      };
      function doMes() { var pre = ano + '-' + ('0' + mes).slice(-2) + '-'; return jornadaLista().filter(function (x) { return x.d.indexOf(pre) === 0; }); }
      document.getElementById('jm-copiar').onclick = function () {
        var l = doMes(); if (!l.length) { toast('Nenhum plantão neste mês.', true); return; }
        copiarTexto('MINHA ESCALA — ' + MESES[mes - 1] + ' de ' + ano + '\n' + l.map(function (x) {
          var t = J.tipo(x.t), dt = new Date(+x.d.slice(0, 4), +x.d.slice(5, 7) - 1, +x.d.slice(8, 10));
          return dt.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }) + ' — ' + t.nome + ' (' + t.ini + ', ' + t.h + ' h)' + (x.local ? ' · ' + x.local : '');
        }).join('\n') + '\nTotal: ' + l.length + ' plantões · ' + r.horas + ' h');
      };
      document.getElementById('jm-ics').onclick = function () {
        var l = doMes(); if (!l.length) { toast('Nenhum plantão neste mês.', true); return; }
        salvarArquivo(J.ics(l), 'plantoes-' + ano + '-' + ('0' + mes).slice(-2) + '.ics', 'Minha escala de plantões', 'text/calendar');
      };
      document.getElementById('jm-limpar').onclick = function () {
        var n = doMes().length; if (!n) { toast('Nenhum plantão neste mês.', true); return; }
        ask({ titulo: 'Limpar o mês', msg: 'Apagar os ' + n + ' plantões de ' + MESES[mes - 1] + '?', ok: 'Apagar', perigo: true }).then(function (ok) {
          if (!ok) return; var pre = ano + '-' + ('0' + mes).slice(-2) + '-'; store.set('jornada', jornadaLista().filter(function (x) { return x.d.indexOf(pre) !== 0; })); render();
        });
      };
    }
    render();
  }

  // ---- Urgências por sistema: ferramentas e protocolos juntos, com filtro ----
  function urgSecoes() {
    function prot(ids) { return ids.map(function (id) { var p = PR.PROTOCOLOS.filter(function (x) { return x.id === id; })[0]; return p ? ['#/protocolo/' + p.id, p.icon, p.nome, p.resumo, 'prot:' + p.id] : null; }).filter(Boolean); }
    function grupo(g, fora) { return prot(PR.PROTOCOLOS.filter(function (p) { return p.grupo === g && (fora || []).indexOf(p.id) < 0; }).map(function (p) { return p.id; })); }
    return [
      { id: 'reanim', nome: 'Choque e reanimação', icon: '🫀', itens: [['#/pcr', '🚨', 'Modo PCR', 'Cronômetro, ciclos, drogas e choques', 'view:pcr'], ['#/choque', '🩸', 'Choque — checklist rápido', 'Tipo de choque e primeiras condutas', 'view:choque'], ['#/infusao', '💉', 'Drogas vasoativas', 'mcg/kg/min ↔ mL/h', 'view:infusao']].concat(grupo('choque', ['pcr-adulto'])) },
      { id: 'via', nome: 'Via aérea e respiração', icon: '🫁', itens: [['#/sri', '🫁', 'Intubação — sequência rápida', 'Indutores e bloqueadores em mg e mL', 'view:sri'], ['#/assistente-vm', '⚙️', 'Ventilação mecânica inicial', 'VM, VNI e alto fluxo', 'view:avm'], ['#/gasometria', '🧪', 'Gasometria', 'Interpretação ácido-base passo a passo', 'view:gaso'], ['#/trombolise/tep', '💥', 'Trombólise — TEP', 'Doses e contraindicações', 'view:trombolise']].concat(grupo('resp')) },
      { id: 'cardio', nome: 'Cardiovascular', icon: '❤️', itens: [['#/cardioversao', '⚡', 'Cardioversão elétrica', 'Energia por ritmo e checklist', 'view:cardioversao'], ['#/trombolise/iam', '💥', 'Trombólise — IAM', 'Doses e contraindicações', 'view:trombolise'], ['#/codigo/iam', '⏱️', 'Código IAM', 'Cronômetro porta-ECG e porta-agulha', 'cod:iam']].concat(grupo('cardio', ['tev-profilaxia'])) },
      { id: 'neuro', nome: 'Neurológico', icon: '🧠', itens: [['#/codigo/avc', '⏱️', 'Código AVC', 'Tempos e checklist', 'cod:avc'], ['#/trombolise/avc', '💥', 'Trombólise — AVC', 'Doses e contraindicações', 'view:trombolise'], ['#/escala/glasgow', '📋', 'Escala de Glasgow', 'Nível de consciência', 'escala:glasgow']].concat(grupo('neuro')) },
      { id: 'metab', nome: 'Metabólico e eletrólitos', icon: '🧪', itens: [['#/calc/reposicao-k', '🔋', 'Reposição de potássio', 'mEq, diluição e velocidade', 'calc:reposicao-k'], ['#/calc/adrogue', '🧂', 'Correção de sódio', 'Adrogué-Madias', 'calc:adrogue']].concat(grupo('metabolico', ['hiperglicemia-hosp'])) },
      { id: 'tox', nome: 'Intoxicações', icon: '☠️', itens: grupo('tox') },
      { id: 'outras', nome: 'Outras urgências', icon: '🩹', itens: [['#/queimados', '🔥', 'Queimados', 'Superfície queimada e Parkland', 'view:queim']].concat(prot(['trauma-xabcde', 'tce', 'hda', 'cirrose', 'reacao-transfusional', 'hipotermia', 'dor'])) },
      { id: 'obst', nome: 'Obstetrícia', icon: '🤰', itens: prot(['pre-eclampsia', 'hpp', 'tpp']) },
      { id: 'ped', nome: 'Pediatria', icon: '🧸', itens: [['#/emergencia-ped', '👶', 'Emergência pediátrica', 'Doses, cânula e energia por peso', 'view:emergped']].concat(grupo('ped')) }
    ];
  }
  function viewUrgencias(f) {
    setHeader('Urgências', true);
    var S = urgSecoes(), filtro = f || store.get('urgFiltro', faixaPed() ? 'ped' : 'todos');
    if (filtro !== 'todos' && !S.some(function (s) { return s.id === filtro; })) filtro = 'todos';
    if (faixaPed() && filtro === 'todos') S = S.filter(function (s) { return s.id === 'ped'; }).concat(S.filter(function (s) { return s.id !== 'ped'; }));
    $app.innerHTML = '<div class="conv-g urg-f" role="tablist" aria-label="Filtrar por sistema">' + [['todos', '', 'Todos']].concat(S.map(function (s) { return [s.id, s.icon, s.nome]; })).map(function (x) {
        return '<button type="button" role="tab" class="pill' + (x[0] === filtro ? ' on' : '') + '" aria-selected="' + (x[0] === filtro) + '" data-urg="' + x[0] + '">' + (x[1] ? x[1] + ' ' : '') + esc(x[2]) + '</button>'; }).join('') + '</div>' +
      S.filter(function (s) { return filtro === 'todos' || s.id === filtro; }).map(function (s) {
        return '<div class="urg-h"><h2>' + s.icon + ' ' + esc(s.nome) + '</h2><span class="urg-n">' + s.itens.length + '</span></div><div class="list">' + s.itens.map(function (c) { return card(c[0], c[1], c[2], c[3], c[4]); }).join('') + '</div>';
      }).join('') +
      '<div class="ref-btns"><a class="btn sm ghost" href="#/protocolos">📑 Todos os protocolos</a><a class="btn sm ghost" href="#/codigos">⏱️ Códigos de emergência</a></div>';
    $app.querySelectorAll('[data-urg]').forEach(function (b) {
      b.onclick = function () { store.set('urgFiltro', b.getAttribute('data-urg')); viewUrgencias(b.getAttribute('data-urg')); var on = $app.querySelector('.urg-f .on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' }); };
    });
  }

  // ---- Trombólise: AVC, IAM e TEP ----
  function viewTrombolise(ind) {
    setHeader('Trombólise', true);
    var T = window.Trombolise, st = store.get('trombolise', null) || {};
    if (!st.marcados) st.marcados = {};
    if (T.indicacao(ind)) { if (st.ind !== ind) st.marcados = {}; st.ind = ind; }
    if (!T.indicacao(st.ind)) st.ind = 'avc';
    if (!st.peso) { var pac = loadPaciente(); if (pac && pac.peso) st.peso = String(pac.peso).replace('.', ','); }
    function salvar() { store.set('trombolise', st); }
    function render() {
      var x = T.indicacao(st.ind), ds = T.doses(st.ind, num(String(st.peso || '')), st.idoso);
      var abs = x.contra.abs.filter(function (c, i) { return st.marcados['a' + i]; }).length, rel = x.contra.rel.filter(function (c, i) { return st.marcados['r' + i]; }).length;
      function lista(arr, p) { return '<ul class="checks cq-l">' + arr.map(function (c, i) { return '<li><label><input type="checkbox" data-tc="' + p + i + '"' + (st.marcados[p + i] ? ' checked' : '') + '> <span>' + esc(c) + '</span></label></li>'; }).join('') + '</ul>'; }
      $app.innerHTML = '<div class="head-row"><p class="lead">Fibrinólise no AVC isquêmico, no IAM com supra de ST e no TEP de alto risco: dose pelo peso, contraindicações e cuidados.</p>' + favButton('view:trombolise') + '</div>' +
        '<div class="am-chips">' + T.INDICACOES.map(function (i) { return '<button type="button" class="am-chip' + (i.id === st.ind ? ' on' : '') + '" data-ti="' + i.id + '"><span>' + i.icon + '</span><b>' + esc(i.nome) + '</b></button>'; }).join('') + '</div>' +
        '<div class="alert info">⏱️ ' + esc(x.janela) + '</div>' +
        '<div class="sec"><h3>💉 Dose</h3><div class="field"><label for="tb-peso">Peso</label><div class="input-wrap"><input id="tb-peso" type="text" inputmode="decimal" value="' + esc(st.peso || '') + '"><span class="unit">kg</span></div></div>' +
          (st.ind === 'iam' ? '<label class="rx-cont"><input type="checkbox" id="tb-idoso"' + (st.idoso ? ' checked' : '') + '> 75 anos ou mais</label>' : '') +
          '<div id="tb-out">' + (ds ? resultsHtml({ results: ds.map(function (d, n) { return { label: d.droga, value: d.total, main: n === 0, sub: d.partes.join(' · ') }; }), warns: [], notes: ds.map(function (d) { return d.droga + ': ' + d.obs; }) }) : '<p class="note">Informe o peso para calcular as doses.</p>') + '</div></div>' +
        (abs ? '<div class="alert bad">⛔ ' + abs + ' contraindicação absoluta marcada: a trombólise não deve ser feita. Discutir alternativa (trombectomia, angioplastia ou embolectomia) com a equipe.</div>' : rel ? '<div class="alert warn">⚠️ ' + rel + ' contraindicação relativa marcada: decisão médica pesando risco e benefício.</div>' : '') +
        '<h3 class="sub-h">⛔ Contraindicações absolutas</h3>' + lista(x.contra.abs, 'a') +
        '<h3 class="sub-h">⚠️ Contraindicações relativas</h3>' + lista(x.contra.rel, 'r') +
        '<div class="sec"><h3>🩺 Enfermagem</h3><ul class="howto">' + x.enf.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul></div>' +
        '<button type="button" class="btn ghost dangerb" id="tb-novo">Limpar as marcações</button>' +
        '<details class="sec"><summary><b>📚 Fontes</b></summary><ul class="fontes">' + x.fontes.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul><p class="note">Texto resumido próprio do Plantonista. A indicação é médica; siga o protocolo da instituição e a bula do trombolítico disponível.</p></details>' +
        revisaoLinha('trombolise') + '<div class="ref-btns">' + reportarHtml('Trombólise') + '</div>';
      $app.querySelectorAll('[data-ti]').forEach(function (b) { b.onclick = function () { st.ind = b.getAttribute('data-ti'); st.marcados = {}; salvar(); render(); }; });
      var pw = document.getElementById('tb-peso');
      pw.oninput = function () { st.peso = pw.value; salvar(); var d2 = T.doses(st.ind, num(String(st.peso || '')), st.idoso); document.getElementById('tb-out').innerHTML = d2 ? resultsHtml({ results: d2.map(function (d, n) { return { label: d.droga, value: d.total, main: n === 0, sub: d.partes.join(' · ') }; }), warns: [], notes: d2.map(function (d) { return d.droga + ': ' + d.obs; }) }) : '<p class="note">Informe o peso para calcular as doses.</p>'; };
      var id = document.getElementById('tb-idoso'); if (id) id.onchange = function () { st.idoso = id.checked; salvar(); pw.oninput(); };
      $app.querySelectorAll('[data-tc]').forEach(function (c) { c.onchange = function () { var k = c.getAttribute('data-tc'); if (c.checked) st.marcados[k] = 1; else delete st.marcados[k]; salvar(); var y = window.scrollY; render(); window.scrollTo(0, y); }; });
      document.getElementById('tb-novo').onclick = function () { st.marcados = {}; salvar(); render(); };
    }
    render();
  }

  // ---- Modelos de texto: evoluções, encaminhamento e meus modelos ----
  function meusModelos() { var l = store.get('modelos', []); return Array.isArray(l) ? l : []; }
  function salvarComoModelo(titulo, texto) {
    return ask({ titulo: 'Salvar em Meus modelos', msg: 'Nome do modelo:', input: true, valor: titulo, ok: 'Salvar' }).then(function (t) {
      if (t == null || t === false) return false; t = String(t).trim() || titulo;
      var l = meusModelos(); l.push({ titulo: t, pasta: 'Evoluções', texto: texto }); store.set('modelos', l); toast('Salvo em Meus modelos.'); return true;
    });
  }
  function viewModelos(sub, arg) {
    var MD = window.Modelos;
    if (sub === 'evolucao') return viewModeloEvolucao(arg);
    if (sub === 'encaminhamento') return viewEncaminhamento();
    if (sub === 'meus') return viewMeusModelos();
    if (sub === 'editar') return viewModeloEditar(arg);
    setHeader('Modelos', true);
    $app.innerHTML = '<div class="alert info">📝 Textos prontos para copiar e adaptar no plantão. Salve as suas versões em Meus modelos — ficam só neste aparelho.</div>' +
      '<div class="list">' +
        card('#/modelos/meus', '🗂️', 'Meus modelos', meusModelos().length ? meusModelos().length + ' modelo' + (meusModelos().length > 1 ? 's' : '') + ' salvos, por pasta' : 'Crie e organize os seus textos em pastas', 'view:meus-modelos') +
        card('#/modelos/evolucao', '🩺', 'Evoluções', MD.EVOLUCOES.length + ' modelos: enfermagem, SOAP, UTI, pós-operatório, pediatria, alta', 'view:evolucoes') +
        card('#/modelos/encaminhamento', '📨', 'Encaminhamento', 'Com resumo clínico, hipótese e CID, para imprimir ou copiar', 'view:encaminhamento') +
        card('#/sbar', '🔁', 'Passagem de plantão (SBAR)', 'Por local, com pendências e PDF', 'view:sbar') +
        card('#/prescricao', '🧾', 'Prescrição', 'Hospitalar e receituário', 'view:prescricao') +
        card('#/exames', '🔬', 'Pedido de exames', 'Exames mais pedidos, com indicação', 'view:exames') +
        card('#/atestado', '📄', 'Atestado e declarações', 'Afastamento, comparecimento e acompanhante', 'view:atestado') +
      '</div>';
  }
  function viewModeloEvolucao(id) {
    var MD = window.Modelos, e = MD.evolucao(id);
    if (!e) {
      setHeader('Evoluções', true);
      $app.innerHTML = '<p class="lead">Escolha o cenário, preencha os ___ e copie para o prontuário. Texto próprio do Plantonista — adapte ao padrão da sua instituição.</p><div class="list">' +
        MD.EVOLUCOES.map(function (x) { return card('#/modelos/evolucao/' + x.id, x.icon, x.nome, x.texto.split('\n')[1].slice(0, 90) + '…'); }).join('') + '</div>';
      return;
    }
    setHeader(e.nome, true);
    $app.innerHTML = '<p class="lead">Preencha os ___ e apague o que não se aplica. Nada é enviado: o texto fica só nesta tela.</p>' +
      '<div class="field"><label for="ev-t" class="sr-only">Texto da evolução</label><textarea id="ev-t" class="ev-t" rows="18" spellcheck="true">' + esc(e.texto) + '</textarea></div>' +
      '<div class="ref-btns"><button type="button" class="btn" id="ev-copiar">📋 Copiar</button><button type="button" class="btn sm ghost" id="ev-prox">⏭️ Próximo ___</button><button type="button" class="btn sm ghost" id="ev-salvar">🗂️ Salvar em Meus modelos</button><button type="button" class="btn sm ghost" id="ev-rest">↺ Restaurar modelo</button></div>';
    var ta = document.getElementById('ev-t');
    document.getElementById('ev-copiar').onclick = function () { copiarTexto(ta.value); };
    document.getElementById('ev-prox').onclick = function () { var i = ta.value.indexOf('___', ta.selectionEnd || 0); if (i < 0) i = ta.value.indexOf('___'); if (i < 0) { toast('Nenhum ___ restante.'); return; } ta.focus(); ta.setSelectionRange(i, i + 3); };
    document.getElementById('ev-salvar').onclick = function () { salvarComoModelo(e.nome, ta.value); };
    document.getElementById('ev-rest').onclick = function () { ta.value = e.texto; };
  }
  function viewEncaminhamento() {
    setHeader('Encaminhamento', true);
    var MD = window.Modelos, pr = rxPrescritor(), hoje = new Date().toISOString().slice(0, 10), st = store.get('encaminhamento', null) || {};
    document.body.classList.add('rc-imprimir');
    function campo(id, rot, ph, area) { return '<div class="field"><label for="en-' + id + '">' + rot + '</label>' + (area ? '<textarea class="txt" id="en-' + id + '" rows="3" placeholder="' + esc(ph) + '">' + esc(st[id] || '') + '</textarea>' : '<input class="txt" id="en-' + id + '" type="text" placeholder="' + esc(ph) + '" value="' + esc(st[id] || '') + '"' + (id === 'para' ? ' list="en-esp"' : '') + '>') + '</div>'; }
    $app.innerHTML = '<div class="rc-ctrl no-print">' + rxAvisoPrescritor(pr) +
        campo('para', 'Para (especialidade ou serviço)', 'Ex.: Cardiologia') + '<datalist id="en-esp">' + MD.ESPECIALIDADES.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' +
        '<div class="field"><span class="lbl">Prioridade</span><div class="seg">' + [['eletivo', 'Eletivo'], ['prioritario', 'Prioritário'], ['urgente', 'Urgente']].map(function (o) { return '<label class="seg-opt"><input type="radio" name="en-urg" value="' + o[0] + '"' + ((st.urgencia || 'eletivo') === o[0] ? ' checked' : '') + '><span>' + o[1] + '</span></label>'; }).join('') + '</div></div>' +
        '<div class="row2"><div class="field"><label for="rc-nome">Paciente</label><input class="txt" id="rc-nome" type="text" autocomplete="off" placeholder="Não fica guardado"></div>' + campo('idade', 'Idade', 'Ex.: 58 anos') + '</div>' +
        campo('motivo', 'Motivo', 'Ex.: dor torácica atípica') + campo('resumo', 'Resumo clínico', 'História, exame físico e evolução', true) +
        campo('exames', 'Exames realizados', 'Ex.: ECG sem alterações isquêmicas; troponina negativa', true) + campo('medicacoes', 'Medicações em uso', 'Ex.: losartana 50 mg 12/12 h', true) +
        '<div class="row2">' + campo('hipotese', 'Hipótese diagnóstica', 'Ex.: angina estável') + campo('cid', 'CID-10 (opcional)', 'Ex.: I20.8') + '</div>' +
        '<label class="rx-cont"><input type="checkbox" id="en-cida"> Paciente autorizou o CID no documento</label> <a class="note" href="#/cid">Buscar CID-10</a>' +
        '<div class="field"><label for="rc-data">Data</label><input id="rc-data" type="date" value="' + hoje + '"></div>' +
        '<div class="ref-btns"><button type="button" class="btn" id="en-print">🖨️ Imprimir ou salvar PDF</button><button type="button" class="btn sm ghost" id="en-copiar">📋 Copiar texto</button><button type="button" class="btn sm ghost" id="en-limpar">Limpar</button></div>' +
      '</div><div class="rc-docs" id="rc-docs"></div>';
    function ler() {
      var e = {}; ['para', 'idade', 'motivo', 'resumo', 'exames', 'medicacoes', 'hipotese', 'cid'].forEach(function (k) { e[k] = document.getElementById('en-' + k).value.trim(); });
      e.urgencia = ($app.querySelector('input[name=en-urg]:checked') || {}).value || 'eletivo';
      var guardar = {}; Object.keys(e).forEach(function (k) { guardar[k] = e[k]; }); store.set('encaminhamento', guardar); // sem o nome do paciente
      e.paciente = document.getElementById('rc-nome').value.trim(); e.cidAutorizado = document.getElementById('en-cida').checked;
      return e;
    }
    function render() {
      var e = ler();
      document.getElementById('rc-docs').innerHTML = (e.cid && !e.cidAutorizado ? '<div class="alert warn no-print">O CID só sai no documento com a autorização do paciente.</div>' : '') +
        '<section class="rc-folha">' + rxCab(pr) + '<h2 class="rc-tit">Encaminhamento</h2><p class="rc-at en-txt">' + esc(MD.encaminhamento(e)) + '</p><footer class="rc-pe">' + rxAssinatura(pr, document.getElementById('rc-data').value) + '</footer></section>';
    }
    var ctrl = $app.querySelector('.rc-ctrl'); ctrl.addEventListener('input', render); ctrl.addEventListener('change', render);
    document.getElementById('en-print').onclick = function () { var e = ler(); if (!e.para) { toast('Informe para qual especialidade ou serviço.', true); document.getElementById('en-para').focus(); return; } render(); setTimeout(function () { window.print(); }, 50); };
    document.getElementById('en-copiar').onclick = function () { copiarTexto('ENCAMINHAMENTO\n' + MD.encaminhamento(ler())); };
    document.getElementById('en-limpar').onclick = function () { store.del('encaminhamento'); viewEncaminhamento(); };
    render();
  }
  function viewMeusModelos() {
    setHeader('Meus modelos', true);
    var MD = window.Modelos, l = meusModelos(), g = MD.porPasta(l);
    $app.innerHTML = '<p class="lead">Seus textos prontos, organizados em pastas. Ficam só neste aparelho (entram no backup em Sobre).</p>' +
      '<a class="btn" href="#/modelos/editar">➕ Novo modelo</a>' +
      (g.length ? g.map(function (p) {
        return '<div class="urg-h"><h2>📁 ' + esc(p.pasta) + '</h2><span class="urg-n">' + p.itens.length + '</span></div><div class="list">' + p.itens.map(function (x) {
          return '<div class="mm-i"><a class="card" href="#/modelos/editar/' + x.i + '"><span class="card-ic">📝</span><span class="card-t"><b>' + esc(x.m.titulo) + '</b><small>' + esc(String(x.m.texto).slice(0, 80)) + '</small></span></a><button type="button" class="icon-btn mm-c" data-mm="' + x.i + '" aria-label="Copiar ' + esc(x.m.titulo) + '">📋</button></div>';
        }).join('') + '</div>';
      }).join('') : '<p class="empty-msg">Nenhum modelo ainda. Crie um ou salve a partir de uma <a href="#/modelos/evolucao">evolução</a>.</p>');
    $app.querySelectorAll('[data-mm]').forEach(function (b) { b.onclick = function () { var m = meusModelos()[+b.getAttribute('data-mm')]; if (m) copiarTexto(m.texto); }; });
  }
  function viewModeloEditar(i) {
    var l = meusModelos(), idx = i != null && i !== '' && l[+i] ? +i : -1, m = idx >= 0 ? l[idx] : { titulo: '', pasta: '', texto: '' };
    setHeader(idx >= 0 ? 'Editar modelo' : 'Novo modelo', true);
    var pastas = l.map(function (x) { return x.pasta; }).filter(function (v, k, a) { return v && a.indexOf(v) === k; });
    $app.innerHTML = '<div class="field"><label for="mm-t">Nome</label><input class="txt" id="mm-t" type="text" value="' + esc(m.titulo) + '" placeholder="Ex.: Evolução UTI — Dr. X"></div>' +
      '<div class="field"><label for="mm-p">Pasta</label><input class="txt" id="mm-p" type="text" list="mm-pl" value="' + esc(m.pasta || '') + '" placeholder="Ex.: Evoluções, Receitas, Orientações"><datalist id="mm-pl">' + pastas.map(function (p) { return '<option value="' + esc(p) + '">'; }).join('') + '</datalist></div>' +
      '<div class="field"><label for="mm-x">Texto</label><textarea id="mm-x" class="ev-t" rows="14">' + esc(m.texto) + '</textarea></div>' +
      '<div class="ref-btns"><button type="button" class="btn" id="mm-salvar">💾 Salvar</button><button type="button" class="btn sm ghost" id="mm-copiar">📋 Copiar</button>' + (idx >= 0 ? '<button type="button" class="btn sm ghost dangerb" id="mm-excluir">🗑️ Excluir</button>' : '') + '</div>' +
      '<p class="note">Não guarde dados que identifiquem pacientes nos modelos.</p>';
    function v(id) { return document.getElementById(id).value; }
    document.getElementById('mm-copiar').onclick = function () { copiarTexto(v('mm-x')); };
    document.getElementById('mm-salvar').onclick = function () {
      var t = v('mm-t').trim(), x = v('mm-x'); if (!t) { toast('Dê um nome ao modelo.', true); document.getElementById('mm-t').focus(); return; } if (!x.trim()) { toast('O texto está vazio.', true); return; }
      var l2 = meusModelos(), n = { titulo: t, pasta: v('mm-p').trim(), texto: x }; if (idx >= 0 && l2[idx]) l2[idx] = n; else l2.push(n);
      store.set('modelos', l2); toast('Modelo salvo.'); location.hash = '#/modelos/meus';
    };
    var ex = document.getElementById('mm-excluir');
    if (ex) ex.onclick = function () { ask({ titulo: 'Excluir modelo', msg: 'Excluir “' + m.titulo + '”?', ok: 'Excluir', perigo: true }).then(function (ok) { if (!ok) return; var l2 = meusModelos(); l2.splice(idx, 1); store.set('modelos', l2); location.hash = '#/modelos/meus'; }); };
  }

  // ---- Diluições: drogas e soluções ----
  function viewDiluicoes(f) {
    setHeader('Diluições', true);
    var filtro = f === 'drogas' || f === 'solucoes' ? f : 'todos';
    var drogas = [['#/infusao', '🫀', 'Drogas vasoativas e sedação', 'Diluição padrão e mcg/kg/min ↔ mL/h', 'view:infusao'], ['#/infusao/heparina', '🩸', 'Heparina em bomba', '25.000 UI/250 mL · UI/kg/h', ''], ['#/droga/enoxaparina', '💉', 'Enoxaparina', 'Dose por peso e ajuste renal', 'droga:enoxaparina'],
      ['#/infusao/amiodarona', '❤️', 'Amiodarona', 'Ataque e manutenção', ''], ['#/droga/adenosina', '⚡', 'Adenosina', 'Bolus rápido e flush', 'droga:adenosina'], ['#/infusao/insulina', '🧪', 'Insulina regular em bomba', '1 UI/mL · UI/h', ''],
      ['#/aplicacao', '💉', 'Aplicação de medicamentos', 'Reconstituição, diluição, vias e tempo', 'view:aplicacao'], ['#/compatibilidade', '🔗', 'Compatibilidade em Y', 'Pares de medicamentos', 'view:compat'], ['#/hipodermoclise', '💧', 'Hipodermóclise', 'O que pode e como', 'view:hipo']];
    var solucoes = [['#/infusao/custom', '✏️', 'Solução personalizada', 'Monte a sua: quantidade, volume e dose', '']].concat(D.INFUSIONS.map(function (x) { return ['#/infusao/' + x.id, '🧴', x.nome, x.solucao, '']; }))
      .concat(CALCS.filter(function (c) { return c.cat === 'solucoes'; }).map(function (c) { return ['#/calc/' + c.id, c.icon, c.title, c.desc, 'calc:' + c.id]; }));
    function bloco(t, ic, arr) { return '<div class="urg-h"><h2>' + ic + ' ' + t + '</h2><span class="urg-n">' + arr.length + '</span></div><div class="list">' + arr.map(function (c) { return card(c[0], c[1], c[2], c[3], c[4] || undefined); }).join('') + '</div>'; }
    $app.innerHTML = '<div class="conv-g" role="tablist" aria-label="Filtrar">' + [['todos', 'Todos'], ['drogas', 'Drogas'], ['solucoes', 'Soluções']].map(function (x) {
        return '<a role="tab" href="#/diluicoes/' + x[0] + '" class="pill' + (x[0] === filtro ? ' on' : '') + '" aria-selected="' + (x[0] === filtro) + '">' + x[1] + '</a>'; }).join('') + '</div>' +
      (filtro !== 'solucoes' ? bloco('Drogas', '💊', drogas) : '') + (filtro !== 'drogas' ? bloco('Soluções padronizadas e cálculos', '🧴', solucoes) : '') +
      '<p class="note">Diluições de referência. Siga a padronização da farmácia da sua instituição e confira a bula.</p>';
  }

  function viewChoque() {
    setHeader('Choque — checklist rápido', true);
    var CQ = window.Choque, st = store.get('choque', null) || { inicio: null, marcados: {}, tipo: '' };
    if (!st.marcados) st.marcados = {};
    function hora(iso) { return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
    function salvar() { store.set('choque', st); }
    function render() {
      var peso = +store.get('peso', 0) || 0, tipo = CQ.TIPOS.filter(function (t) { return t.id === st.tipo; })[0];
      var total = CQ.itens().length, feitos = CQ.itens().filter(function (i) { return st.marcados[i]; }).length;
      $app.innerHTML = '<div class="head-row"><p class="lead">Roteiro único para o paciente em choque: reconhecer, estabilizar, identificar o tipo, tratar e reavaliar. Cada item marcado guarda o horário para o registro.</p>' + favButton('view:choque') + '</div>' +
        '<div class="alert warn">⚕️ Apoio à equipe. Condutas, doses e metas seguem a prescrição médica e o protocolo da instituição.</div>' +
        '<div class="cq-topo">' + (st.inicio ? '<span class="cq-ini">⏱️ Início às <b>' + hora(st.inicio) + '</b> · ' + feitos + '/' + total + ' itens</span>' : '<button type="button" class="btn" id="cq-iniciar">▶ Iniciar atendimento (marca o horário)</button>') + '</div>' +
        '<div class="sec cq-calc"><h3>🧮 Contas rápidas</h3><div class="row2">' +
          '<div class="field"><label for="cq-fc">FC</label><div class="input-wrap"><input id="cq-fc" type="text" inputmode="decimal" value="' + esc(st.fc || '') + '"><span class="unit">bpm</span></div></div>' +
          '<div class="field"><label for="cq-pas">PAS</label><div class="input-wrap"><input id="cq-pas" type="text" inputmode="decimal" value="' + esc(st.pas || '') + '"><span class="unit">mmHg</span></div></div></div>' +
          '<div class="field"><label for="cq-peso">Peso</label><div class="input-wrap"><input id="cq-peso" type="text" inputmode="decimal" value="' + (peso > 0 ? esc(String(peso).replace('.', ',')) : '') + '"><span class="unit">kg</span></div></div>' +
          '<div id="cq-res" aria-live="polite"></div></div>' +
        CQ.ETAPAS.map(function (e, n) {
          return '<h3 class="sub-h">' + e.ic + ' ' + (n + 1) + '. ' + esc(e.t) + '</h3><ul class="checks cq-l">' + e.itens.map(function (i) {
            var t = st.marcados[i[0]];
            return '<li><label><input type="checkbox" data-cq="' + i[0] + '"' + (t ? ' checked' : '') + '> <span>' + esc(i[1]) + '</span>' + (t ? ' <small class="cq-h">' + hora(t) + '</small>' : '') + '</label></li>';
          }).join('') + '</ul>' + (e.id === 'estabilizar' ? '<h3 class="sub-h">🔎 Qual o tipo provável?</h3><div class="am-chips">' + CQ.TIPOS.map(function (t) {
            return '<button type="button" class="am-chip' + (t.id === st.tipo ? ' on' : '') + '" data-cq-tipo="' + t.id + '"><span>' + t.ic + '</span><b>' + esc(t.nome) + '</b><small>' + esc(t.pistas) + '</small></button>';
          }).join('') + '</div>' + (tipo ? '<div class="sec cq-tipo"><h3>' + tipo.ic + ' ' + esc(tipo.nome) + '</h3><p>' + esc(tipo.conduta) + '</p><div class="ref-btns">' +
            tipo.links.map(function (l) { return '<a class="btn sm ghost" href="' + l[0] + '">' + esc(l[1]) + ' ›</a>'; }).join('') + '</div></div>' : '') : '');
        }).join('') +
        '<div class="ref-btns"><a class="btn sm ghost" href="#/infusao/noradrenalina">🫀 Noradrenalina em bomba</a><a class="btn sm ghost" href="#/calc/pam">🩺 PAM</a><a class="btn sm ghost" href="#/calc/debito-urinario">🚻 Débito urinário</a><a class="btn sm ghost" href="#/gasometria">🧪 Gasometria</a></div>' +
        '<div id="cq-tp"></div>' +
        '<button type="button" class="btn ghost dangerb" id="cq-novo">Novo atendimento (apaga este registro)</button>' +
        '<details class="sec"><summary><b>📚 Fontes</b></summary><ul class="fontes">' + CQ.FONTES.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>' +
          '<p class="note">Os valores-alvo são os mesmos dos protocolos de sepse e de choque hipovolêmico do app. Texto resumido próprio do Plantonista.</p></details>' +
        revisaoLinha('choque') + '<div class="ref-btns">' + reportarHtml('Checklist do choque') + '</div>';
      contas();
      porTexto(document.getElementById('cq-tp'), feitos || st.inicio ? CQ.registro(st, hora) : '', true);
      var ini = document.getElementById('cq-iniciar'); if (ini) ini.onclick = function () { st.inicio = new Date().toISOString(); salvar(); render(); };
      $app.querySelectorAll('[data-cq]').forEach(function (c) {
        c.onchange = function () {
          var k = c.getAttribute('data-cq');
          if (c.checked) { st.marcados[k] = new Date().toISOString(); if (!st.inicio) st.inicio = st.marcados[k]; } else delete st.marcados[k];
          salvar(); var y = window.scrollY; render(); window.scrollTo(0, y);
        };
      });
      $app.querySelectorAll('[data-cq-tipo]').forEach(function (b) { b.onclick = function () { var t = b.getAttribute('data-cq-tipo'); st.tipo = st.tipo === t ? '' : t; salvar(); var y = window.scrollY; render(); window.scrollTo(0, y); }; });
      ['cq-fc', 'cq-pas', 'cq-peso'].forEach(function (id) { document.getElementById(id).oninput = contas; });
      document.getElementById('cq-novo').onclick = function () {
        ask({ titulo: 'Novo atendimento', msg: 'Apagar o registro atual do choque neste aparelho?', ok: 'Apagar' }).then(function (ok) { if (!ok) return; st = { inicio: null, marcados: {}, tipo: '' }; store.del('choque'); render(); toast('Registro apagado'); });
      };
    }
    function contas() {
      var fc = num(document.getElementById('cq-fc').value), pas = num(document.getElementById('cq-pas').value), pw = num(document.getElementById('cq-peso').value);
      st.fc = document.getElementById('cq-fc').value; st.pas = document.getElementById('cq-pas').value; salvar();
      if (pw > 0) store.set('peso', pw);
      var ic = CQ.indiceChoque(fc, pas), vol = CQ.volumeSepse(pw), res = [];
      if (ic) res.push({ label: 'Índice de choque (FC ÷ PAS)', value: fmt(ic, 2), main: true, sub: ic > 1 ? 'Acima de 1: sugere choque significativo' : 'Até 1' });
      if (pas > 0 && pas < 90) res.push({ label: 'PAS', value: fmt(pas, 0), unit: 'mmHg', sub: 'Hipotensão (PAS < 90)' });
      if (vol) res.push({ label: 'Sepse com hipotensão ou lactato ≥ 4: 30 mL/kg', value: fmt(vol, 0), unit: 'mL de cristaloide', sub: 'Nas primeiras 3 h, reavaliando após cada bolus (conforme prescrição)' });
      document.getElementById('cq-res').innerHTML = res.length ? resultsHtml({ results: res }) : '<p class="note">Informe FC e PAS para o índice de choque e o peso para o volume de referência da sepse.</p>';
    }
    render();
  }

  // ---- Antimicrobianos: tipo de infecção + bactéria + resistências → indicações ----
  function viewAntimicrobianos() {
    setHeader('Antibióticos e resistência', true);
    var AM = window.Antimicrobianos;
    var st = store.get('amEstado', { sitio: '', bact: '', r: {} });
    function existe(id) { return !!id && (id.indexOf('c-') === 0 ? CT.CAT.some(function (a) { return a[0] === id; }) : (D.DRUGS.some(function (d) { return d.id === id; }) || BX.EXTRAS.some(function (x) { return x.id === id; }))); }
    function opcao(o, cls, aviso) {
      var ap = o[0] && AM.APLICACAO[o[0]] && AM.APLICACAO[o[0]] !== '—' ? AM.APLICACAO[o[0]] : '';
      var nome = existe(o[0]) ? '<a href="#/droga/' + esc(o[0]) + '">' + esc(o[1]) + ' ›</a>' : '<b>' + esc(o[1]) + '</b>';
      return '<div class="am-op ' + cls + '"><div class="am-op-n">' + nome + '</div>' + (o[2] ? '<small>' + esc(o[2]) + '</small>' : '') +
        (aviso ? '<small class="am-av">⚠️ ' + esc(aviso) + '</small>' : '') + (ap && cls !== 'evitar' ? '<p class="am-ap">💉 ' + esc(ap) + '</p>' : '') + '</div>';
    }
    function chips(lista, sel, attr, extra) {
      return '<div class="am-chips">' + (extra || '') + lista.map(function (x) {
        return '<button type="button" class="am-chip' + (x.id === sel ? ' on' : '') + '" ' + attr + '="' + x.id + '"><span>' + x.icon + '</span><b>' + esc(x.nome) + '</b>' + (x.ex || x.germes ? '<small>' + esc(x.ex || x.germes) + '</small>' : '') + '</button>';
      }).join('') + '</div>';
    }
    function render() {
      var B = AM.BACTERIAS.filter(function (b) { return b.id === st.bact; })[0];
      var S = AM.SITIOS.filter(function (x) { return x.id === st.sitio; })[0];
      var h = '<p class="lead">Escolha o tipo de infecção e, se já houver cultura, a bactéria e as resistências do antibiograma. O app mostra as opções geralmente ativas, o que evitar, a precaução e como aplicar.</p>' +
        '<div class="alert warn">⚕️ Apoio para a enfermagem entender o antibiograma e preparar o cuidado. A escolha, a dose e a duração são do médico com a CCIH, conforme o antibiograma, o local da infecção, a função renal e as alergias.</div>' +
        '<h3 class="sub-h">1. Tipo de infecção</h3>' + chips(AM.SITIOS, st.sitio, 'data-sit', '<button type="button" class="am-chip' + (!st.sitio ? ' on' : '') + '" data-sit=""><span>❔</span><b>Não definido</b><small>Ver só pela bactéria</small></button>') +
        '<h3 class="sub-h">2. Bactéria isolada na cultura</h3>' + chips(AM.BACTERIAS, st.bact, 'data-bac', '<button type="button" class="am-chip' + (!st.bact ? ' on' : '') + '" data-bac=""><span>⏳</span><b>Ainda sem cultura</b><small>Tratamento empírico</small></button>');
      if (B && B.perguntas.length) {
        h += '<h3 class="sub-h">3. Resistências no antibiograma</h3><div class="am-perg">' + B.perguntas.map(function (q) {
          if (q.se && !st.r[q.se]) return '';
          if (q.tipo === 'sel') return '<label class="am-q am-sel"><span>' + esc(q.txt) + '</span><select data-q="' + q.id + '">' + q.opts.map(function (o) { return '<option value="' + o[0] + '"' + (st.r[q.id] === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>';
          return '<label class="am-q"><input type="checkbox" data-q="' + q.id + '"' + (st.r[q.id] ? ' checked' : '') + '><span>' + esc(q.txt) + '</span></label>';
        }).join('') + '</div>';
      }
      h += '<div id="am-res">';
      if (B) {
        var pid = AM.perfil(B.id, st.r), P = AM.PERFIS[pid], pr = AM.PRECAUCAO[P.prec];
        var ok = [], fora = [];
        P.ativos.forEach(function (o) { var v = AM.noSitio(o[0], st.sitio); (v.ok ? ok : fora).push([o, v.aviso]); });
        h += '<section class="am-card"><small class="am-tag">PERFIL IDENTIFICADO</small><h2 class="am-t">' + esc(P.nome) + '</h2>' + (S ? '<p class="am-sit">' + S.icon + ' ' + esc(S.nome) + '</p>' : '') +
          '<div class="am-prec am-prec-' + P.prec + '"><b>🛡️ ' + esc(pr[0]) + '</b><small>' + esc(pr[1]) + '</small></div>' +
          '<h3 class="sub-h">✅ Geralmente ativos' + (S ? ' neste tipo de infecção' : '') + '</h3><div class="am-ops">' + ok.map(function (x) { return opcao(x[0], 'ativo', x[1]); }).join('') + '</div>' +
          (fora.length ? '<h3 class="sub-h">🚫 Ativos, mas não indicados neste local</h3><div class="am-ops">' + fora.map(function (x) { return opcao(x[0], 'fora', x[1]); }).join('') + '</div>' : '') +
          '<h3 class="sub-h">⛔ Geralmente inativos ou a evitar</h3><div class="am-ops">' + P.evitar.map(function (o) { return opcao(o, 'evitar'); }).join('') + '</div>' +
          (P.notas.length || (S && S.notas.length) ? '<h3 class="sub-h">📝 Observações</h3><ul class="pcr-list">' + P.notas.concat(S ? S.notas : []).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' : '') + '</section>';
      } else if (S) {
        h += '<section class="am-card"><small class="am-tag">TRATAMENTO EMPÍRICO USUAL</small><h2 class="am-t">' + S.icon + ' ' + esc(S.nome) + '</h2><p class="am-sit">Germes mais prováveis: ' + esc(S.germes) + '</p>' +
          '<h3 class="sub-h">💊 Opções usuais (conforme diretrizes e o perfil local)</h3><div class="am-ops">' + S.empirico.map(function (o) { return opcao(o, 'ativo'); }).join('') + '</div>' +
          '<h3 class="sub-h">📝 Observações</h3><ul class="pcr-list">' + S.notas.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' +
          '<p class="note">Quando sair a cultura, marque a bactéria acima para ajustar (descalonar) o tratamento.</p></section>';
      } else h += '<p class="empty-msg">Escolha o tipo de infecção ou a bactéria para ver as indicações.</p>';
      h += '<details class="sec"><summary><b>🩺 Antes de iniciar qualquer antibiótico</b></summary><ul class="pcr-list">' + AM.GERAL.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul></details>' +
        '<details class="sec"><summary><b>📚 Fontes</b></summary><ul class="fontes">' + AM.FONTES.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></details>' +
        '<div class="ref-btns"><a class="btn sm ghost" href="#/protocolo/sepse">🫀 Protocolo de sepse</a><a class="btn sm ghost" href="#/classes/J">🧭 Antimicrobianos por classe</a><a class="btn sm ghost" href="#/compatibilidade">🔗 Compatibilidade em Y</a></div></div>';
      $app.innerHTML = h;
      $app.querySelectorAll('[data-sit]').forEach(function (b) { b.onclick = function () { st.sitio = b.getAttribute('data-sit'); salvar(); }; });
      $app.querySelectorAll('[data-bac]').forEach(function (b) { b.onclick = function () { var nb = b.getAttribute('data-bac'); if (nb !== st.bact) st.r = {}; st.bact = nb; salvar(); }; });
      $app.querySelectorAll('[data-q]').forEach(function (c) {
        c.onchange = function () { var q = c.getAttribute('data-q'); st.r[q] = c.type === 'checkbox' ? c.checked : c.value; salvar(); var res = document.getElementById('am-res'); if (res) res.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      });
    }
    function salvar() { var y = window.scrollY; store.set('amEstado', st); render(); window.scrollTo(0, y); }
    render();
  }

  // =================== Conteúdo de enfermagem, governança e instituição ===================
  var CO = window.Conteudo, ED = window.Editorial.EDITORIAL;

  // ---- relato de erro (sem dados de paciente) ----
  function reportarHtml(ctx) { return '<button type="button" class="btn sm ghost rep-btn" data-reportar="' + esc(ctx) + '">🚩 Reportar erro neste conteúdo</button>'; }
  function revisaoLinha(id) {
    var rv = id && R.REVISOES[id];
    return '<p class="rev-linha">' + (rv ? '✅ Revisado por <b>' + esc(rv.por || rv.nome || '') + '</b>' + (rv.registro ? ' (' + esc(rv.registro) + ')' : '') + (rv.data ? ' em ' + esc(fmtData(rv.data)) : '')
      : '🕓 Revisão profissional: <b>pendente</b>') + ' · conteúdo v' + esc(ED.versao) + ' · <a href="#/conteudo">como revisamos</a></p>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-reportar]');
    if (!b) return;
    var ctx = b.getAttribute('data-reportar');
    ask({ titulo: 'Reportar erro', msg: 'Descreva o problema (sem dados de paciente). O relato inclui a tela e a versão do conteúdo.', input: true, ph: 'Ex.: diluição diferente da bula, dose errada, texto confuso', ok: 'Gerar relato' }).then(function (t) {
      if (t == null) return;
      var txt = 'Relato de erro — Plantonista\nConteúdo: ' + ctx + '\nTela: ' + location.hash + '\nVersão do conteúdo: ' + ED.versao + ' (' + ED.data + ')\nData: ' + new Date().toLocaleString('pt-BR') +
        '\n\nDescrição: ' + (t.trim() || '(sem descrição)') + '\n\nNavegador: ' + navigator.userAgent;
      if (ED.contato && /@/.test(ED.contato)) location.href = 'mailto:' + ED.contato + '?subject=' + encodeURIComponent('Erro no Plantonista — ' + ctx) + '&body=' + encodeURIComponent(txt);
      else if (ED.contato) { window.open(ED.contato, '_blank', 'noopener'); copiarTexto(txt); }
      else compartilharTexto(txt, 'Relato de erro — Plantonista');
    });
  });

  // ---- registro local de erros técnicos (só no aparelho; sem dados de paciente) ----
  function logErro(msg) {
    try { var l = JSON.parse(localStorage.getItem('enfcalc.erros') || '[]'); l.unshift({ t: new Date().toISOString(), r: location.hash.split('/').slice(0, 2).join('/'), m: String(msg).slice(0, 200) }); localStorage.setItem('enfcalc.erros', JSON.stringify(l.slice(0, 30))); } catch (e) { /* ok */ }
  }
  window.addEventListener('error', function (e) { logErro(e.message + (e.filename ? ' @ ' + e.filename.split('/').pop() + ':' + e.lineno : '')); });
  window.addEventListener('unhandledrejection', function (e) { logErro('Promise: ' + (e.reason && e.reason.message || e.reason)); });

  // ---- POPs ----
  function viewPOPs() {
    setHeader('POPs de enfermagem', true);
    var cats = []; CO.POPS.forEach(function (p) { if (cats.indexOf(p.cat) < 0) cats.push(p.cat); });
    $app.innerHTML = '<p class="lead">Procedimentos operacionais padrão resumidos: material, passo a passo e cuidados. Use junto com o POP da sua instituição.</p>' +
      '<div class="search"><input id="popq" type="search" placeholder="Buscar procedimento…" autocomplete="off" aria-label="Buscar procedimento"></div><div id="popl"></div>';
    var q = document.getElementById('popq');
    function render() {
      var t = norm(q.value.trim());
      document.getElementById('popl').innerHTML = cats.map(function (c) {
        var ps = CO.POPS.filter(function (p) { return p.cat === c && (!t || norm(p.nome + ' ' + p.passos.join(' ')).indexOf(t) >= 0); });
        return ps.length ? '<h3 class="sub-h">' + esc(c) + '</h3><div class="list">' + ps.map(function (p) { return card('#/pop/' + p.id, p.icon, p.nome, p.passos.length + ' passos · ' + p.material.length + ' itens de material', 'pop:' + p.id); }).join('') + '</div>' : '';
      }).join('') || '<p class="empty-msg">Nenhum procedimento encontrado.</p>';
    }
    addVoz(q); q.oninput = render; render();
  }
  function viewPOP(id) {
    var p = CO.POPS.filter(function (x) { return x.id === id; })[0];
    if (!p) return viewNotFound();
    setHeader(p.nome, true);
    $app.innerHTML = '<section class="hero"><div class="hero-top"><span class="hero-ic">' + p.icon + '</span><div class="hero-t"><h2 class="hero-n">' + esc(p.nome) + '</h2><span class="hero-classe">' + esc(p.cat) + '</span></div>' + favButton('pop:' + p.id) + '</div>' + revisaoLinha('pop:' + p.id) + '</section>' +
      '<div class="sec"><h3>🧰 Material</h3><ul class="checks">' + p.material.map(function (m, i) { return '<li><label><input type="checkbox"> ' + esc(m) + '</label></li>'; }).join('') + '</ul></div>' +
      '<div class="sec"><h3>👣 Passo a passo</h3><ol class="steps">' + p.passos.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol></div>' +
      '<div class="sec alerta-sec"><h3>⚠️ Cuidados</h3><ul class="pcr-list">' + p.cuidados.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>' +
      '<p class="note">Fonte: ' + esc(p.fonte) + ' Texto resumido próprio do Plantonista.</p><div class="ref-btns">' + reportarHtml('POP: ' + p.nome) + '</div>';
  }

  // ---- Processo de Enfermagem (Resolução COFEN 736/2024) ----
  function viewPE() {
    setHeader('Processo de Enfermagem', true);
    var st = store.get('peEstado', { focos: [], ref: '' });
    function render() {
      var areas = []; CO.FOCOS.forEach(function (f) { if (areas.indexOf(f.area) < 0) areas.push(f.area); });
      var sel = CO.FOCOS.filter(function (f) { return st.focos.indexOf(f.id) >= 0; });
      $app.innerHTML = '<p class="lead">Monte o plano de cuidados: marque os focos identificados na avaliação e o app gera metas e prescrição de enfermagem com aprazamento, prontas para copiar para o prontuário.</p>' +
        '<details class="sec"><summary><b>As 5 etapas (Resolução COFEN 736/2024)</b></summary><ol class="steps">' + CO.ETAPAS_PE.map(function (e) { return '<li><b>' + esc(e[0]) + ':</b> ' + esc(e[1]) + '</li>'; }).join('') + '</ol></details>' +
        '<div class="alert info">Os focos usam linguagem comum. Para o <b>diagnóstico de enfermagem formal</b>, use a taxonomia adotada pela sua instituição (ex.: NANDA-I, CIPE).</div>' +
        '<h3 class="sub-h">1. Focos de cuidado identificados</h3>' + areas.map(function (a) {
          return '<p class="pe-area">' + esc(a) + '</p><div class="pe-focos">' + CO.FOCOS.filter(function (f) { return f.area === a; }).map(function (f) {
            return '<label class="am-q' + (st.focos.indexOf(f.id) >= 0 ? ' on' : '') + '"><input type="checkbox" data-foco="' + f.id + '"' + (st.focos.indexOf(f.id) >= 0 ? ' checked' : '') + '><span><b>' + esc(f.nome) + '</b><small>' + esc(f.indicadores.join(' · ')) + '</small></span></label>';
          }).join('') + '</div>';
        }).join('') +
        '<h3 class="sub-h">2. Plano gerado</h3>' + (sel.length ?
          '<div class="esc-acoes"><input id="pe-ref" type="text" placeholder="Leito / identificação (opcional)" value="' + esc(st.ref || '') + '" aria-label="Leito"><button class="btn sm" id="pe-copy" type="button">📋 Copiar plano</button><button class="btn sm ghost" id="pe-limpar" type="button">Limpar</button></div>' +
          sel.map(function (f) {
            return '<section class="am-card pe-card"><small class="am-tag">FOCO DE CUIDADO</small><h2 class="am-t">' + esc(f.nome) + '</h2>' +
              '<p class="pe-l"><b>Evidências a registrar:</b> ' + esc(f.indicadores.join('; ')) + '.</p><p class="pe-l"><b>Resultado esperado:</b> ' + esc(f.metas.join('; ')) + '.</p>' +
              '<p class="pe-l"><b>Prescrição de enfermagem:</b></p><ul class="pcr-list">' + f.intervencoes.map(function (i) { return '<li>' + esc(i[0]) + ' — <i>' + esc(i[1]) + '</i></li>'; }).join('') + '</ul></section>';
          }).join('') + '<p class="note">Plano de apoio: ajuste ao paciente, valide com o enfermeiro responsável e registre conforme o sistema da instituição. Nada é enviado para fora do aparelho.</p>'
          : '<p class="empty-msg">Marque pelo menos um foco de cuidado.</p>') +
        '<div class="ref-btns">' + reportarHtml('Processo de Enfermagem') + '</div>';
      $app.querySelectorAll('[data-foco]').forEach(function (c) { c.onchange = function () { var id = c.getAttribute('data-foco'); st.focos = st.focos.filter(function (x) { return x !== id; }); if (c.checked) st.focos.push(id); store.set('peEstado', st); var y = scrollY; render(); scrollTo(0, y); }; });
      var cp = document.getElementById('pe-copy');
      if (cp) {
        document.getElementById('pe-ref').oninput = function () { st.ref = this.value; store.set('peEstado', st); };
        cp.onclick = function () {
          var txt = 'PLANO DE CUIDADOS DE ENFERMAGEM — ' + new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) + (st.ref ? ' — ' + st.ref : '') + '\n' +
            sel.map(function (f, i) { return '\n' + (i + 1) + '. ' + f.nome.toUpperCase() + '\nEvidências: ' + f.indicadores.join('; ') + '.\nResultado esperado: ' + f.metas.join('; ') + '.\nPrescrição de enfermagem:\n' + f.intervencoes.map(function (x) { return '  - ' + x[0] + ' (' + x[1] + ')'; }).join('\n'); }).join('\n');
          copiarTexto(txt);
        };
        document.getElementById('pe-limpar').onclick = function () { st = { focos: [], ref: '' }; store.set('peEstado', st); render(); };
      }
    }
    render();
  }

  // ---- Valores laboratoriais ----
  function viewLab() {
    setHeader('Valores laboratoriais', true);
    $app.innerHTML = '<p class="lead">Faixas de referência usuais para adultos. Os valores variam conforme o método, o laboratório, a idade e o sexo: <b>use sempre a referência impressa no laudo</b>.</p>' +
      '<div class="search"><input id="labq" type="search" placeholder="Buscar exame (ex.: potássio, INR, lactato)…" autocomplete="off" aria-label="Buscar exame"></div><div id="labl"></div>' +
      '<div class="ref-btns"><a class="btn sm ghost" href="#/calc/anion-gap">⚖️ Ânion gap</a><a class="btn sm ghost" href="#/calc/calcio-corrigido">🦴 Cálcio corrigido</a><a class="btn sm ghost" href="#/calc/sodio-corrigido">🍭 Sódio corrigido</a>' + reportarHtml('Valores laboratoriais') + '</div>';
    var q = document.getElementById('labq');
    function render() {
      var t = norm(q.value.trim()), grupos = [];
      CO.LAB.forEach(function (l) { if (grupos.indexOf(l[0]) < 0) grupos.push(l[0]); });
      document.getElementById('labl').innerHTML = grupos.map(function (g) {
        var ls = CO.LAB.filter(function (l) { return l[0] === g && (!t || norm(l[1] + ' ' + l[0]).indexOf(t) >= 0); });
        return ls.length ? '<h3 class="sub-h">' + esc(g) + '</h3><div class="lab-t">' + ls.map(function (l) { return '<div class="lab-r"><span>' + esc(l[1]) + '</span><b>' + esc(l[2]) + '</b></div>'; }).join('') + '</div>' : '';
      }).join('') || '<p class="empty-msg">Nenhum exame encontrado.</p>';
    }
    addVoz(q); q.oninput = render; render();
  }

  // ---- ECG básico ----
  function viewECG() {
    setHeader('ECG básico', true);
    $app.innerHTML = '<p class="lead">Leitura sistemática e reconhecimento dos principais ritmos. Apoio ao reconhecimento: a interpretação final é médica.</p><a class="btn ghost sim-btn" href="#/monitor">🎓 Ver os ritmos no simulador</a>' +
      '<div class="sec"><h3>📏 Valores normais e papel</h3>' + CO.ECG_NORMAIS.map(function (n) { return '<div class="lab-r"><span>' + esc(n[0]) + '</span><b>' + esc(n[1]) + '</b></div>'; }).join('') + '</div>' +
      '<div class="sec"><h3>🧭 Leitura em 5 passos</h3><ol class="steps"><li>Frequência (regular? 300 ÷ quadrados grandes).</li><li>Ritmo: regular ou irregular?</li><li>Onda P antes de cada QRS?</li><li>PR e QRS (estreito &lt; 0,12 s ou largo?).</li><li>Segmento ST e onda T (supra ou infra?).</li></ol></div>' +
      '<h3 class="sub-h">Ritmos</h3><div class="am-ops">' + CO.RITMOS_ECG.map(function (r) {
        return '<div class="am-op ativo"><div class="am-op-n"><b>' + esc(r.nome) + '</b> ' + (function () { var t = window.Graficos.ECG_TIPOS.filter(function (x) { return x[1] === r.nome; })[0]; return t ? '<a class="mon-link" href="#/monitor/' + t[0] + '">🖥️ ver no monitor</a>' : ''; })() + '</div><small>' + esc(r.como) + '</small><p class="am-ap">➡️ ' + esc(r.fazer) + (r.prot ? ' <a href="#/protocolo/' + r.prot + '">Ver protocolo ›</a>' : '') + '</p></div>';
      }).join('') + '</div><div class="ref-btns"><a class="btn sm ghost" href="#/pop/ecg">📈 Como fazer o ECG de 12 derivações</a>' + reportarHtml('ECG básico') + '</div>' +
      '<p class="note">Fonte: SBC — Diretriz sobre análise e emissão de laudos eletrocardiográficos (2016); AHA ACLS. Texto resumido próprio.</p>';
  }

  // ---- Pacote da instituição (B2B): protocolos locais, contatos e observações por medicamento ----
  function loadInst() { var i = store.get('instituicao', null); return i && i.nome ? i : null; }
  var INST_EXEMPLO = { formato: 'enfcalc-instituicao-1', nome: 'Hospital Exemplo', versao: '2026-01', responsavel: 'Comissão de Farmácia e Terapêutica',
    contatos: [['CCIH', 'Ramal 1234'], ['Farmácia clínica', 'Ramal 2345'], ['Time de resposta rápida', 'Ramal 3456']],
    protocolos: [{ titulo: 'Exemplo — Protocolo institucional de sepse', texto: 'Texto do protocolo local.\nCada linha vira um parágrafo.' }],
    medicamentos: { vancomicina: 'Exemplo: na instituição, diluir em 250 mL de SF 0,9% e infundir em 2 h; nível sérico no 3º dia.' } };
  function viewInstituicao() {
    setHeader('Minha instituição', true);
    var I = loadInst();
    $app.innerHTML = '<p class="lead">Carregue o pacote da sua instituição: protocolos locais, contatos (CCIH, farmácia, time de resposta rápida) e padrões próprios por medicamento, que aparecem nas fichas. Fica só neste aparelho.</p>' +
      (I ? '<section class="am-card"><small class="am-tag">PACOTE CARREGADO</small><h2 class="am-t">🏥 ' + esc(I.nome) + '</h2><p class="am-sit">Versão ' + esc(I.versao || '—') + (I.responsavel ? ' · ' + esc(I.responsavel) : '') + '</p>' +
        ((I.contatos || []).length ? '<h3 class="sub-h">📞 Contatos</h3>' + I.contatos.map(function (c) { return '<div class="lab-r"><span>' + esc(c[0]) + '</span><b>' + esc(c[1]) + '</b></div>'; }).join('') : '') +
        ((I.protocolos || []).length ? '<h3 class="sub-h">📑 Protocolos da instituição</h3><div class="list">' + I.protocolos.map(function (p, i) { return card('#/protocolo-local/' + i, '🏥', p.titulo, 'Protocolo institucional'); }).join('') + '</div>' : '') +
        (Object.keys(I.medicamentos || {}).length ? '<p class="note">' + Object.keys(I.medicamentos).length + ' medicamento(s) com padrão da instituição (aparece na ficha).</p>' : '') +
        '<button class="btn ghost" id="inst-del" type="button">Remover pacote</button></section>' : '<div class="alert info">Nenhum pacote carregado.</div>') +
      '<div class="sec"><h3>📥 Carregar pacote (.json)</h3><p>Arquivo preparado pela comissão de farmácia, CCIH ou educação permanente.</p><label class="btn file-btn">Escolher arquivo<input type="file" id="inst-file" accept=".json,application/json"></label>' +
      '<p><button type="button" class="linklike" id="inst-modelo">Baixar modelo de pacote</button></p></div>';
    document.getElementById('inst-file').onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var d = JSON.parse(rd.result);
          if (d.formato !== 'enfcalc-instituicao-1' || !d.nome) throw new Error('Arquivo não é um pacote institucional do Plantonista.');
          var limpo = { formato: d.formato, nome: String(d.nome).slice(0, 120), versao: String(d.versao || '').slice(0, 40), responsavel: String(d.responsavel || '').slice(0, 120),
            contatos: (d.contatos || []).slice(0, 30).map(function (c) { return [String(c[0]).slice(0, 60), String(c[1]).slice(0, 80)]; }),
            protocolos: (d.protocolos || []).slice(0, 100).map(function (p) { return { titulo: String(p.titulo).slice(0, 140), texto: String(p.texto || '').slice(0, 20000) }; }), medicamentos: {} };
          Object.keys(d.medicamentos || {}).slice(0, 500).forEach(function (k) { limpo.medicamentos[String(k).slice(0, 80)] = String(d.medicamentos[k]).slice(0, 2000); });
          if (!store.set('instituicao', limpo)) throw new Error('Não foi possível gravar no aparelho.');
          toast('Pacote de ' + limpo.nome + ' carregado.'); viewInstituicao();
        } catch (err) { toast(err instanceof SyntaxError ? 'Arquivo inválido.' : err.message, true); }
      };
      rd.readAsText(f);
    };
    document.getElementById('inst-modelo').onclick = function () { salvarArquivo(JSON.stringify(INST_EXEMPLO, null, 2), 'modelo-pacote-instituicao.json', 'Modelo de pacote institucional'); };
    var del = document.getElementById('inst-del');
    if (del) del.onclick = function () { ask({ titulo: 'Remover pacote', msg: 'Remover o pacote da instituição deste aparelho?', ok: 'Remover', perigo: true }).then(function (s) { if (s) { store.del('instituicao'); viewInstituicao(); } }); };
  }
  function viewProtocoloLocal(i) {
    var I = loadInst(), p = I && I.protocolos[+i];
    if (!p) return viewNotFound();
    setHeader(p.titulo, true);
    $app.innerHTML = '<div class="alert info">🏥 Protocolo da instituição <b>' + esc(I.nome) + '</b> (versão ' + esc(I.versao || '—') + '). Conteúdo de responsabilidade da instituição.</div>' +
      '<div class="sec">' + p.texto.split(/\n+/).map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') + '</div>';
  }
  function instMedHtml(id) {
    var I = loadInst(), t = I && I.medicamentos && I.medicamentos[id];
    return t ? '<div class="alert info inst-med">🏥 <b>Padrão de ' + esc(I.nome) + ':</b> ' + esc(t) + '</div>' : '';
  }

  // ---- Conteúdo, revisão, privacidade e regulatório ----
  function viewConteudo() {
    setHeader('Conteúdo e revisão', true);
    var conf = { ok: 0, ajustado: 0, parcial: 0, 'sem-fonte': 0 };
    Object.keys(BX.CONFERENCIA).forEach(function (k) { conf[BX.CONFERENCIA[k].st]++; });
    var nRev = Object.keys(R.REVISOES).length, erros = []; try { erros = JSON.parse(localStorage.getItem('enfcalc.erros') || '[]'); } catch (e) { /* ok */ }
    $app.innerHTML = '<section class="am-card"><small class="am-tag">VERSÃO DO CONTEÚDO</small><h2 class="am-t">v' + esc(ED.versao) + '</h2><p class="am-sit">Atualizado em ' + esc(fmtData(ED.data)) + '</p></section>' +
      '<h3 class="sub-h">👥 Conselho editorial</h3>' + (ED.conselho.length ? '<div class="list">' + ED.conselho.map(function (c) { return '<div class="card"><span class="card-ic">🩺</span><span class="card-t"><b>' + esc(c.nome) + '</b><small>' + esc(c.funcao + ' · ' + c.registro + ' · ' + c.area) + '</small></span></div>'; }).join('') + '</div>'
        : '<div class="alert warn">⚠️ <b>Em formação.</b> Nenhum profissional assinou ainda a revisão do conteúdo. Até lá, as fichas mostram "revisão profissional: pendente". Funções previstas:<ul class="pcr-list">' + ED.funcoesPrevistas.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></div>') +
      '<h3 class="sub-h">🔍 Situação da revisão</h3><div class="pcr-cont"><span><b>' + nRev + '</b>revisões profissionais</span><span><b>' + conf.ok + '</b>fichas conferidas</span><span><b>' + (conf.ajustado + conf.parcial) + '</b>ajustadas/parciais</span><span><b>' + conf['sem-fonte'] + '</b>sem fonte</span></div>' +
      '<p class="note">"Conferidas" = posologia conferida automaticamente com bula FDA/DailyMed ou Manual MSD (ver <a href="#/conferencia">relatório</a>). Não substitui a revisão de profissional habilitado nem a bula brasileira.</p>' +
      '<h3 class="sub-h">📝 Como o conteúdo é revisado</h3><ol class="steps">' + ED.processo.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ol>' +
      '<h3 class="sub-h">🗂️ Histórico de versões</h3>' + ED.historico.map(function (h) { return '<div class="lab-r"><span>v' + esc(h[1]) + ' · ' + esc(fmtData(h[0])) + '</span><b>' + esc(h[2]) + '</b></div>'; }).join('') +
      '<h3 class="sub-h">🔒 Privacidade (LGPD)</h3><div class="sec"><p>O Plantonista <b>não tem servidor nem coleta dados</b>: paciente, registros, agenda, avaliações e maletas ficam só neste aparelho e só saem se você copiar, compartilhar ou exportar. Não há cadastro, rastreamento nem anúncios. Use identificação mínima (ex.: número do leito) e apague os dados ao fim do plantão em <a href="#/sobre">Sobre</a>.</p></div>' +
      '<h3 class="sub-h">⚖️ Natureza do aplicativo</h3><div class="sec"><p>Ferramenta de <b>apoio e consulta</b> para profissionais de saúde. Não substitui prescrição, bula, protocolo institucional nem julgamento clínico. O enquadramento regulatório (Anvisa — software como dispositivo médico) está em avaliação.</p></div>' +
      '<h3 class="sub-h">🧯 Erros técnicos registrados neste aparelho</h3>' + (erros.length ? '<div class="sec">' + erros.slice(0, 10).map(function (e) { return '<p class="note">' + esc(new Date(e.t).toLocaleString('pt-BR') + ' · ' + e.r + ' · ' + e.m) + '</p>'; }).join('') + '<button class="btn sm ghost" id="err-copy" type="button">📋 Copiar para enviar ao suporte</button></div>' : '<p class="note">Nenhum erro técnico registrado. 👍</p>') +
      '<div class="ref-btns">' + reportarHtml('Geral') + '</div>';
    var ec = document.getElementById('err-copy');
    if (ec) ec.onclick = function () { copiarTexto('Erros técnicos Plantonista v' + ED.versao + '\n' + erros.map(function (e) { return e.t + ' ' + e.r + ' ' + e.m; }).join('\n')); };
  }

  // =================== Urgência, emergência e UTI: ventilador, códigos, gasometria, queimados, monitor e treino ===================
  var U = window.UTI, GR = window.Graficos, timersView = [];
  function limparTimersView() { timersView.forEach(clearInterval); timersView = []; if (GR) GR.pararTudo(); }
  function faixa(id, rot, min, max, passo, val, unid) {
    return '<label class="faixa"><span class="faixa-l">' + esc(rot) + '</span><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + passo + '" value="' + val + '"><output id="' + id + '-o">' + String(val).replace('.', ',') + '</output><small>' + esc(unid || '') + '</small></label>';
  }
  function disp(rot, id, unid) { return '<div class="vm-d"><small>' + esc(rot) + '</small><b id="' + id + '">—</b><i>' + esc(unid) + '</i></div>'; }

  // ---------------- Ventilador mecânico ----------------
  function viewVentilador() {
    setHeader('Simulador · Ventilação', true);
    var st = store.get('vmEstado', { modo: 'vcv', vt: 420, pinsp: 14, fr: 16, ti: 1.0, peep: 8, fio2: 40, pausa: 0.2, pulmao: 'normal', C: 50, R: 10, altura: 170, sexo: 'm' });
    $app.innerHTML = '<p class="lead">Simulador de ventilação mecânica: ajuste os parâmetros e o pulmão e veja as curvas de pressão, fluxo e volume ciclo a ciclo, a mecânica respiratória e os alarmes de ventilação protetora.</p>' +
      '<section class="vm-tela"><div class="vm-topo"><span class="vm-modo" id="vm-modo-t">VCV</span><span id="vm-pulmao-t"></span><span class="vm-led" id="vm-led"></span></div>' +
        '<div class="vm-grid"><canvas id="vm-cv" aria-label="Curvas do ventilador: pressão, fluxo e volume"></canvas><div class="vm-num">' +
          disp('Ppico', 'd-ppico', 'cmH₂O') + disp('Pplat', 'd-pplat', 'cmH₂O') + disp('PEEP', 'd-peep', 'cmH₂O') + disp('ΔP', 'd-dp', 'cmH₂O') +
          disp('VT', 'd-vt', 'mL') + disp('VT/kg', 'd-vtkg', 'mL/kg PP') + disp('FR', 'd-fr', 'irpm') + disp('V̇E', 'd-ve', 'L/min') + disp('I:E', 'd-ie', '') + disp('Cst', 'd-cst', 'mL/cmH₂O') + disp('FiO₂', 'd-fio2', '%') + disp('Const. tempo', 'd-tau', 's') +
        '</div></div><div id="vm-alarmes" class="vm-alarmes" role="status" aria-live="polite"></div></section>' +
      '<div class="vm-ctrl"><div class="sec"><h3>⚙️ Ajustes do ventilador</h3>' +
        '<div class="seg" role="radiogroup" aria-label="Modo"><label class="seg-opt"><input type="radio" name="vm-modo" value="vcv"' + (st.modo === 'vcv' ? ' checked' : '') + '><span>Volume (VCV)</span></label><label class="seg-opt"><input type="radio" name="vm-modo" value="pcv"' + (st.modo === 'pcv' ? ' checked' : '') + '><span>Pressão (PCV)</span></label></div>' +
        '<div id="vm-vcv">' + faixa('vm-vt', 'Volume corrente', 200, 800, 10, st.vt, 'mL') + faixa('vm-pausa', 'Pausa inspiratória', 0, 0.5, 0.05, st.pausa, 's') + '</div>' +
        '<div id="vm-pcv">' + faixa('vm-pinsp', 'Pressão inspiratória (acima da PEEP)', 5, 35, 1, st.pinsp, 'cmH₂O') + '</div>' +
        faixa('vm-fr', 'Frequência respiratória', 6, 40, 1, st.fr, 'irpm') + faixa('vm-ti', 'Tempo inspiratório', 0.5, 2, 0.1, st.ti, 's') + faixa('vm-peep', 'PEEP', 0, 24, 1, st.peep, 'cmH₂O') + faixa('vm-fio2', 'FiO₂', 21, 100, 1, st.fio2, '%') + '</div>' +
      '<div class="sec"><h3>🫁 Paciente</h3><div class="am-chips">' + Object.keys(U.PULMOES).map(function (k) { return '<button type="button" class="am-chip' + (st.pulmao === k ? ' on' : '') + '" data-pulmao="' + k + '"><span>🫁</span><b>' + esc(U.PULMOES[k].nome) + '</b><small>C ' + U.PULMOES[k].C + ' · R ' + U.PULMOES[k].R + '</small></button>'; }).join('') + '</div>' +
        faixa('vm-c', 'Complacência', 10, 100, 1, st.C, 'mL/cmH₂O') + faixa('vm-r', 'Resistência', 4, 40, 1, st.R, 'cmH₂O/L/s') +
        '<div class="row2"><label class="faixa"><span class="faixa-l">Altura</span><input type="number" id="vm-alt" min="100" max="220" value="' + st.altura + '" inputmode="numeric"><small>cm</small></label>' +
        '<div class="seg" role="radiogroup" aria-label="Sexo"><label class="seg-opt"><input type="radio" name="vm-sexo" value="m"' + (st.sexo === 'm' ? ' checked' : '') + '><span>Masc.</span></label><label class="seg-opt"><input type="radio" name="vm-sexo" value="f"' + (st.sexo === 'f' ? ' checked' : '') + '><span>Fem.</span></label></div></div>' +
        '<p class="note" id="vm-pp"></p></div></div>' +
      '<div class="sec"><h3>🧮 Ajustes rápidos</h3><div class="row2"><label class="faixa"><span class="faixa-l">PaCO₂ atual</span><input type="number" id="vm-paco2" value="55" inputmode="decimal"></label><label class="faixa"><span class="faixa-l">PaCO₂ desejada</span><input type="number" id="vm-alvo" value="40" inputmode="decimal"></label></div><p id="vm-frnova" class="res-s"></p>' +
        '<div class="row2"><label class="faixa"><span class="faixa-l">FR espontânea (TRE)</span><input type="number" id="vm-frs" value="28" inputmode="decimal"></label><label class="faixa"><span class="faixa-l">VT espontâneo (mL)</span><input type="number" id="vm-vts" value="350" inputmode="decimal"></label></div><p id="vm-irrs" class="res-s"></p></div>' +
      '<div class="sec"><h3>📋 Tabela PEEP × FiO₂ (ARDSNet, PEEP baixa)</h3><div class="peep-t">' + U.PEEP_FIO2.map(function (x) { return '<div><small>FiO₂</small><b>' + String(x[0]).replace('.', ',') + '</b><small>PEEP ' + x[1] + '</small></div>'; }).join('') + '</div></div>' +
      '<div class="sec"><h3>🚨 Dessaturou no ventilador? DOPE</h3>' + U.DOPE.map(function (d) { return '<div class="dope"><b>' + d[0] + '</b><span><b>' + esc(d[1]) + '</b><small>' + esc(d[2]) + '</small></span></div>'; }).join('') + '</div>' +
      '<details class="sec"><summary><b>✅ Critérios para teste de respiração espontânea (desmame)</b></summary><ul class="checks">' + U.DESMAME.map(function (d) { return '<li><label><input type="checkbox"> ' + esc(d) + '</label></li>'; }).join('') + '</ul></details>' +
      '<div class="ref-btns"><a class="btn sm ghost" href="#/sri">🫁 Intubação (SRI)</a><a class="btn sm ghost" href="#/calc/relacao-pf">📊 Relação P/F</a><a class="btn sm ghost" href="#/gasometria">🧪 Gasometria</a><a class="btn sm ghost" href="#/protocolo/pav">🛡️ Prevenção de PAV</a>' + reportarHtml('Ventilação mecânica') + '</div>' +
      '<p class="note">Simulador educacional com modelo pulmonar simplificado (um compartimento). Fontes: Diretrizes Brasileiras de Ventilação Mecânica (AMIB/SBPT, 2013), ARDSNet. Ajustes reais conforme a equipe e o protocolo da UTI.</p>';
    var $ = function (id) { return document.getElementById(id); }, atual = null;
    function ler() {
      st.modo = $app.querySelector('input[name=vm-modo]:checked').value;
      ['vt', 'pausa', 'pinsp', 'fr', 'ti', 'peep', 'fio2'].forEach(function (k) { st[k] = +$('vm-' + k).value; $('vm-' + k + '-o').textContent = String(st[k]).replace('.', ','); });
      st.C = +$('vm-c').value; st.R = +$('vm-r').value; $('vm-c-o').textContent = st.C; $('vm-r-o').textContent = st.R;
      st.altura = +$('vm-alt').value; st.sexo = $app.querySelector('input[name=vm-sexo]:checked').value;
    }
    function atualizar() {
      ler(); store.set('vmEstado', st);
      $('vm-vcv').hidden = st.modo !== 'vcv'; $('vm-pcv').hidden = st.modo !== 'pcv';
      var p = { modo: st.modo, vt: st.vt, pinsp: st.pinsp, fr: st.fr, ti: st.ti, peep: st.peep, pausa: st.pausa, C: st.C, R: st.R }, r = U.ventilar(p), pp = U.pesoPredito(st.altura, st.sexo);
      atual = { p: p, r: r };
      if (!r) return;
      $('vm-modo-t').textContent = st.modo === 'vcv' ? 'VCV · volume controlado' : 'PCV · pressão controlada';
      $('vm-pulmao-t').textContent = U.PULMOES[st.pulmao] ? U.PULMOES[st.pulmao].nome : 'Pulmão personalizado';
      var setv = function (id, v, d) { $(id).textContent = v == null ? '—' : fmt(v, d); };
      setv('d-ppico', r.ppico, 0); setv('d-pplat', r.pplat, 0); setv('d-peep', st.peep, 0); setv('d-dp', r.dp, 0); setv('d-vt', r.vt, 0); setv('d-vtkg', pp ? r.vt / pp : null, 1);
      setv('d-fr', st.fr, 0); setv('d-ve', r.ve, 1); $('d-ie').textContent = '1:' + fmt(r.ie, 1); setv('d-cst', r.cst, 0); setv('d-fio2', st.fio2, 0); setv('d-tau', r.tau, 2);
      $('vm-pp').textContent = pp ? 'Peso predito ' + fmt(pp, 1) + ' kg → VT protetor 6 mL/kg = ' + fmt(pp * 6, 0) + ' mL (faixa 4–8: ' + fmt(pp * 4, 0) + '–' + fmt(pp * 8, 0) + ' mL).' : '';
      var al = U.alarmesVent(r, pp);
      $('vm-alarmes').innerHTML = al.length ? al.map(function (a) { return '<div class="vm-al vm-al-' + a[0] + '">' + (a[0] === 'bad' ? '🔴 ' : '🟡 ') + esc(a[1]) + '</div>'; }).join('') : '<div class="vm-al vm-al-ok">🟢 Parâmetros dentro das metas de ventilação protetora.</div>';
      ['d-pplat', 'd-dp', 'd-vtkg'].forEach(function (id) { $(id).parentNode.classList.remove('alto'); });
      if (r.pplat > 30) $('d-pplat').parentNode.classList.add('alto');
      if (r.dp > 15) $('d-dp').parentNode.classList.add('alto');
      if (pp && r.vt / pp > 8) $('d-vtkg').parentNode.classList.add('alto');
      var fr = U.frParaPaCO2(st.fr, num($('vm-paco2').value), num($('vm-alvo').value));
      $('vm-frnova').textContent = fr ? 'FR necessária ≈ ' + fmt(fr, 0) + ' irpm (FR atual × PaCO₂ atual ÷ PaCO₂ desejada), mantendo o VT.' : '';
      var ir = U.irrs(num($('vm-frs').value), num($('vm-vts').value));
      $('vm-irrs').textContent = ir ? 'Índice de respiração rápida e superficial (FR/VT) = ' + fmt(ir, 0) + (ir < 105 ? ' — favorável ao desmame (< 105)' : ' — desfavorável (≥ 105)') : '';
    }
    $app.querySelectorAll('.vm-ctrl input, #vm-paco2, #vm-alvo, #vm-frs, #vm-vts').forEach(function (i) { i.addEventListener('input', function () { if (i.id === 'vm-c' || i.id === 'vm-r') { st.pulmao = ''; $app.querySelectorAll('[data-pulmao]').forEach(function (b) { b.classList.remove('on'); }); } atualizar(); }); });
    $app.querySelectorAll('[data-pulmao]').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-pulmao'); st.pulmao = k; $('vm-c').value = U.PULMOES[k].C; $('vm-r').value = U.PULMOES[k].R; $app.querySelectorAll('[data-pulmao]').forEach(function (x) { x.classList.toggle('on', x === b); }); atualizar(); }; });
    atualizar();
    GR.ventilador($('vm-cv'), function () { return atual; }, function () { var l = $('vm-led'); if (l) { l.classList.remove('pisca'); void l.offsetWidth; l.classList.add('pisca'); } });
  }

  // ---------------- Códigos de emergência ----------------
  function loadCodigos() { return store.get('codigos', {}); }
  function viewCodigos() {
    setHeader('Códigos de emergência', true);
    var cs = loadCodigos();
    $app.innerHTML = '<p class="lead">Acione o código e o app cronometra as metas de tempo, registra o horário de cada etapa e gera o resumo para o prontuário.</p>' +
      '<div class="cod-grid">' + Object.keys(U.CODIGOS).map(function (k) {
        var c = U.CODIGOS[k], s = cs[k], ativo = s && s.inicio && !s.fim;
        return '<a class="cod-tile' + (ativo ? ' ativo' : '') + '" href="#/codigo/' + k + '"><span class="cod-ic">' + c.icon + '</span><b>' + esc(c.nome) + '</b><small>' + (ativo ? '⏱️ EM ANDAMENTO · ' + Math.floor((Date.now() - s.inicio) / 60000) + ' min' : c.passos.length + ' metas de tempo') + '</small></a>';
      }).join('') + '</div><div class="ref-btns"><a class="btn sm ghost" href="#/pcr">🚨 Modo PCR</a></div>';
  }
  function viewCodigo(id) {
    var C0 = U.CODIGOS[id]; if (!C0) return viewNotFound();
    setHeader(C0.nome, true);
    var cs = loadCodigos(), s = cs[id];
    function salvar() { cs[id] = s; store.set('codigos', cs); }
    if (!s || !s.inicio) {
      $app.innerHTML = '<section class="cod-hero"><span class="cod-ic">' + C0.icon + '</span><h2>' + esc(C0.nome) + '</h2><p>' + esc(C0.inicio) + '</p></section>' +
        (C0.ultimoBem ? '<div class="field"><label for="cod-uvb">Último momento em que o paciente foi visto bem (sem sintomas)</label><input type="time" id="cod-uvb" value="' + new Date().toTimeString().slice(0, 5) + '"></div>' : '') +
        '<div class="field"><label for="cod-ini">Hora zero</label><input type="time" id="cod-ini" value="' + new Date().toTimeString().slice(0, 5) + '"></div>' +
        '<button class="btn pcr-start" id="cod-go" type="button">▶ ACIONAR ' + esc(C0.nome.toUpperCase()) + '</button>' +
        '<div class="sec"><h3>⏱️ Metas</h3><ul class="pcr-list">' + C0.passos.map(function (p) { return '<li>' + esc(p[1]) + (p[2] != null ? ' — <b>até ' + p[2] + ' min</b>' : '') + '</li>'; }).join('') + '</ul></div>' +
        '<p class="note">Fonte: ' + esc(C0.fonte) + '. <a href="#/protocolo/' + C0.prot + '">Ver protocolo completo</a>.</p>';
      document.getElementById('cod-go').onclick = function () {
        var padrao = new Date().toTimeString().slice(0, 5);
        function hora(v) { if (!v || v === padrao) return Date.now(); var m = /^(\d{2}):(\d{2})$/.exec(v || ''); if (!m) return Date.now(); var d = new Date(); d.setHours(+m[1], +m[2], 0, 0); if (d.getTime() > Date.now() + 60000) d.setDate(d.getDate() - 1); return d.getTime(); }
        s = { inicio: hora(document.getElementById('cod-ini').value), feitos: {}, fim: null };
        if (C0.ultimoBem) s.uvb = hora(document.getElementById('cod-uvb').value);
        salvar(); try { navigator.vibrate && navigator.vibrate(120); } catch (e) { /* ok */ } viewCodigo(id);
      };
      return;
    }
    function min(ts) { return (ts - s.inicio) / 60000; }
    function hhmmT(ts) { return new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
    $app.innerHTML = '<section class="cod-run"><div><small>' + esc(C0.nome) + (s.fim ? ' · ENCERRADO' : ' · EM ANDAMENTO') + '</small><b id="cod-tempo">00:00</b><small>desde a hora zero (' + hhmmT(s.inicio) + ')</small></div>' +
        (s.uvb ? '<div class="cod-janelas" id="cod-jan"></div>' : '') + '</section>' +
      '<div class="cod-passos" id="cod-passos"></div>' +
      '<div class="sec"><h3>📝 Lembretes</h3><ul class="pcr-list">' + C0.extras.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="ref-btns"><button class="btn" id="cod-copy" type="button">📋 Copiar resumo</button>' + (s.fim ? '' : '<button class="btn ghost" id="cod-fim" type="button">⏹ Encerrar</button>') +
        '<button class="btn ghost" id="cod-novo" type="button">🔄 Novo acionamento</button><a class="btn sm ghost" href="#/protocolo/' + C0.prot + '">📑 Protocolo</a></div>' +
      '<p class="note">Fonte das metas: ' + esc(C0.fonte) + '.</p>';
    function render() {
      var agora = s.fim || Date.now(), dm = min(agora), sec = Math.floor((agora - s.inicio) / 1000);
      document.getElementById('cod-tempo').textContent = (sec >= 3600 ? Math.floor(sec / 3600) + ':' : '') + String(Math.floor(sec / 60) % 60).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
      if (s.uvb) {
        var h = (agora - s.uvb) / 3600000;
        document.getElementById('cod-jan').innerHTML = [['Trombólise', 4.5], ['Trombectomia', 6], ['Trombectomia (selecionados)', 24]].map(function (j) {
          var rest = j[1] - h; return '<span class="' + (rest <= 0 ? 'fora' : rest < 1 ? 'quase' : 'ok') + '"><small>' + j[0] + '</small><b>' + (rest > 0 ? Math.floor(rest) + 'h' + String(Math.round((rest % 1) * 60)).padStart(2, '0') : 'fora da janela') + '</b></span>';
        }).join('');
      }
      document.getElementById('cod-passos').innerHTML = C0.passos.map(function (p) {
        var f = s.feitos[p[0]], stt = U.statusMeta(dm, p[2], f != null ? min(f) : null);
        return '<div class="cod-p st-' + stt + '"><div class="cod-p-t"><b>' + esc(p[1]) + '</b>' + (p[3] ? '<small>' + esc(p[3]) + '</small>' : '') +
          '<small class="cod-meta">' + (p[2] != null ? 'Meta: até ' + p[2] + ' min' : '') + (f != null ? ' · feito às ' + hhmmT(f) + ' (' + Math.round(min(f)) + ' min)' : stt === 'atraso' ? ' · ATRASADO' : p[2] != null ? ' · faltam ' + Math.max(0, Math.ceil(p[2] - dm)) + ' min' : '') + '</small></div>' +
          (s.fim ? '' : '<button type="button" class="btn sm' + (f != null ? ' ghost' : '') + '" data-passo="' + p[0] + '">' + (f != null ? 'Desfazer' : '✓ Feito') + '</button>') + '</div>';
      }).join('');
      $app.querySelectorAll('[data-passo]').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-passo'); if (s.feitos[k] != null) delete s.feitos[k]; else s.feitos[k] = Date.now(); salvar(); render(); }; });
    }
    render();
    if (!s.fim) timersView.push(setInterval(function () { if (document.getElementById('cod-tempo')) render(); }, 1000));
    document.getElementById('cod-copy').onclick = function () {
      var txt = C0.nome.toUpperCase() + ' — ' + new Date(s.inicio).toLocaleDateString('pt-BR') + '\nHora zero: ' + hhmmT(s.inicio) + (s.uvb ? ' · Último momento visto bem: ' + hhmmT(s.uvb) : '') + (s.fim ? ' · Encerrado: ' + hhmmT(s.fim) : '') + '\n' +
        C0.passos.map(function (p) { var f = s.feitos[p[0]]; return '- ' + p[1] + ': ' + (f != null ? hhmmT(f) + ' (' + Math.round(min(f)) + ' min' + (p[2] != null ? (min(f) <= p[2] ? ', dentro da meta' : ', FORA da meta de ' + p[2] + ' min') : '') + ')' : 'não registrado'); }).join('\n') +
        '\n\nRegistro de apoio gerado pelo Plantonista; transcrever para o prontuário.';
      copiarTexto(txt);
    };
    var fim = document.getElementById('cod-fim'); if (fim) fim.onclick = function () { s.fim = Date.now(); salvar(); limparTimersView(); viewCodigo(id); };
    document.getElementById('cod-novo').onclick = function () { ask({ titulo: 'Novo acionamento', msg: 'Apagar este registro e iniciar outro? Copie o resumo antes.', ok: 'Novo', perigo: true }).then(function (sim) { if (sim) { delete cs[id]; store.set('codigos', cs); limparTimersView(); viewCodigo(id); } }); };
  }

  // ---------------- Gasometria ----------------
  function viewGasometria() {
    setHeader('Interpretar gasometria', true);
    var st = store.get('gasoEstado', { ph: '7,21', paco2: '24', hco3: '9,5', na: '138', cl: '102', alb: '', pao2: '', fio2: '' });
    var campos = [['ph', 'pH', ''], ['paco2', 'PaCO₂', 'mmHg'], ['hco3', 'HCO₃⁻', 'mEq/L'], ['na', 'Sódio (opcional)', 'mEq/L'], ['cl', 'Cloro (opcional)', 'mEq/L'], ['alb', 'Albumina (opcional)', 'g/dL'], ['pao2', 'PaO₂ (opcional)', 'mmHg'], ['fio2', 'FiO₂ (opcional)', '% ou 0–1']];
    $app.innerHTML = '<p class="lead">Digite a gasometria arterial e veja a interpretação passo a passo: distúrbio primário, compensação esperada, ânion gap e oxigenação.</p>' +
      '<form class="form gaso-f" onsubmit="return false">' + campos.map(function (c) { return '<div class="field"><label for="g-' + c[0] + '">' + esc(c[1]) + '</label><div class="input-wrap"><input id="g-' + c[0] + '" type="text" inputmode="decimal" value="' + esc(st[c[0]] || '') + '"><span class="unit">' + esc(c[2]) + '</span></div></div>'; }).join('') + '</form>' +
      '<div id="g-out" aria-live="polite"></div><div class="ref-btns"><a class="btn sm ghost" href="#/treino/gaso">🎓 Treinar com casos</a><a class="btn sm ghost" href="#/laboratorio">🧪 Valores de referência</a>' + reportarHtml('Interpretação de gasometria') + '</div>' +
      '<p class="note">Regras: Winter (PaCO₂ = 1,5 × HCO₃⁻ + 8 ± 2); alcalose metabólica PaCO₂ ≈ 40 + 0,7 × ΔHCO₃⁻; respiratória aguda/crônica (0,1/0,35 e 0,2/0,4 por mmHg); AG = Na − (Cl + HCO₃⁻), corrigido +2,5 × (4 − albumina). Apoio à interpretação; correlacionar com a clínica.</p>';
    function run() {
      var g = {}; campos.forEach(function (c) { st[c[0]] = document.getElementById('g-' + c[0]).value; g[c[0]] = num(st[c[0]]); }); store.set('gasoEstado', st);
      var r = U.gasometria(g), out = document.getElementById('g-out');
      if (!r) { out.innerHTML = resultsHtml(null); return; }
      out.innerHTML = '<section class="am-card gaso-r"><small class="am-tag">INTERPRETAÇÃO</small><h2 class="am-t">' + esc(r.nome) + '</h2>' +
        '<ol class="gaso-passos">' + r.passos.map(function (p) { return '<li><small>' + esc(p[0]) + '</small><b>' + esc(p[1]) + '</b></li>'; }).join('') + '</ol>' +
        (r.achados.length ? '<h3 class="sub-h">Conclusões</h3><ul class="pcr-list">' + r.achados.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' : '') + '</section>';
    }
    $app.querySelector('.gaso-f').addEventListener('input', run); run();
  }

  // ---------------- Queimados: mapa corporal ----------------
  function viewQueimados() {
    setHeader('Queimados: % de superfície', true);
    var st = store.get('queimEstado', { crianca: false, m: {}, peso: '' });
    var R = U.REGIOES_QUEIM;
    function forma(id, el) { return el.replace('<', '<' + '').replace(/^<(\w+)/, '<$1 data-reg="' + id + '" class="qreg"'); }
    var svg = '<svg viewBox="0 0 320 260" class="queim-svg" role="group" aria-label="Mapa corporal: toque nas regiões queimadas">' +
      '<text x="80" y="14" class="qtit">FRENTE</text><text x="240" y="14" class="qtit">COSTAS</text>' +
      // frente
      forma('cabeca', '<circle cx="80" cy="38" r="17"/>') + forma('tronco-a', '<rect x="56" y="58" width="48" height="74" rx="10"/>') + forma('perineo', '<rect x="72" y="132" width="16" height="10" rx="3"/>') +
      forma('msd', '<rect x="34" y="60" width="18" height="78" rx="8"/>') + forma('mse', '<rect x="108" y="60" width="18" height="78" rx="8"/>') +
      forma('mid', '<rect x="57" y="144" width="20" height="100" rx="9"/>') + forma('mie', '<rect x="83" y="144" width="20" height="100" rx="9"/>') +
      // costas
      forma('cabeca', '<circle cx="240" cy="38" r="17"/>') + forma('tronco-p', '<rect x="216" y="58" width="48" height="84" rx="10"/>') +
      forma('mse', '<rect x="194" y="60" width="18" height="78" rx="8"/>') + forma('msd', '<rect x="268" y="60" width="18" height="78" rx="8"/>') +
      forma('mie', '<rect x="217" y="144" width="20" height="100" rx="9"/>') + forma('mid', '<rect x="243" y="144" width="20" height="100" rx="9"/>') + '</svg>';
    $app.innerHTML = '<p class="lead">Toque nas regiões com queimadura de 2º ou 3º grau: 1 toque = região inteira, 2 toques = metade, 3 toques = limpar. Para áreas pequenas, a palma da mão do paciente ≈ 1%.</p>' +
      '<div class="seg" role="radiogroup" aria-label="Paciente"><label class="seg-opt"><input type="radio" name="q-tipo" value="a"' + (!st.crianca ? ' checked' : '') + '><span>Adulto (regra dos nove)</span></label><label class="seg-opt"><input type="radio" name="q-tipo" value="c"' + (st.crianca ? ' checked' : '') + '><span>Criança</span></label></div>' +
      '<section class="queim-card">' + svg + '<div class="queim-tot"><small>SUPERFÍCIE QUEIMADA</small><b id="q-pct">0%</b><span id="q-grav"></span></div></section>' +
      '<div id="q-lista"></div><div class="field"><label for="q-peso">Peso (para a reposição volêmica)</label><div class="input-wrap"><input id="q-peso" type="text" inputmode="decimal" value="' + esc(st.peso) + '"><span class="unit">kg</span></div></div><div id="q-park"></div>' +
      '<div class="ref-btns"><button class="btn ghost" id="q-limpar" type="button">Limpar</button><a class="btn sm ghost" id="q-calc" href="#/calc/parkland">🔥 Abrir na calculadora de Parkland</a><a class="btn sm ghost" href="#/protocolo/queimados">📑 Protocolo de queimados</a></div>' +
      '<p class="note">Regra dos nove (adulto) e regra dos nove pediátrica (cabeça 18%, cada membro inferior 14%). Para crianças, a tabela de Lund-Browder é mais precisa. Queimaduras de 1º grau não entram no cálculo.</p>';
    function render() {
      st.crianca = $app.querySelector('input[name=q-tipo]:checked').value === 'c'; st.peso = document.getElementById('q-peso').value;
      $app.querySelectorAll('.qreg').forEach(function (el) { var f = st.m[el.getAttribute('data-reg')] || 0; el.setAttribute('class', 'qreg' + (f === 1 ? ' q-inteira' : f > 0 ? ' q-metade' : '')); });
      var pct = U.scq(st.m, st.crianca);
      document.getElementById('q-pct').textContent = fmt(pct, 1) + '%';
      document.getElementById('q-grav').textContent = U.gravidadeQueim(pct, st.crianca);
      document.getElementById('q-lista').innerHTML = R.filter(function (r) { return st.m[r[0]]; }).map(function (r) { return '<div class="lab-r"><span>' + esc(r[1]) + (st.m[r[0]] < 1 ? ' (metade)' : '') + '</span><b>' + fmt(st.m[r[0]] * (st.crianca ? r[3] : r[2]), 1) + '%</b></div>'; }).join('');
      var peso = num(st.peso), out = '';
      if (peso > 0 && pct > 0) {
        var formulas = st.crianca ? [['Criança (3 mL/kg/%)', 3]] : [['ATLS adulto (2 mL/kg/%)', 2], ['Parkland clássica (4 mL/kg/%)', 4]];
        out = '<div class="am-ops">' + formulas.map(function (f) { var r = C.parkland(peso, pct, f[1]); return '<div class="am-op ativo"><div class="am-op-n"><b>' + f[0] + '</b></div><small>Total em 24 h: <b>' + fmt(r.total, 0) + ' mL</b> · metade nas primeiras 8 h: <b>' + fmt(r.mlH8, 0) + ' mL/h</b> · restante em 16 h: <b>' + fmt(r.mlH16, 0) + ' mL/h</b></small></div>'; }).join('') + '</div><p class="note">Contar o tempo a partir da hora da queimadura. Ajustar pela diurese (adulto 0,5 mL/kg/h; criança 1 mL/kg/h).</p>';
      }
      document.getElementById('q-park').innerHTML = out;
      store.set('queimEstado', st);
      try { sessionStorage.setItem('enfcalc.rasc.parkland', JSON.stringify({ peso: st.peso, scq: String(pct).replace('.', ','), f: st.crianca ? '3' : '2' })); } catch (e) { /* ok */ }
    }
    $app.querySelectorAll('.qreg').forEach(function (el) {
      el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button');
      var nome = (R.filter(function (r) { return r[0] === el.getAttribute('data-reg'); })[0] || [])[1]; el.setAttribute('aria-label', nome || '');
      function toggle() { var k = el.getAttribute('data-reg'), f = st.m[k] || 0; st.m[k] = f === 0 ? 1 : f === 1 ? 0.5 : 0; if (!st.m[k]) delete st.m[k]; render(); try { navigator.vibrate && navigator.vibrate(8); } catch (e) { /* ok */ } }
      el.addEventListener('click', toggle); el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    });
    $app.querySelectorAll('input[name=q-tipo]').forEach(function (i) { i.onchange = render; });
    document.getElementById('q-peso').oninput = render;
    document.getElementById('q-limpar').onclick = function () { st.m = {}; render(); };
    render();
  }

  // ---------------- Monitor cardíaco ----------------
  function viewMonitor(tipo) {
    var T = GR.ECG_TIPOS, atual = T.filter(function (x) { return x[0] === tipo; })[0] || T[0];
    setHeader('Simulador · Monitor', true);
    var info = CO.RITMOS_ECG.filter(function (r) { return r.nome === atual[1]; })[0];
    $app.innerHTML = '<section class="mon"><div class="mon-topo"><span>II</span><span>25 mm/s</span><span class="mon-fc"><small>FC</small><b id="mon-fc">' + (atual[2] ? atual[2] : '---') + '</b><i class="mon-cor" id="mon-cor">♥</i></span></div><canvas id="mon-cv" aria-label="Traçado de ECG simulado: ' + esc(atual[1]) + '"></canvas>' +
      '<div class="mon-base"><b id="mon-nome">' + esc(atual[1]) + '</b><button type="button" class="linklike" id="mon-esconder">ocultar nome (treino)</button><label class="mon-som"><input type="checkbox" id="mon-som"> 🔊 bip</label></div></section>' +
      (info ? '<div class="sec"><h3>🔎 Como reconhecer</h3><p>' + esc(info.como) + '</p><h3>➡️ O que fazer</h3><p>' + esc(info.fazer) + (info.prot ? ' <a href="#/protocolo/' + info.prot + '">Ver protocolo ›</a>' : '') + '</p></div>' : '') +
      '<h3 class="sub-h">Ritmos</h3><div class="am-chips mon-chips">' + T.map(function (x) { return '<a class="am-chip' + (x[0] === atual[0] ? ' on' : '') + '" href="#/monitor/' + x[0] + '"><span>📈</span><b>' + esc(x[1]) + '</b></a>'; }).join('') + '</div>' +
      '<div class="ref-btns"><a class="btn sm" href="#/treino/ritmo">🎓 Treinar: identifique o ritmo</a><a class="btn sm ghost" href="#/ecg">📈 ECG básico</a></div><p class="note">Traçados sintéticos para ensino; não substituem o ECG real.</p>';
    var cor = document.getElementById('mon-cor');
    var ctl = GR.monitorECG(document.getElementById('mon-cv'), atual[0], { som: false, onQRS: function () { cor.classList.remove('bate'); void cor.offsetWidth; cor.classList.add('bate'); } });
    document.getElementById('mon-som').onchange = function () { ctl.som(this.checked); };
    document.getElementById('mon-esconder').onclick = function () { var n = document.getElementById('mon-nome'); n.classList.toggle('oculto'); this.textContent = n.classList.contains('oculto') ? 'mostrar nome' : 'ocultar nome (treino)'; };
  }

  // ---------------- Treino (gamificado) ----------------
  function placar(modo) { var t = store.get('treino', {}); return t[modo] || { best: 0, total: 0, acertos: 0 }; }
  function salvaPlacar(modo, p) { var t = store.get('treino', {}); t[modo] = p; store.set('treino', t); }
  function viewTreino(modo) {
    if (!modo) {
      setHeader('Treino · Simulação', true);
      var mods = [['ritmo', '📈', 'Identifique o ritmo', 'Monitor ao vivo com 14 ritmos'], ['gaso', '🧪', 'Interprete a gasometria', 'Casos clínicos de distúrbio ácido-base'], ['calculo', '🧮', 'Cálculo rápido', 'Gotejamento, regra de três, bomba e DVA']];
      $app.innerHTML = '<p class="lead">Treine no plantão tranquilo ou na faculdade. Cada acerto soma pontos; a sequência de acertos vale recorde.</p><div class="cod-grid">' + mods.map(function (m) {
        var p = placar(m[0]); return '<a class="cod-tile" href="#/treino/' + m[0] + '"><span class="cod-ic">' + m[1] + '</span><b>' + esc(m[2]) + '</b><small>' + esc(m[3]) + '</small><small class="tr-rec">🏆 recorde ' + p.best + ' · ' + (p.total ? Math.round(p.acertos / p.total * 100) + '% de acerto' : 'novo') + '</small></a>';
      }).join('') + '</div>';
      return;
    }
    var nomes = { ritmo: 'Identifique o ritmo', gaso: 'Interprete a gasometria', calculo: 'Cálculo rápido' };
    if (!nomes[modo]) return viewNotFound();
    setHeader(nomes[modo], true);
    var P = placar(modo), seq = 0, q = null;
    $app.innerHTML = '<div class="tr-bar"><span>✅ <b id="tr-ac">' + P.acertos + '</b>/<b id="tr-tot">' + P.total + '</b></span><span>🔥 sequência <b id="tr-seq">0</b></span><span>🏆 <b id="tr-best">' + P.best + '</b></span></div><div id="tr-q"></div>';
    function contar(ok) {
      P.total++; if (ok) { P.acertos++; seq++; if (seq > P.best) P.best = seq; } else seq = 0;
      salvaPlacar(modo, P);
      ['ac', 'tot', 'seq', 'best'].forEach(function (k) { document.getElementById('tr-' + k).textContent = { ac: P.acertos, tot: P.total, seq: seq, best: P.best }[k]; });
      try { navigator.vibrate && navigator.vibrate(ok ? 30 : [60, 40, 60]); } catch (e) { /* ok */ }
    }
    function embaralha(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function opcoes(certa, todas) { return embaralha([certa].concat(embaralha(todas.filter(function (x) { return x !== certa; })).slice(0, 3))); }
    function feedback(ok, txt) { return '<div class="tr-fb ' + (ok ? 'ok' : 'erro') + '">' + (ok ? '✅ Correto! ' : '❌ Não foi dessa vez. ') + txt + '</div><button class="btn" id="tr-prox" type="button">Próxima ›</button>'; }
    function nova() {
      GR.pararTudo();
      var box = document.getElementById('tr-q'); if (!box) return;
      if (modo === 'ritmo') {
        var T = GR.ECG_TIPOS, x = T[Math.floor(Math.random() * T.length)], ops = opcoes(x[1], T.map(function (t) { return t[1]; }));
        box.innerHTML = '<section class="mon"><div class="mon-topo"><span>II</span><span>25 mm/s</span><span class="mon-fc"><small>FC</small><b>' + (x[2] || '---') + '</b></span></div><canvas id="tr-cv" aria-label="Traçado para identificar"></canvas></section>' +
          '<p class="tr-perg">Qual é o ritmo?</p><div class="tr-ops">' + ops.map(function (o) { return '<button type="button" class="btn ghost tr-op" data-op="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div><div id="tr-fb"></div>';
        GR.monitorECG(document.getElementById('tr-cv'), x[0], {});
        responder(function (o) { var ok = o === x[1], inf = CO.RITMOS_ECG.filter(function (r) { return r.nome === x[1]; })[0]; contar(ok); return feedback(ok, '<b>' + esc(x[1]) + '.</b> ' + (inf ? esc(inf.como) : '')); }, x[1]);
      } else if (modo === 'gaso') {
        var c = U.CASOS_GASO[Math.floor(Math.random() * U.CASOS_GASO.length)], NM = { 'acidose-metabolica': 'Acidose metabólica', 'acidose-respiratoria': 'Acidose respiratória', 'alcalose-metabolica': 'Alcalose metabólica', 'alcalose-respiratoria': 'Alcalose respiratória', 'mista-acidose': 'Acidose mista', 'mista-alcalose': 'Alcalose mista' };
        var certa = NM[c.resp], ops2 = opcoes(certa, Object.keys(NM).map(function (k) { return NM[k]; }));
        box.innerHTML = '<section class="am-card"><small class="am-tag">GASOMETRIA ARTERIAL</small><div class="gaso-val"><span>pH <b>' + c.ph.toFixed(2).replace('.', ',') + '</b></span><span>PaCO₂ <b>' + c.paco2 + '</b></span><span>HCO₃⁻ <b>' + String(c.hco3).replace('.', ',') + '</b></span>' + (c.na ? '<span>Na <b>' + c.na + '</b></span><span>Cl <b>' + c.cl + '</b></span>' : '') + '</div></section>' +
          '<p class="tr-perg">Qual o distúrbio principal?</p><div class="tr-ops">' + ops2.map(function (o) { return '<button type="button" class="btn ghost tr-op" data-op="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div><div id="tr-fb"></div>';
        responder(function (o) { var ok = o === certa, r = U.gasometria(c); contar(ok); return feedback(ok, '<b>' + esc(r.nome) + '.</b> ' + esc(c.dica) + ' ' + esc(r.achados.join(' '))); }, certa);
      } else {
        q = U.questaoCalculo();
        box.innerHTML = '<section class="am-card"><small class="am-tag">' + esc(q.tipo.toUpperCase()) + '</small><p class="tr-enun">' + esc(q.enun) + '</p></section>' +
          '<div class="field"><label for="tr-resp">Sua resposta (' + esc(q.unid) + ')</label><div class="row"><input id="tr-resp" type="text" inputmode="decimal" autocomplete="off"><button class="btn sm" id="tr-ok" type="button">Conferir</button></div></div><div id="tr-fb"></div>';
        var inp = document.getElementById('tr-resp'); inp.focus();
        function conferir() { var v = num(inp.value); if (!(v >= 0)) { toast('Digite um número.', true); return; } var ok = U.confereResposta(q.resp, v); contar(ok);
          document.getElementById('tr-fb').innerHTML = feedback(ok, 'Resposta: <b>' + fmt(q.resp, 1) + ' ' + esc(q.unid) + '</b>. ' + esc(q.dica) + '.'); document.getElementById('tr-ok').disabled = true; inp.disabled = true; document.getElementById('tr-prox').onclick = nova; document.getElementById('tr-prox').focus(); }
        document.getElementById('tr-ok').onclick = conferir; inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') conferir(); });
      }
    }
    function responder(fn, certa) {
      $app.querySelectorAll('.tr-op').forEach(function (b) {
        b.onclick = function () {
          var o = b.getAttribute('data-op');
          $app.querySelectorAll('.tr-op').forEach(function (x) { x.disabled = true; if (x.getAttribute('data-op') === certa) x.classList.add('certa'); else if (x === b) x.classList.add('errada'); });
          document.getElementById('tr-fb').innerHTML = fn(o);
          document.getElementById('tr-prox').onclick = nova; document.getElementById('tr-prox').focus();
        };
      });
    }
    nova();
  }

  // ---------------- Aba UTI: hub ----------------
  function simBanner(curto) {
    return '<a class="sim-banner" href="#/simuladores"><span class="sim-tag">SIMULAÇÃO</span><span class="sim-ic">🎓</span><span class="sim-t"><b>Simulação e treino</b><small>' +
      (curto ? 'Simuladores, casos e quiz — para estudo' : 'Área separada de estudo: simuladores, ' + window.Simulacao.CASOS.length + ' casos clínicos e quiz de ' + window.Simulacao.AREAS.length + ' áreas') + '</small></span><span class="chev">›</span></a>';
  }
  function pgHead(tipo, t, sub) { return window.Vivo ? window.Vivo.cabecalho(tipo, t, sub) : '<p class="lead">' + esc(sub) + '</p>'; }
  function viewUTI() {
    setHeader('UTI', false);
    var a = store.get('avmEstado', null), cs = store.get('codigos', {}), ativos = Object.keys(cs).filter(function (k) { return cs[k] && cs[k].inicio && !cs[k].fim; });
    $app.innerHTML =
      pgHead('pulmao', 'Terapia intensiva', 'Ferramentas para o paciente crítico, à beira do leito.') +
      '<a class="uti-hero" href="#/assistente-vm"><span class="uti-hero-ic">🫁</span><span class="uti-hero-t"><small>ASSISTENTE DO PACIENTE</small><b>Ventilação inicial e sedoanalgesia</b>' +
        '<span>' + (a && a.altura ? 'Último: ' + esc((U.CONDICOES[a.cond] || {}).nome || '') + ' · ' + esc((a.meds || []).map(function (k) { return U.MEDS_UTI[k].nome; }).join(', ') || 'sem medicações') : 'Dados do paciente → parâmetros do ventilador, VNI, alto fluxo, doses, vazões e alertas') + '</span></span><span class="chev">›</span></a>' +
      (ativos.length ? '<div class="alert bad">⏱️ ' + ativos.map(function (k) { return '<a href="#/codigo/' + k + '">' + esc(U.CODIGOS[k].nome) + ' em andamento</a>'; }).join(' · ') + '</div>' : '') +
      secT('🩺 Ferramentas do plantão') + '<div class="tiles">' +
        tileG('#/infusao', '🫀', 'Drogas vasoativas', 'mcg/kg/min ↔ mL/h', '#e11d48') + tileG('#/gasometria', '🧪', 'Gasometria', 'Interpretação passo a passo', '#a855f7') +
        tileG('#/codigos', '⏱️', 'Códigos', 'Sepse, AVC, IAM, Trauma', '#f59e0b') + tileG('#/queimados', '🔥', 'Queimados', 'Mapa corporal e Parkland', '#f97316') + '</div>' +
      '<div class="list">' +
        card('#/sri', '💉', 'Intubação — sequência rápida', 'Doses por peso e checklist', 'view:sri') + card('#/pcr', '🚨', 'Modo PCR guiado', 'Algoritmo AHA', 'view:pcr') +
        card('#/calc/relacao-pf', '🫁', 'Relação P/F', 'PaO₂/FiO₂', 'calc:relacao-pf') + card('#/calc/peso-predito', '📏', 'Peso predito', 'Para volume corrente', 'calc:peso-predito') +
        card('#/escala/rass', '📋', 'RASS', 'Sedação e agitação', 'escala:rass') + card('#/escala/cam-icu', '📋', 'CAM-ICU', 'Delirium', 'escala:cam-icu') +
        card('#/escala/bps', '📋', 'BPS', 'Dor no paciente ventilado', 'escala:bps') + card('#/escala/sofa', '📋', 'SOFA', 'Disfunção orgânica', 'escala:sofa') +
        card('#/protocolo/pav', '🛡️', 'Prevenção de PAV', 'Bundle do ventilador', 'prot:pav') + card('#/antimicrobianos', '🦠', 'Antibióticos e resistência', 'Infecção + antibiograma') +
        card('#/ecg', '💓', 'ECG básico', 'Valores normais e ritmos', 'view:ecg') + card('#/laboratorio', '🧪', 'Valores laboratoriais', 'Faixas de referência', 'view:lab') + '</div>';
  }

  // ---------------- Conta e assinatura ----------------
  var CT_ = window.Conta, LJ = window.Loja || { nativo: function () { return false; }, disponivel: function () { return false; }, linkGerenciar: function () { return ''; } };
  function contaChip() {
    if (CT_.modoDemo()) return '';
    var c = CT_.conta();
    if (!c) return '<a class="conta-chip" href="#/conta/entrar">👤 Entrar</a>';
    return '<a class="conta-chip' + (CT_.premiumDe(c) ? ' prem' : '') + '" href="#/conta">' + (CT_.premiumDe(c) ? '⭐ Premium' : '👤 ' + esc(String(c.nome || '').split(' ')[0] || 'Conta')) + '</a>';
  }
  function campo(id, rot, tipo, extra) { return '<div class="field"><label for="' + id + '">' + rot + '</label><input class="txt" id="' + id + '" type="' + tipo + '" ' + (extra || '') + '></div>'; }
  function msgConta(t, bad) { var el = document.getElementById('ct-msg'); if (el) el.innerHTML = t ? '<div class="alert ' + (bad ? 'bad' : 'ok') + '">' + esc(t) + '</div>' : ''; }
  function ocupado(btn, sim) { if (!btn) return; btn.disabled = sim; btn.classList.toggle('carregando', sim); }

  function viewPaywall(area) {
    setHeader('Conteúdo premium', true);
    var c = CT_.conta(), nomeArea = { ciencia: 'A Base técnico-científica', simuladores: 'A Simulação e treino', sim: 'A Simulação e treino', ventilador: 'O simulador de ventilação', monitor: 'O simulador de monitor', treino: 'O treino', droga: 'A ficha completa do medicamento', calc: 'Esta calculadora', escala: 'Esta escala', protocolo: 'Este protocolo', infusao: 'A infusão contínua', uti: 'A área de UTI', sri: 'A sequência rápida de intubação', aplicacao: 'A aplicação de medicamentos', pop: 'Este POP', turno: 'O painel do plantão', plantao: 'A agenda do plantão', sbar: 'A passagem de plantão', 'assistente-vm': 'O assistente de ventilação' }[area] || 'Esta área';
    $app.innerHTML = '<section class="pw"><div class="pw-ic">🔒</div><span class="ci-tag">Plantonista PREMIUM</span><h2>' + esc(nomeArea) + ' é do plano Premium</h2>' +
      '<ul class="pw-lista">' + CT_.BENEFICIOS.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' +
      (c ? '<a class="btn pw-cta" href="#/conta/assinar">⭐ Assinar agora</a>' : '<a class="btn pw-cta" href="#/conta/criar">Criar conta e assinar</a><a class="btn ghost" href="#/conta/entrar">Já tenho conta — entrar</a>') +
      (LJ.nativo() ? '' : '<p class="pw-nota">Comprou na <b>Hotmart, Kiwify ou Eduzz</b>? Crie a conta com o <b>mesmo e-mail da compra</b>: o acesso é liberado automaticamente.</p>') + '</section>' +
      '<div class="sec"><h3>Grátis para sempre</h3><p>' + esc(CT_.GRATIS_TXT) + '</p></div>';
  }

  function viewConta(sub) {
    var qs = (location.hash.split('?')[1] || ''), sub0 = String(sub || '').split('?')[0];
    function q(k) { var m = new RegExp('(?:^|&)' + k + '=([^&]*)').exec(qs); return m ? decodeURIComponent(m[1]) : ''; }
    if (CT_.modoDemo()) {
      setHeader('Conta', true);
      $app.innerHTML = '<div class="sec"><h3>Versão de demonstração</h3><p>Contas e assinaturas funcionam na versão oficial do Plantonista (com servidor). Nesta versão de demonstração todo o conteúdo está liberado.</p></div>';
      return;
    }
    var c = CT_.conta();
    if (sub0 === 'redefinir') return viewRedefinir(q('email'), q('token'));
    if (sub0 === 'esqueci') return viewEsqueci();
    if (sub0 === 'assinar') return c ? viewAssinar() : (store.set('contaDepois', '#/conta/assinar'), viewEntrar('criar'));
    if (!c || sub0 === 'entrar' || sub0 === 'criar') return c ? viewMinhaConta() : viewEntrar(sub0 === 'criar' ? 'criar' : 'entrar');
    viewMinhaConta();
  }
  function depoisDeEntrar() { var d = store.get('contaDepois', ''); store.del('contaDepois'); location.hash = d || '#/conta'; }

  function viewEntrar(modo) {
    setHeader(modo === 'criar' ? 'Criar conta' : 'Entrar', true);
    var criar = modo === 'criar';
    $app.innerHTML = '<div class="ct-box"><div class="ct-tabs"><a href="#/conta/entrar" class="' + (criar ? '' : 'on') + '">Entrar</a><a href="#/conta/criar" class="' + (criar ? 'on' : '') + '">Criar conta</a></div>' +
      '<form id="ct-f" class="form" onsubmit="return false" autocomplete="on">' +
        (criar ? campo('ct-nome', 'Nome', 'text', 'autocomplete="name" maxlength="120" required') : '') +
        campo('ct-email', 'E-mail', 'email', 'autocomplete="email" inputmode="email" required') +
        campo('ct-senha', 'Senha' + (criar ? ' (mínimo 8 caracteres)' : ''), 'password', 'autocomplete="' + (criar ? 'new-password' : 'current-password') + '" minlength="8" required') +
        (criar && CT_.refPendente() ? '<p class="ind-chip">🤝 Indicação: <b>' + esc(CT_.refPendente()) + '</b> — o desconto é aplicado na assinatura.</p>' : '') +
        (criar ? '<label class="ct-aceite"><input type="checkbox" id="ct-aceite"> Li e aceito os <a href="#/sobre">termos de uso e a política de privacidade</a>.</label>' : '') +
        '<div id="ct-msg" aria-live="polite"></div><button class="btn" id="ct-ok" type="submit">' + (criar ? 'Criar conta' : 'Entrar') + '</button></form>' +
      (LJ.nativo() ? (criar ? '' : '<p class="note"><a href="#/conta/esqueci">Esqueci a senha</a></p>') :
        criar ? '<p class="note">Comprou na Hotmart, Kiwify ou Eduzz? Use o <b>mesmo e-mail da compra</b> para liberar o acesso.</p>' : '<p class="note"><a href="#/conta/esqueci">Esqueci a senha</a> · Primeiro acesso de quem comprou na Hotmart/Kiwify/Eduzz: <a href="#/conta/criar">crie sua conta</a> com o e-mail da compra.</p>') + '</div>';
    document.getElementById('ct-f').onsubmit = function (e) {
      e.preventDefault();
      var btn = document.getElementById('ct-ok'), email = document.getElementById('ct-email').value.trim(), senha = document.getElementById('ct-senha').value;
      if (criar && !document.getElementById('ct-aceite').checked) { msgConta('Para criar a conta, aceite os termos e a política de privacidade.', true); return false; }
      ocupado(btn, true); msgConta('');
      (criar ? CT_.cadastrar(document.getElementById('ct-nome').value.trim(), email, senha, true) : CT_.entrar(email, senha)).then(function (r) {
        ocupado(btn, false);
        if (!r.ok) { msgConta(CT_.erroDe(r), true); return; }
        toast(criar ? 'Conta criada!' : 'Bem-vinda(o) de volta!'); depoisDeEntrar();
      }).catch(function () { ocupado(btn, false); msgConta('Sem conexão com o servidor. Tente novamente.', true); });
      return false;
    };
  }
  function viewEsqueci() {
    setHeader('Esqueci a senha', true);
    $app.innerHTML = '<div class="ct-box"><p class="lead">Informe o e-mail da conta. Se ele estiver cadastrado, você recebe um link para criar uma nova senha.</p><form id="ct-f" class="form" onsubmit="return false">' +
      campo('ct-email', 'E-mail', 'email', 'autocomplete="email" required') + '<div id="ct-msg" aria-live="polite"></div><button class="btn" id="ct-ok" type="submit">Enviar link</button></form><p class="note"><a href="#/conta/entrar">Voltar para entrar</a></p></div>';
    document.getElementById('ct-f').onsubmit = function (e) {
      e.preventDefault(); var btn = document.getElementById('ct-ok'); ocupado(btn, true);
      CT_.api('esqueci', { email: document.getElementById('ct-email').value.trim() }).then(function (r) { ocupado(btn, false); msgConta(r.ok ? 'Se o e-mail estiver cadastrado, o link chega em alguns minutos. Confira também o spam.' : CT_.erroDe(r), !r.ok); })
        .catch(function () { ocupado(btn, false); msgConta('Sem conexão com o servidor.', true); });
      return false;
    };
  }
  function viewRedefinir(email, token) {
    setHeader('Nova senha', true);
    $app.innerHTML = '<div class="ct-box"><p class="lead">Crie uma nova senha para <b>' + esc(email || 'sua conta') + '</b>.</p><form id="ct-f" class="form" onsubmit="return false">' +
      campo('ct-senha', 'Nova senha (mínimo 8 caracteres)', 'password', 'autocomplete="new-password" minlength="8" required') + campo('ct-senha2', 'Repita a senha', 'password', 'autocomplete="new-password" minlength="8" required') +
      '<div id="ct-msg" aria-live="polite"></div><button class="btn" id="ct-ok" type="submit">Salvar nova senha</button></form></div>';
    document.getElementById('ct-f').onsubmit = function (e) {
      e.preventDefault();
      var s1 = document.getElementById('ct-senha').value, s2 = document.getElementById('ct-senha2').value, btn = document.getElementById('ct-ok');
      if (s1 !== s2) { msgConta('As senhas não conferem.', true); return false; }
      ocupado(btn, true);
      CT_.api('redefinir', { email: email, token: token, senha: s1 }).then(function (r) { ocupado(btn, false); if (!r.ok) { msgConta(CT_.erroDe(r), true); return; } toast('Senha alterada. Entre com a nova senha.'); location.hash = '#/conta/entrar'; })
        .catch(function () { ocupado(btn, false); msgConta('Sem conexão com o servidor.', true); });
      return false;
    };
  }
  function viewMinhaConta(aviso, jaAtualizou) {
    setHeader('Minha conta', true);
    if (!jaAtualizou) {
      var antes = JSON.stringify(Object.assign({}, CT_.conta(), { verificadoEm: 0 }));
      CT_.atualizar().then(function (n) {
        if (n && location.hash.indexOf('#/conta') === 0 && !document.querySelector('#app input:focus') && JSON.stringify(Object.assign({}, n, { verificadoEm: 0 })) !== antes) viewMinhaConta(aviso, true);
      });
    }
    var c = CT_.conta() || {}, prem = CT_.premiumDe(c), prov = { hotmart: 'Hotmart', kiwify: 'Kiwify', eduzz: 'Eduzz', asaas: 'Asaas', manual: 'liberação manual', cortesia: 'cortesia', voucher: 'código de acesso', appstore: 'App Store', googleplay: 'Google Play' }[c.provedor] || '', gerenciar = LJ.linkGerenciar(c.provedor);
    $app.innerHTML = '<div class="ct-card' + (prem ? ' prem' : '') + '"><div class="ct-av">' + esc(String(c.nome || '?').charAt(0).toUpperCase()) + '</div><div><b>' + esc(c.nome || '') + '</b><small>' + esc(c.email || '') + '</small></div>' +
        '<span class="ct-plano">' + (prem ? '⭐ Premium' : 'Gratuito') + '</span></div>' +
      (prem ? '<div class="sec"><h3>Assinatura</h3><p>' + (c.validoAte ? 'Acesso até <b>' + esc(new Date(c.validoAte).toLocaleDateString('pt-BR')) + '</b>' : 'Acesso sem prazo') + (prov ? ' · via ' + esc(prov) : '') + (c.status === 'encerrando' ? ' · renovação cancelada' : c.status === 'atrasada' ? ' · pagamento em atraso' : '') + '</p>' + (gerenciar ? '<a class="btn ghost" target="_blank" rel="noopener" href="' + gerenciar + '">Gerenciar assinatura na ' + esc(prov) + ' ↗</a>' : '') + '</div>'
        : '<div class="sec"><h3>Plano gratuito</h3><p>O plano gratuito inclui só o essencial de emergência. Assine para liberar o bulário completo, todas as calculadoras, UTI, protocolos, plantão, Base científica e Simulação.</p><a class="btn" href="#/conta/assinar">⭐ Assinar</a></div>') +
      (c.admin ? card('#/admin', '🛠️', 'Administração', 'Parceiros, comissões, liberar acesso e códigos') : '') +
      (c.parceiro ? card('#/indicacao', '🤝', 'Programa de indicação', 'Seu código ' + c.parceiro + ', link e comissões') : '') +
      (aviso ? '<div class="alert ok">' + esc(aviso) + '</div>' : '') + (LJ.nativo() ? '' : codigoBoxHtml(c)) +
      '<div class="ref-btns"><button type="button" class="btn ghost" id="ct-atual">↻ Atualizar status</button><button type="button" class="btn ghost" id="ct-sair">Sair</button></div>' +
      '<div class="sec"><h3>Privacidade (LGPD)</h3><p>Guardamos nome, e-mail, data do aceite dos termos e o status da assinatura. A senha é armazenada só como hash. Você pode excluir a conta quando quiser.</p><button type="button" class="btn ghost dangerb" id="ct-excluir">Excluir minha conta</button></div>';
    ligarCodigoBox(function (m) { viewMinhaConta(m, true); });
    document.getElementById('ct-atual').onclick = function () { CT_.atualizar().then(function () { toast('Status atualizado'); viewMinhaConta('', true); }); };
    document.getElementById('ct-sair').onclick = function () { CT_.sair().then(function () { toast('Você saiu da conta'); location.hash = '#/'; }); };
    document.getElementById('ct-excluir').onclick = function () {
      ask({ titulo: 'Excluir conta', msg: 'Isto apaga sua conta e seus dados de cadastro. Assinaturas ativas (Google Play, App Store, Hotmart, Kiwify ou Asaas) devem ser canceladas na própria loja ou plataforma. Digite sua senha para confirmar.', input: true, tipo: 'password', ok: 'Excluir', perigo: true })
        .then(function (senha) { if (!senha) return; CT_.excluir(senha).then(function (r) { if (r.ok) { toast('Conta excluída'); location.hash = '#/'; } else toast(CT_.erroDe(r), true); }); });
    };
  }
  // espera o servidor confirmar o Premium depois de uma compra na loja (o webhook pode levar alguns segundos)
  function aguardarPremium(tentativas) {
    return CT_.atualizar().then(function (c) {
      if (CT_.premiumDe(c) || tentativas <= 0) return CT_.premiumDe(c);
      return new Promise(function (ok) { setTimeout(ok, 2000); }).then(function () { return aguardarPremium(tentativas - 1); });
    });
  }
  function confirmarCompraLoja() {
    return CT_.api('loja/sincronizar', {}).catch(function () { return null; }).then(function () { return aguardarPremium(8); });
  }
  // assinatura dentro do app (Google Play / App Store): as lojas exigem a compra pelo próprio sistema delas
  function viewAssinarLoja() {
    var c = CT_.conta() || {}, loja = LJ.nomeLoja();
    $app.innerHTML = '<section class="pw"><div class="pw-ic">⭐</div><span class="ci-tag">Plantonista PREMIUM</span><h2>Assine o Premium</h2><ul class="pw-lista">' + CT_.BENEFICIOS.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' +
      '<div id="lj-prod" class="lj-prod"><p class="pw-nota">Carregando os planos da ' + esc(loja) + '…</p></div>' +
      '<button type="button" class="btn ghost" id="lj-rest">Restaurar compras</button>' +
      '<p class="pw-nota lj-legal">Assinatura com renovação automática, cobrada na sua conta da ' + esc(loja) + ' ao confirmar a compra. Renova sozinha, a menos que seja cancelada até 24 horas antes do fim do período. Gerencie ou cancele nas configurações da ' + esc(loja) + '. <a href="#/sobre">Termos de uso e política de privacidade</a>.</p></section><div id="ct-msg" aria-live="polite"></div>';
    var box = document.getElementById('lj-prod'), itens = [];
    function finalizar(btn, p) {
      ocupado(btn, true); msgConta('Confirmando com a ' + loja + '…');
      p.then(function () { return confirmarCompraLoja(); }).then(function (prem) {
        ocupado(btn, false);
        if (prem) { msgConta(''); toast('Premium ativo! Obrigado por assinar.'); location.hash = '#/conta'; }
        else msgConta('Não encontramos uma assinatura ativa nesta conta da ' + loja + '. Se você acabou de pagar, toque em “Restaurar compras” em alguns instantes.', true);
      }).catch(function (e) { ocupado(btn, false); msgConta(LJ.cancelado(e) ? '' : 'A compra não foi concluída: ' + ((e && e.message) || 'erro da loja') + '.', !LJ.cancelado(e)); });
    }
    if (!LJ.disponivel()) { box.innerHTML = '<div class="alert warn">A assinatura pelo app estará disponível em breve.</div>'; }
    else LJ.produtos(c.id).then(function (l) {
      if (!aindaEm('#/conta/assinar')) return;
      itens = l;
      box.innerHTML = l.length ? l.map(function (it, i) {
        return '<button type="button" class="btn pw-cta lj-btn" data-i="' + i + '"><b>' + esc(it.preco) + '</b> ' + esc(it.periodo) + '<small>' + esc(it.titulo || '') + '</small></button>';
      }).join('') : '<div class="alert warn">Nenhum plano disponível na ' + esc(loja) + ' no momento.</div>';
    }).catch(function (e) { box.innerHTML = '<div class="alert bad">Não foi possível carregar os planos: ' + esc((e && e.message) || 'erro da loja') + '</div>'; });
    box.onclick = function (e) { var b = e.target.closest('[data-i]'); if (b) finalizar(b, LJ.comprar(c.id, itens[+b.dataset.i])); };
    document.getElementById('lj-rest').onclick = function () { finalizar(this, LJ.disponivel() ? LJ.restaurar(c.id) : Promise.reject(new Error('indisponível'))); };
  }

  function viewAssinar() {
    setHeader('Assinar', true);
    if (LJ.nativo()) return viewAssinarLoja();
    var s = CT_.servidor() || {}, c = CT_.conta() || {}, preco = s.precoMensal ? brl(s.precoMensal) : '';
    var comDesc = s.precoMensal && c.desconto > 0 ? brl(Math.round(s.precoMensal * (100 - c.desconto)) / 100) : '';
    $app.innerHTML = '<section class="pw"><div class="pw-ic">⭐</div><span class="ci-tag">Plantonista PREMIUM</span><h2>' + (comDesc ? '<s class="pw-de">' + preco + '</s> ' + comDesc + ' por mês' : preco ? preco + ' por mês' : 'Assinatura mensal') + '</h2>' +
      (comDesc ? '<p class="pw-nota">Desconto de ' + esc(fmt(c.desconto, 0)) + '% pelo código ' + esc(c.indicacao) + '</p>' : '') + '<ul class="pw-lista">' + CT_.BENEFICIOS.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul></section>' +
      (s.assinaturaDireta ? '<div class="ct-box"><h3>Pagar aqui (Pix, cartão ou boleto)</h3><form id="ct-f" class="form" onsubmit="return false">' +
          campo('ct-cpf', 'CPF (para emitir a cobrança)', 'text', 'inputmode="numeric" autocomplete="off" maxlength="14"') +
          '<div class="field"><label for="ct-forma">Forma de pagamento</label><select id="ct-forma"><option value="UNDEFINED">Escolher na página de pagamento</option><option value="PIX">Pix</option><option value="CREDIT_CARD">Cartão de crédito</option><option value="BOLETO">Boleto</option></select></div>' +
          (c.indicacao ? '' : campo('ct-cod', 'Código de indicação (opcional)', 'text', 'maxlength="20" autocomplete="off" autocapitalize="characters" value="' + esc(CT_.refPendente()) + '"') + '<div id="ct-cod-info" class="note" aria-live="polite"></div>') +
          '<div id="ct-msg" aria-live="polite"></div><button class="btn" id="ct-ok" type="submit">Ir para o pagamento</button></form><p class="note">Pagamento processado pelo Asaas. O acesso é liberado assim que o pagamento é confirmado.</p></div>' : '') +
      ((s.linkHotmart || s.linkKiwify) ? '<div class="ct-box"><h3>Ou assine pela plataforma</h3><div class="ref-btns">' + (s.linkHotmart ? '<a class="btn ghost" target="_blank" rel="noopener" href="' + esc(s.linkHotmart) + '">Hotmart ↗</a>' : '') + (s.linkKiwify ? '<a class="btn ghost" target="_blank" rel="noopener" href="' + esc(s.linkKiwify) + '">Kiwify ↗</a>' : '') + '</div><p class="note">Use o mesmo e-mail desta conta na compra.</p></div>' : '') +
      (!s.assinaturaDireta && !s.linkHotmart && !s.linkKiwify ? '<div class="alert warn">As vendas ainda não foram abertas. Volte em breve.</div>' : '');
    var f = document.getElementById('ct-f');
    ligarCodigoAssinar();
    if (f) f.onsubmit = function (e) {
      e.preventDefault(); var btn = document.getElementById('ct-ok'); ocupado(btn, true); msgConta('');
      var cod = document.getElementById('ct-cod');
      CT_.api('assinar', { cpf: document.getElementById('ct-cpf').value, forma: document.getElementById('ct-forma').value, codigo: cod ? cod.value.trim() || null : null }).then(function (r) {
        ocupado(btn, false);
        if (r.ok && r.json && r.json.url && /^https:\/\//.test(r.json.url)) { CT_.limparRef(); location.href = r.json.url; return; }
        msgConta(CT_.erroDe(r), true);
      }).catch(function () { ocupado(btn, false); msgConta('Sem conexão com o servidor.', true); });
      return false;
    };
  }

  // mostra o preço com desconto ao digitar um código de parceiro na tela Assinar
  function ligarCodigoAssinar() {
    var cod = document.getElementById('ct-cod'), info = document.getElementById('ct-cod-info'); if (!cod || !info) return;
    function conferir() {
      var v = cod.value.trim().toUpperCase(); if (!v) { info.textContent = ''; return; }
      CT_.api('indicacao/' + encodeURIComponent(v)).then(function (r) {
        if (cod.value.trim().toUpperCase() !== v) return;
        info.innerHTML = r.ok ? '✅ Código de ' + esc(r.json.parceiro) + (r.json.desconto > 0 ? ': você paga <b>' + brl(r.json.precoComDesconto) + '</b> por mês (' + esc(fmt(r.json.desconto, 0)) + '% de desconto).' : '.') : '⚠️ ' + esc(CT_.erroDe(r));
      }).catch(function () { info.textContent = ''; });
    }
    cod.onchange = conferir; if (cod.value) conferir();
  }

  // ---------------- Programa de indicação (parceiro) e painel do administrador ----------------
  function brl(v) { return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function dataBR(d) { return d ? new Date(d).toLocaleDateString('pt-BR') : '—'; }
  var ST_COM = { pendente: ['warn', 'A liberar'], liberada: ['ok', 'Disponível'], paga: ['info', 'Paga'], estornada: ['bad', 'Estornada'], split: ['info', 'Via Asaas'] };
  function stCom(s) { var x = ST_COM[s] || ['info', s]; return '<span class="ind-st ' + x[0] + '">' + esc(x[1]) + '</span>'; }
  function copiar(txt, msg) {
    var ok = function () { toast(msg || 'Copiado!'); }, falha = function () { toast('Não foi possível copiar. Selecione e copie manualmente.', true); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, falha); else falha();
  }
  function linkIndicacao(codigo) { return location.origin + location.pathname + '?ref=' + encodeURIComponent(codigo); }
  function exigeServidor(titulo) {
    setHeader(titulo, true);
    if (CT_.modoDemo()) { $app.innerHTML = '<div class="sec"><h3>Versão de demonstração</h3><p>Esta área funciona na versão oficial do Plantonista (com servidor de contas).</p></div>'; return false; }
    if (!CT_.conta()) { store.set('contaDepois', location.hash); viewEntrar('entrar'); return false; }
    return true;
  }
  function aindaEm(prefixo) { return location.hash.indexOf(prefixo) === 0; }
  function statsHtml(itens) { return '<div class="ind-stats">' + itens.map(function (i) { return '<div class="ind-num' + (i[2] ? ' ' + i[2] : '') + '"><b>' + esc(String(i[1])) + '</b><small>' + esc(i[0]) + '</small></div>'; }).join('') + '</div>'; }

  // código de parceiro ou de acesso, em Minha conta e na tela Assinar
  function codigoBoxHtml(c) {
    return '<div class="ct-box"><h3>Tenho um código</h3>' +
      (c.indicacao ? '<p class="note">Indicação: <b>' + esc(c.indicacao) + '</b>' + (c.desconto > 0 ? ' · ' + esc(fmt(c.desconto, 0)) + '% de desconto na assinatura' : '') + '</p>' : '') +
      '<form id="cd-f" class="form cd-f" onsubmit="return false"><input class="txt" id="cd-cod" placeholder="Digite o código" autocomplete="off" autocapitalize="characters" maxlength="20" value="' + esc(c.indicacao ? '' : CT_.refPendente()) + '">' +
      '<button class="btn" id="cd-ok" type="submit">Aplicar</button></form><div id="cd-msg" aria-live="polite"></div>' +
      '<p class="note">Códigos <b>ENF-XXXX-XXXX</b> liberam o Premium por alguns dias. Códigos de parceiro dão desconto na assinatura.</p></div>';
  }
  function ligarCodigoBox(depois) {
    var f = document.getElementById('cd-f'); if (!f) return;
    f.onsubmit = function (e) {
      e.preventDefault();
      var btn = document.getElementById('cd-ok'), cod = document.getElementById('cd-cod').value.trim(), msg = document.getElementById('cd-msg');
      if (!cod) return false;
      ocupado(btn, true);
      CT_.aplicarCodigo(cod).then(function (r) {
        ocupado(btn, false);
        if (r.ok) { CT_.limparRef(); toast(r.json.mensagem); depois(r.json.mensagem); return; }
        msg.innerHTML = '<div class="alert bad">' + esc(CT_.erroDe(r)) + '</div>';
      }).catch(function () { ocupado(btn, false); msg.innerHTML = '<div class="alert bad">Sem conexão com o servidor.</div>'; });
      return false;
    };
  }

  function viewIndicacao() {
    if (!exigeServidor('Programa de indicação')) return;
    $app.innerHTML = '<p class="note">Carregando…</p>';
    CT_.api('parceiro').then(function (r) {
      if (!aindaEm('#/indicacao')) return;
      if (!r.ok) {
        $app.innerHTML = '<section class="pw"><div class="pw-ic">🤝</div><span class="ci-tag">PROGRAMA DE INDICAÇÃO</span><h2>Indique o Plantonista e ganhe por assinatura</h2>' +
          '<ul class="pw-lista"><li>Você recebe um código personalizado e um link para divulgar.</li><li>Quem assina pelo seu código ganha desconto.</li><li>Você ganha um percentual de cada mensalidade paga.</li></ul>' +
          '<p class="pw-nota">' + esc(r.status === 404 ? 'Sua conta ainda não participa. Fale com a equipe do Plantonista para receber o seu código.' : CT_.erroDe(r)) + '</p></section>';
        return;
      }
      var p = r.json, link = linkIndicacao(p.codigo), s = p.saldo;
      var txtZap = 'Uso o Plantonista no plantão: calculadoras, bulário, protocolos e simulação. Com o meu código ' + p.codigo + (p.desconto > 0 ? ' você ganha ' + fmt(p.desconto, 0) + '% de desconto' : '') + ': ' + link;
      $app.innerHTML =
        '<section class="ind-hero"><small>Seu código</small><div class="ind-cod">' + esc(p.codigo) + '</div>' +
          (p.ativo ? '' : '<div class="alert warn">Código pausado pela equipe do Plantonista.</div>') +
          '<div class="ind-link"><input class="txt" id="in-link" readonly value="' + esc(link) + '" aria-label="Seu link de indicação"></div>' +
          '<div class="ref-btns"><button type="button" class="btn" id="in-cp-link">🔗 Copiar link</button><button type="button" class="btn ghost" id="in-cp-cod">Copiar código</button>' +
          '<a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(txtZap) + '">WhatsApp ↗</a></div></section>' +
        statsHtml([['Indicados', p.indicados], ['Assinantes ativos', p.assinantes], ['A liberar', brl(s.aLiberar), 'warn'], ['Disponível', brl(s.disponivel), 'ok'], ['Já recebido', brl(s.pago)]].concat(s.viaSplit > 0 ? [['Recebido via Asaas', brl(s.viaSplit)]] : [])) +
        '<div class="sec"><h3>Como funciona</h3><ul class="pw-lista ind-regras">' +
          '<li>Você ganha <b>' + esc(fmt(p.comissao, 0)) + '%</b> de cada mensalidade paga pelos seus indicados' + (p.meses > 0 ? ', nas primeiras <b>' + p.meses + '</b> mensalidades' : ', enquanto eles continuarem assinando') + '.</li>' +
          (p.desconto > 0 ? '<li>Quem assina pelo seu código paga <b>' + brl(p.precoComDesconto) + '</b> por mês em vez de ' + brl(p.precoMensal) + ' (' + esc(fmt(p.desconto, 0)) + '% de desconto).</li>' : '') +
          '<li>A comissão fica disponível <b>' + p.diasLiberacao + ' dias</b> após o pagamento (prazo de reembolso). ' + (p.split ? 'Ela cai automaticamente na sua carteira Asaas.' : 'O pagamento é feito por Pix pela equipe do Plantonista.') + '</li>' +
          '<li>Reembolsos e chargebacks cancelam a comissão daquela mensalidade.</li><li>Vale para assinaturas feitas no app (Asaas). Indicações pelo link valem por 60 dias.</li></ul></div>' +
        '<h2>Comissões</h2>' + (p.comissoes.length ? '<div class="ind-tab">' + p.comissoes.map(function (c) {
          return '<div class="ind-row"><div><b>' + esc(c.cliente) + '</b><small>' + esc(dataBR(c.em)) + ' · ' + esc(c.descricao) + (c.status === 'pendente' ? ' · libera em ' + esc(dataBR(c.liberaEm)) : c.pagaEm ? ' · paga em ' + esc(dataBR(c.pagaEm)) : '') + '</small></div><div class="ind-v"><b>' + brl(c.valor) + '</b>' + stCom(c.status) + '</div></div>';
        }).join('') + '</div>' : '<p class="note">Ainda não há comissões. Compartilhe seu link!</p>') +
        '<h2>Últimos indicados</h2>' + (p.ultimosIndicados.length ? '<div class="ind-tab">' + p.ultimosIndicados.map(function (i) {
          return '<div class="ind-row"><div><b>' + esc(i.cliente) + '</b><small>cadastro em ' + esc(dataBR(i.em)) + '</small></div><div class="ind-v">' + (i.assinante ? '<span class="ind-st ok">Assinante</span>' : '<span class="ind-st">Gratuito</span>') + '</div></div>';
        }).join('') + '</div>' : '<p class="note">Ninguém se cadastrou com seu código ainda.</p>') +
        '<p class="note">Os e-mails aparecem mascarados para proteger os dados dos clientes (LGPD).</p>';
      document.getElementById('in-cp-link').onclick = function () { copiar(link, 'Link copiado!'); };
      document.getElementById('in-cp-cod').onclick = function () { copiar(p.codigo, 'Código copiado!'); };
    }).catch(function () { if (aindaEm('#/indicacao')) $app.innerHTML = '<div class="alert bad">Sem conexão com o servidor.</div>'; });
  }

  // ---------- painel do administrador ----------
  var ADM_ABAS = [['resumo', '📊 Resumo'], ['parceiros', '🤝 Parceiros'], ['comissoes', '💸 Comissões'], ['acessos', '🎟️ Acessos']];
  function viewAdmin(aba) {
    if (!exigeServidor('Administração')) return;
    aba = ADM_ABAS.some(function (a) { return a[0] === aba; }) ? aba : 'resumo';
    var c = CT_.conta();
    if (!c.admin) { $app.innerHTML = '<div class="alert bad">Acesso restrito ao administrador do Plantonista.</div>'; return; }
    $app.innerHTML = '<nav class="adm-tabs" aria-label="Seções da administração">' + ADM_ABAS.map(function (a) { return '<a href="#/admin/' + a[0] + '"' + (a[0] === aba ? ' class="on" aria-current="page"' : '') + '>' + a[1] + '</a>'; }).join('') + '</nav><div id="adm"><p class="note">Carregando…</p></div>';
    ({ resumo: admResumo, parceiros: admParceiros, comissoes: admComissoes, acessos: admAcessos })[aba]();
  }
  function admEl() { return aindaEm('#/admin') ? document.getElementById('adm') : null; }
  function admFalha(r) { var el = admEl(); if (el) el.innerHTML = '<div class="alert bad">' + esc(r ? CT_.erroDe(r) : 'Sem conexão com o servidor.') + '</div>'; }
  function admMsg(id, r, okTxt) { var el = document.getElementById(id); if (el) el.innerHTML = '<div class="alert ' + (r.ok ? 'ok' : 'bad') + '">' + esc(r.ok ? okTxt : CT_.erroDe(r)) + '</div>'; }

  function admResumo() {
    CT_.admin('resumo').then(function (r) {
      var el = admEl(); if (!el) return; if (!r.ok) return admFalha(r);
      var d = r.json, prov = Object.keys(d.porProvedor || {}).map(function (k) { return esc(k) + ': ' + d.porProvedor[k]; }).join(' · ');
      el.innerHTML = statsHtml([['Contas', d.contas], ['Premium ativos', d.premium, 'ok'], ['Contas indicadas', d.indicados], ['Parceiros ativos', d.parceiros], ['Comissões a liberar', brl(d.comissoes.aLiberar), 'warn'], ['A pagar agora', brl(d.comissoes.disponivel), 'ok'], ['Comissões pagas', brl(d.comissoes.pago)], ['Códigos de acesso ativos', d.vouchersAtivos]]) +
        (prov ? '<p class="note">Premium por origem: ' + prov + '</p>' : '') +
        '<div class="sec"><h3>Rotina sugerida</h3><ul class="pw-lista ind-regras"><li>Uma vez por mês, abra <b>Comissões</b>, exporte a planilha e pague por Pix o valor “Disponível” de cada parceiro.</li><li>Depois do Pix, toque em <b>Marcar como pago</b> no parceiro.</li><li>Para dar acesso a alguém (influenciador, banca, cortesia), use <b>Acessos</b>.</li></ul></div>';
    }).catch(function () { admFalha(); });
  }

  function admParceiros() {
    var el = admEl(); if (!el) return;
    el.innerHTML = '<div class="ct-box adm-box"><h3 id="pa-tit">Novo parceiro</h3><form id="pa-f" class="form" onsubmit="return false">' +
      campo('pa-cod', 'Código (ex.: JULIA10)', 'text', 'maxlength="20" autocapitalize="characters" required') +
      campo('pa-email', 'E-mail da conta do parceiro no Plantonista', 'email', 'required') +
      '<div class="adm-3">' + campo('pa-com', 'Comissão (%)', 'number', 'min="0" max="90" step="0.5" value="30"') + campo('pa-desc', 'Desconto ao cliente (%)', 'number', 'min="0" max="90" step="0.5" value="10"') + campo('pa-meses', 'Meses (0 = sempre)', 'number', 'min="0" max="120" value="0"') + '</div>' +
      campo('pa-pix', 'Chave Pix (pagamento manual)', 'text', 'maxlength="140"') + campo('pa-wallet', 'Wallet ID do Asaas (split automático, opcional)', 'text', 'maxlength="60"') +
      campo('pa-obs', 'Observação', 'text', 'maxlength="300"') +
      '<label class="ct-aceite"><input type="checkbox" id="pa-ativo" checked> Código ativo</label><div id="pa-msg" aria-live="polite"></div>' +
      '<div class="ref-btns"><button class="btn" id="pa-ok" type="submit">Salvar parceiro</button><button class="btn ghost" id="pa-novo" type="button">Limpar</button></div></form>' +
      '<p class="note">O parceiro precisa ter uma conta no Plantonista com este e-mail. Para editar, toque em “Editar” na lista (o código não muda).</p></div><h2>Parceiros</h2><div id="pa-lista"><p class="note">Carregando…</p></div>';
    var lista = [];
    function preencher(p) {
      document.getElementById('pa-tit').textContent = p ? 'Editar ' + p.codigo : 'Novo parceiro';
      [['pa-cod', p ? p.codigo : ''], ['pa-email', p ? p.email || '' : ''], ['pa-com', p ? p.comissao : 30], ['pa-desc', p ? p.desconto : 10], ['pa-meses', p ? p.meses : 0], ['pa-pix', p ? p.chavePix || '' : ''], ['pa-wallet', p ? p.walletId || '' : ''], ['pa-obs', p ? p.observacao || '' : '']]
        .forEach(function (x) { document.getElementById(x[0]).value = x[1]; });
      document.getElementById('pa-cod').readOnly = !!p; document.getElementById('pa-email').readOnly = !!p;
      document.getElementById('pa-ativo').checked = p ? p.ativo : true;
      document.getElementById('pa-msg').innerHTML = '';
    }
    function carregar() {
      CT_.admin('parceiros').then(function (r) {
        var box = document.getElementById('pa-lista'); if (!box || !aindaEm('#/admin')) return; if (!r.ok) { box.innerHTML = '<div class="alert bad">' + esc(CT_.erroDe(r)) + '</div>'; return; }
        lista = r.json;
        box.innerHTML = lista.length ? lista.map(function (p, i) {
          return '<div class="adm-par' + (p.ativo ? '' : ' off') + '"><div class="adm-par-h"><b class="ind-cod sm">' + esc(p.codigo) + '</b><span>' + esc(p.nome) + '<small>' + esc(p.email || '') + '</small></span>' + (p.ativo ? '' : '<span class="ind-st bad">Pausado</span>') + '</div>' +
            '<p class="note">' + esc(fmt(p.comissao, 1)) + '% de comissão · ' + esc(fmt(p.desconto, 1)) + '% de desconto · ' + (p.meses > 0 ? p.meses + ' meses' : 'recorrente') + (p.walletId ? ' · split Asaas' : '') + (p.chavePix ? ' · Pix: ' + esc(p.chavePix) : '') + '</p>' +
            statsHtml([['Indicados', p.indicados], ['Assinantes', p.assinantes], ['A liberar', brl(p.saldo.aLiberar), 'warn'], ['Disponível', brl(p.saldo.disponivel), 'ok'], ['Pago', brl(p.saldo.pago)]]) +
            '<div class="ref-btns"><button type="button" class="btn ghost" data-ed="' + i + '">✏️ Editar</button><button type="button" class="btn ghost" data-lk="' + i + '">🔗 Link</button>' +
            (p.saldo.disponivel > 0 ? '<button type="button" class="btn" data-pg="' + i + '">💸 Marcar ' + brl(p.saldo.disponivel) + ' como pago</button>' : '') + '</div></div>';
        }).join('') : '<p class="note">Nenhum parceiro ainda. Cadastre o primeiro acima.</p>';
      }).catch(function () { var box = document.getElementById('pa-lista'); if (box) box.innerHTML = '<div class="alert bad">Sem conexão com o servidor.</div>'; });
    }
    document.getElementById('pa-novo').onclick = function () { preencher(null); };
    document.getElementById('pa-lista').onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.ed) { preencher(lista[+b.dataset.ed]); document.getElementById('pa-tit').scrollIntoView({ behavior: 'smooth' }); }
      if (b.dataset.lk) copiar(linkIndicacao(lista[+b.dataset.lk].codigo), 'Link do parceiro copiado!');
      if (b.dataset.pg) {
        var p = lista[+b.dataset.pg];
        ask({ titulo: 'Confirmar pagamento', msg: 'Você já fez o Pix de ' + brl(p.saldo.disponivel) + ' para ' + p.nome + (p.chavePix ? ' (chave ' + p.chavePix + ')' : '') + '? As comissões disponíveis serão marcadas como pagas.', ok: 'Marcar como pago' })
          .then(function (sim) { if (!sim) return; CT_.admin('comissoes/pagar', { id: p.id }).then(function (r) { toast(r.ok ? 'Pagamento de ' + brl(r.json.total) + ' registrado' : CT_.erroDe(r), !r.ok); carregar(); }); });
      }
    };
    document.getElementById('pa-f').onsubmit = function (e) {
      e.preventDefault();
      var v = function (id) { return document.getElementById(id).value.trim(); }, btn = document.getElementById('pa-ok');
      ocupado(btn, true);
      CT_.admin('parceiros', { codigo: v('pa-cod'), email: v('pa-email'), comissao: num(v('pa-com')), desconto: num(v('pa-desc')), meses: parseInt(v('pa-meses'), 10) || 0, chavePix: v('pa-pix'), walletId: v('pa-wallet'), observacao: v('pa-obs'), ativo: document.getElementById('pa-ativo').checked })
        .then(function (r) { ocupado(btn, false); admMsg('pa-msg', r, 'Parceiro ' + (r.json && r.json.codigo) + ' salvo.'); if (r.ok) { carregar(); } })
        .catch(function () { ocupado(btn, false); toast('Sem conexão com o servidor.', true); });
      return false;
    };
    carregar();
  }

  function admComissoes() {
    var el = admEl(); if (!el) return;
    el.innerHTML = '<div class="adm-filtro"><label for="cm-st">Mostrar</label><select id="cm-st"><option value="">Todas</option><option value="liberada">Disponíveis para pagar</option><option value="pendente">A liberar</option><option value="paga">Pagas</option><option value="estornada">Estornadas</option><option value="split">Via Asaas</option></select>' +
      '<a class="btn ghost" href="/api/admin/comissoes.csv" download>⬇️ Planilha (CSV)</a></div><div id="cm-lista"><p class="note">Carregando…</p></div>';
    function carregar() {
      var st = document.getElementById('cm-st').value;
      CT_.admin('comissoes' + (st ? '?status=' + encodeURIComponent(st) : '')).then(function (r) {
        var box = document.getElementById('cm-lista'); if (!box || !aindaEm('#/admin')) return; if (!r.ok) { box.innerHTML = '<div class="alert bad">' + esc(CT_.erroDe(r)) + '</div>'; return; }
        var tot = r.json.reduce(function (s, c) { return s + c.valor; }, 0);
        box.innerHTML = r.json.length ? '<p class="note">' + r.json.length + ' lançamento(s) · total ' + brl(tot) + '</p><div class="ind-tab">' + r.json.map(function (c) {
          return '<div class="ind-row"><div><b>' + esc(c.parceiro || '?') + ' · ' + esc(c.cliente) + '</b><small>' + esc(dataBR(c.em)) + ' · ' + esc(c.descricao) + ' · pagamento ' + brl(c.valorPagamento) + ' × ' + esc(fmt(c.percentual, 1)) + '%' + (c.status === 'pendente' ? ' · libera em ' + esc(dataBR(c.liberaEm)) : '') + '</small></div><div class="ind-v"><b>' + brl(c.valor) + '</b>' + stCom(c.status) + '</div></div>';
        }).join('') + '</div>' : '<p class="note">Nenhuma comissão neste filtro.</p>';
      }).catch(function () { admFalha(); });
    }
    document.getElementById('cm-st').onchange = carregar;
    carregar();
  }

  function admAcessos() {
    var el = admEl(); if (!el) return;
    el.innerHTML = '<div class="ct-box adm-box"><h3>Liberar acesso Premium</h3><form id="lb-f" class="form" onsubmit="return false">' + campo('lb-email', 'E-mail da pessoa', 'email', 'required') +
      '<div class="adm-3">' + campo('lb-dias', 'Dias (0 = sem prazo)', 'number', 'min="0" max="3650" value="30"') + campo('lb-mot', 'Motivo', 'text', 'maxlength="60" placeholder="cortesia, parceria, banca…"') + '</div>' +
      '<div id="lb-msg" aria-live="polite"></div><div class="ref-btns"><button class="btn" id="lb-ok" type="submit">Liberar</button><button class="btn ghost dangerb" id="lb-rev" type="button">Revogar acesso deste e-mail</button></div></form>' +
      '<p class="note">Vale para a conta criada com este e-mail, antes ou depois do cadastro. Revogar só remove acessos liberados aqui ou por código.</p></div>' +
      '<div class="ct-box adm-box"><h3>Gerar códigos de acesso</h3><form id="vc-f" class="form" onsubmit="return false"><div class="adm-3">' +
      campo('vc-qtd', 'Quantidade', 'number', 'min="1" max="200" value="10"') + campo('vc-dias', 'Dias de Premium', 'number', 'min="1" max="3650" value="30"') + campo('vc-usos', 'Usos por código', 'number', 'min="1" max="10000" value="1"') + '</div>' +
      '<div class="adm-3">' + campo('vc-exp', 'Resgatar até (opcional)', 'date', '') + campo('vc-desc', 'Descrição', 'text', 'maxlength="120" placeholder="Ex.: Congresso de Enfermagem 2027"') + '</div>' +
      '<div id="vc-msg" aria-live="polite"></div><button class="btn" id="vc-ok" type="submit">Gerar códigos</button></form><div id="vc-novos"></div></div>' +
      '<h2>Acessos liberados</h2><div id="lb-lista"><p class="note">Carregando…</p></div><h2>Códigos de acesso</h2><div id="vc-lista"><p class="note">Carregando…</p></div>';
    function carregar() {
      CT_.admin('acessos').then(function (r) {
        var box = document.getElementById('lb-lista'); if (!box || !r.ok) return;
        box.innerHTML = r.json.length ? '<div class="ind-tab">' + r.json.map(function (a) {
          return '<div class="ind-row"><div><b>' + esc(a.email) + '</b><small>' + esc(a.provedor === 'voucher' ? 'código de acesso' : a.provedor) + ' · ' + esc(a.motivo) + ' · ' + (a.validoAte ? 'até ' + esc(dataBR(a.validoAte)) : 'sem prazo') + '</small></div><div class="ind-v">' + (a.ativo ? '<span class="ind-st ok">Ativo</span>' : '<span class="ind-st bad">Encerrado</span>') + '</div></div>';
        }).join('') + '</div>' : '<p class="note">Nenhum acesso liberado manualmente.</p>';
      });
      CT_.admin('vouchers').then(function (r) {
        var box = document.getElementById('vc-lista'); if (!box || !r.ok) return;
        box.innerHTML = r.json.length ? '<div class="ind-tab">' + r.json.map(function (v) {
          var esgotado = v.usos >= v.maxUsos, venc = v.expiraEm && new Date(v.expiraEm) < new Date();
          return '<div class="ind-row"><div><b class="mono">' + esc(v.codigo) + '</b><small>' + v.dias + ' dias · ' + v.usos + '/' + v.maxUsos + ' usos' + (v.expiraEm ? ' · até ' + esc(dataBR(v.expiraEm)) : '') + (v.descricao ? ' · ' + esc(v.descricao) : '') + '</small></div><div class="ind-v">' +
            (!v.ativo ? '<span class="ind-st bad">Desativado</span>' : esgotado ? '<span class="ind-st">Esgotado</span>' : venc ? '<span class="ind-st">Vencido</span>' : '<button type="button" class="btn ghost mini" data-cp="' + esc(v.codigo) + '">Copiar</button><button type="button" class="btn ghost mini dangerb" data-off="' + esc(v.codigo) + '">Desativar</button>') + '</div></div>';
        }).join('') + '</div>' : '<p class="note">Nenhum código gerado ainda.</p>';
      });
    }
    document.getElementById('vc-lista').onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.cp) copiar(b.dataset.cp, 'Código copiado!');
      if (b.dataset.off) ask({ titulo: 'Desativar código', msg: 'O código ' + b.dataset.off + ' deixa de funcionar para novos resgates. Quem já usou mantém o acesso.', ok: 'Desativar', perigo: true })
        .then(function (sim) { if (sim) CT_.admin('vouchers/desativar', { codigo: b.dataset.off }).then(function (r) { toast(r.ok ? 'Código desativado' : CT_.erroDe(r), !r.ok); carregar(); }); });
    };
    var v = function (id) { return document.getElementById(id).value.trim(); };
    document.getElementById('lb-f').onsubmit = function (e) {
      e.preventDefault(); var btn = document.getElementById('lb-ok'); ocupado(btn, true);
      CT_.admin('acessos/liberar', { email: v('lb-email'), dias: parseInt(v('lb-dias'), 10) || 0, motivo: v('lb-mot') }).then(function (r) {
        ocupado(btn, false); admMsg('lb-msg', r, 'Acesso liberado para ' + v('lb-email') + (r.json && r.json.validoAte ? ' até ' + dataBR(r.json.validoAte) : ' sem prazo') + '.'); if (r.ok) carregar();
      }).catch(function () { ocupado(btn, false); toast('Sem conexão com o servidor.', true); });
      return false;
    };
    document.getElementById('lb-rev').onclick = function () {
      var email = v('lb-email'); if (!email) { admMsg('lb-msg', { ok: false, json: { erros: ['Informe o e-mail.'] } }); return; }
      ask({ titulo: 'Revogar acesso', msg: 'Remover o Premium liberado manualmente (ou por código) para ' + email + '? Assinaturas pagas não são afetadas.', ok: 'Revogar', perigo: true })
        .then(function (sim) { if (sim) CT_.admin('acessos/revogar', { email: email }).then(function (r) { admMsg('lb-msg', r, 'Acesso revogado.'); carregar(); }); });
    };
    document.getElementById('vc-f').onsubmit = function (e) {
      e.preventDefault(); var btn = document.getElementById('vc-ok'); ocupado(btn, true);
      CT_.admin('vouchers', { quantidade: parseInt(v('vc-qtd'), 10) || 0, dias: parseInt(v('vc-dias'), 10) || 0, maxUsos: parseInt(v('vc-usos'), 10) || 0, expiraEm: v('vc-exp') || null, descricao: v('vc-desc') }).then(function (r) {
        ocupado(btn, false);
        if (!r.ok) { admMsg('vc-msg', r); return; }
        document.getElementById('vc-msg').innerHTML = '';
        var txt = r.json.codigos.join('\n');
        document.getElementById('vc-novos').innerHTML = '<div class="alert ok">' + r.json.codigos.length + ' código(s) gerado(s). Cada pessoa resgata em <b>Minha conta → Tenho um código</b>.</div><textarea class="txt mono" id="vc-txt" rows="' + Math.min(8, r.json.codigos.length) + '" readonly>' + esc(txt) + '</textarea><button type="button" class="btn ghost" id="vc-cp">Copiar todos</button>';
        document.getElementById('vc-cp').onclick = function () { copiar(txt, 'Códigos copiados!'); };
        carregar();
      }).catch(function () { ocupado(btn, false); toast('Sem conexão com o servidor.', true); });
      return false;
    };
    carregar();
  }

  // ---------------- Central de aplicação de medicamentos ----------------
  var PRA = window.Pratica;
  var NIVEL = { sim: ['ok', '✅ Em geral pode'], atencao: ['warn', '⚠️ Verificar'], nao: ['bad', '⛔ Não triturar'], outra: ['info', '↪️ Outra via'] };
  function apsDe(id) {
    var m = CT.mercado(id); if (m && m.ap && m.ap.length) return { ap: m.ap, cc: m.cc };
    var r = CT.CAT.filter(function (x) { return x[0] === id; })[0]; return r ? { ap: r[10] || [], cc: r[14] || '' } : null;
  }
  function nomeDe(id) {
    var d = D.DRUGS.filter(function (x) { return x.id === id; })[0] || BX.EXTRAS.filter(function (x) { return x.id === id; })[0]; if (d) return d.nome;
    var r = CT.CAT.filter(function (x) { return x[0] === id; })[0]; return r ? r[1] : id;
  }
  var LISTA_MED = null;
  function listaMed() {
    if (LISTA_MED) return LISTA_MED;
    var vistos = {}; LISTA_MED = [];
    D.DRUGS.concat(BX.EXTRAS).forEach(function (d) { if (!vistos[d.id]) { vistos[d.id] = 1; LISTA_MED.push([d.id, d.nome, norm(d.nome + ' ' + marcasDe(d.id))]); } });
    CT.CAT.forEach(function (r) { if (!vistos[r[0]]) { vistos[r[0]] = 1; LISTA_MED.push([r[0], r[1], norm(r[1] + ' ' + (r[9] || []).map(function (m) { return m[0]; }).join(' '))]); } });
    return LISTA_MED;
  }
  function trituraHtml(id) {
    var a = apsDe(id); if (!a || !a.ap.length) return '<p class="note">Sem apresentações cadastradas para ' + esc(nomeDe(id)) + '. Consulte a bula e a farmácia.</p>';
    var r = PRA.analisar(a.ap, a.cc), n = NIVEL[r.resumo];
    return '<div class="tri-res tri-' + n[0] + '"><b>' + esc(nomeDe(id)) + '</b><span class="tri-b ' + n[0] + '">' + n[1] + (r.resumo === 'sim' ? ' (há apresentação adequada)' : '') + '</span></div>' +
      (r.risco ? '<div class="alert bad">☣️ ' + esc(r.risco) + '</div>' : '') +
      '<ul class="tri-lista">' + r.itens.map(function (i) { var b = NIVEL[i.nivel]; return '<li><span class="tri-b ' + b[0] + '">' + b[1] + '</span><b>' + esc(i.ap) + '</b><small>' + esc(i.motivo) + '</small></li>'; }).join('') + '</ul>' +
      '<p class="note">Classificação automática pela forma farmacêutica registrada na Anvisa. Confirme na bula e com a farmácia, principalmente nos itens “Verificar”.</p>';
  }
  function aplicarHtml(viaTxt, id) {
    var t = String(viaTxt || ''), vias = [];
    if (/\b(EV|IV)\b|endoven|intraven/i.test(t)) vias.push('ev');
    if (/\bIM\b|intramusc/i.test(t)) vias.push('im');
    if (/\bSC\b|subcut/i.test(t)) vias.push('sc');
    if (/\bID\b|intrad/i.test(t)) vias.push('id');
    if (/\b(VO|oral)\b|sublingual|comprimido|c[áa]psula|xarope|solu[çc][ãa]o oral|suspens[ãa]o oral|gotas/i.test(t)) vias.push('vo');
    if (/inala|nebuliz|aeross|spray oral|bombinha/i.test(t)) vias.push('inal');
    if (/oft[áa]lm|col[íi]rio|otol|nasal/i.test(t)) vias.push('topica');
    if (/retal|supos|enema/i.test(t)) vias.push('retal');
    if (/transd[ée]rm|adesivo/i.test(t)) vias.push('transd');
    var vs = PRA.VIAS.filter(function (v) { return vias.indexOf(v[0]) >= 0; }), aps = apsDe(id), temOral = aps && aps.ap.some(function (x) { var c = PRA.classificar(x).nivel; return c !== 'outra'; });
    return '<p class="lead">Técnica de aplicação pelas vias deste medicamento. Siga a bula, a prescrição e o POP da instituição.</p>' +
      (vs.length ? vs.map(function (v) { return '<div class="sec via-mini"><h3>' + v[1] + ' ' + esc(v[2]) + '</h3><dl><dt>Locais</dt><dd>' + esc(v[3]) + '</dd><dt>Agulha/dispositivo</dt><dd>' + esc(v[4]) + '</dd>' + (v[5] !== '—' ? '<dt>Ângulo</dt><dd>' + esc(v[5]) + '</dd>' : '') + '<dt>Volume</dt><dd>' + esc(v[6]) + '</dd></dl>' +
        '<ul class="howto">' + v[7].map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul><a class="btn sm ghost" href="#/pop/' + v[8] + '">📘 POP passo a passo</a></div>'; }).join('') :
        '<p class="note">Via não identificada automaticamente — consulte a bula.</p>') +
      (temOral ? '<div class="sec"><h3>🧷 Por sonda?</h3>' + trituraHtml(id) + '<a class="btn sm ghost" href="#/pop/med-sonda">📘 POP: medicamentos por sonda</a></div>' : '') +
      '<div class="ref-btns"><a class="btn sm ghost" href="#/aplicacao/certos">✅ Checklist dos 9 certos</a><a class="btn sm ghost" href="#/aplicacao">💉 Central de aplicação</a></div>';
  }
  function viewAplicacao(aba, id) {
    setHeader('Aplicação de medicamentos', false);
    var certosOk = store.get('certosTmp', []);
    var vias = '<p class="lead">Locais, agulhas, ângulos, volumes e cuidados por via. Toque no POP para o passo a passo.</p><div class="via-grade">' + PRA.VIAS.map(function (v) {
      return '<div class="via-card"><div class="via-h"><span>' + v[1] + '</span><b>' + esc(v[2]) + '</b></div><dl><dt>Locais</dt><dd>' + esc(v[3]) + '</dd><dt>Agulha</dt><dd>' + esc(v[4]) + '</dd>' + (v[5] !== '—' ? '<dt>Ângulo</dt><dd>' + esc(v[5]) + '</dd>' : '') + '<dt>Volume</dt><dd>' + esc(v[6]) + '</dd></dl>' +
        '<ul>' + v[7].map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul><a class="via-pop" href="#/pop/' + v[8] + '">📘 POP ›</a></div>'; }).join('') + '</div>';
    var certos = '<p class="lead">Confira antes de cada administração. Ao terminar, toque em “Limpar” para o próximo paciente.</p><ol class="certos" id="certos">' + PRA.CERTOS.map(function (c, i) {
      return '<li><label><input type="checkbox" data-c="' + i + '"' + (certosOk.indexOf(i) >= 0 ? ' checked' : '') + '><span><b>' + esc(c[0]) + '</b><small>' + esc(c[1]) + '</small></span></label></li>'; }).join('') + '</ol>' +
      '<div id="certos-st" aria-live="polite"></div><div class="ref-btns"><button type="button" class="btn ghost" id="certos-limpar">↺ Limpar</button></div>';
    var sonda = '<p class="lead">Busque o medicamento: o app analisa cada apresentação registrada na Anvisa e diz se pode triturar/dispersar para a sonda.</p>' +
      '<div class="search"><input id="tri-q" type="search" placeholder="Nome ou marca (ex.: metformina, omeprazol)…" autocomplete="off" aria-label="Buscar medicamento"></div><div id="tri-sug" class="tri-sug"></div><div id="tri-out"></div>' +
      '<div class="sec"><h3>Regras gerais</h3><ul class="howto"><li><b>Nunca triturar:</b> liberação prolongada/retardada/controlada (LP, XR, SR, Retard), gastrorresistentes, sublinguais (via própria).</li><li><b>Preferir</b> formas líquidas; diluir as muito viscosas ou hiperosmolares.</li><li><b>Cápsula dura:</b> em geral abrir e dispersar; cápsula mole: evitar.</li><li><b>Antineoplásicos e hormônios:</b> não triturar em ambiente aberto (risco ocupacional).</li><li>Um medicamento por vez, lavando a sonda com água antes, entre e depois.</li></ul><a class="btn sm ghost" href="#/pop/med-sonda">📘 POP completo</a></div>';
    var material = '<h3 class="sub-h">Agulhas (comprimento × calibre, mm)</h3><table class="ci-tab"><tbody>' + PRA.AGULHAS.map(function (a) { return '<tr><th scope="row">' + esc(a[0]) + '</th><td>' + esc(a[1]) + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<h3 class="sub-h">Cateter venoso periférico — cores padronizadas</h3><div class="cat-grade">' + PRA.CATETERES.map(function (c) { return '<div class="cat-c"><span class="cat-cor" style="background:' + c[2] + '"></span><b>' + c[0] + '</b><small>' + esc(c[1]) + '</small><p>' + esc(c[3]) + '</p></div>'; }).join('') + '</div>' +
      '<p class="note">Cores conforme a norma ISO 10555-5. Escolha o menor calibre que atenda à terapia.</p>';
    var conv = '<table class="ci-tab"><tbody>' + PRA.CONVERSOES.map(function (c) { return '<tr><th scope="row">' + esc(c[0]) + '</th><td>' + esc(c[1]) + '</td></tr>'; }).join('') + '</tbody></table><div class="ref-btns"><a class="btn sm ghost" href="#/calculadoras">🧮 Calculadoras</a><a class="btn sm ghost" href="#/ciencia/formulas">Fórmulas</a></div>';
    var pops = '<div class="list">' + CO.POPS.filter(function (p) { return p.cat === 'Medicação' || p.cat === 'Acessos'; }).map(function (p) { return card('#/pop/' + p.id, p.icon, p.nome, p.cat, 'pop:' + p.id); }).join('') + '</div>';
    var abas = [['vias', '💉 Vias', vias], ['certos', '✅ 9 certos', certos], ['sonda', '🧷 Sonda', sonda], ['conserv', '🗓️ Conservação', conservListaHtml()], ['material', '🧰 Agulhas', material], ['conv', '🔁 Conversões', conv], ['pops', '📘 POPs', pops]];
    $app.innerHTML = '<div class="apl-cab"><span class="ci-tag">PRÁTICA</span><h2>Aplicação segura de medicamentos</h2><p>Vias, técnica, checagem, sonda e material — o essencial da beira do leito.</p></div>' + abasHtml(abas) +
      '<p class="disclaimer">Fontes: ' + PRA.FONTES.map(esc).join(' · ') + '</p>';
    ligarAbas(abas, aba ? null : 'aplAba', aba && abas.some(function (a) { return a[0] === aba; }) ? aba : 'vias');
    // 9 certos
    function stCertos() { var n = $app.querySelectorAll('#certos input:checked').length, el = document.getElementById('certos-st'); el.innerHTML = n === PRA.CERTOS.length ? '<div class="alert ok">✅ Todos os 9 certos conferidos.</div>' : '<p class="note">' + n + ' de ' + PRA.CERTOS.length + ' conferidos.</p>'; }
    $app.querySelectorAll('#certos input').forEach(function (c) { c.onchange = function () { store.set('certosTmp', [].slice.call($app.querySelectorAll('#certos input:checked')).map(function (x) { return +x.getAttribute('data-c'); })); stCertos(); }; });
    document.getElementById('certos-limpar').onclick = function () { $app.querySelectorAll('#certos input').forEach(function (c) { c.checked = false; }); store.del('certosTmp'); stCertos(); };
    stCertos();
    // posso triturar?
    var q = document.getElementById('tri-q'), sug = document.getElementById('tri-sug'), out = document.getElementById('tri-out');
    function mostrar(mid) { sug.innerHTML = ''; out.innerHTML = trituraHtml(mid); q.value = nomeDe(mid); }
    q.oninput = function () {
      var t = norm(q.value.trim()); out.innerHTML = '';
      if (t.length < 3) { sug.innerHTML = ''; return; }
      var l = listaMed(), ini = l.filter(function (m) { return norm(m[1]).indexOf(t) === 0; }), resto = l.filter(function (m) { return norm(m[1]).indexOf(t) !== 0 && m[2].indexOf(t) >= 0; });
      var r = ini.concat(resto).slice(0, 8);
      sug.innerHTML = r.length ? r.map(function (m) { return '<button type="button" class="pill" data-tri="' + esc(m[0]) + '">' + esc(m[1]) + '</button>'; }).join('') : '<p class="note">Nada encontrado.</p>';
      sug.querySelectorAll('[data-tri]').forEach(function (b) { b.onclick = function () { mostrar(b.getAttribute('data-tri')); }; });
    };
    if (aba === 'sonda' && id) mostrar(decodeURIComponent(id));
    function filtraCv() { var q = norm(document.getElementById('cv-q').value.trim()), so = document.getElementById('cv-luz').checked;
      $app.querySelectorAll('.cv-item').forEach(function (it) { it.hidden = (so && it.getAttribute('data-luz') !== '1') || (q && it.getAttribute('data-n').indexOf(q) < 0); }); }
    document.getElementById('cv-q').oninput = filtraCv; document.getElementById('cv-luz').onchange = filtraCv;
  }

  // ---------------- Base técnico-científica ----------------
  var CI = window.Ciencia;
  // protocolo → tema de fundamentos
  var PROT_TEMA = { sepse: 'choque', 'choque-hipo': 'choque', anafilaxia: 'choque', hiperk: 'potassio', hipok: 'potassio', hipona: 'sodio', ehh: 'sodio', cad: 'acidobase', tce: 'pic', avc: 'pic', dor: 'dor',
    'lesao-pressao': 'cicatrizacao', 'ulcera-venosa': 'cicatrizacao', 'pe-diabetico': 'cicatrizacao', 'nutricao-enteral': 'nutricao', 'neutropenia-febril': 'febre', 'febre-ped': 'febre', hipotermia: 'febre',
    'pcr-adulto': 'rcp', 'pcr-ped': 'rcp', 'hiperglicemia-hosp': 'insulina', hipoglicemia: 'insulina', 'tev-profilaxia': 'coagulacao', tep: 'coagulacao', irpa: 'oxigenacao', dpoc: 'oxigenacao', asma: 'oxigenacao',
    pav: 'vm', eap: 'hemodinamica', delirium: 'dor', 'ics-cvc': 'resistencia', 'itu-cateter': 'resistencia', pneumonia: 'resistencia' };
  function temaCard(t) {
    var g = CI.GRUPOS.filter(function (x) { return x[0] === t.area; })[0];
    return '<a class="ci-card" href="#/ciencia/tema/' + t.id + '"><span class="ci-ic">' + t.icon + '</span><span class="ci-t"><b>' + esc(t.nome) + '</b><small>' + esc(t.resumo) + '</small><i>' + (g ? g[1] + ' ' + esc(g[2]) : '') + ' · ' + t.refs.length + ' ref.</i></span></a>';
  }
  function ciCab(sub, titulo, desc) {
    return '<div class="ci-cab"><span class="ci-tag">' + esc(sub) + '</span><h2>' + esc(titulo) + '</h2>' + (desc ? '<p>' + esc(desc) + '</p>' : '') + '</div>';
  }
  function viewCiencia(sub, id) {
    if (sub === 'tema') return viewCienciaTema(id);
    if (sub === 'formulas' || sub === 'formula') return viewFormulas(sub === 'formula' ? id : null);
    if (sub === 'glossario') return viewGlossario();
    if (sub === 'trilhas') return viewTrilhas();
    if (sub === 'trilha') return viewTrilha(id);
    if (sub === 'caderno') return viewCaderno();
    if (sub) return viewNotFound();
    setHeader('Base científica', false);
    var f = store.get('ciFiltro', '');
    $app.innerHTML =
      '<section class="ci-hero"><span class="ci-tag">BASE TÉCNICO-CIENTÍFICA</span><h2>O porquê de cada cuidado</h2><p>Fisiologia, fisiopatologia e farmacologia aplicadas à enfermagem, com fórmulas, valores de referência e bibliografia.</p>' +
        '<div class="ci-kpis"><div><b>' + CI.TEMAS.length + '</b><small>temas</small></div><div><b>' + CI.FORMULAS.length + '</b><small>fórmulas</small></div><div><b>' + CI.GLOSSARIO.length + '</b><small>siglas</small></div><div><b>' + CI.TEMAS.reduce(function (s, t) { return s + t.refs.length; }, 0) + '</b><small>referências</small></div></div></section>' +
      '<div class="ci-atalhos"><a href="#/ciencia/formulas"><span>🧮</span><b>Fórmulas interativas</b><small>Calcule e entenda cada fórmula</small></a><a href="#/ciencia/glossario"><span>🔤</span><b>Glossário</b><small>Siglas e termos técnicos</small></a><a href="#/ciencia/trilhas"><span>🧭</span><b>Trilhas de estudo</b><small>' + ES.TRILHAS.length + ' sequências guiadas</small></a><a href="#/ciencia/caderno"><span>📝</span><b>Meu caderno</b><small>Suas anotações</small></a></div>' + seqHtml('seq-bloco') +
      '<div class="search"><input id="ci-q" type="search" placeholder="Buscar tema (ex.: potássio, PIC, oxigênio, insulina)…" autocomplete="off" aria-label="Buscar tema"></div>' +
      '<div class="chipnav" role="group" aria-label="Filtrar por área"><button type="button" class="chipnav-b' + (f ? '' : ' on') + '" data-f="" aria-pressed="' + !f + '">Todos</button>' +
        CI.GRUPOS.filter(function (g) { return CI.TEMAS.some(function (t) { return t.area === g[0]; }); }).map(function (g) { return '<button type="button" class="chipnav-b' + (f === g[0] ? ' on' : '') + '" data-f="' + g[0] + '" aria-pressed="' + (f === g[0]) + '">' + g[1] + ' ' + esc(g[2].split(' ')[0].replace(',', '')) + '</button>'; }).join('') + '</div>' +
      '<div id="ci-lista" class="ci-lista"></div>' +
      '<p class="disclaimer">Texto próprio, elaborado a partir das referências citadas em cada tema. Material de apoio ao estudo e à prática; siga os protocolos da instituição e a prescrição.</p>';
    function desenhar() {
      var q = norm(document.getElementById('ci-q').value.trim()), fil = store.get('ciFiltro', '');
      var lista = CI.TEMAS.filter(function (t) { return (!fil || t.area === fil) && (!q || norm(t.nome + ' ' + t.resumo + ' ' + t.conceito + ' ' + t.fundamentos.join(' ')).indexOf(q) >= 0); });
      document.getElementById('ci-lista').innerHTML = lista.length ? lista.map(temaCard).join('') : '<p class="note">Nenhum tema encontrado.</p>';
    }
    document.getElementById('ci-q').oninput = desenhar;
    $app.querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { store.set('ciFiltro', b.getAttribute('data-f')); $app.querySelectorAll('[data-f]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); desenhar(); }; });
    desenhar();
  }
  function viewCienciaTema(id) {
    var t = CI.TEMAS.filter(function (x) { return x.id === id; })[0]; if (!t) return viewNotFound();
    setHeader(t.nome, true);
    var lidos = store.get('temasLidos', []); if (lidos.indexOf(t.id) < 0) { lidos.push(t.id); store.set('temasLidos', lidos); } marcarEstudo();
    var idx = CI.TEMAS.indexOf(t), prox = CI.TEMAS[(idx + 1) % CI.TEMAS.length], g = CI.GRUPOS.filter(function (x) { return x[0] === t.area; })[0];
    var protos = Object.keys(PROT_TEMA).filter(function (k) { return PROT_TEMA[k] === t.id; }).map(function (k) { return PR.PROTOCOLOS.filter(function (p) { return p.id === k; })[0]; }).filter(Boolean);
    function lista(xs) { return '<ul class="howto">' + xs.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; }
    $app.innerHTML =
      '<div class="ci-tema-top"><span class="ci-ic big">' + t.icon + '</span><div><span class="ci-tag">' + (g ? g[1] + ' ' + esc(g[2].toUpperCase()) : '') + '</span><p class="lead">' + esc(t.resumo) + '</p></div>' + favButton('ciencia:' + t.id) + '</div>' +
      '<nav class="ci-indice" aria-label="Seções do tema"><a href="#ci-conceito">Conceito</a><a href="#ci-fund">Fundamentos</a><a href="#ci-aval">Avaliação</a><a href="#ci-int">Intervenções</a><a href="#ci-val">Valores</a><a href="#ci-ref">Referências</a></nav>' +
      '<div class="sec ci-conceito" id="ci-conceito"><h3>💡 Conceito</h3><p>' + esc(t.conceito) + '</p></div>' +
      '<div class="sec" id="ci-fund"><h3>🔬 Fundamentos e fisiopatologia</h3>' + lista(t.fundamentos) + '</div>' +
      '<div class="sec" id="ci-aval"><h3>🩺 Avaliação de enfermagem</h3>' + lista(t.avaliacao) + '</div>' +
      '<div class="sec" id="ci-int"><h3>✅ Intervenções e fundamento científico</h3><div class="ci-porque">' + t.intervencoes.map(function (i) { return '<div><b>' + esc(i[0]) + '</b><p><span>Por quê?</span> ' + esc(i[1]) + '</p></div>'; }).join('') + '</div></div>' +
      '<div class="sec" id="ci-val"><h3>📏 Valores e parâmetros</h3><table class="ci-tab"><tbody>' + t.valores.map(function (v) { return '<tr><th scope="row">' + esc(v[0]) + '</th><td>' + esc(v[1]) + '</td></tr>'; }).join('') + '</tbody></table>' +
        '<p class="note">Faixas de referência variam entre laboratórios, métodos e diretrizes — use as da sua instituição.</p></div>' +
      (t.alertas.length ? '<div class="alert warn ci-alerta"><b>⚠️ Atenção</b>' + lista(t.alertas) + '</div>' : '') +
      ((t.links.length || protos.length) ? '<h3 class="sub-h">Na prática, no app</h3><div class="list">' + t.links.map(function (l) { return '<a class="card" href="' + esc(l[0]) + '"><span class="card-ic">➡️</span><span class="card-t"><b>' + esc(l[1]) + '</b></span><span class="chev">›</span></a>'; }).join('') +
        protos.filter(function (p) { return !t.links.some(function (l) { return l[0] === '#/protocolo/' + p.id; }); }).map(function (p) { return card('#/protocolo/' + p.id, p.icon || '📑', p.nome, 'Protocolo'); }).join('') + '</div>' : '') +
      notaTemaHtml(t.id) +
      '<div class="sec refs" id="ci-ref"><h3>📚 Referências</h3><ol class="fontes">' + t.refs.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ol><p class="note">Texto próprio de síntese; consulte a versão vigente de cada referência.</p></div>' +
      '<div class="ref-btns"><a class="btn ghost" href="#/ciencia/tema/' + prox.id + '">Próximo tema: ' + esc(prox.nome) + ' ›</a>' + reportarHtml('Tema científico: ' + t.nome) + '</div>';
    ligarNota(document.getElementById('nota-tema'), t.id, document.getElementById('nota-st'));
    $app.querySelectorAll('.ci-indice a').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); var el = document.querySelector(a.getAttribute('href')); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
  }
  function viewFormulas(abrir) {
    setHeader('Fórmulas clínicas', true);
    var ultimo = store.get('ciFormVals', {});
    $app.innerHTML = ciCab('FÓRMULAS', 'Fórmulas interativas', 'Preencha os campos: o resultado aparece com o valor de referência e a explicação.') +
      '<div class="search"><input id="fo-q" type="search" placeholder="Buscar fórmula (ex.: ânion, P/F, clearance)…" autocomplete="off" aria-label="Buscar fórmula"></div>' +
      CI.GRUPOS.map(function (g) {
        var fs = CI.FORMULAS.filter(function (f) { return f.grupo === g[0]; }); if (!fs.length) return '';
        return '<div class="fo-grupo"><h3 class="sub-h">' + g[1] + ' ' + esc(g[2]) + '</h3>' + fs.map(function (f) {
          var v = ultimo[f.id] || {};
          return '<details class="fo" id="fo-' + f.id + '" data-busca="' + esc(norm(f.nome + ' ' + f.expr + ' ' + f.explica)) + '"' + (abrir === f.id ? ' open' : '') + '><summary><b>' + esc(f.nome) + '</b><code>' + esc(f.expr) + '</code></summary>' +
            '<div class="fo-campos">' + f.vars.map(function (x) { return '<label><span>' + esc(x[1]) + (x[2] ? ' <i>(' + esc(x[2]) + ')</i>' : '') + '</span><input type="text" inputmode="decimal" data-fo="' + f.id + '" data-v="' + x[0] + '" value="' + esc(v[x[0]] != null ? String(v[x[0]]).replace('.', ',') : '') + '" aria-label="' + esc(x[1]) + '"></label>'; }).join('') + '</div>' +
            '<div class="fo-res" id="fr-' + f.id + '" aria-live="polite">—</div><p class="fo-ref"><b>Referência:</b> ' + esc(f.ref) + '</p><p class="fo-exp">💡 ' + esc(f.explica) + '</p></details>';
        }).join('') + '</div>';
      }).join('') +
      '<p class="disclaimer">Fórmulas para apoio ao raciocínio clínico. Confira os resultados e use os valores da sua instituição.</p>';
    function conta(fid) {
      var f = CI.FORMULAS.filter(function (x) { return x.id === fid; })[0], v = {}, cru = {};
      $app.querySelectorAll('[data-fo="' + fid + '"]').forEach(function (inp) { var k = inp.getAttribute('data-v'), t = inp.value.trim(); if (t !== '') { cru[k] = num(t); v[k] = cru[k]; } });
      var r = CI.calcular(fid, v), out = document.getElementById('fr-' + fid);
      out.innerHTML = isFinite(r) ? '<b>' + fmt(r, f.casas) + '</b> ' + esc(f.unid) : '<span class="muted">Preencha todos os campos</span>';
      out.classList.toggle('ok', isFinite(r));
      if (isFinite(r) && !document.hidden) marcarEstudo();
      var tudo = store.get('ciFormVals', {}); tudo[fid] = cru; store.set('ciFormVals', tudo);
    }
    $app.oninput = function (e) { var fid = e.target.getAttribute && e.target.getAttribute('data-fo'); if (fid) conta(fid); };
    CI.FORMULAS.forEach(function (f) { if (ultimo[f.id]) conta(f.id); });
    document.getElementById('fo-q').oninput = function () {
      var q = norm(this.value.trim());
      $app.querySelectorAll('details.fo').forEach(function (d) { d.hidden = !!q && d.getAttribute('data-busca').indexOf(q) < 0; });
      $app.querySelectorAll('.fo-grupo').forEach(function (g) { g.hidden = !g.querySelector('details.fo:not([hidden])'); });
    };
    if (abrir) { var el = document.getElementById('fo-' + abrir); if (el) setTimeout(function () { el.scrollIntoView({ block: 'start' }); var i = el.querySelector('input'); if (i) i.focus({ preventScroll: true }); }, 50); }
  }
  function viewGlossario() {
    setHeader('Glossário', true);
    $app.innerHTML = ciCab('GLOSSÁRIO', 'Siglas e termos técnicos', CI.GLOSSARIO.length + ' termos usados na prática de enfermagem e neste app.') +
      '<div class="search"><input id="gl-q" type="search" placeholder="Buscar sigla ou termo…" autocomplete="off" aria-label="Buscar no glossário"></div><dl class="glo" id="gl-l"></dl>';
    function desenhar() {
      var q = norm(document.getElementById('gl-q').value.trim()), letra = '';
      document.getElementById('gl-l').innerHTML = CI.GLOSSARIO.filter(function (g) { return !q || norm(g[0] + ' ' + g[1]).indexOf(q) >= 0; }).map(function (g) {
        var l = g[0].charAt(0).toUpperCase(), cab = l !== letra ? '<div class="glo-l" aria-hidden="true">' + l + '</div>' : ''; letra = l;
        return cab + '<div class="glo-i"><dt>' + esc(g[0]) + '</dt><dd>' + esc(g[1]) + '</dd></div>';
      }).join('') || '<p class="note">Nenhum termo encontrado.</p>';
    }
    document.getElementById('gl-q').oninput = desenhar; desenhar();
  }

  // ---------------- Simulação e treino: área separada, com menu inferior próprio ----------------
  var SIM = window.Simulacao;
  function simProg() { var p = store.get('simProg', null); return p && p.quiz && p.casos ? p : { quiz: {}, casos: {} }; }
  function simSalvar(tipo, id, acertos, total) {
    var p = simProg(), r = p[tipo][id] || { best: 0, vezes: 0 }, pct = SIM.nota(acertos, total).pct;
    r.vezes++; r.ult = pct; if (pct > r.best) r.best = pct; r.data = hojeISO(); p[tipo][id] = r; store.set('simProg', p); marcarEstudo(); return r;
  }
  function simArea(id) { return SIM.AREAS.filter(function (a) { return a[0] === id; })[0]; }
  function simResumo() {
    var p = simProg(), nq = SIM.AREAS.length, nc = SIM.CASOS.length;
    var fq = Object.keys(p.quiz).filter(function (k) { return SIM.QUIZ[k]; }).length, fc = Object.keys(p.casos).filter(function (k) { return SIM.CASOS.some(function (c) { return c.id === k; }); }).length;
    var tr = store.get('treino', {}), ft = ['ritmo', 'gaso', 'calculo'].filter(function (k) { return tr[k] && tr[k].total; }).length;
    return { feitos: fq + fc + ft, total: nq + nc + 3, fq: fq, nq: nq, fc: fc, nc: nc, ft: ft };
  }
  var SIM_ECG = '<svg class="sim-ecg" viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 24 H70 l5 -4 l5 4 H95 l4 -18 l6 30 l4 -16 l3 4 H140 l8 -6 l8 6 H200 l4 -3 l4 3 H220 l4 -18 l6 30 l4 -16 l3 4 H265 l8 -6 l8 6 H300"/></svg>';
  function simCabeca(sub, titulo, desc) {
    return '<div class="sim-cab"><span class="sim-tag">SIMULAÇÃO · ' + esc(sub) + '</span><h2>' + esc(titulo) + '</h2>' + (desc ? '<p>' + esc(desc) + '</p>' : '') + SIM_ECG + '</div>';
  }
  function simTreinoCard(k, ic, t) { var p = placar(k); return '<a class="sim-card mini" href="#/treino/' + k + '"><span class="sim-big">' + ic + '</span><b>' + esc(t) + '</b><small>🏆 recorde ' + p.best + (p.total ? ' · ' + Math.round(p.acertos / p.total * 100) + '%' : '') + '</small></a>'; }
  function simCasoCard(c) {
    var r = simProg().casos[c.id], a = simArea(c.area);
    return '<a class="sim-item" href="#/sim/caso/' + c.id + '" style="--c:' + a[3] + '"><span class="sim-item-ic">' + c.icon + '</span><span class="sim-item-t"><b>' + esc(c.nome) + '</b><small>' + a[1] + ' ' + esc(a[2]) + ' · ' + c.etapas.length + ' etapas</small><small>' + esc(c.resumo) + '</small></span>' +
      (r ? '<span class="sim-nota' + (r.best >= 70 ? ' ok' : '') + '">' + r.best + '%</span>' : '<span class="sim-novo">novo</span>') + '</a>';
  }
  function simQuizCard(a) {
    var r = simProg().quiz[a[0]];
    return '<a class="sim-item" href="#/sim/quiz/' + a[0] + '" style="--c:' + a[3] + '"><span class="sim-item-ic">' + a[1] + '</span><span class="sim-item-t"><b>Quiz: ' + esc(a[2]) + '</b><small>' + SIM.QUIZ[a[0]].q.length + ' questões com explicação</small></span>' +
      (r ? '<span class="sim-nota' + (r.best >= 70 ? ' ok' : '') + '">' + r.best + '%</span>' : '<span class="sim-novo">novo</span>') + '</a>';
  }
  function simSinais(s) {
    var NOME = { FC: ['FC', 'bpm', 'fc'], PA: ['PA', 'mmHg', 'pa'], PAM: ['PAM', 'mmHg', 'pa'], FR: ['FR', 'irpm', 'fr'], SpO2: ['SpO₂', '%', 'sp'], T: ['T', '°C', 't'], Glic: ['Glicemia', 'mg/dL', 't'], FiO2: ['FiO₂', '', 'sp'], TEC: ['Ench. capilar', '', 't'], Ritmo: ['Ritmo', '', 'fc'] };
    return '<div class="sim-mon" aria-label="Sinais do paciente">' + Object.keys(s).map(function (k) { var n = NOME[k] || [k, '', 't'];
      return '<div class="sim-v ' + n[2] + '"><small>' + esc(n[0]) + '</small><b>' + esc(String(s[k])) + '</b><i>' + esc(n[1]) + '</i></div>'; }).join('') + '</div>';
  }

  function viewSimuladores() {
    setHeader('Simulação e treino', false);
    var r = simResumo(), pct = Math.round(r.feitos / r.total * 100), prox = SIM.CASOS.filter(function (c) { return !simProg().casos[c.id]; })[0];
    $app.innerHTML =
      '<section class="sim-hero"><div class="sim-hero-top"><span class="sim-tag">MODO SIMULAÇÃO</span><span class="sim-hero-x">área de estudo · separada do plantão</span></div>' +
        '<h2>Treine como no plantão,<br>sem risco para o paciente.</h2>' + SIM_ECG +
        '<div class="sim-prog"><div class="sim-prog-b"><i style="width:' + pct + '%"></i></div><span><b>' + r.feitos + '</b> de ' + r.total + ' atividades concluídas</span></div></section>' +
      '<div class="sim-sub">' +
        '<a href="#/sim/simuladores" style="--c:#0ea5e9"><span>🖥️</span><b>Simuladores</b><small>Ventilador, monitor, PCR</small></a>' +
        '<a href="#/sim/casos" style="--c:#ef4444"><span>🩺</span><b>Casos clínicos</b><small>' + SIM.CASOS.length + ' casos interativos</small></a>' +
        '<a href="#/sim/quiz" style="--c:#a855f7"><span>❓</span><b>Quiz por área</b><small>' + SIM.AREAS.length + ' áreas · ' + SIM.AREAS.reduce(function (t, a) { return t + SIM.QUIZ[a[0]].q.length; }, 0) + ' questões</small></a>' +
        '<a href="#/sim/progresso" style="--c:#22c55e"><span>🏆</span><b>Progresso</b><small>' + pct + '% concluído</small></a>' +
        '<a href="#/sim/flash" style="--c:#f59e0b"><span>🃏</span><b>Flashcards</b><small>Revisão espaçada</small></a><a href="#/sim/prova" style="--c:#e11d48"><span>📝</span><b>Modo prova</b><small>Simulado com tempo</small></a><a href="#/ciencia/trilhas" style="--c:#0ea5e9"><span>🧭</span><b>Trilhas</b><small>Estudo guiado</small></a><a href="#/ciencia" style="--c:#0284c7"><span>🔬</span><b>Base científica</b><small>Teoria e fórmulas</small></a></div>' + seqHtml('seq-bloco') +
      (prox ? secT('Continue de onde parou') + '<div class="sim-lista">' + simCasoCard(prox) + '</div>' : '') +
      secT('Por área') + '<div class="sim-areas">' + SIM.AREAS.map(function (a) { var c = SIM.conteudoDaArea(a[0]);
        return '<a href="#/sim/area/' + a[0] + '" style="--c:' + a[3] + '"><span>' + a[1] + '</span><b>' + esc(a[2]) + '</b><small>' + (c.casos.length ? c.casos.length + ' caso' + (c.casos.length > 1 ? 's' : '') + ' · ' : '') + 'quiz</small></a>'; }).join('') + '</div>' +
      '<p class="disclaimer">Material de estudo elaborado a partir das diretrizes citadas em cada atividade. Não substitui protocolos da instituição, a prescrição nem o julgamento clínico.</p>';
  }

  function viewSim(sub, id) {
    if (sub === 'flash') return viewFlash(id);
    if (sub === 'prova') return viewProva();
    if (sub === 'simuladores') {
      setHeader('Simuladores', false);
      var pcr = SIM.CASOS.filter(function (c) { return c.id === 'pcr-fv'; })[0];
      $app.innerHTML = simCabeca('SIMULADORES', 'Simuladores', 'Ambientes interativos: mude os parâmetros e veja a resposta.') +
        '<div class="sim-grade">' +
          '<a class="sim-card" href="#/ventilador"><span class="sim-tag">AO VIVO</span><span class="sim-big">🫁</span><b>Ventilação mecânica</b><small>VCV/PCV, curvas, mecânica, alarmes, DOPE e desmame</small></a>' +
          '<a class="sim-card" href="#/monitor"><span class="sim-tag">AO VIVO</span><span class="sim-big">📈</span><b>Monitor cardíaco</b><small>14 ritmos com som de QRS</small></a>' +
          '<a class="sim-card" href="#/sim/caso/pcr-fv"><span class="sim-tag">MEGACODE</span><span class="sim-big">⚡</span><b>PCR em FV</b><small>' + pcr.etapas.length + ' decisões: choque, RCP, drogas e 5H5T</small></a>' +
          '<a class="sim-card" href="#/sim/caso/vm-sdra"><span class="sim-tag">CASO</span><span class="sim-big">🫁</span><b>Ventilando a SDRA</b><small>Volume protetor, platô e DOPE</small></a>' + '</div>' +
        secT('Treino rápido com pontuação') + '<div class="sim-grade">' + simTreinoCard('ritmo', '📈', 'Identifique o ritmo') + simTreinoCard('gaso', '🧪', 'Casos de gasometria') + simTreinoCard('calculo', '🧮', 'Cálculo rápido') + '</div>';
      return;
    }
    if (sub === 'casos') {
      setHeader('Casos clínicos', false);
      var filtro = store.get('simFiltro', ''), lista = SIM.CASOS.filter(function (c) { return !filtro || c.area === filtro; });
      $app.innerHTML = simCabeca('CASOS CLÍNICOS', 'Casos clínicos interativos', 'Decida a cada etapa e receba o comentário na hora.') +
        '<div class="chipnav" role="group" aria-label="Filtrar por área"><button type="button" class="chipnav-b' + (filtro ? '' : ' on') + '" data-f="" aria-pressed="' + !filtro + '">Todas</button>' +
        SIM.AREAS.filter(function (a) { return SIM.conteudoDaArea(a[0]).casos.length; }).map(function (a) { return '<button type="button" class="chipnav-b' + (filtro === a[0] ? ' on' : '') + '" data-f="' + a[0] + '" aria-pressed="' + (filtro === a[0]) + '">' + a[1] + ' ' + esc(a[2].split(' ')[0]) + '</button>'; }).join('') + '</div>' +
        '<div class="sim-lista">' + lista.map(simCasoCard).join('') + '</div>';
      $app.querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { store.set('simFiltro', b.getAttribute('data-f')); viewSim('casos'); }; });
      return;
    }
    if (sub === 'quiz' && !id) {
      setHeader('Quiz', false);
      $app.innerHTML = simCabeca('QUIZ', 'Quiz por área', 'Perguntas embaralhadas, com explicação e fonte. Sua melhor nota fica salva.') +
        '<div class="sim-lista">' + SIM.AREAS.map(simQuizCard).join('') + '</div>' +
        secT('Modo prova') + '<div class="sim-lista"><a class="sim-item" href="#/sim/prova" style="--c:#e11d48"><span class="sim-item-ic">📝</span><span class="sim-item-t"><b>Simulado com tempo</b><small>10 a 50 questões sorteadas, nota por área e revisão dos erros</small></span><span class="chev">›</span></a></div>' +
        secT('Flashcards') + '<div class="sim-lista"><a class="sim-item" href="#/sim/flash" style="--c:#f59e0b"><span class="sim-item-ic">🃏</span><span class="sim-item-t"><b>Flashcards com revisão espaçada</b><small>Siglas, fórmulas, valores e perguntas do quiz</small></span><span class="chev">›</span></a></div>' +
        secT('Treino rápido (infinito)') + '<div class="sim-grade">' + simTreinoCard('ritmo', '📈', 'Identifique o ritmo') + simTreinoCard('gaso', '🧪', 'Casos de gasometria') + simTreinoCard('calculo', '🧮', 'Cálculo rápido') + '</div>';
      return;
    }
    if (sub === 'quiz') return viewSimQuiz(id);
    if (sub === 'caso') return viewSimCaso(id);
    if (sub === 'area') {
      var a = simArea(id); if (!a) return viewNotFound();
      setHeader(a[2], true);
      var c = SIM.conteudoDaArea(id), extra = { emergencia: [['#/monitor', '📈', 'Monitor cardíaco'], ['#/treino/ritmo', '📈', 'Identifique o ritmo']], uti: [['#/ventilador', '🫁', 'Simulador de ventilação'], ['#/treino/gaso', '🧪', 'Casos de gasometria']], farmaco: [['#/treino/calculo', '🧮', 'Cálculo rápido']], neuro: [['#/treino/ritmo', '📈', 'Identifique o ritmo']] }[id] || [];
      $app.innerHTML = '<div class="sim-cab" style="--c:' + a[3] + '"><span class="sim-tag">SIMULAÇÃO · ÁREA</span><h2>' + a[1] + ' ' + esc(a[2]) + '</h2>' + SIM_ECG + '</div>' +
        secT('Quiz') + '<div class="sim-lista">' + simQuizCard(a) + '</div>' +
        (c.casos.length ? secT('Casos clínicos') + '<div class="sim-lista">' + c.casos.map(simCasoCard).join('') + '</div>' : '') +
        (extra.length ? secT('Simuladores e treino') + '<div class="sim-lista">' + extra.map(function (x) { return '<a class="sim-item" href="' + x[0] + '" style="--c:' + a[3] + '"><span class="sim-item-ic">' + x[1] + '</span><span class="sim-item-t"><b>' + esc(x[2]) + '</b></span><span class="chev">›</span></a>'; }).join('') + '</div>' : '');
      return;
    }
    if (sub === 'progresso') {
      setHeader('Progresso', false);
      var r = simResumo(), p = simProg(), tr = store.get('treino', {});
      $app.innerHTML = simCabeca('PROGRESSO', 'Seu desempenho', r.feitos + ' de ' + r.total + ' atividades concluídas') +
        calendarioHtml() +
        '<div class="sim-kpis"><div><b>' + r.fc + '/' + r.nc + '</b><small>casos</small></div><div><b>' + r.fq + '/' + r.nq + '</b><small>quizzes</small></div><div><b>' + r.ft + '/3</b><small>treinos</small></div></div>' +
        secT('Por área') + '<div class="sim-tab">' + SIM.AREAS.map(function (a) {
          var q = p.quiz[a[0]], cs = SIM.conteudoDaArea(a[0]).casos, feitos = cs.filter(function (c) { return p.casos[c.id]; }).length;
          return '<a href="#/sim/area/' + a[0] + '" style="--c:' + a[3] + '"><span>' + a[1] + '</span><b>' + esc(a[2]) + '</b><small>Quiz ' + (q ? q.best + '%' : '—') + (cs.length ? ' · casos ' + feitos + '/' + cs.length : '') + '</small><i style="width:' + (q ? q.best : 0) + '%"></i></a>';
        }).join('') + '</div>' +
        secT('Treino rápido') + '<div class="sim-tab">' + [['ritmo', '📈', 'Identifique o ritmo'], ['gaso', '🧪', 'Gasometria'], ['calculo', '🧮', 'Cálculo rápido']].map(function (x) { var t = tr[x[0]] || {};
          return '<a href="#/treino/' + x[0] + '" style="--c:#a855f7"><span>' + x[1] + '</span><b>' + esc(x[2]) + '</b><small>recorde ' + (t.best || 0) + (t.total ? ' · ' + Math.round(t.acertos / t.total * 100) + '% de acerto' : '') + '</small><i style="width:' + (t.total ? Math.round(t.acertos / t.total * 100) : 0) + '%"></i></a>'; }).join('') + '</div>' +
        (function () { var est = store.get('flash', {}), hoje = hojeISO(), tot = { devidas: 0, dominadas: 0, vistos: Object.keys(est).length };
          Object.keys(est).forEach(function (k) { if (ES.devida(est[k], hoje)) tot.devidas++; if (est[k].cx >= 4) tot.dominadas++; });
          var pv = store.get('provas', []), ult = pv[pv.length - 1];
          return secT('Flashcards e provas') + '<div class="sim-kpis"><div><b>' + tot.vistos + '</b><small>cartões estudados</small></div><div><b>' + tot.dominadas + '</b><small>dominados</small></div><div><b>' + (ult ? ult.pct + '%' : '—') + '</b><small>última prova</small></div></div>' +
            secT('Trilhas') + '<div class="sim-tab">' + ES.TRILHAS.map(function (t) { var pr = ES.progressoTrilha(t, ctxEstudo()); return '<a href="#/ciencia/trilha/' + t.id + '" style="--c:' + t.cor + '"><span>' + t.icon + '</span><b>' + esc(t.nome) + '</b><small>' + pr.feitos + '/' + pr.total + ' etapas</small><i style="width:' + pr.pct + '%"></i></a>'; }).join('') + '</div>'; })() +
        '<div class="ref-btns"><button type="button" class="btn sm ghost" id="sim-zerar">Zerar progresso</button></div>';
      document.getElementById('sim-zerar').onclick = function () {
        ask({ titulo: 'Zerar progresso', msg: 'Apagar as notas dos casos, quizzes, treinos, provas e flashcards deste aparelho? As anotações do caderno são mantidas.', ok: 'Zerar', perigo: true }).then(function (sim) { if (!sim) return; store.del('simProg'); store.del('treino'); store.del('provas'); store.del('flash'); toast('Progresso zerado'); viewSim('progresso'); });
      };
      return;
    }
    viewNotFound();
  }

  function viewSimQuiz(area) {
    var a = simArea(area), Q = SIM.QUIZ[area]; if (!a || !Q) return viewNotFound();
    setHeader('Quiz · ' + a[2], true);
    var ordem = SIM.embaralhar(Q.q), i = 0, acertos = 0;
    function tela() {
      if (i >= ordem.length) {
        var n = SIM.nota(acertos, ordem.length), r = simSalvar('quiz', area, acertos, ordem.length);
        $app.innerHTML = '<div class="sim-fim"><div class="sim-fim-n">' + n.pct + '%</div><b>' + esc(n.conceito) + '</b><small>' + acertos + ' de ' + ordem.length + ' acertos · melhor nota ' + r.best + '%</small></div>' +
          '<p class="note">Fonte: ' + esc(Q.fonte) + '</p><div class="ref-btns"><button type="button" class="btn" id="sq-de-novo">↺ Refazer</button><a class="btn ghost" href="#/sim/area/' + area + '">Mais da área</a><a class="btn ghost" href="#/sim/quiz">Outros quizzes</a></div>';
        document.getElementById('sq-de-novo').onclick = function () { ordem = SIM.embaralhar(Q.q); i = 0; acertos = 0; tela(); };
        return;
      }
      var q = ordem[i], ops = SIM.embaralhar(q[1].map(function (t, k) { return [t, k === q[2]]; }));
      $app.innerHTML = '<div class="sim-passo"><span>' + a[1] + ' Questão ' + (i + 1) + ' de ' + ordem.length + '</span><span>✅ ' + acertos + '</span></div><div class="sim-barra"><i style="width:' + (i / ordem.length * 100) + '%"></i></div>' +
        '<h3 class="sim-perg">' + esc(q[0]) + '</h3><div class="sim-ops" role="group" aria-label="Alternativas">' + ops.map(function (o, k) { return '<button type="button" class="sim-op" data-k="' + k + '"><i>' + 'ABCDE'[k] + '</i>' + esc(o[0]) + '</button>'; }).join('') + '</div><div id="sq-fb" aria-live="polite"></div>';
      $app.querySelectorAll('.sim-op').forEach(function (b) {
        b.onclick = function () {
          var k = +b.getAttribute('data-k'), certo = ops[k][1];
          if (certo) acertos++;
          $app.querySelectorAll('.sim-op').forEach(function (x, j) { x.disabled = true; if (ops[j][1]) x.classList.add('certo'); });
          if (!certo) b.classList.add('errado');
          try { navigator.vibrate && navigator.vibrate(certo ? 12 : [20, 40, 20]); } catch (e) { /* ok */ }
          var fb = document.getElementById('sq-fb');
          fb.innerHTML = '<div class="sim-fb ' + (certo ? 'ok' : 'bad') + '"><b>' + (certo ? '✅ Correto' : '❌ Não é essa') + '</b><p>' + esc(q[3]) + '</p></div><button type="button" class="btn" id="sq-prox">' + (i + 1 < ordem.length ? 'Próxima ›' : 'Ver resultado') + '</button>';
          var px = document.getElementById('sq-prox'); px.focus(); px.onclick = function () { i++; tela(); window.scrollTo(0, 0); };
        };
      });
    }
    tela();
  }

  function viewSimCaso(id) {
    var c = SIM.CASOS.filter(function (x) { return x.id === id; })[0]; if (!c) return viewNotFound();
    var a = simArea(c.area);
    setHeader('Caso · ' + c.nome, true);
    var i = 0, acertos = 0, sinais = c.sinais;
    function tela() {
      if (i >= c.etapas.length) {
        var n = SIM.nota(acertos, c.etapas.length), r = simSalvar('casos', c.id, acertos, c.etapas.length), idx = SIM.CASOS.indexOf(c), prox = SIM.CASOS[(idx + 1) % SIM.CASOS.length];
        $app.innerHTML = '<div class="sim-fim"><div class="sim-fim-n">' + n.pct + '%</div><b>' + esc(n.conceito) + '</b><small>' + acertos + ' de ' + c.etapas.length + ' decisões certas na 1ª tentativa · melhor ' + r.best + '%</small></div>' +
          '<div class="sec"><h3>📌 Pontos-chave</h3><ul>' + c.pontos.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul><p class="note">Fonte: ' + esc(c.fonte) + '</p></div>' +
          '<div class="ref-btns"><button type="button" class="btn" id="sc-de-novo">↺ Refazer</button><a class="btn ghost" href="#/sim/caso/' + prox.id + '">Próximo caso: ' + esc(prox.nome) + ' ›</a></div>' +
          '<p class="note">Revisar a conduta no app: <a href="' + esc(c.link) + '">abrir a referência</a> (sai da área de simulação).</p>';
        document.getElementById('sc-de-novo').onclick = function () { i = 0; acertos = 0; sinais = c.sinais; tela(); };
        return;
      }
      var e = c.etapas[i], tentou = false, ops = SIM.embaralhar(e.opcoes);
      if (e.sinais) sinais = e.sinais;
      $app.innerHTML = '<div class="sim-caso-top" style="--c:' + a[3] + '"><span class="sim-item-ic">' + c.icon + '</span><span><small>' + a[1] + ' ' + esc(a[2]) + '</small><b>' + esc(c.nome) + '</b></span></div>' +
        '<div class="sim-passo"><span>Etapa ' + (i + 1) + ' de ' + c.etapas.length + '</span><span>✅ ' + acertos + '</span></div><div class="sim-barra"><i style="width:' + (i / c.etapas.length * 100) + '%"></i></div>' +
        simSinais(sinais) + '<p class="sim-cena">' + esc(e.texto) + '</p><h3 class="sim-perg">' + esc(e.pergunta) + '</h3>' +
        '<div class="sim-ops" role="group" aria-label="Decisões">' + ops.map(function (o, k) { return '<button type="button" class="sim-op" data-k="' + k + '"><i>' + 'ABCDE'[k] + '</i>' + esc(o[0]) + '</button>'; }).join('') + '</div><div id="sc-fb" aria-live="polite"></div>';
      $app.querySelectorAll('.sim-op').forEach(function (b) {
        b.onclick = function () {
          var o = ops[+b.getAttribute('data-k')], fb = document.getElementById('sc-fb');
          if (o[1]) {
            if (!tentou) acertos++;
            $app.querySelectorAll('.sim-op').forEach(function (x) { x.disabled = true; }); b.classList.add('certo');
            fb.innerHTML = '<div class="sim-fb ok"><b>✅ Boa decisão' + (tentou ? ' (na 2ª tentativa)' : '') + '</b><p>' + esc(o[2]) + '</p></div><button type="button" class="btn" id="sc-prox">' + (i + 1 < c.etapas.length ? 'Continuar ›' : 'Ver o desfecho') + '</button>';
            var px = document.getElementById('sc-prox'); px.focus(); px.onclick = function () { i++; tela(); window.scrollTo(0, 0); };
          } else {
            tentou = true; b.disabled = true; b.classList.add('errado');
            fb.innerHTML = '<div class="sim-fb bad"><b>❌ Repense</b><p>' + esc(o[2]) + '</p><small>Escolha outra opção.</small></div>';
          }
          try { navigator.vibrate && navigator.vibrate(o[1] ? 12 : [20, 40, 20]); } catch (er) { /* ok */ }
        };
      });
    }
    tela();
  }

  // ---------------- Estudo: trilhas, caderno, flashcards, sequência e tamanho do texto ----------------
  var ES = window.Estudo;
  function marcarEstudo() { store.set('estudoDias', ES.registrarDia(store.get('estudoDias', []), hojeISO())); }
  function diasSeguidos() { return ES.sequencia(store.get('estudoDias', []), hojeISO()); }
  function seqHtml(cls) { var n = diasSeguidos(); return n ? '<span class="seq ' + (cls || '') + '" title="Dias seguidos de estudo">🔥 ' + n + ' dia' + (n > 1 ? 's' : '') + ' seguido' + (n > 1 ? 's' : '') + '</span>' : ''; }
  function ctxEstudo() {
    var p = store.get('simProg', null) || {}, fv = store.get('ciFormVals', {});
    return { temasLidos: store.get('temasLidos', []), casos: p.casos || {}, quiz: p.quiz || {},
      formulasUsadas: Object.keys(fv).filter(function (k) { var f = CI.FORMULAS.filter(function (x) { return x.id === k; })[0]; return f && f.vars.every(function (v) { return fv[k][v[0]] != null && isFinite(fv[k][v[0]]); }); }) };
  }
  function passoInfo(p) {
    if (p[0] === 'tema') { var t = CI.TEMAS.filter(function (x) { return x.id === p[1]; })[0]; return ['#/ciencia/tema/' + p[1], t.icon, t.nome, 'Tema · leitura']; }
    if (p[0] === 'formula') { var f = CI.FORMULAS.filter(function (x) { return x.id === p[1]; })[0]; return ['#/ciencia/formula/' + p[1], '🧮', f.nome, 'Fórmula · calcule uma vez']; }
    if (p[0] === 'caso') { var c = SIM.CASOS.filter(function (x) { return x.id === p[1]; })[0]; return ['#/sim/caso/' + p[1], c.icon, c.nome, 'Caso clínico · simulação']; }
    var a = SIM.AREAS.filter(function (x) { return x[0] === p[1]; })[0]; return ['#/sim/quiz/' + p[1], '❓', 'Quiz: ' + a[2], 'Quiz · ' + SIM.QUIZ[p[1]].q.length + ' questões'];
  }
  function viewTrilhas() {
    setHeader('Trilhas de estudo', true);
    var ctx = ctxEstudo();
    $app.innerHTML = ciCab('TRILHAS', 'Trilhas de estudo', 'Sequências guiadas que combinam temas, fórmulas, casos clínicos e quiz. O progresso é marcado sozinho.') + seqHtml('seq-bloco') +
      '<div class="tr-lista">' + ES.TRILHAS.map(function (t) {
        var pr = ES.progressoTrilha(t, ctx);
        return '<a class="tr-card" href="#/ciencia/trilha/' + t.id + '" style="--c:' + t.cor + '"><span class="tr-ic">' + t.icon + '</span><span class="tr-t"><b>' + esc(t.nome) + '</b><small>' + esc(t.desc) + '</small>' +
          '<span class="tr-barra"><i style="width:' + pr.pct + '%"></i></span><small class="tr-n">' + pr.feitos + ' de ' + pr.total + ' etapas' + (pr.pct === 100 ? ' · concluída ✓' : '') + '</small></span></a>';
      }).join('') + '</div>';
  }
  function viewTrilha(id) {
    var t = ES.TRILHAS.filter(function (x) { return x.id === id; })[0]; if (!t) return viewNotFound();
    setHeader(t.nome, true);
    var ctx = ctxEstudo(), pr = ES.progressoTrilha(t, ctx), prox = pr.proximo ? passoInfo(pr.proximo) : null;
    $app.innerHTML = '<div class="tr-cab" style="--c:' + t.cor + '"><span class="tr-ic big">' + t.icon + '</span><div><span class="ci-tag">TRILHA</span><h2>' + esc(t.nome) + '</h2><p>' + esc(t.desc) + '</p>' +
        '<div class="tr-barra"><i style="width:' + pr.pct + '%"></i></div><small>' + pr.feitos + ' de ' + pr.total + ' etapas · ' + pr.pct + '%</small></div></div>' +
      (prox ? '<a class="btn tr-cont" href="' + prox[0] + '">▶ Continuar: ' + esc(prox[2]) + '</a>' : '<div class="alert ok">🏆 Trilha concluída! Refaça os casos e o quiz quando quiser revisar.</div>') +
      '<ol class="tr-passos">' + t.passos.map(function (p, i) {
        var inf = passoInfo(p), feito = ES.passoFeito(p, ctx), atual = pr.proximo && pr.proximo === p;
        return '<li class="tr-p' + (feito ? ' feito' : '') + (atual ? ' atual' : '') + '"><span class="tr-num">' + (feito ? '✓' : i + 1) + '</span><a href="' + inf[0] + '"><span class="tr-p-ic">' + inf[1] + '</span><span><b>' + esc(inf[2]) + '</b><small>' + esc(inf[3]) + '</small></span></a></li>';
      }).join('') + '</ol>' +
      '<div class="ref-btns"><button type="button" class="btn ghost" id="tr-resumo">🖨️ Resumo para imprimir / PDF</button></div>' +
      '<p class="note">Temas contam ao abrir; fórmulas ao calcular com todos os campos; casos e quizzes ao concluir. Casos e quizzes abrem na área de Simulação — use “Sair” para voltar.</p>';
    document.getElementById('tr-resumo').onclick = function () { viewTrilhaResumo(t); window.scrollTo(0, 0); };
  }
  function viewCaderno() {
    setHeader('Meu caderno', true);
    var notas = store.get('notas', {}), livre = (notas.livre || {}).t || '';
    var ids = Object.keys(notas).filter(function (k) { return k !== 'livre' && notas[k] && notas[k].t && CI.TEMAS.some(function (t) { return t.id === k; }); })
      .sort(function (a, b) { return (notas[b].d || '') < (notas[a].d || '') ? -1 : 1; });
    $app.innerHTML = ciCab('CADERNO', 'Meu caderno de estudo', 'Anotações livres e por tema. Ficam salvas só neste aparelho.') +
      '<div class="sec"><h3>📝 Anotações livres</h3><textarea id="cad-livre" class="nota-txt" rows="6" placeholder="Escreva aqui o que quiser lembrar…">' + esc(livre) + '</textarea><small class="nota-st" id="cad-st"></small></div>' +
      '<h3 class="sub-h">Anotações por tema (' + ids.length + ')</h3>' +
      (ids.length ? '<div class="list">' + ids.map(function (k) { var t = CI.TEMAS.filter(function (x) { return x.id === k; })[0], tx = notas[k].t;
        return card('#/ciencia/tema/' + k, t.icon, t.nome, (tx.length > 90 ? tx.slice(0, 90) + '…' : tx)); }).join('') + '</div>' :
        '<p class="note">Abra qualquer tema da Base científica e use o campo “Minhas anotações” no fim da página.</p>') +
      '<div class="ref-btns"><button type="button" class="btn ghost" id="cad-copiar">📋 Copiar tudo</button><button type="button" class="btn ghost" id="cad-comp">📤 Compartilhar</button></div>';
    function texto() {
      var n = store.get('notas', {}), out = ['MEU CADERNO — Plantonista', ''];
      if (n.livre && n.livre.t) out.push('Anotações livres:', n.livre.t, '');
      Object.keys(n).filter(function (k) { return k !== 'livre' && n[k].t; }).forEach(function (k) { var t = CI.TEMAS.filter(function (x) { return x.id === k; })[0]; if (t) out.push('■ ' + t.nome, n[k].t, ''); });
      return out.join('\n');
    }
    ligarNota(document.getElementById('cad-livre'), 'livre', document.getElementById('cad-st'));
    document.getElementById('cad-copiar').onclick = function () { copiarTexto(texto()); };
    document.getElementById('cad-comp').onclick = function () { compartilharTexto(texto(), 'Meu caderno — Plantonista'); };
  }
  function ligarNota(ta, chave, st) {
    var t = null;
    ta.oninput = function () {
      clearTimeout(t); if (st) st.textContent = 'Salvando…';
      t = setTimeout(function () { var n = store.get('notas', {}); if (ta.value.trim()) n[chave] = { t: ta.value, d: new Date().toISOString() }; else delete n[chave];
        if (st) st.textContent = store.set('notas', n) ? '✓ Salvo neste aparelho' : 'Não foi possível salvar'; }, 400);
    };
  }
  function notaTemaHtml(id) {
    var n = (store.get('notas', {})[id] || {}).t || '';
    return '<div class="sec nota-sec"><h3>📝 Minhas anotações</h3><textarea id="nota-tema" class="nota-txt" rows="4" placeholder="Resuma com suas palavras, anote dúvidas e o que viu no plantão…">' + esc(n) + '</textarea>' +
      '<small class="nota-st" id="nota-st"></small> <a class="sec-a" href="#/ciencia/caderno">Abrir o caderno ›</a></div>';
  }

  // flashcards
  function viewFlash(deck) {
    var hoje = hojeISO(), est = store.get('flash', {});
    if (!deck) {
      setHeader('Flashcards', false);
      $app.innerHTML = simCabeca('FLASHCARDS', 'Flashcards com revisão espaçada', 'Acertou: o cartão volta em 1, 3, 7 e depois 21 dias. Errou: volta hoje. Estudar um pouco por dia vale mais que muito de uma vez.') + seqHtml('seq-bloco') +
        '<div class="fl-decks">' + ES.BARALHOS.map(function (b) {
          var r = ES.resumoBaralho(ES.cartas(b[0], CI, SIM, FL_X()), est, hoje);
          return '<a class="fl-deck" href="#/sim/flash/' + b[0] + '"><span class="fl-ic">' + b[1] + '</span><b>' + esc(b[2]) + '</b><small>' + r.total + ' cartões</small>' +
            '<span class="fl-st"><i class="rev">' + r.devidas + ' para revisar</i><i class="nov">' + r.novas + ' novos</i><i class="dom">' + r.dominadas + ' dominados</i></span></a>';
        }).join('') + '</div>';
      return;
    }
    var B = ES.BARALHOS.filter(function (b) { return b[0] === deck; })[0]; if (!B) return viewNotFound();
    setHeader('Flashcards · ' + B[2], true);
    var lista = ES.sessao(ES.cartas(deck, CI, SIM, FL_X()), est, hoje, 15), i = 0, certos = 0, virado = false;
    function tela() {
      if (!lista.length || i >= lista.length) {
        if (lista.length) marcarEstudo();
        $app.innerHTML = '<div class="sim-fim"><div class="sim-fim-n">' + (lista.length ? certos + '/' + lista.length : '✓') + '</div><b>' + (lista.length ? 'Sessão concluída' : 'Nada para revisar agora') + '</b><small>' + (lista.length ? 'Os cartões errados voltam ainda hoje; os certos, nos próximos dias.' : 'Volte amanhã ou escolha outro baralho.') + '</small></div>' +
          '<div class="ref-btns"><a class="btn" href="#/sim/flash/' + deck + '">↺ Nova sessão</a><a class="btn ghost" href="#/sim/flash">Outros baralhos</a></div>';
        return;
      }
      var c = lista[i]; virado = false;
      $app.innerHTML = '<div class="sim-passo"><span>' + B[1] + ' Cartão ' + (i + 1) + ' de ' + lista.length + '</span><span>✅ ' + certos + '</span></div><div class="sim-barra"><i style="width:' + (i / lista.length * 100) + '%"></i></div>' +
        '<button type="button" class="fl-card" id="fl-card" aria-live="polite"><span class="fl-lado">PERGUNTA</span><span class="fl-frente">' + esc(c.frente) + '</span><span class="fl-verso" hidden><span class="fl-lado">RESPOSTA</span><b>' + esc(c.verso) + '</b>' + (c.extra ? '<small>' + esc(c.extra) + '</small>' : '') + '</span><span class="fl-dica">Toque para ver a resposta</span></button>' +
        '<div class="fl-acoes" hidden id="fl-acoes"><button type="button" class="btn ghost fl-err" id="fl-err">❌ Errei</button><button type="button" class="btn fl-ok" id="fl-ok">✅ Acertei</button></div>';
      document.getElementById('fl-card').onclick = virar; document.getElementById('fl-card').focus({ preventScroll: true });
      document.getElementById('fl-err').onclick = function () { responder(false); };
      document.getElementById('fl-ok').onclick = function () { responder(true); };
    }
    function virar() { if (virado) return; virado = true; var c = document.getElementById('fl-card'); c.classList.add('virado'); c.querySelector('.fl-verso').hidden = false; c.querySelector('.fl-dica').hidden = true; document.getElementById('fl-acoes').hidden = false; document.getElementById('fl-ok').focus(); }
    function responder(ok) {
      var e = store.get('flash', {}), c = lista[i]; e[c.id] = ES.responder(e[c.id], ok, hoje); store.set('flash', e);
      if (ok) certos++; i++; tela();
    }
    FL_TECLA = function (ev) { if (ev.key === ' ' && !virado) { ev.preventDefault(); virar(); } else if (virado && (ev.key === '1' || ev.key === '2')) { ev.preventDefault(); responder(ev.key === '2'); } };
    tela();
  }

  var FL_TECLA = null;
  function FL_X() { return { drogas: D.DRUGS, escalas: D.SCALES, protocolos: PR.PROTOCOLOS }; }
  document.addEventListener('keydown', function (ev) { if (FL_TECLA && document.getElementById('fl-card') && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) FL_TECLA(ev); });

  // ---- modo prova (simulado) ----
  function viewProva() {
    setHeader('Modo prova', false);
    var cfg = store.get('provaCfg', { n: 20, areas: [], tempo: true }), hist = store.get('provas', []);
    $app.innerHTML = simCabeca('MODO PROVA', 'Simulado com tempo', 'Questões sorteadas do banco de quiz, sem resposta na hora — como em concurso e residência. No fim: nota, tempo e desempenho por área.') +
      '<div class="sec"><h3>Número de questões</h3><div class="pv-ns" id="pv-n" role="group" aria-label="Número de questões">' + [10, 20, 30, 50].map(function (n) { return '<button type="button" class="pv-nb' + (cfg.n === n ? ' on' : '') + '" data-n="' + n + '" aria-pressed="' + (cfg.n === n) + '">' + n + '</button>'; }).join('') + '</div>' +
        '<h3 style="margin-top:14px">Áreas</h3><div class="pv-areas">' + SIM.AREAS.map(function (a) { var on = !cfg.areas.length || cfg.areas.indexOf(a[0]) >= 0; return '<label class="pv-a"><input type="checkbox" value="' + a[0] + '"' + (on ? ' checked' : '') + '> ' + a[1] + ' ' + esc(a[2]) + '</label>'; }).join('') + '</div>' +
        '<label class="fe-mostrar"><input type="checkbox" id="pv-tempo"' + (cfg.tempo ? ' checked' : '') + '> Cronometrar (1 minuto por questão)</label>' +
        '<button type="button" class="btn" id="pv-ir">▶ Começar a prova</button></div>' +
      (hist.length ? secT('Últimas provas') + '<div class="sim-tab">' + hist.slice(-6).reverse().map(function (h) { return '<div class="pv-h" style="--c:' + (h.pct >= 70 ? '#22c55e' : h.pct >= 50 ? '#f59e0b' : '#ef4444') + '"><b>' + h.pct + '%</b><span>' + h.acertos + '/' + h.n + ' · ' + Math.round(h.seg / 60) + ' min</span><small>' + esc(new Date(h.data).toLocaleDateString('pt-BR')) + '</small><i style="width:' + h.pct + '%"></i></div>'; }).join('') + '</div>' : '');
    $app.querySelectorAll('[data-n]').forEach(function (b) { b.onclick = function () { $app.querySelectorAll('[data-n]').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); }; });
    document.getElementById('pv-ir').onclick = function () {
      var n = +($app.querySelector('[data-n].on') || { getAttribute: function () { return 20; } }).getAttribute('data-n');
      var areas = [].slice.call($app.querySelectorAll('.pv-areas input:checked')).map(function (i) { return i.value; });
      if (!areas.length) { toast('Escolha pelo menos uma área', true); return; }
      var tempo = document.getElementById('pv-tempo').checked;
      store.set('provaCfg', { n: n, areas: areas.length === SIM.AREAS.length ? [] : areas, tempo: tempo });
      rodarProva(ES.montarProva(SIM, n, areas), tempo);
    };
  }
  function rodarProva(itens, tempo) {
    var resp = itens.map(function () { return null; }), i = 0, t0 = Date.now(), limite = tempo ? itens.length * 60 : 0, fim = false;
    function restante() { return Math.max(0, limite - Math.floor((Date.now() - t0) / 1000)); }
    function relogio() { var r = restante(), el = document.getElementById('pv-rel'); if (el) { el.textContent = Math.floor(r / 60) + ':' + ('0' + r % 60).slice(-2); el.classList.toggle('pouco', r < 60); } if (tempo && r === 0 && !fim) entregar(); }
    if (tempo) timersView.push(setInterval(relogio, 1000));
    function tela() {
      var it = itens[i], a = simArea(it.area), resp_n = resp.filter(function (x) { return x !== null; }).length;
      $app.innerHTML = '<div class="sim-passo"><span>' + a[1] + ' Questão ' + (i + 1) + ' de ' + itens.length + '</span><span>' + (tempo ? '⏱ <b id="pv-rel">--:--</b>' : resp_n + ' respondidas') + '</span></div><div class="sim-barra"><i style="width:' + (resp_n / itens.length * 100) + '%"></i></div>' +
        '<h3 class="sim-perg">' + esc(it.q[0]) + '</h3><div class="sim-ops" role="radiogroup" aria-label="Alternativas">' + it.q[1].map(function (o, k) { return '<button type="button" role="radio" class="sim-op' + (resp[i] === k ? ' marcada' : '') + '" aria-checked="' + (resp[i] === k) + '" data-k="' + k + '"><i>' + 'ABCDE'[k] + '</i>' + esc(o) + '</button>'; }).join('') + '</div>' +
        '<div class="pv-nav"><button type="button" class="btn ghost" id="pv-ant"' + (i ? '' : ' disabled') + '>‹ Anterior</button>' + (i < itens.length - 1 ? '<button type="button" class="btn" id="pv-prox">Próxima ›</button>' : '<button type="button" class="btn" id="pv-ent">Entregar prova</button>') + '</div>' +
        '<div class="pv-mapa" aria-label="Mapa da prova">' + itens.map(function (x, k) { return '<button type="button" class="' + (resp[k] !== null ? 'feita' : '') + (k === i ? ' atual' : '') + '" data-ir="' + k + '" aria-label="Questão ' + (k + 1) + '">' + (k + 1) + '</button>'; }).join('') + '</div>' +
        (i === itens.length - 1 ? '' : '<p class="note"><button type="button" class="linkbtn" id="pv-ent2">Entregar agora</button></p>');
      relogio();
      $app.querySelectorAll('.sim-op').forEach(function (b) { b.onclick = function () { resp[i] = +b.getAttribute('data-k'); if (i < itens.length - 1) { i++; } tela(); }; });
      $app.querySelectorAll('[data-ir]').forEach(function (b) { b.onclick = function () { i = +b.getAttribute('data-ir'); tela(); }; });
      var ant = document.getElementById('pv-ant'); if (ant) ant.onclick = function () { i--; tela(); };
      var px = document.getElementById('pv-prox'); if (px) px.onclick = function () { i++; tela(); };
      ['pv-ent', 'pv-ent2'].forEach(function (id) { var e = document.getElementById(id); if (e) e.onclick = function () {
        var falta = resp.filter(function (x) { return x === null; }).length;
        if (!falta) return entregar();
        ask({ titulo: 'Entregar a prova', msg: falta + ' questão(ões) sem resposta contam como erro. Entregar mesmo assim?', ok: 'Entregar' }).then(function (s) { if (s) entregar(); });
      }; });
    }
    function entregar() {
      if (fim) return; fim = true; limparTimersView();
      var r = ES.corrigirProva(itens, resp), seg = Math.round((Date.now() - t0) / 1000), n = SIM.nota(r.acertos, r.total);
      var h = store.get('provas', []); h.push({ data: new Date().toISOString(), n: r.total, acertos: r.acertos, pct: r.pct, seg: seg }); store.set('provas', h.slice(-30)); marcarEstudo();
      var erradas = itens.map(function (it, k) { return [it, k]; }).filter(function (x) { return resp[x[1]] !== x[0].q[2]; });
      $app.innerHTML = '<div class="sim-fim"><div class="sim-fim-n">' + r.pct + '%</div><b>' + esc(n.conceito) + '</b><small>' + r.acertos + ' de ' + r.total + ' · ' + Math.floor(seg / 60) + ' min ' + seg % 60 + ' s</small></div>' +
        secT('Desempenho por área') + '<div class="sim-tab">' + Object.keys(r.porArea).map(function (k) { var a = simArea(k), pa = r.porArea[k], pc = Math.round(pa.a / pa.t * 100);
          return '<a href="#/sim/quiz/' + k + '" style="--c:' + a[3] + '"><span>' + a[1] + '</span><b>' + esc(a[2]) + '</b><small>' + pa.a + '/' + pa.t + ' · ' + pc + '%</small><i style="width:' + pc + '%"></i></a>'; }).join('') + '</div>' +
        (erradas.length ? secT('Revise o que errou (' + erradas.length + ')') + erradas.map(function (x) { var it = x[0], k = x[1];
          return '<div class="sec pv-rev"><b>' + esc(it.q[0]) + '</b><p>' + (resp[k] === null ? '<span class="pv-sem">Sem resposta</span>' : '❌ ' + esc(it.q[1][resp[k]])) + '<br>✅ ' + esc(it.q[1][it.q[2]]) + '</p><small>' + esc(it.q[3]) + '</small></div>'; }).join('') : '<div class="alert ok">🏆 Gabaritou!</div>') +
        '<div class="ref-btns"><a class="btn" href="#/sim/prova">↺ Nova prova</a><a class="btn ghost" href="#/sim/flash">Revisar com flashcards</a></div>';
      window.scrollTo(0, 0);
    }
    tela();
  }

  // ---- calendário de estudo ----
  function calendarioHtml() {
    var cal = ES.calendario(store.get('estudoDias', []), hojeISO(), 12), n = cal.reduce(function (s, w) { return s + w.filter(function (d) { return d.ativo; }).length; }, 0);
    return '<div class="cal"><div class="cal-cab"><b>Dias de estudo</b><span>' + n + ' nas últimas 12 semanas</span>' + seqHtml() + '</div><div class="cal-grade" role="img" aria-label="' + n + ' dias de estudo nas últimas 12 semanas">' +
      cal.map(function (w) { return '<div class="cal-sem">' + w.map(function (d) { return '<i class="' + (d.ativo ? 'on' : '') + (d.futuro ? ' fut' : '') + '" title="' + d.data.split('-').reverse().join('/') + '"></i>'; }).join('') + '</div>'; }).join('') + '</div></div>';
  }

  // ---- resumo imprimível da trilha ----
  function viewTrilhaResumo(t) {
    var ctx = ctxEstudo(), pr = ES.progressoTrilha(t, ctx), notas = store.get('notas', {});
    setHeader('Resumo da trilha', true);
    $app.innerHTML = '<div class="tr-resumo"><header><b>✚ Plantonista</b><span>Resumo de estudo · ' + esc(new Date().toLocaleDateString('pt-BR')) + '</span></header>' +
      '<h2>' + t.icon + ' ' + esc(t.nome) + '</h2><p>' + esc(t.desc) + ' — <b>' + pr.feitos + ' de ' + pr.total + ' etapas (' + pr.pct + '%)</b></p>' +
      '<table class="ci-tab"><tbody>' + t.passos.map(function (p) { var inf = passoInfo(p), feito = ES.passoFeito(p, ctx), nota = '';
        if (p[0] === 'caso' && ctx.casos[p[1]]) nota = 'melhor nota ' + ctx.casos[p[1]].best + '%';
        if (p[0] === 'quiz' && ctx.quiz[p[1]]) nota = 'melhor nota ' + ctx.quiz[p[1]].best + '%';
        return '<tr><th scope="row">' + (feito ? '✓' : '○') + ' ' + esc(inf[2]) + '</th><td>' + esc(inf[3]) + (nota ? ' · ' + esc(nota) : '') + '</td></tr>'; }).join('') + '</tbody></table>' +
      (function () { var ns = t.passos.filter(function (p) { return p[0] === 'tema' && notas[p[1]] && notas[p[1]].t; });
        return ns.length ? '<h3>Minhas anotações</h3>' + ns.map(function (p) { var tm = CI.TEMAS.filter(function (x) { return x.id === p[1]; })[0]; return '<div class="sec"><b>' + esc(tm.nome) + '</b><p class="pre">' + esc(notas[p[1]].t) + '</p></div>'; }).join('') : ''; })() +
      '<p class="note">Registro pessoal de estudo gerado pelo Plantonista — não é certificado.</p></div>' +
      '<div class="ref-btns no-print"><button type="button" class="btn" id="tr-print">🖨️ Imprimir / salvar PDF</button><a class="btn ghost" href="#/ciencia/trilha/' + t.id + '">Voltar à trilha</a></div>';
    document.getElementById('tr-print').onclick = function () { window.print(); };
  }

  // tamanho do texto
  function aplicarFonte(v) { v = Math.max(85, Math.min(130, +v || 100)); document.documentElement.style.fontSize = v === 100 ? '' : v + '%'; return v; }
  aplicarFonte(store.get('fonte', 100));
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-fs]'); if (!b) return;
    var v = store.get('fonte', 100), d = b.getAttribute('data-fs');
    v = d === '0' ? 100 : v + (d === '+' ? 10 : -10); v = aplicarFonte(v); store.set('fonte', v);
    var o = document.getElementById('fs-v'); if (o) o.textContent = v + '%';
  });

  // ---------------- Assistente: ventilação inicial + medicações ----------------
  function viewAssistenteVM() {
    setHeader('Assistente de ventilação', true);
    var E = window.Emergencia;
    var st = store.get('avmEstado', { altura: '', sexo: 'm', peso: '', cond: 'padrao', peep: '', fio2: '', meds: [] });
    var MEDS = U.MEDS_UTI;
    function render() {
      $app.innerHTML = '<p class="lead">Informe os dados do paciente e as medicações em uso. O assistente indica o suporte de primeira escolha e sugere os parâmetros iniciais da ventilação invasiva, da VNI e do cateter de alto fluxo, além das doses, vazões e cuidados de cada combinação.</p>' +
        '<div class="alert warn">⚕️ Sugestão de partida baseada em diretrizes, para apoiar a equipe. A prescrição e os ajustes são do médico/fisioterapeuta, guiados por gasometria, mecânica e protocolo da UTI.</div>' +
        '<form class="form" id="avm-f" onsubmit="return false">' +
          '<div class="field"><label for="avm-alt">Altura</label><div class="input-wrap"><input id="avm-alt" type="text" inputmode="decimal" value="' + esc(st.altura) + '" placeholder="obrigatório"><span class="unit">cm</span></div></div>' +
          '<div class="field"><span class="lbl">Sexo</span><div class="seg"><label class="seg-opt"><input type="radio" name="avm-sexo" value="m"' + (st.sexo === 'm' ? ' checked' : '') + '><span>Masculino</span></label><label class="seg-opt"><input type="radio" name="avm-sexo" value="f"' + (st.sexo === 'f' ? ' checked' : '') + '><span>Feminino</span></label></div></div>' +
          '<div class="field"><label for="avm-peso">Peso real (para as doses)</label><div class="input-wrap"><input id="avm-peso" type="text" inputmode="decimal" value="' + esc(st.peso) + '"><span class="unit">kg</span></div></div>' +
          '<div class="field"><label for="avm-peep">PEEP atual (opcional)</label><div class="input-wrap"><input id="avm-peep" type="text" inputmode="decimal" value="' + esc(st.peep) + '"><span class="unit">cmH₂O</span></div></div>' +
          '<div class="field"><label for="avm-fio2">FiO₂ atual (opcional)</label><div class="input-wrap"><input id="avm-fio2" type="text" inputmode="decimal" value="' + esc(st.fio2) + '"><span class="unit">%</span></div></div>' +
        '</form>' +
        '<h3 class="sub-h">Condição principal</h3><div class="am-chips">' + Object.keys(U.CONDICOES).map(function (k) { return '<button type="button" class="am-chip' + (st.cond === k ? ' on' : '') + '" data-cond="' + k + '"><span>' + ({ padrao: '🫁', sdra: '🌫️', dpoc: '🚬', asma: '🌬️', obeso: '⚖️', tce: '🧠', eap: '💧', acidose: '🧪' }[k]) + '</span><b>' + esc(U.CONDICOES[k].nome) + '</b></button>'; }).join('') + '</div>' +
        '<h3 class="sub-h">Medicações em uso ou programadas</h3><div class="med-chips">' + Object.keys(MEDS).map(function (k) { return '<button type="button" class="med-chip' + (st.meds.indexOf(k) >= 0 ? ' on' : '') + '" data-med="' + k + '" aria-pressed="' + (st.meds.indexOf(k) >= 0) + '">' + esc(MEDS[k].nome) + '</button>'; }).join('') + '</div>' +
        '<div id="avm-out"></div>';
      bind(); calcular();
    }
    function ler() {
      st.altura = document.getElementById('avm-alt').value; st.peso = document.getElementById('avm-peso').value; st.peep = document.getElementById('avm-peep').value; st.fio2 = document.getElementById('avm-fio2').value;
      st.sexo = $app.querySelector('input[name=avm-sexo]:checked').value; store.set('avmEstado', st);
    }
    function campoR(id, rot, unid) { var v = (st.reav || {})[id] || ''; return '<label class="faixa reav"><span class="faixa-l">' + esc(rot) + '</span><input type="text" inputmode="decimal" id="' + id + '" value="' + esc(v) + '"><small>' + esc(unid) + '</small></label>'; }
    function linhaVM(rot, val, sub) { return '<div class="avm-p"><small>' + esc(rot) + '</small><b>' + val + '</b>' + (sub ? '<i>' + esc(sub) + '</i>' : '') + '</div>'; }
    function calcular() {
      ler();
      var out = document.getElementById('avm-out'), alt = num(st.altura), peso = num(st.peso), peep = num(st.peep), fio2 = num(st.fio2);
      var r = U.assistenteVM({ altura: alt, sexo: st.sexo, peso: peso, cond: st.cond, peepAtual: isFinite(peep) ? peep : null, fio2Atual: fio2 > 0 ? fio2 : null });
      if (!r) { out.innerHTML = '<p class="empty-msg">Informe a altura para calcular o peso predito e os parâmetros.</p>'; return; }
      var K = r.cond, h = '';
      h += '<section class="vm-tela avm-tela"><div class="vm-topo"><span class="vm-modo">PARÂMETROS INICIAIS SUGERIDOS</span><span>' + esc(K.nome) + '</span></div><div class="avm-grid">' +
        linhaVM('Modo', 'VCV ou PCV', 'assistido-controlado') + linhaVM('Volume corrente', fmt(r.vt, 0) + ' mL', K.vtF + ' mL/kg PP') + linhaVM('Frequência', r.fr + ' irpm', 'faixa ' + K.frF) +
        linhaVM('PEEP', r.peep + ' cmH₂O', r.tabela ? 'tabela: FiO₂ ' + String(r.tabela[0]).replace('.', ',') + ' → PEEP ' + r.tabela[1] : K.peepF) + linhaVM('FiO₂', st.cond === 'sdra' ? 'tabela' : '100% → reduzir', 'alvo SpO₂ ' + K.spo2) +
        linhaVM('Tempo inspiratório', fmt(r.ti, 1) + ' s', 'I:E 1:' + r.ie) + linhaVM('Fluxo (VCV)', r.fluxo + ' L/min', K.fluxo || 'ajustar ao conforto') + linhaVM('Volume-minuto', fmt(r.ve, 1) + ' L/min', '') +
        linhaVM('Peso predito', fmt(r.pp, 1) + ' kg', 'VT 4–8: ' + r.vtMin + '–' + r.vtMax + ' mL') + linhaVM('Limites', 'Platô ≤ 30', 'driving pressure ≤ 15') +
        '</div>' + (r.alertas.length ? '<div class="vm-alarmes">' + r.alertas.map(function (a) { return '<div class="vm-al vm-al-' + (a[0] === 'info' ? 'ok' : a[0]) + '">' + (a[0] === 'bad' ? '🔴 ' : a[0] === 'warn' ? '🟡 ' : 'ℹ️ ') + esc(a[1]) + '</div>'; }).join('') + '</div>' : '') + '</section>' +
        '<div class="ref-btns"><button class="btn ghost sim-btn" id="avm-sim" type="button">🎓 Treinar no simulador com estes parâmetros</button><button class="btn ghost" id="avm-copy" type="button">📋 Copiar plano</button></div>' +
        '<div class="sec"><h3>📌 Particularidades: ' + esc(K.nome) + '</h3><ul class="pcr-list">' + K.notas.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul></div>';
      var hInv = h; h = '';
      // medicações
      var linhasTxt = [];
      if (st.meds.length) {
        var pesoDose = peso > 0 ? peso : null, sri = pesoDose ? E.sriDoses(pesoDose, false) : null;
        h += '<h3 class="sub-h">💊 Medicações (' + st.meds.length + ')</h3>' + (pesoDose ? '' : '<div class="alert info">Informe o peso real para calcular doses e vazões.</div>') + '<div class="am-ops">' + st.meds.map(function (k) {
          var M = MEDS[k], partes = [];
          if (M.sri && sri) { var s = sri.filter(function (x) { return x.id === M.sri; })[0]; if (s) { partes.push('<b>Bolus (intubação):</b> ' + fmt(s.dose, s.u === 'mcg' ? 0 : 1) + ' ' + s.u + ' = <b>' + fmt(s.ml, 1) + ' mL</b> (' + fmt(s.conc, 0) + ' ' + s.u + '/mL; ' + fmt(s.porKg, 2) + ' ' + s.u + '/kg)'); linhasTxt.push(M.nome + ' bolus ' + fmt(s.dose, 1) + ' ' + s.u + ' (' + fmt(s.ml, 1) + ' mL)'); } }
          if (M.inf && pesoDose) {
            var I = D.INFUSIONS.filter(function (x) { return x.id === M.inf; })[0];
            if (I) {
              var mlh = function (d) { return C.doseParaMlH(d, I.doseUnit, pesoDose, I.qtd, I.u, I.vol); };
              partes.push('<b>Infusão contínua:</b> ' + esc(I.solucao) + ' → ' + fmt(I.qtd / I.vol, 2) + ' ' + I.u + '/mL. Faixa ' + fmt(I.faixa[0], 2) + '–' + fmt(I.faixa[1], 2) + ' ' + I.doseUnit + ' = <b>' + fmt(mlh(I.faixa[0]), 1) + '–' + fmt(mlh(I.faixa[1]), 1) + ' mL/h</b>; início usual ' + fmt(I.dose, 2) + ' ' + I.doseUnit + ' = <b>' + fmt(mlh(I.dose), 1) + ' mL/h</b>. <a href="#/infusao/' + I.id + '">Ajustar na bomba ›</a>');
              linhasTxt.push(M.nome + ' infusão ' + fmt(I.dose, 2) + ' ' + I.doseUnit + ' ≈ ' + fmt(mlh(I.dose), 1) + ' mL/h (faixa ' + fmt(mlh(I.faixa[0]), 1) + '–' + fmt(mlh(I.faixa[1]), 1) + ' mL/h)');
            }
          }
          if (!partes.length) { partes.push('Dose e diluição conforme prescrição e protocolo da UTI — <a href="#/droga/' + k + '">ver ficha</a>.'); linhasTxt.push(M.nome + ': conforme prescrição'); }
          return '<div class="am-op ativo"><div class="am-op-n"><a href="#/droga/' + k + '">' + esc(M.nome) + ' ›</a> <small class="med-papel">' + esc(M.papel) + '</small></div><p class="am-ap">' + partes.join('<br>') + '</p>' +
            M.alertas.map(function (x) { return '<small>⚠️ ' + esc(x) + '</small>'; }).join('') + '</div>';
        }).join('') + '</div>';
        var comb = U.alertasMedsVM(st.meds, st.cond);
        if (comb.length) h += '<h3 class="sub-h">🔗 Combinação e cuidados</h3><div class="vm-alarmes avm-comb">' + comb.map(function (a) { return '<div class="vm-al vm-al-' + (a[0] === 'info' ? 'ok' : a[0]) + '">' + (a[0] === 'bad' ? '🔴 ' : a[0] === 'warn' ? '🟡 ' : 'ℹ️ ') + esc(a[1]) + '</div>'; }).join('') + '</div>';
        if (peso > 0) h += '<p class="note">Doses calculadas pelo peso real informado (' + fmt(peso, 0) + ' kg). Em obesos, discutir peso ajustado para sedativos e opioides. Concentrações conforme as diluições padrão do app.</p>';
      } else h += '<p class="note">Marque as medicações acima (ex.: midazolam, fentanil, succinilcolina) para ver doses, vazões e alertas das combinações.</p>';
      h += '<div class="sec"><h3>🎯 Metas e monitorização</h3><ul class="pcr-list">' + U.METAS_SEDACAO.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul></div>' +
        '<div class="ref-btns"><a class="btn sm ghost" href="#/sri">💉 Sequência rápida (checklist)</a><a class="btn sm ghost" href="#/escala/rass">📋 RASS</a><a class="btn sm ghost" href="#/escala/bps">📋 BPS</a><a class="btn sm ghost" href="#/gasometria">🧪 Gasometria</a>' + reportarHtml('Assistente de ventilação') + '</div>' +
        '<p class="note">Fontes: Diretrizes Brasileiras de Ventilação Mecânica (AMIB/SBPT, 2013); ARDSNet; GINA; GOLD; Brain Trauma Foundation; SCCM — PADIS (2018). Doses de intubação e diluições: as mesmas do app (Sequência rápida e Infusão contínua).</p>';
      var SUP = U.SUPORTE_COND[st.cond] || U.SUPORTE_COND.padrao, NOMESUP = { cnaf: 'Cateter nasal de alto fluxo', bipap: 'VNI — BiPAP', cpap: 'VNI — CPAP', iot: 'Intubação e ventilação invasiva' };
      var abaPadrao = SUP.escolha === 'iot' ? 'invasiva' : SUP.escolha === 'cnaf' ? 'cnaf' : 'vni';
      if (st.abaCond !== st.cond) { st.abaCond = st.cond; store.set('avmAba', abaPadrao); store.set('avmEstado', st); }
      // ---- VNI ----
      var modoVNI = SUP.escolha === 'cpap' ? 'cpap' : 'bipap', V = U.VNI[modoVNI], epap = st.cond === 'obeso' ? 8 : st.cond === 'eap' ? 8 : 5, ipap = Math.max(epap + 5, 12);
      var hVNI = (SUP.escolha === 'iot' ? '<div class="alert bad">⛔ Para ' + esc(K.nome.toLowerCase()) + ', VNI não é a escolha: ' + esc(SUP.motivo) + '</div>' : '') +
        '<section class="vm-tela avm-tela"><div class="vm-topo"><span class="vm-modo">' + esc(V.nome.toUpperCase()) + '</span><span>' + esc(K.nome) + '</span></div><div class="avm-grid">' +
          (modoVNI === 'cpap' ? linhaVM('CPAP', epap + ' cmH₂O', 'faixa 5–10') : linhaVM('IPAP', ipap + ' cmH₂O', 'faixa inicial 10–12') + linhaVM('EPAP', epap + ' cmH₂O', st.cond === 'obeso' ? 'obeso 8–10' : 'faixa 5–8') + linhaVM('Pressão de suporte', (ipap - epap) + ' cmH₂O', 'IPAP − EPAP ≥ 5')) +
          linhaVM('VT alvo', r.vtMin + '–' + r.vtMax + ' mL', '4–8 mL/kg PP (ideal 6–8)') + linhaVM('FR alvo', '< 25 irpm', 'sem musculatura acessória') + linhaVM('SpO₂ alvo', K.spo2, 'FiO₂ mínima') + linhaVM('Reavaliar', '1–2 h', 'gasometria e HACOR') +
        '</div></section>' +
        '<div class="ref-btns"><button class="btn ghost" id="avm-sim-vni" type="button">🫁 Simular no ventilador (como pressão de suporte)</button></div>' +
        '<div class="sec"><h3>📈 Titulação</h3><ul class="pcr-list">' + V.titulacao.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
        '<details class="sec"><summary><b>⛔ Contraindicações da VNI</b></summary><ul class="checks">' + U.VNI_CONTRA.map(function (x) { return '<li><label><input type="checkbox"> ' + esc(x) + '</label></li>'; }).join('') + '</ul></details>' +
        '<div class="sec"><h3>🚩 Sinais de falha → intubação sem atraso</h3><ul class="pcr-list">' + U.VNI_FALHA.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
        '<div class="sec"><h3>🧮 HACOR após 1 h de VNI</h3><div class="row2">' + campoR('h-fc', 'FC', 'bpm') + campoR('h-ph', 'pH', '') + campoR('h-gcs', 'Glasgow', '') + campoR('h-pao2', 'PaO₂', 'mmHg') + campoR('h-fr', 'FR', 'irpm') + '</div><p class="note">Usa a FiO₂ informada acima para a relação P/F.</p><div id="h-out"></div></div>' +
        '<div class="sec"><h3>🩺 Enfermagem na VNI</h3><ul class="pcr-list"><li>Explicar ao paciente e manter cabeceira ≥ 30°; permanecer junto nos primeiros minutos.</li><li>Proteger a pele (testa, ponte nasal) com placa de hidrocoloide; checar vazamentos e lesões a cada 2 h.</li><li>Observar distensão abdominal e vômitos (risco de aspiração); sonda gástrica se indicado.</li><li>Pausas para hidratação e higiene oral conforme tolerância.</li></ul></div>';
      // ---- Alto fluxo ----
      var hCNAF = (SUP.escolha === 'iot' ? '<div class="alert bad">⛔ ' + esc(SUP.motivo) + '</div>' : '') +
        '<section class="vm-tela avm-tela"><div class="vm-topo"><span class="vm-modo">CATETER NASAL DE ALTO FLUXO</span><span>' + esc(K.nome) + '</span></div><div class="avm-grid">' +
          U.CNAF.inicial.map(function (x) { return linhaVM(x[0], x[1].split(' (')[0], (x[1].indexOf('(') > 0 ? x[1].slice(x[1].indexOf('(') + 1, -1) : '')); }).join('') + linhaVM('SpO₂ alvo', K.spo2, '') + linhaVM('ROX', '2, 6 e 12 h', 'prediz sucesso') +
        '</div></section>' +
        '<div class="sec"><h3>📈 Titulação</h3><ul class="pcr-list">' + U.CNAF.titulacao.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
        '<div class="sec"><h3>🧮 Índice ROX</h3><div class="row2">' + campoR('r-spo2', 'SpO₂', '%') + campoR('r-fr', 'FR', 'irpm') + '</div><div class="seg" role="radiogroup" aria-label="Tempo de alto fluxo">' + [2, 6, 12].map(function (hh) { return '<label class="seg-opt"><input type="radio" name="r-h" value="' + hh + '"' + (hh === 2 ? ' checked' : '') + '><span>' + hh + ' h</span></label>'; }).join('') + '</div><p class="note">Usa a FiO₂ informada acima.</p><div id="r-out"></div></div>' +
        '<div class="sec"><h3>⬇️ Desmame</h3><ol class="steps">' + U.CNAF.desmame.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></div>' +
        '<div class="sec"><h3>🩺 Enfermagem no alto fluxo</h3><ul class="pcr-list"><li>Confirmar umidificador com água estéril e temperatura; drenar condensado do circuito.</li><li>Manter boca fechada quando possível (melhora a PEEP gerada); proteger narinas e orelhas.</li><li>Monitorar SpO₂ contínua e FR; registrar fluxo e FiO₂ a cada ajuste.</li>' + U.CNAF.obs.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
      var abasVM = [['invasiva', '🫁 Invasiva', hInv], ['vni', '😷 VNI', hVNI], ['cnaf', '💨 Alto fluxo', hCNAF]];
      out.innerHTML = '<div class="sup-escolha sup-' + SUP.escolha + '"><small>PRIMEIRA ESCOLHA PARA ' + esc(K.nome.toUpperCase()) + '</small><b>' + esc(NOMESUP[SUP.escolha]) + '</b><span>' + esc(SUP.motivo) + '</span></div>' + abasHtml(abasVM) + h;
      ligarAbas(abasVM, 'avmAba', abaPadrao);
      function reav() {
        var f = num(st.fio2); f = f > 1 ? f / 100 : f;
        var hc = U.hacor({ fc: num(val('h-fc')), ph: num(val('h-ph')), gcs: num(val('h-gcs')), pf: f > 0 ? num(val('h-pao2')) / f : NaN, fr: num(val('h-fr')) });
        document.getElementById('h-out').innerHTML = hc ? '<div class="score-bar gauge ' + hc.nivel + '" style="--p:' + Math.min(100, hc.valor / 25 * 100) + '"><span>' + esc(hc.txt) + '</span><b>' + hc.valor + '</b></div>' : (f > 0 ? '' : '<p class="note">Informe a FiO₂ atual no formulário acima.</p>');
        var rh = $app.querySelector('input[name=r-h]:checked'), rx = U.rox(num(val('r-spo2')), f, num(val('r-fr')), rh ? +rh.value : 2);
        document.getElementById('r-out').innerHTML = rx ? '<div class="score-bar gauge ' + rx.nivel + '" style="--p:' + Math.min(100, rx.valor / 10 * 100) + '"><span>' + esc(rx.txt) + '</span><b>' + fmt(rx.valor, 2) + '</b></div>' : (f > 0 ? '' : '<p class="note">Informe a FiO₂ atual no formulário acima.</p>');
        ['h-fc', 'h-ph', 'h-gcs', 'h-pao2', 'h-fr', 'r-spo2', 'r-fr'].forEach(function (id) { st.reav = st.reav || {}; st.reav[id] = val(id); }); store.set('avmEstado', st);
      }
      function val(id) { var e = document.getElementById(id); return e ? e.value : ''; }
      $app.querySelectorAll('.reav input').forEach(function (i) { i.addEventListener('input', reav); i.addEventListener('change', reav); });
      reav();
      document.getElementById('avm-sim-vni').onclick = function () {
        var P = U.PULMOES[K.pulmao];
        store.set('vmEstado', { modo: 'pcv', vt: r.vt, pinsp: modoVNI === 'cpap' ? 5 : ipap - epap, fr: 20, ti: 1.0, peep: epap, fio2: 40, pausa: 0, pulmao: K.pulmao, C: P.C, R: P.R, altura: alt, sexo: st.sexo });
        location.hash = '#/ventilador';
      };
      document.getElementById('avm-sim').onclick = function () {
        var P = U.PULMOES[K.pulmao];
        store.set('vmEstado', { modo: 'vcv', vt: r.vt, pinsp: 14, fr: r.fr, ti: r.ti, peep: r.peep, fio2: st.cond === 'sdra' && r.tabela ? Math.round(r.tabela[0] * 100) : 100, pausa: 0.2, pulmao: K.pulmao, C: P.C, R: P.R, altura: alt, sexo: st.sexo });
        location.hash = '#/ventilador';
      };
      document.getElementById('avm-copy').onclick = function () {
        copiarTexto('PLANO DE VENTILAÇÃO INICIAL (sugestão — validar com a equipe) — ' + new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) +
          '\nCondição: ' + K.nome + ' · Altura ' + alt + ' cm · ' + (st.sexo === 'm' ? 'masc.' : 'fem.') + ' · Peso predito ' + fmt(r.pp, 1) + ' kg' + (peso > 0 ? ' · Peso real ' + fmt(peso, 0) + ' kg' : '') +
          '\nVCV/PCV A/C · VT ' + r.vt + ' mL · FR ' + r.fr + ' irpm · PEEP ' + r.peep + ' cmH₂O · FiO₂ ' + (r.tabela ? String(r.tabela[0] * 100) + '%' : '100% → titular') + ' (SpO₂ ' + K.spo2 + ') · Ti ' + fmt(r.ti, 1) + ' s (I:E 1:' + r.ie + ') · Fluxo ' + r.fluxo + ' L/min' +
          '\nLimites: platô ≤ 30 · driving pressure ≤ 15 · gasometria em 20–30 min' +
          (linhasTxt.length ? '\nMedicações: ' + linhasTxt.join('; ') : '') +
          (r.alertas.length ? '\nAtenção: ' + r.alertas.map(function (a) { return a[1]; }).join(' ') : ''));
      };
    }
    function bind() {
      document.getElementById('avm-f').addEventListener('input', calcular);
      document.getElementById('avm-f').addEventListener('change', calcular);
      $app.querySelectorAll('[data-cond]').forEach(function (b) { b.onclick = function () { st.cond = b.getAttribute('data-cond'); store.set('avmEstado', st); $app.querySelectorAll('[data-cond]').forEach(function (x) { x.classList.toggle('on', x === b); }); calcular(); }; });
      $app.querySelectorAll('[data-med]').forEach(function (b) {
        b.onclick = function () { var k = b.getAttribute('data-med'), i = st.meds.indexOf(k); if (i >= 0) st.meds.splice(i, 1); else st.meds.push(k); b.classList.toggle('on', i < 0); b.setAttribute('aria-pressed', i < 0); store.set('avmEstado', st); calcular(); };
      });
    }
    render();
  }

  // ---- Plantão: hub das ferramentas do turno ----
  function viewTurno() {
    setHeader('Plantão', false);
    $app.innerHTML = pgHead('lista', 'Seu turno', 'Tudo o que você usa durante o turno, em um lugar.') + painelTurno(true) +
      secT('Ao lado do leito') + '<div class="list">' +
        card('#/aplicacao', '💉', 'Aplicação de medicamentos', 'Vias, 9 certos, sonda, agulhas e conversões', 'view:aplicacao') +
        card('#/scanner', '📷', 'Ler caixa do medicamento', 'Código de barras → ficha, nome comercial e tipo', 'view:scanner') +
        card('#/infusao', '🫀', 'Bomba de infusão / DVA', 'mcg/kg/min ↔ mL/h', 'view:infusao') +
        card('#/codigos', '⏱️', 'Códigos de emergência', 'Sepse, AVC, IAM e Trauma com metas de tempo', 'view:codigos') +
        card('#/processo-enfermagem', '🧾', 'Processo de Enfermagem', 'Focos de cuidado → plano e prescrição de enfermagem', 'view:pe') +
        card('#/pops', '📘', 'POPs de enfermagem', 'Material, passo a passo e cuidados') +
        card('#/antimicrobianos', '🦠', 'Antibióticos e resistência', 'Tipo de infecção + antibiograma → indicações e precauções', 'view:antimicrobianos') +
        card('#/compatibilidade', '🔗', 'Interações e compatibilidade em Y', 'Checar 2 ou mais medicamentos', 'view:compat') + '</div>' +
      secT('Organização do turno') + '<div class="list">' +
        card('#/sbar', '📝', 'Passagem de plantão (SBAR)', 'Com NEWS2 e doses pendentes', 'view:sbar') +
        card('#/maletas', '🧰', 'Minhas maletas', 'Kits, validade e conferência') + '</div>' +
      secT('Avaliação rápida') + '<div class="list">' +
        ['news2', 'glasgow', 'braden', 'morse'].map(function (id) { var s = D.SCALES.filter(function (x) { return x.id === id; })[0]; return s ? card('#/escala/' + s.id, '📋', s.nome, s.desc, 'escala:' + s.id) : ''; }).join('') +
        card('#/escalas', '📋', 'Todas as escalas', D.SCALES.length + ' escalas clínicas') + '</div>';
  }

  // ---- Hub de emergência ----
  function viewEmergencia() {
    setHeader('Emergência', true);
    var cs = store.get('codigos', {});
    $app.innerHTML =
      '<a class="btn pcr-start" href="#/pcr">🚨 MODO PCR</a>' +
      '<h2>⏱️ Códigos de emergência</h2><div class="cod-grid">' + Object.keys(window.UTI.CODIGOS).map(function (k) { var c = window.UTI.CODIGOS[k], at = cs[k] && cs[k].inicio && !cs[k].fim;
        return '<a class="cod-tile' + (at ? ' ativo' : '') + '" href="#/codigo/' + k + '"><span class="cod-ic">' + c.icon + '</span><b>' + esc(c.nome.replace('Código ', '')) + '</b><small>' + (at ? '⏱️ em andamento' : 'metas cronometradas') + '</small></a>'; }).join('') + '</div>' +
      '<h2>🩺 Cuidados críticos</h2><div class="tiles">' +
        tileG('#/assistente-vm', '🫁', 'Ventilação inicial', 'VM, VNI e alto fluxo', '#0ea5e9') + tileG('#/infusao', '🫀', 'Drogas vasoativas', 'mcg/kg/min ↔ mL/h', '#e11d48') +
        tileG('#/gasometria', '🧪', 'Gasometria', 'Interpretação passo a passo', '#a855f7') + tileG('#/queimados', '🔥', 'Queimados', 'Mapa corporal e Parkland', '#f97316') + '</div>' +
      '<h2>Suporte imediato</h2><div class="list">' +
        card('#/sri', '🫁', 'Intubação — sequência rápida', 'Indutores e bloqueadores em mg e mL + checklist', 'view:sri') +
        card('#/emergencia-ped', '👶', 'Emergência pediátrica', 'Doses, cânula e energia por idade/peso', 'view:emergped') +
        card('#/infusao', '🫀', 'Drogas vasoativas e sedação', 'mcg/kg/min ↔ mL/h', 'view:infusao') +
        card('#/maleta/lib/atender', '👤', 'Dose por paciente', 'Qualquer medicamento do bulário') + '</div>' +
      '<h2>Protocolos de emergência</h2><div class="list">' + ['sepse', 'anafilaxia', 'sca', 'avc', 'convulsao', 'hiperk', 'cad', 'intox'].map(function (id) {
        var p = PR.PROTOCOLOS.filter(function (x) { return x.id === id; })[0]; return card('#/protocolo/' + p.id, p.icon, p.nome, p.resumo, 'prot:' + p.id); }).join('') +
        card('#/protocolos', '📑', 'Todos os protocolos', PR.PROTOCOLOS.length + ' condutas') + '</div>' +
      '<h2>Avaliação rápida</h2><div class="list">' +
        ['glasgow', 'news2', 'qsofa', 'rass'].map(function (id) { var s = D.SCALES.filter(function (x) { return x.id === id; })[0]; return card('#/escala/' + s.id, '📋', s.nome, s.desc, 'escala:' + s.id); }).join('') + '</div>' +
      '<h2>Medicamentos de emergência</h2><div class="list">' +
        ['adrenalina', 'amiodarona', 'atropina', 'adenosina', 'naloxona', 'flumazenil', 'glicose-50', 'gluconato-calcio', 'bicarbonato'].map(function (id) {
          var d = D.DRUGS.filter(function (x) { return x.id === id; })[0]; return card('#/droga/' + d.id, '💊', d.nome, d.classe, 'droga:' + d.id);
        }).join('') + '</div>';
  }

  // ---- Ferramentas ----
  function viewFerramentas() {
    setHeader('Ferramentas', true);
    $app.innerHTML = '<div class="list">' +
      card('#/perfil', '🧭', 'Por profissão', 'Atalhos de Enfermagem, Medicina, Farmácia, Fisioterapia e Estudo') +
      card('#/compatibilidade', '🔗', 'Interações e compatibilidade', 'Checar 2+ medicamentos ou uma maleta', 'view:compat') +
      card('#/hipodermoclise', '💧', 'Hipodermóclise', 'Hidratação e medicamentos por via SC', 'view:hipo') +
      card('#/revisao', '📚', 'Referências e revisão das fichas', 'Fontes, bulas Anvisa, ficha de conferência') +
      card('#/instituicao', '🏥', 'Minha instituição', 'Protocolos locais, contatos e padrões da instituição') +
      card('#/conteudo', '🔍', 'Conteúdo, revisão e privacidade', 'Versão, conselho editorial, histórico, LGPD') +
      card('#/sobre', 'ℹ️', 'Sobre, backup e dados', 'Exportar/restaurar maletas, aviso legal') + '</div>';
  }

  function viewCalcList() {
    setHeader('Cálculos', false);
    var grupos = [{ id: 'g-infusao', icon: '💧', nome: 'Infusão' }].concat(CATS.filter(function (c) { return c.id !== 'infusao'; }).map(function (c) { return { id: 'g-' + c.id, icon: c.icon, nome: c.nome, cat: c.id }; }));
    $app.innerHTML = pgHead('gotas', 'Cálculos do plantão', 'Infusão, preparo, soluções, pediatria e avaliação — com a conta mostrada.') +
      '<div class="chipnav" role="navigation" aria-label="Categorias">' + grupos.map(function (g) { return '<button type="button" class="chipnav-b" data-go="' + g.id + '">' + g.icon + ' ' + esc(g.nome.split(' ')[0]) + '</button>'; }).join('') + '</div>' +
      '<h2 id="g-infusao">💧 Infusão e gotejamento</h2><div class="list">' + card('#/infusao', '🫀', 'Infusão contínua / DVA', 'mcg/kg/min ↔ mL/h com predefinições', 'view:infusao') +
        card('#/hipodermoclise', '💧', 'Hipodermóclise', 'Vazão por sítio e medicamentos por via SC', 'view:hipo') +
        CALCS.filter(function (c) { return c.cat === 'infusao'; }).map(function (c) { return card('#/calc/' + c.id, c.icon, c.title, c.desc, 'calc:' + c.id); }).join('') + '</div>' +
      grupos.slice(1).map(function (g) {
        return '<h2 id="' + g.id + '">' + g.icon + ' ' + esc(g.nome) + '</h2><div class="list">' +
          CALCS.filter(function (c) { return c.cat === g.cat; }).map(function (c) { return card('#/calc/' + c.id, c.icon, c.title, c.desc, 'calc:' + c.id); }).join('') + '</div>';
      }).join('');
    $app.insertAdjacentHTML('beforeend', '<h2 id="g-escalas">📋 Escalas</h2><div class="list">' + D.SCALES.map(function (s) { return card('#/escala/' + s.id, '📋', s.nome, s.desc, 'escala:' + s.id); }).join('') + '</div>');
    var nav = $app.querySelector('.chipnav'); if (nav) nav.insertAdjacentHTML('beforeend', '<button type="button" class="chipnav-b" data-go="g-escalas">📋 Escalas</button>');
    $app.querySelectorAll('[data-go]').forEach(function (b) {
      b.onclick = function () { var el = document.getElementById(b.getAttribute('data-go')); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    });
  }

  // ---- Bulário ----
  // Todos os nomes comerciais como itens da lista (uma entrada por nome + princípio ativo)
  var MARCAS_CACHE = null;
  function todasMarcas() {
    if (MARCAS_CACHE) return MARCAS_CACHE;
    var vistos = {}, out = [];
    function add(id, princ, cat, ms) {
      (ms || []).forEach(function (m) {
        var k = norm(m[0]) + '|' + id; if (vistos[k]) return; vistos[k] = 1;
        out.push({ id: id, nome: m[0], tm: m[1], princ: princ, classe: princ, cat: cat, txt: princ, tipo: 'marca', hv: false, marcas: [] });
      });
    }
    D.DRUGS.forEach(function (d) { var mk = CT.mercado(d.id), bu = B.bula(d.id); if (mk) add(d.id, d.nome, bu && bu.cat, mk.marcas); });
    BX.EXTRAS.forEach(function (x) { var mk = CT.mercado(x.id); if (mk) add(x.id, x.nome, x.cat, mk.marcas); });
    CT.CAT.forEach(function (a) { add(a[0], a[1], a[3], a[9]); });
    MARCAS_CACHE = out;
    return out;
  }
  function viewDrugs() {
    setHeader('Bulário', false);
    if (!MARCAS_CACHE) { $app.innerHTML = ecgCarregando('Carregando o bulário'); setTimeout(function () { if ((location.hash || '').indexOf('#/drogas') === 0) viewDrugsMontar(); }, 30); return; }
    viewDrugsMontar();
  }
  function viewDrugsMontar() {
    var filtro = store.get('bulCat', ''), tipoF = store.get('bulTipo', ''), letraSel = store.get('bulLetra', '');
    var todos = D.DRUGS.map(function (d) { var bu = B.bula(d.id), mk = CT.mercado(d.id); return { id: d.id, nome: d.nome, classe: d.classe, cat: bu && bu.cat, txt: (bu ? bu.ind : '') + ' ' + marcasDe(d.id), marcas: mk ? mk.marcas : [], nomes: (mk ? mk.nomes : []).concat(R.BUSCA_ANVISA[d.id] ? [R.BUSCA_ANVISA[d.id]] : []), hv: isHV(d), tipo: 'completa' }; })
      .concat(BX.EXTRAS.map(function (x) { var mk = CT.mercado(x.id); return { id: x.id, nome: x.nome, classe: x.classe, cat: x.cat, txt: x.ind + ' ' + x.via + ' ' + marcasDe(x.id), marcas: mk ? mk.marcas : [], nomes: mk ? mk.nomes : [], hv: !!x.hv || /ALTA VIGILÂNCIA/.test(x.classe), tipo: 'resumo' }; }))
      .concat(CT.CAT.map(function (a) { var c = CT.item(a); return { id: c.id, nome: c.nome, classe: c.classe, cat: c.cat, txt: c.comp + ' ' + nomesMarcas(c.marcas).join(' ') + ' ' + c.nomes.join(' '), marcas: c.marcas, nomes: c.nomes, hv: false, tipo: 'catalogo', origem: c.origem }; }))
      .concat(todasMarcas())
      .sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
    todos.forEach(function (d) { d.busca = norm(d.nome + ' ' + d.classe + ' ' + d.txt); });
    var nTipo = {}; todos.forEach(function (d) { nTipo[d.tipo] = (nTipo[d.tipo] || 0) + 1; });
    $app.innerHTML = '<div class="search"><input id="dq" type="search" placeholder="Buscar por nome ou classe…" autocomplete="off" aria-label="Buscar medicamento"></div>' +
      '<div class="duo"><a class="duo-b" href="#/classes"><span>🧭</span><b>Por classe</b><small>mecanismo e atuação</small></a><a class="duo-b" href="#/scanner"><span>📷</span><b>Ler caixa</b><small>código de barras</small></a></div>' +
      '<label class="filtro-area">Área <select id="dcat" aria-label="Filtrar por área"><option value="">Todas as áreas</option>' +
        B.CATEGORIAS.map(function (c) { return '<option value="' + c.id + '">' + c.icon + ' ' + esc(c.nome) + '</option>'; }).join('') + '</select></label>' +
      '<div class="chipnav" id="dtipo" role="radiogroup" aria-label="Tipo de ficha">' + [['', 'Princípios ativos'], ['completa', '💊 Com preparo'], ['resumo', '📄 Resumidas'], ['catalogo', '📚 Catálogo'], ['marca', '🏷️ Nomes comerciais']].map(function (o) {
        return '<button type="button" class="chipnav-b' + (o[0] === tipoF ? ' on' : '') + '" data-tipo="' + o[0] + '">' + o[1] + (o[0] ? ' (' + (nTipo[o[0]] || 0).toLocaleString('pt-BR') + ')' : '') + '</button>'; }).join('') + '</div>' +
      '<div class="az" id="daz"></div><div id="dl"></div>' +
      '<p class="disclaimer">' + (D.DRUGS.length + BX.EXTRAS.length + CT.total).toLocaleString('pt-BR') + ' medicamentos: ' + D.DRUGS.length + ' com preparo e dose, ' + BX.EXTRAS.length + ' em ficha resumida e ' + CT.total.toLocaleString('pt-BR') + ' no catálogo oficial (CMED e registros da Anvisa), com ' + (nTipo.marca || 0).toLocaleString('pt-BR') + ' nomes comerciais · resumo de referência, não substitui a bula do fabricante. <a href="#/revisao">Fontes e revisão</a> · <a href="#/conferencia">Conferência das fichas</a></p>';
    var dl = document.getElementById('dl'), dq = document.getElementById('dq');
    addVoz(dq);
    function render() {
      var t = norm(dq.value.trim());
      document.getElementById('dcat').value = filtro;
      var words = t ? t.split(/\s+/) : [];
      var list = todos.filter(function (d) {
        if (d.tipo === 'marca' && tipoF !== 'marca') return false;   // nomes comerciais: filtro próprio (na busca, já aparecem pelo nome digitado)
        return (!filtro || d.cat === filtro) && (!tipoF || d.tipo === tipoF) && words.every(function (w) { return d.busca.indexOf(w) >= 0; });
      });
      var aprox = false;
      if (!list.length && t.length >= 4) {
        list = aproximados(todos.filter(function (d) { return (!filtro || d.cat === filtro) && (!tipoF || d.tipo === tipoF); }), function (d) { return norm(d.nome + ' ' + nomesMarcas(d.marcas).join(' ') + ' ' + (d.nomes || []).join(' ')); }, words, function (d) { return d.nome; });
        aprox = list.length > 0;
      }
      var porLetra = {};
      list.forEach(function (d) { var l = norm(d.nome).charAt(0).toUpperCase(); if (!/[A-Z]/.test(l)) l = '#'; (porLetra[l] = porLetra[l] || []).push(d); });
      var letras = Object.keys(porLetra).sort(function (a, b) { return (a === '#') - (b === '#') || a.localeCompare(b); });
      if (aprox) {
        document.getElementById('daz').innerHTML = '';
        dl.innerHTML = '<div class="alert info">Nenhum resultado exato para “' + esc(dq.value.trim()) + '”. Você quis dizer:</div><div class="list">' + list.slice(0, 30).map(linha).join('') + '</div>';
        return;
      }
      if (t) {   // busca: lista única ordenada por relevância (nome exato, começa com, isolado antes de associação)
        var rel = function (d) {
          var nomes = [d.nome].concat(nomesMarcas(d.marcas), d.nomes || []).map(norm);
          var r = nomes.some(function (n) { return n === t; }) ? 0 : nomes.some(function (n) { return n.indexOf(t) === 0; }) ? 1 : 2;
          return r * 10 + (d.nome.indexOf('+') >= 0 ? 5 : 0);
        };
        list = list.map(function (d) { return [d, rel(d)]; }).sort(function (a, b) { return a[1] - b[1] || a[0].nome.length - b[0].nome.length; }).map(function (x) { return x[0]; });
        document.getElementById('daz').innerHTML = '';
        dl.innerHTML = '<p class="note">' + list.length.toLocaleString('pt-BR') + ' resultado' + (list.length > 1 ? 's' : '') + '</p><div class="list">' + list.slice(0, 300).map(linha).join('') + '</div>' +
          (list.length > 300 ? '<p class="note">Mostrando os 300 mais relevantes. Refine a busca.</p>' : '');
        return;
      }
      var paginar = !t && list.length > 250;   // lista grande: mostra uma letra por vez
      if (paginar && letras.indexOf(letraSel) < 0) letraSel = letras[0];
      document.getElementById('daz').innerHTML = letras.length > 3 ? letras.map(function (l) { return '<button type="button" data-l="' + l + '"' + (paginar && l === letraSel ? ' class="on"' : '') + '>' + l + '</button>'; }).join('') : '';
      var mostrar = paginar ? [letraSel] : letras, limite = 300, n = 0;
      function linha(d) {
        if (d.tipo === 'marca') return card(hrefAlias(d.id, { n: d.nome }), d.tm === 'R' ? '⭐' : '🏷️', d.nome, (TIPO_NOME[d.tm] || 'Nome comercial') + ' · ' + d.princ, 'droga:' + d.id);
        var al = t ? nomeBuscado(d.nome, d.marcas, d.nomes, t, words) : null;
        if (al) return card(hrefAlias(d.id, al), d.hv ? '🔴' : al.k === 'v' ? '💊' : '🏷️', al.n, descAlias(al, d.classe), 'droga:' + d.id);
        var cat = B.CATEGORIAS.filter(function (c) { return c.id === d.cat; })[0];
        var mc = marcasCurtas(d.marcas, 3), achou = '';
        if (words.length && !words.every(function (w) { return norm(d.nome).indexOf(w) >= 0; })) {
          var alt = nomesMarcas(d.marcas).concat(d.nomes || []).filter(function (n) { var nn = norm(n); return words.every(function (w) { return nn.indexOf(w) >= 0; }); })[0];
          if (alt) achou = '🔎 ' + alt + ' · ';
        }
        var desc = achou + (mc ? '🏷️ ' + mc + ' · ' : '') + d.classe + (d.tipo === 'catalogo' ? (d.origem === 2 ? ' · registro Anvisa' : ' · catálogo') : d.tipo === 'resumo' ? ' · ficha resumida' : '');
        return card('#/droga/' + d.id, d.hv ? '🔴' : d.tipo === 'catalogo' ? '📚' : (cat ? cat.icon : '💊'), d.nome, desc, 'droga:' + d.id);
      }
      dl.innerHTML = (aprox ? '<div class="alert info">Nenhum resultado exato para “' + esc(dq.value.trim()) + '”. Você quis dizer:</div>' : '') +
        (list.length ? '<p class="note">' + list.length.toLocaleString('pt-BR') + ' resultado' + (list.length > 1 ? 's' : '') + (paginar ? ' · letra ' + letraSel : '') + '</p>' : '') +
        (list.length ? mostrar.map(function (l) {
          if (n >= limite) return '';
          var itens = porLetra[l].slice(0, limite - n); n += itens.length;
          return '<h3 class="az-h" id="az-' + l + '">' + l + '</h3><div class="list">' + itens.map(linha).join('') + '</div>';
        }).join('') + (n < list.length && !paginar ? '<p class="note">Mostrando os primeiros ' + limite + '. Refine a busca para ver mais.</p>' : '') : '<p class="empty-msg">Nenhum medicamento encontrado.</p>');
      document.querySelectorAll('#daz [data-l]').forEach(function (b) {
        b.onclick = function () {
          var l = b.getAttribute('data-l');
          if (paginar) { letraSel = l; store.set('bulLetra', l); render(); window.scrollTo(0, 0); return; }
          var el = document.getElementById('az-' + l); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        };
      });
    }
    document.getElementById('dcat').onchange = function () { filtro = this.value; store.set('bulCat', filtro); render(); };
    document.querySelectorAll('#dtipo [data-tipo]').forEach(function (b) { b.onclick = function () { tipoF = b.getAttribute('data-tipo'); store.set('bulTipo', tipoF); document.querySelectorAll('#dtipo [data-tipo]').forEach(function (x) { x.classList.toggle('on', x === b); }); render(); }; });
    dq.addEventListener('input', render);
    render();
  }

  // ---- Catálogo de mercado (CMED/Anvisa) ----
  function anvisaBusca(t) { return 'https://consultas.anvisa.gov.br/#/bulario/q/?nomeProduto=' + encodeURIComponent(t); }
  function mercadoHtml(mk, titulo) {
    if (!mk) return '';
    return '<div class="sec" id="mercado"><h3>🏷️ ' + (titulo || 'No mercado brasileiro') + '</h3>' +
      '<p class="badges"><span class="badge ' + (mk.tarja >= 3 ? 'bad' : mk.tarja === 2 ? 'warn' : 'info') + '">' + esc(CT.tarjaTxt(mk.tarja)) + '</span>' +
      (mk.hosp ? '<span class="badge">🏥 Uso hospitalar</span>' : '') + (mk.gen ? '<span class="badge ok">Genérico disponível</span>' : '<span class="badge">Sem genérico na lista</span>') +
      '<span class="badge">' + mk.labs + ' fabricante' + (mk.labs > 1 ? 's' : '') + '</span></p>' +
      (mk.tmax > mk.tarja ? '<p class="note">⚠️ Algumas apresentações têm tarja mais restritiva: ' + esc(CT.tarjaTxt(mk.tmax)) + '.</p>' : '') +
      ((mk.marcas.length || mk.gen) ? '<p><b>Nomes comerciais e tipo:</b></p>' + marcasHtml(mk) : '') +
      (mk.ap.length ? '<p><b>Apresentações:</b></p><ul class="fontes">' + mk.ap.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' : '') +
      '<p class="note">Fonte: ' + esc(mk.origem === 2 ? CT.FONTE_REG.nome : CT.FONTE.nome) + ', ' + esc(fmtData(mk.origem === 2 ? CT.FONTE_REG.data : CT.FONTE.data)) + '. Confira o rótulo do produto em mãos.</p></div>';
  }
  // Apresentações líquidas do catálogo → [{rot, qtd, u, vol}] para calcular o volume a aspirar
  function apsCatalogo(lista) {
    var out = [], vistos = {};
    (lista || []).forEach(function (a) {
      if (/OFT|colírio|creme|pomada|gel|spray|nasal|inal|aerossol|capilar|tópic|vaginal|otológ|xampu|loção|DERM/i.test(a)) return;
      var m = a.match(/^\s*(\d+(?:[.,]\d+)?)\s*(mg|mcg|g|UI|mEq)\s*\/\s*(\d+(?:[.,]\d+)?)?\s*mL\b/i);
      if (!m || /\+/.test(a.split(' ')[0])) return;
      var u = m[2].toLowerCase() === 'ui' ? 'UI' : m[2].toLowerCase() === 'meq' ? 'mEq' : m[2].toLowerCase();
      if (!C.UNITS[u]) return;
      var conc = num(m[1]) / (m[3] ? num(m[3]) : 1);
      var v = a.match(/—\s*(?:ampola|frasco-ampola|frasco|seringa|bolsa|caneta)\s+(\d+(?:[.,]\d+)?)\s*mL/i);
      var vol = v ? num(v[1]) : 1;
      if (!(conc > 0) || !(vol > 0)) return;
      var k = u + conc + '/' + vol;
      if (vistos[k]) return; vistos[k] = 1;
      out.push({ rot: a.replace(/\s+\(hosp\.\)$/, '') + (v ? '' : ' (por mL)'), qtd: +(conc * vol).toPrecision(10), u: u, vol: vol, porMl: !v });
    });
    out = out.filter(function (x) { return !x.porMl || !out.some(function (y) { return !y.porMl && y.u === x.u && Math.abs(y.qtd / y.vol - x.qtd) < 1e-9; }); });
    return out.slice(0, 10);
  }

  // ---- Ficha de medicamento: cabeçalho (hero) + abas comuns ----
  var PF = window.Perfis || { perfil: function () { return null; } };
  function heroDroga(o) {
    var mk = o.mk, temClasse = !!(o.cc || o.classe), k = temClasse ? chaveClasse(o.cc, o.cc ? '' : o.classe) : '';
    var usaAlias = o.alias && norm(o.alias) !== norm(o.nome);
    var m = usaAlias && mk && mk.marcas.filter(function (x) { return norm(x[0]) === norm(o.alias); })[0];
    var bs = [];
    if (o.hv) bs.push('<span class="badge bad">🔴 Alta vigilância</span>');
    if (mk) {
      bs.push('<span class="badge ' + (mk.tarja >= 3 ? 'bad' : mk.tarja === 2 ? 'warn' : 'info') + '">' + esc(CT.tarjaTxt(mk.tarja)) + '</span>');
      if (mk.hosp) bs.push('<span class="badge">🏥 Hospitalar</span>');
      if (mk.gen) bs.push('<span class="badge ok">Genérico disponível</span>');
    }
    if (o.via) bs.push('<span class="badge">Via ' + esc(o.via) + '</span>');
    bs.push('<span class="badge ficha">' + esc(o.tipoFicha) + '</span>');
    return '<section class="hero">' +
      '<div class="hero-top"><span class="hero-ic">' + (o.icon || '💊') + '</span><div class="hero-t"><h2 class="hero-n">' + esc(usaAlias ? o.alias : o.nome) + '</h2>' +
        (usaAlias ? '<div class="alias-box hero-sub"><span class="tipo tipo-' + (m ? m[1] : 'O') + '">' + (m && m[1] === 'R' ? '⭐ ' : '') + esc(m ? (TIPO_NOME[m[1]] || 'Nome comercial') : 'Outro nome') + '</span> Princípio ativo: <b>' + esc(o.nome) + '</b></div>' : '') +
        (temClasse ? '<a class="hero-classe" href="#/classe/' + encodeURIComponent(k) + '">' + esc(o.cc ? nomeClasse(k) : o.classe) + ' ›</a>' : '') +
      '</div>' + favButton(o.fav) + '</div>' +
      '<div class="badges">' + bs.join('') + '</div>' + marcasLinha(mk) + revisaoLinha(o.fav.replace('droga:', '')) + '</section>' + instMedHtml(o.fav.replace('droga:', ''));
  }
  function perfilHtml(cc) {
    var p = cc && PF.perfil(cc);
    if (!p) return '';
    return '<div class="sec perfil"><h3>🧭 Sobre a classe</h3>' +
      '<div class="pf-it"><span>⚙️</span><p><b>Como atua</b>' + esc(p.mec) + '</p></div>' +
      '<div class="pf-it"><span>🤕</span><p><b>Efeitos adversos comuns</b>' + esc(p.ae) + '</p></div>' +
      '<div class="pf-it"><span>🩺</span><p><b>Cuidados de enfermagem</b>' + esc(p.enf) + '</p></div>' +
      '<div class="pf-it pf-al"><span>⚠️</span><p><b>Alertas da classe</b>' + esc(p.alerta) + '</p></div>' +
      '<p class="note">Perfil geral da classe. Cada medicamento pode ter particularidades: confira a bula.</p></div>';
  }
  function comoAtuaHtml(cc) {
    var p = cc && PF.perfil(cc);
    return p ? '<div class="sec"><h3>⚙️ Como atua</h3><p>' + esc(p.mec) + ' <button type="button" class="linklike" data-ir-aba="classe">Ver perfil da classe ›</button></p></div>' : '';
  }
  function classeAbaHtml(cc, classe, idAtual) {
    if (!cc && !classe) return '<p class="empty-msg">Classe terapêutica não informada.</p>';
    var k = chaveClasse(cc, cc ? '' : classe), irm = (indiceClasses()[k] || []).filter(function (i) { return i.id !== idAtual; });
    return (perfilHtml(cc) || '<div class="sec"><h3>🧭 ' + esc(nomeClasse(k)) + '</h3><p class="note">O perfil desta classe ainda não foi escrito. Veja abaixo os outros medicamentos com a mesma atuação.</p></div>') +
      (irm.length ? '<h3 class="sub-h">💊 Na mesma classe (' + irm.length + ')</h3><div class="list">' + irm.slice(0, 8).map(function (i) {
        var mc = marcasCurtas(i.marcas, 2);
        return card('#/droga/' + i.id, i.ic, i.nome, mc ? '🏷️ ' + mc : (i.ord === 2 ? 'catálogo' : 'ficha'));
      }).join('') + '</div>' + (irm.length > 8 ? '<div class="ref-btns"><a class="btn sm ghost" href="#/classe/' + encodeURIComponent(k) + '">Ver todos os ' + irm.length + ' ›</a></div>' : '') : '');
  }
  // abas: [[id, rótulo, html]] — devolve o HTML; ligarAbas() ativa depois de inserir no DOM
  function abasHtml(abas) {
    return '<div class="tabs" role="tablist">' + abas.map(function (a) {
      return '<button type="button" role="tab" class="tab" id="tab-' + a[0] + '" aria-controls="pane-' + a[0] + '" data-tab="' + a[0] + '" tabindex="-1">' + a[1] + '</button>';
    }).join('') + '</div>' + abas.map(function (a) { return '<div class="pane" role="tabpanel" id="pane-' + a[0] + '" aria-labelledby="tab-' + a[0] + '" tabindex="0">' + a[2] + '</div>'; }).join('');
  }
  function ligarAbas(abas, chave, padrao) {
    var ids = abas.map(function (a) { return a[0]; });
    var aba = chave ? store.get(chave, padrao) : padrao;
    if (ids.indexOf(aba) < 0) aba = padrao;
    function mostrar(t, rolar) {
      if (chave) store.set(chave, t);
      ids.forEach(function (id) {
        var on = id === t, b = document.getElementById('tab-' + id);
        b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
        document.getElementById('pane-' + id).hidden = !on;
        if (on && b.scrollIntoView && rolar) b.scrollIntoView({ block: 'nearest', inline: 'center' });
      });
      if (rolar) { var tb = $app.querySelector('.tabs'); if (tb && tb.getBoundingClientRect().top < 0) tb.scrollIntoView({ block: 'start' }); }
    }
    $app.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { mostrar(b.getAttribute('data-tab'), true); }; });
    // teclado nas abas (padrão ARIA): setas, Home e End movem e ativam
    var lista = $app.querySelector('.tabs');
    if (lista) lista.addEventListener('keydown', function (e) {
      var i = ids.indexOf((document.activeElement.getAttribute && document.activeElement.getAttribute('data-tab')) || ''); if (i < 0) return;
      var n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? ids.length - 1 : null;
      if (n == null) return; e.preventDefault(); n = (n + ids.length) % ids.length;
      mostrar(ids[n], true); document.getElementById('tab-' + ids[n]).focus();
    });
    $app.querySelectorAll('[data-ir-aba]').forEach(function (b) { b.onclick = function () { mostrar(b.getAttribute('data-ir-aba'), true); window.scrollTo(0, 0); }; });
    mostrar(aba, false);
  }

  function viewCatalogo(c, alias) {
    setHeader(alias || c.nome, true);
    var apsCat = apsCatalogo(c.ap);
    var cat = B.CATEGORIAS.filter(function (x) { return x.id === c.cat; })[0];
    var termo = (c.comp || c.nome).split(' + ')[0].replace(/\s—.*$/, '');
    var resumo = '<div class="alert info">📚 Ficha de catálogo com dados oficiais de mercado. <b>Não traz posologia</b>: consulte a bula e a prescrição.</div>' +
      (c.origem === 1 ? '<div class="alert warn">Consta na lista de preços da CMED, mas sem comercialização informada em 2025 — pode estar em falta no mercado.</div>' : '') +
      (c.origem === 2 ? '<div class="alert warn">Registro ativo na Anvisa, sem preço na lista da CMED (comum em soros, vacinas, fitoterápicos, gases e produtos hospitalares). Apresentações e tarja: ver bula.</div>' : '') +
      (c.comp ? '<div class="sec"><h3>🧪 Composição</h3><p>' + esc(c.comp) + '</p></div>' : '') +
      (cat ? '<div class="sec"><h3>' + cat.icon + ' Área</h3><p>' + esc(cat.nome) + '</p></div>' : '') +
      comoAtuaHtml(c.cc) +
      '<div class="ref-btns"><a class="btn sm" target="_blank" rel="noopener" href="' + esc(anvisaBusca((c.marcas[0] && c.marcas[0][0]) || termo)) + '">📄 Bula no Bulário da Anvisa</a></div>';
    var calc = apsCat.length ? '<p class="lead">Selecione a apresentação e informe a dose prescrita.</p><form class="form" id="dform" onsubmit="return false"></form><div id="dout" aria-live="polite"></div>'
      : '<div class="sec"><h3>💉 Sem apresentação líquida na lista</h3><p>Use a regra de três com a concentração do produto em mãos.</p></div><div class="ref-btns"><a class="btn sm" href="#/calc/dose/' + esc(c.id) + '">💉 Calcular dose (regra de três)</a></div>';
    var abas = [['resumo', '📋 Resumo', resumo], ['calcular', '💉 Calcular', calc], ['aplicar', '🩺 Como aplicar', aplicarHtml((c.ap || []).join(' '), c.id)], ['classe', '🧭 Classe', classeAbaHtml(c.cc, c.classe, c.id)],
      ['mercado', '🏷️ Mercado', mercadoHtml(c)],
      ['fontes', '📚 Fontes', '<div class="ref-btns"><a class="btn sm" target="_blank" rel="noopener" href="' + esc(anvisaBusca((c.marcas[0] && c.marcas[0][0]) || termo)) + '">📄 Bulário eletrônico da Anvisa</a>' + msdLinkHtml(termo) + '</div>' +
        '<p class="note">Catálogo gerado a partir da ' + esc(CT.FONTE.nome) + ' e do registro da Anvisa (dados públicos). Classe terapêutica, tarja e apresentações conforme as listas oficiais.</p>']];
    $app.innerHTML = heroDroga({ nome: c.nome, alias: alias, cc: c.cc, classe: c.classe, mk: c, fav: 'droga:' + c.id, icon: cat ? cat.icon : '📚', tipoFicha: 'Catálogo oficial' }) + abasHtml(abas) + '<div class="ref-btns">' + reportarHtml('Ficha: ' + c.nome) + '</div>';
    if (apsCat.length) bindDrugCalc({ conc: apsCat[0], aps: apsCat, semAviso: apsCat[0].porMl });
    ligarAbas(abas, null, 'resumo');
  }

  // Interações de um medicamento com toda a biblioteca (aba Bula)
  function interacoesBiblioteca(id) {
    var out = [];
    DB.INTERACOES.forEach(function (r) {
      var parc = [];
      if (r.a.indexOf(id) >= 0) r.b.forEach(function (x) { if (x !== id && parc.indexOf(x) < 0) parc.push(x); });
      if (r.b.indexOf(id) >= 0) r.a.forEach(function (x) { if (x !== id && parc.indexOf(x) < 0) parc.push(x); });
      if (parc.length) out.push({ sev: r.sev, tipo: r.tipo, txt: r.txt, com: parc });
    });
    return out.sort(function (a, b) { return (a.sev === 'grave' ? 0 : 1) - (b.sev === 'grave' ? 0 : 1); });
  }

  function viewExtra(x, alias) {
    setHeader(alias || x.nome, true);
    var cat = B.CATEGORIAS.filter(function (c) { return c.id === x.cat; })[0], mk = CT.mercado(x.id), cc = mk ? mk.cc : '';
    var aps = (x.ap || []).map(function (a) { return { rot: a[0], qtd: a[1], u: a[2], vol: a[3] }; });
    if (!aps.length && mk) aps = apsCatalogo(mk.ap);
    function li(t, v) { return v ? '<div class="sec"><h3>' + t + '</h3><p>' + esc(v) + '</p></div>' : ''; }
    var conf = BX.CONFERENCIA[x.id];
    var resumo = (x.hv ? '<div class="alert bad">🔴 Medicamento de alta vigilância: dupla checagem obrigatória.</div>' : '') +
      (BX.DOSE[x.id] ? '<div class="sec destaque"><h3>💊 Posologia usual (adulto)</h3><p>' + esc(BX.DOSE[x.id]) + '</p>' +
        (conf ? '<p class="conf-mini"><span class="badge ' + (CONF_ST[conf.st] || CONF_ST['sem-fonte'])[0] + '">' + (CONF_ST[conf.st] || CONF_ST['sem-fonte'])[1] + '</span> · <button type="button" class="linklike" data-ir-aba="fontes">ver fontes</button></p>' : '') + '</div>' : '') +
      li('🎯 Indicações', x.ind) + li('📦 Apresentações usuais', x.apres) + li('🩺 Cuidados de enfermagem', x.enf) +
      (x.alerta ? '<div class="sec alerta-sec"><h3>⚠️ Atenção</h3><p>' + esc(x.alerta) + '</p></div>' : '') +
      comoAtuaHtml(cc) + protRelHtml(x.id) +
      '<p class="note">📄 Ficha resumida, sem cálculo de dose por paciente. Resumo elaborado para o Plantonista; não reproduz nem substitui a bula do fabricante.</p>';
    var calc = aps.length ? '<p class="lead">Selecione a apresentação e informe a dose prescrita para saber quanto aspirar.</p><form class="form" id="dform" onsubmit="return false"></form><div id="dout" aria-live="polite"></div>'
      : '<div class="sec"><h3>💉 Sem apresentação líquida cadastrada</h3><p>Use a regra de três com a concentração do produto em mãos.</p></div><div class="ref-btns"><a class="btn sm" href="#/calc/dose/' + esc(x.id) + '">💉 Calcular dose (regra de três)</a></div>';
    var abas = [['resumo', '📋 Resumo', resumo], ['calcular', '💉 Calcular', calc], ['aplicar', '🩺 Como aplicar', aplicarHtml(x.via + ' ' + (x.apres || ''), x.id)], ['classe', '🧭 Classe', classeAbaHtml(cc, cc ? '' : x.classe, x.id)]];
    if (mk) abas.push(['mercado', '🏷️ Mercado', mercadoHtml(mk)]);
    abas.push(['fontes', '📚 Fontes', confHtml(x.id) + '<div class="ref-btns">' + msdLinkHtml(x.nome) + '</div>' + refsHtml({ id: x.id, nome: x.nome, classe: x.classe })]);
    $app.innerHTML = heroDroga({ nome: x.nome, alias: alias, cc: cc, classe: x.classe, mk: mk, fav: 'droga:' + x.id, hv: x.hv, via: x.via, icon: cat ? cat.icon : '📄', tipoFicha: 'Ficha resumida' }) + abasHtml(abas) + '<div class="ref-btns">' + reportarHtml('Ficha: ' + x.nome) + '</div>';
    if (aps.length) bindDrugCalc({ conc: { qtd: aps[0].qtd, u: aps[0].u, vol: aps[0].vol }, aps: aps, semAviso: aps[0].porMl });
    ligarAbas(abas, null, 'resumo');
  }

  function viewDrug(id, alias) {
    var d = D.DRUGS.filter(function (x) { return x.id === id; })[0];
    if (!d) {
      var ex = BX.EXTRAS.filter(function (x) { return x.id === id; })[0];
      if (ex) return viewExtra(ex, alias);
      var ca = CT.CAT.filter(function (a) { return a[0] === id; })[0];
      return ca ? viewCatalogo(CT.item(ca), alias) : viewNotFound();
    }
    setHeader(alias || d.nome, true);
    var bu = B.bula(id), cat = B.categoria(id);
    var mkD = CT.mercado(id), ccD = mkD ? mkD.cc : '';
    function li(t, v) { return v ? '<div class="sec"><h3>' + t + '</h3><p>' + esc(v) + '</p></div>' : ''; }
    var ints = interacoesBiblioteca(id);
    var ant = DB.ANTIDOTOS[id], rev = Object.keys(DB.ANTIDOTOS).filter(function (k) { return DB.ANTIDOTOS[k] === id; });
    var ms = loadMaletas(), pf = P.perfil(loadPaciente());
    var bulaHtml = bu ? (
        li('🎯 Indicações', bu.ind) + li('⛔ Contraindicações', bu.contra) + li('⚠️ Efeitos adversos principais', bu.adv) +
        li('🩺 Cuidados de enfermagem', bu.enf) + li('🤰 Gestação e lactação', bu.gest) +
        (DB.VIA_EXCLUSIVA[id] ? li('🚫 Via exclusiva', DB.VIA_EXCLUSIVA[id]) : '') +
        (B.HIPO[id] ? '<div class="sec"><h3>💧 Hipodermóclise (via SC)</h3><p>' + (B.HIPO[id].st === 'sim' ? '✅ ' : B.HIPO[id].st === 'nao' ? '⛔ ' : '⚠️ ') + esc(B.HIPO[id].txt) + ' <a href="#/hipodermoclise">Ver guia</a></p></div>' : '') +
        (ant ? li('🛟 Antídoto / reversor', typeof ant === 'string' ? NOMES[ant] : ant.nome) : '') +
        (rev.length ? li('🛟 É antídoto de', rev.map(nm).join(', ')) : '') +
        '<h3 class="sub-h">🔗 Interações e incompatibilidades</h3>' +
        (ints.length ? ints.map(function (i) {
          return '<div class="int-item ' + sevClass(i.sev) + '"><b>' + sevIcon(i.sev) + ' ' + esc(i.tipo) + '</b> — ' +
            i.com.map(function (x) { return '<a href="#/droga/' + esc(x) + '">' + esc(nm(x)) + '</a>'; }).join(', ') + '<p>' + esc(i.txt) + '</p></div>';
        }).join('') : '<p class="note">Nenhuma interação cadastrada com outros medicamentos do bulário.</p>') +
        protRelHtml(id) + '<div class="ref-btns">' + msdLinkHtml(d.nome) + '</div>' +
        '<p class="note">Resumo de referência elaborado para o Plantonista; não reproduz nem substitui a bula do fabricante. Confira na bula oficial (aba Fontes).</p>')
      : '<p class="empty-msg">Resumo de bula ainda não disponível.</p>';
    var addKit = '<div class="sec addkit"><h3>🧰 Adicionar a uma maleta</h3>' + (ms.length
      ? '<div class="row"><select id="kit-sel" aria-label="Maleta">' + ms.map(function (m) {
          return '<option value="' + esc(m.id) + '"' + (M.temDroga(m, d.id) ? ' disabled' : '') + '>' + esc(m.icon + ' ' + m.nome) + (M.temDroga(m, d.id) ? ' (já contém)' : '') + '</option>';
        }).join('') + '</select><button class="btn sm" id="kit-add" type="button">Adicionar</button></div>'
      : '<p>Você ainda não tem maletas. <a href="#/maletas/nova/' + esc(d.id) + '">Criar uma maleta com este medicamento</a></p>') + '</div>';
    var pacHtml = '<div class="sec"><h3>👤 Dose e preparo para um paciente</h3><p>' +
      (pf.completo ? 'Paciente em atendimento: <b>' + esc(pacienteResumo(pf)) + '</b>.' : 'Informe peso e idade para ver a dose sugerida, o preparo passo a passo e os alertas de alergia, idade e função renal.') +
      '</p><a class="btn" href="#/maleta/lib/atender/' + esc(d.id) + '">' + (pf.completo ? 'Calcular para este paciente' : 'Informar paciente e calcular') + '</a></div>' +
      (DB.DOSES[id] ? '<div class="sec"><h3>💊 Dose de referência</h3><p><b>Adulto:</b> ' + esc((DB.DOSES[id].adulto && DB.DOSES[id].adulto.txt) || '—') + '</p><p><b>Pediatria:</b> ' + esc(DB.DOSES[id].ped ? DB.DOSES[id].ped.txt : 'sem dose pediátrica de referência') + '</p>' +
        (DB.DOSES[id].freq ? '<p><b>Intervalo usual:</b> ' + esc(DB.DOSES[id].freq) + '</p>' : '') + '</div>' : '') + addKit;

    var abas = [['preparo', '💧 Preparo', drugSheetHtml(d).replace('<div class="alert bad">🔴 Medicamento de alta vigilância: dupla checagem obrigatória.</div>', '')],
      ['bula', '📖 Bula', bulaHtml], ['aplicar', '🩺 Como aplicar', aplicarHtml((d.administracao || '') + ' ' + (d.apresentacao || ''), d.id)], ['paciente', '👤 Paciente', pacHtml], ['classe', '🧭 Classe', classeAbaHtml(ccD, ccD ? '' : d.classe, d.id)]];
    if (mkD) abas.push(['mercado', '🏷️ Mercado', mercadoHtml(mkD)]);
    abas.push(['fontes', '📚 Fontes', refsHtml(d)]);
    $app.innerHTML = heroDroga({ nome: d.nome, alias: alias, cc: ccD, classe: ccD ? '' : d.classe.replace(/\s*[—-]\s*ALTA VIGILÂNCIA.*$/i, ''), mk: mkD, fav: 'droga:' + d.id, hv: isHV(d), icon: cat ? cat.icon : '💊', tipoFicha: 'Ficha completa' }) +
      (isHV(d) ? '<div class="alert bad">🔴 Medicamento de alta vigilância: dupla checagem obrigatória.</div>' : '') + abasHtml(abas) + '<div class="ref-btns">' + reportarHtml('Ficha: ' + d.nome) + '</div>';
    bindDrugCalc(d);
    ligarAbas(abas, 'drugTab', 'preparo');
    var btn = document.getElementById('kit-add');
    if (btn) {
      var sel = document.getElementById('kit-sel');
      var first = [].filter.call(sel.options, function (o) { return !o.disabled; })[0];
      if (first) sel.value = first.value; else btn.disabled = true;
      btn.onclick = function () {
        var m = getMaleta(sel.value);
        if (!m || M.temDroga(m, d.id)) return;
        M.adicionarDrogas(m, [d.id]);
        if (saveMaleta(m)) { toast('Adicionado a “' + m.nome + '”'); viewDrug(id); }
      };
    }
  }


  // calculadoras de preparo/administração (texto no formato da área); as demais geram "Registro do cálculo"
  var CALC_MED = ['gotejamento', 'tempo-infusao', 'vazao-bomba', 'dose', 'reconstituicao', 'penicilina', 'transformacao-soro', 'eletrolitos', 'dose-peso', 'aprazamento',
    'holliday', 'dose-m2', 'carboplatina', 'corticoides', 'reposicao-k', 'kcal-np', 'vig', 'parkland'];
  // gotas/min a mostrar no gotejador de cada calculadora
  var GOTEJA = {
    'gotejamento': function (v) { var r = C.gotejamento(v.vol, (v.h || 0) * 60 + (v.min || 0), +v.eq); return r ? r.gotasMin : null; },
    'tempo-infusao': function (v) { return v.gts > 0 ? v.gts : null; }
  };
  function viewCalc(id, drugId) {
    var c = CALCS.filter(function (x) { return x.id === id; })[0];
    if (!c) return viewNotFound();
    setHeader(c.title, true);
    var med = drugId ? nomeMed(drugId) : '';
    if (med === drugId) { var ca = CT.CAT.filter(function (a) { return a[0] === drugId; })[0]; med = ca ? ca[1] : ''; }
    $app.innerHTML = '<div class="head-row"><p class="lead">' + esc(c.desc) + '</p>' + favButton('calc:' + c.id) + '</div>' +
      (med ? '<div class="alias-box">💊 <b>' + esc(med) + '</b><br><small>Informe a apresentação que você tem em mãos (veja o rótulo). <a href="#/droga/' + esc(drugId) + '">Voltar à ficha</a></small></div>' : '') +
      '<form class="form" id="calc-form" autocomplete="off" onsubmit="return false">' + c.fields.map(function (f) { return fieldHtml(f); }).join('') + '</form>' +
      (GOTEJA[c.id] && window.Vivo ? '<div id="calc-viz"></div>' : '') +
      '<div id="calc-out" aria-live="polite"></div><div id="calc-tp"></div>' +
      '<button class="btn ghost" id="btn-clear" type="button">Limpar campos</button>';
    var form = document.getElementById('calc-form');
    var $viz = document.getElementById('calc-viz');
    if ($viz) {   // gotejador: a câmara pinga no ritmo do resultado
      var gotejador = window.Vivo.gotejador($viz), vizAtualiza = function () { var v = null; try { v = readValues(form, c.fields); } catch (e) { v = null; } gotejador.definir(v ? GOTEJA[c.id](v) : null, v && +v.eq === 60); };
      form.addEventListener('input', vizAtualiza); form.addEventListener('change', vizAtualiza); setTimeout(vizAtualiza, 0);
    }
    // rascunho da calculadora: lembra os valores ao trocar de tela (só nesta sessão do navegador)
    var chaveR = 'enfcalc.rasc.' + c.id;
    if (!drugId) { try { var rasc = JSON.parse(sessionStorage.getItem(chaveR) || 'null'); if (rasc) Object.keys(rasc).forEach(function (k) {
      form.querySelectorAll('[data-k="' + k + '"]').forEach(function (el) { if (el.type === 'radio') el.checked = el.value === rasc[k]; else el.value = rasc[k]; });
    }); } catch (e) { /* sem sessionStorage */ } }
    function guardaRasc() { try { var o = {}; form.querySelectorAll('[data-k]').forEach(function (el) { if (el.type === 'radio') { if (el.checked) o[el.getAttribute('data-k')] = el.value; } else o[el.getAttribute('data-k')] = el.value; }); sessionStorage.setItem(chaveR, JSON.stringify(o)); } catch (e) { /* ok */ } }
    form.addEventListener('input', guardaRasc); form.addEventListener('change', guardaRasc);
    var run0 = bindLiveForm(form, c.fields, c.compute, document.getElementById('calc-out'));
    // texto pronto da calculadora
    var ehMed = CALC_MED.indexOf(c.id) >= 0, $tp = document.getElementById('calc-tp');
    function textoCalc() {
      var r = null;
      if (!validarNumeros(form)) { try { r = c.compute(readValues(form, c.fields)); } catch (e) { r = null; } }
      if (!r || r.error || !r.results || !r.results.length) { porTexto($tp, ''); return; }
      var ent = [];
      c.fields.forEach(function (f) {
        if (f.type === 'apres') return;
        var v = '';
        if (f.type === 'seg') { var ck = form.querySelector('input[data-k="' + f.id + '"]:checked'); v = ck ? ck.nextElementSibling.textContent : ''; }
        else if (f.type === 'select') { var sl = form.querySelector('[data-k="' + f.id + '"]'); v = sl && sl.selectedIndex >= 0 ? sl.options[sl.selectedIndex].text : ''; }
        else { var inp = form.querySelector('input[data-k="' + f.id + '"]'), un = form.querySelector('[data-k="' + f.id + '_u"]'); v = inp ? inp.value.trim() : ''; if (v) v += un ? ' ' + un.value : (f.unit ? ' ' + f.unit : ''); }
        if (v) ent.push([f.label, v]);
      });
      porTexto($tp, RS.calculo({ titulo: c.title, medicamento: med || '', entradas: ent, tipo: ehMed ? 'med' : 'registro',
        resultados: r.results.map(function (x) { return [x.label, x.value + (x.unit ? ' ' + x.unit : '')]; }), avisos: r.warns || [], notas: r.notes || [] }, formatoTexto()), !ehMed);
    }
    form.addEventListener('input', textoCalc); form.addEventListener('change', textoCalc);
    tpRerender = textoCalc;
    var run = function () { run0(); textoCalc(); };
    textoCalc();
    if (drugId) {   // pré-seleciona a apresentação de mercado do medicamento, se houver
      var sel = form.querySelector('select[data-apres]');
      var grp = sel && Array.prototype.filter.call(sel.querySelectorAll('optgroup'), function (g) { return g.label === nomeMed(drugId); })[0];
      if (grp && grp.querySelector('option')) { sel.value = grp.querySelector('option').value; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    }
    document.getElementById('btn-clear').onclick = function () {
      form.querySelectorAll('input[type=text],input[type=date],input[type=time]').forEach(function (i) { i.value = ''; });
      run();
      var first = form.querySelector('input[type=text]'); if (first) first.focus();
    };
  }

  // passos "redondos" para a tabela de titulação
  function titrationSteps(lo, hi, cur) {
    var out = [], r = function (x) { return +x.toPrecision(6); };
    if (hi / lo > 15) { // faixa ampla: sequência 1-2-5
      for (var e = Math.floor(Math.log10(lo)) ; e <= Math.ceil(Math.log10(hi)); e++)
        [1, 2, 5].forEach(function (m) { var v = r(m * Math.pow(10, e)); if (v >= lo && v <= hi) out.push(v); });
    } else { // faixa estreita: incremento linear "redondo"
      var raw = (hi - lo) / 8, p = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / p;
      var inc = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
      for (var v = Math.ceil(lo / inc - 1e-9) * inc; v <= hi + 1e-9; v += inc) out.push(r(v));
    }
    [lo, hi].concat(isFinite(cur) && cur > 0 ? [cur] : []).forEach(function (x) { if (out.indexOf(r(x)) < 0) out.push(r(x)); });
    return out.sort(function (a, b) { return a - b; });
  }

  // ---- Infusão contínua ----
  function infIndHtml(id) {
    var i = window.Pratica.INFUSAO_IND[id]; if (!i) return '';
    function l(t, arr, cls) { return '<div class="sri-ind ' + cls + '"><b>' + t + '</b><ul>' + arr.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>'; }
    return '<details class="inf-ind" open><summary>📋 Indicações e cuidados</summary><div class="sri-info">' + l('✅ Indicações', i.ind, 'ok') + l('⛔ Evitar / cautela', i.evitar, 'bad') + l('🩺 Enfermagem', i.enf, 'info') + '</div><p class="note">Resumo de apoio; a indicação e a dose são definidas pela prescrição e pelo protocolo do serviço.</p></details>';
  }
  // ---- texto pronto (formato conforme a área do perfil; dá para trocar na hora) ----
  var RS = window.Resumo, formatoSessao = null;
  function formatoTexto() { var f = formatoSessao || store.get('formato', null); return f && RS.FORMATOS.some(function (x) { return x.id === f; }) ? f : 'enfermagem'; }
  // texto atual e como redesenhar ao trocar o formato (cada tela registra o seu)
  var tpTexto = '', tpRerender = null;
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-tp-fmt]');
    if (b) { formatoSessao = b.getAttribute('data-tp-fmt'); store.set('formato', formatoSessao); if (tpRerender) tpRerender(); return; }
    if (e.target.closest && e.target.closest('#tp-copiar')) copiarTexto(tpTexto);
  });
  function txtDe(html) { var el = document.createElement('div'); el.innerHTML = html; return el.textContent.replace(/\s+/g, ' ').trim(); }
  /** Coloca o texto pronto no contêiner só se mudou (redesenhar à toa apagaria um clique em andamento). */
  function porTexto(el, txt, semFmt) {
    tpTexto = txt || '';
    var h = txt ? textoProntoHtml(txt, semFmt) : '';
    if (el && el.getAttribute('data-h') !== h) { el.setAttribute('data-h', h); el.innerHTML = h; }
  }
  function textoProntoHtml(txt, semFmt) {
    var at = formatoTexto();
    return '<section class="tp" aria-label="Texto pronto"><div class="tp-cab"><b>📋 ' + esc(txt.split('\n')[0].split(' — ')[0]) + '</b><small>Texto pronto para copiar no prontuário ou na prescrição</small></div>' +
      (semFmt ? '' : '<div class="tp-fmt" role="group" aria-label="Formato do texto">' + RS.FORMATOS.map(function (f) { return '<button type="button" data-tp-fmt="' + f.id + '"' + (f.id === at ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + f.icon + ' ' + esc(f.nome) + '</button>'; }).join('') + '</div>') +
      '<pre class="tp-txt" id="tp-txt">' + esc(txt) + '</pre><button type="button" class="btn" id="tp-copiar">📋 Copiar texto</button>' +
      '<p class="note">Não inclui dados que identifiquem o paciente. Confira antes de usar.</p></section>';
  }
  function viewInfusao(presetId) {
    setHeader('Infusão contínua', true);
    var presets = D.INFUSIONS;
    var p = presets.filter(function (x) { return x.id === presetId; })[0] || presets[0];
    var peso = store.get('peso', 70);
    var doseUnits = Object.keys(C.DOSE_UNITS);

    $app.innerHTML =
      '<div class="head-row"><p class="lead">Drogas vasoativas, sedação e outras infusões em bomba.</p>' + favButton('view:infusao') + '</div>' +
      '<form class="form" id="inf-form" autocomplete="off" onsubmit="return false">' +
        '<div class="field"><label for="i-preset">Medicamento</label><select id="i-preset">' +
          presets.map(function (x) { return '<option value="' + x.id + '"' + (x.id === p.id ? ' selected' : '') + '>' + esc(x.nome) + '</option>'; }).join('') +
          '<option value="custom">Personalizado…</option></select><small id="i-sol"></small></div><div id="i-ind"></div>' +
        '<div class="field"><label for="i-ap">Apresentação (ampola/frasco)</label><select id="i-ap"></select></div>' +
        '<div class="row2"><div class="field"><label for="i-n">Quantidade</label><select id="i-n">' +
          [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20].map(function (n) { return '<option value="' + n + '">' + n + (n > 1 ? ' unidades' : ' unidade') + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label for="i-vf">Volume final da solução</label><select id="i-vf">' + optsHtml(AP.VOL_FINAL, null, labVF) + '</select></div></div>' +
        '<div class="comp" id="i-comp" aria-live="polite"></div>' +
        '<details id="i-man"><summary>✏️ Digitar a solução manualmente</summary>' +
        '<div class="field"><label for="i-qtd">Quantidade de droga na solução</label><div class="input-wrap"><input id="i-qtd" type="text" inputmode="decimal">' +
          '<select class="unit" id="i-qtdu">' + ['mcg', 'mg', 'g', 'UI'].map(function (u) { return '<option>' + u + '</option>'; }).join('') + '</select></div></div>' +
        '<div class="field"><label for="i-vol">Volume total da solução</label><div class="input-wrap"><input id="i-vol" type="text" inputmode="decimal"><span class="unit">mL</span></div></div></details>' +
        '<div class="field"><label for="i-peso">Peso do paciente</label><div class="input-wrap"><input id="i-peso" type="text" inputmode="decimal" value="' + esc(String(peso).replace('.', ',')) + '"><span class="unit">kg</span></div></div>' +
        '<div class="field"><label for="i-du">Unidade da dose</label><select id="i-du">' + doseUnits.map(function (u) { return '<option>' + u + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><span class="lbl">Calcular</span><div class="seg">' +
          '<label class="seg-opt"><input type="radio" name="i-modo" value="dose" checked><span>Dose → mL/h</span></label>' +
          '<label class="seg-opt"><input type="radio" name="i-modo" value="mlh"><span>mL/h → Dose</span></label></div></div>' +
        '<div class="field"><label for="i-val" id="i-val-l">Dose desejada</label><div class="input-wrap"><input id="i-val" type="text" inputmode="decimal"><span class="unit" id="i-val-u"></span></div></div>' +
      '</form><div id="inf-out" aria-live="polite"></div>';

    var $ = function (id) { return document.getElementById(id); };
    var cur = p;

    var aps = [];
    function fillAp(x) {
      aps = x ? AP.paraInfusao(x.id) : [];
      $('i-ap').innerHTML = aps.map(function (a, i) { return '<option value="' + i + '">' + esc(a.rot) + '</option>'; }).join('') + '<option value="m">Outra (digitar)</option>';
    }
    function fromSel() {
      var v = $('i-ap').value, comp = $('i-comp');
      var auto = v !== 'm';
      $('i-n').closest('.field').hidden = !auto; $('i-vf').closest('.field').hidden = !auto;
      if (!auto) { $('i-man').open = true; comp.innerHTML = ''; return; }
      if ($('i-vf').value === 'outro') return;
      var a = aps[+v], n = +$('i-n').value, vf = num($('i-vf').value);
      $('i-qtd').value = fmtIn(a.qtd * n); $('i-qtdu').value = a.u; $('i-vol').value = fmtIn(vf);
      var asp = a.vol * n, dil = vf - asp;
      comp.innerHTML = dil < 0 ? '<div class="alert warn">⚠️ O volume das ampolas (' + fmt(asp, 1) + ' mL) passa do volume final escolhido.</div>'
        : '🧪 <b>Preparo:</b> aspirar ' + fmt(asp, 1) + ' mL (' + n + ' × ' + esc(a.rot) + ' = ' + fmt(a.qtd * n, 3) + ' ' + esc(a.u) + ')' +
          (dil > 0 ? ' + ' + fmt(dil, 1) + ' mL de diluente' : '') + ' → <b>' + fmt(vf, 0) + ' mL</b>';
    }
    function applyPreset(x) {
      cur = x;
      fillAp(x);
      if (!x) { $('i-ind').innerHTML = ''; $('i-sol').textContent = 'Informe a solução preparada.'; $('i-ap').value = 'm'; fromSel(); return; }
      $('i-qtd').value = String(x.qtd).replace('.', ',');
      $('i-qtdu').value = x.u;
      $('i-vol').value = x.vol;
      $('i-du').value = x.doseUnit;
      $('i-val').value = String(x.dose).replace('.', ',');
      document.querySelector('input[name=i-modo][value=dose]').checked = true;
      $('i-sol').textContent = 'Solução padrão: ' + x.solucao + ' (ajuste ao protocolo da sua instituição).';
      $('i-ind').innerHTML = infIndHtml(x.id);
      var c = AP.compor(aps, x.qtd, x.u);
      if (c) { $('i-ap').value = String(c.i); $('i-n').value = String(c.n); setSel($('i-vf'), x.vol, AP.VOL_FINAL, labVF); $('i-man').open = false; }
      else $('i-ap').value = 'm';
      fromSel();
    }

    function run() {
      var modo = document.querySelector('input[name=i-modo]:checked').value;
      var qtd = num($('i-qtd').value), qu = $('i-qtdu').value, vol = num($('i-vol').value);
      var pw = num($('i-peso').value), du = $('i-du').value, val = num($('i-val').value);
      var duInfo = C.DOSE_UNITS[du];
      $('i-val-l').textContent = modo === 'dose' ? 'Dose desejada' : 'Vazão atual da bomba';
      $('i-val-u').textContent = modo === 'dose' ? du : 'mL/h';
      $('i-peso').closest('.field').classList.toggle('dim', !duInfo.perKg);
      if (pw > 0) store.set('peso', pw);
      var out = $('inf-out');

      if (!C.sameClass(qu, duInfo.mass)) { ultimoHtml = ''; out.innerHTML = resultsHtml({ error: 'A quantidade está em ' + qu + ', mas a dose está em ' + du + '. Escolha unidades compatíveis.' }); return; }
      if (!(qtd > 0) || !(vol > 0) || !(val >= 0) || (duInfo.perKg && !(pw > 0))) { ultimoHtml = ''; out.innerHTML = resultsHtml(null); return; }

      var conc = C.concNaUnidadeDose(qtd, qu, vol, du);
      var res = [], warns = [], dose;
      if (modo === 'dose') {
        dose = val;
        var mlh = C.doseParaMlH(val, du, pw, qtd, qu, vol);
        res.push({ label: 'Programar a bomba em', value: fmt(mlh, 1), unit: 'mL/h', main: true, sub: 'Exato: ' + fmt(mlh, 3) + ' mL/h' });
      } else {
        dose = C.mlHParaDose(val, du, pw, qtd, qu, vol);
        res.push({ label: 'Dose infundida', value: fmt(dose, 3), unit: du, main: true });
      }
      res.push({ label: 'Concentração da solução', value: fmt(conc, 3), unit: duInfo.mass + '/mL' });
      var mlhAtual = modo === 'dose' ? C.doseParaMlH(val, du, pw, qtd, qu, vol) : val;
      if (mlhAtual > 0) res.push({ label: 'Duração da solução', value: fmtHM(vol / mlhAtual * 60) });

      var h = resultsHtml({ results: res });
      if (cur && cur.doseUnit === du) {
        var lo = cur.faixa[0], hi = cur.faixa[1];
        if (dose < lo || dose > hi) warns.push('Dose fora da faixa usual (' + fmt(lo, 3) + '–' + fmt(hi, 3) + ' ' + du + '). Confira a prescrição.');
        h += warns.map(function (w) { return '<div class="alert warn">⚠️ ' + esc(w) + '</div>'; }).join('');
        // tabela de titulação
        var rows = '';
        titrationSteps(lo, hi, dose).forEach(function (d) {
          var isCur = Math.abs(d - dose) < 1e-9;
          rows += '<tr' + (isCur ? ' class="cur"' : '') + '><td>' + fmt(d, 3) + (isCur ? ' ◀' : '') + '</td><td>' + fmt(C.doseParaMlH(d, du, pw, qtd, qu, vol), 1) + '</td></tr>';
        });
        h += '<h3>Tabela de titulação (' + esc(cur.nome) + ')</h3><table class="tbl"><thead><tr><th>' + esc(du) + '</th><th>mL/h</th></tr></thead><tbody>' + rows + '</tbody></table>';
      }
      h += '<p class="note">mL/h = dose' + (duInfo.perKg ? ' × peso' : '') + (duInfo.per === 'min' ? ' × 60' : '') + ' ÷ concentração (' + duInfo.mass + '/mL).</p>';
      // texto pronto para copiar, no formato da área de quem usa
      var bate = cur && Math.abs(cur.qtd - qtd) < 1e-9 && cur.u === qu && Math.abs(cur.vol - vol) < 1e-9, sol = bate ? RS.lerSolucao(cur.solucao) : { diluente: '', obs: '' };
      var preparo = null, av = $('i-ap').value;
      if (av !== 'm' && aps[+av]) {
        var ap0 = aps[+av], n0 = +$('i-n').value;
        if (ap0.u === qu && Math.abs(ap0.qtd * n0 - qtd) < 1e-9) preparo = { n: n0, apresentacao: ap0.rot.replace(/^(Ampola|Frasco\/ampola|Frasco)\s+/i, ''), aspirar: ap0.vol * n0, diluenteMl: vol - ap0.vol * n0, diluente: sol.diluente };
        if (preparo && preparo.diluenteMl < 0) preparo = null;
      }
      ultimoTexto = RS.infusao({ nome: cur ? cur.nome : 'Infusão contínua', qtd: qtd, u: qu, vol: vol, conc: conc, concU: duInfo.mass, dose: dose, doseU: du, perKg: duInfo.perKg, peso: pw,
        mlh: mlhAtual, duracaoMin: mlhAtual > 0 ? vol / mlhAtual * 60 : 0, preparo: preparo, obs: sol.obs, faixa: cur && cur.doseUnit === du ? cur.faixa : null }, formatoTexto());
      h += textoProntoHtml(ultimoTexto) + '<div class="ref-btns">' + rxBotao() + '</div>';
      var nomeInf = cur ? cur.nome : 'Infusão contínua', idInf = cur && NOMES[cur.id] ? cur.id : '';
      rxAtual = function () { return { id: idInf, nome: nomeInf, dose: fmt(qtd) + ' ' + qu + ' em ' + fmt(vol, 0) + ' mL', via: 'EV contínuo', intervalo: '', diluicao: '', tempo: '',
        obs: 'Iniciar a ' + fmt(mlhAtual, 1) + ' mL/h (' + fmt(dose) + ' ' + du + ')' + (sol.obs ? '; ' + sol.obs : '') }; };
      tpTexto = ultimoTexto; tpRerender = run;
      if (h !== ultimoHtml) { ultimoHtml = h; out.innerHTML = h; } // não redesenha à toa (o "change" ao sair do campo apagaria o clique em andamento)
    }
    var ultimoTexto = '', ultimoHtml = '';

    $('i-preset').addEventListener('change', function (e) {
      var x = presets.filter(function (y) { return y.id === e.target.value; })[0];
      applyPreset(x || null);
      run();
    });
    var form = $('inf-form');
    ['i-ap', 'i-n', 'i-vf'].forEach(function (k) { $(k).addEventListener('change', fromSel); });
    bindOutro($('i-vf'), 'mL', AP.VOL_FINAL, labVF, function () { fromSel(); run(); });
    form.addEventListener('input', function (e) { if (e.target.id !== 'i-preset') run(); });
    form.addEventListener('change', function (e) { if (e.target.id !== 'i-preset') run(); });
    if (presetId === 'custom') { $('i-preset').value = 'custom'; $('i-preset').dispatchEvent(new Event('change')); }
    applyPreset(p);
    run();
  }

  // ---- Medicamentos ----

  // ---- Ficha do medicamento (biblioteca e maletas) ----
  function concTxt(c) { return c ? fmt(c.qtd, 4) + ' ' + c.u + ' / ' + fmt(c.vol, 2) + ' mL' : ''; }
  function isHV(d) { return (d.classe || '').indexOf('ALTA VIGILÂNCIA') >= 0; }

  // conservação após o preparo (estabilidade, luz, refrigeração) — destaque prático
  function conservacaoHtml(d) {
    if (!d.estabilidade) return '';
    var CV = window.Conservacao, a = CV.analisar(d.estabilidade), st = CV.status(d.id);
    return '<div class="sec conserv' + (a.luz ? ' luz' : '') + '"><h3>🗓️ Conservação após o preparo</h3>' +
      (a.chips.length ? '<div class="cv-chips">' + a.chips.map(function (c) { return '<span class="cv-chip cv-' + c[0] + '">' + c[1] + ' ' + esc(c[2]) + '</span>'; }).join('') + '</div>' : '') +
      (a.prazos.length ? '<p class="cv-prazo">Prazos citados: <b>' + a.prazos.map(esc).join(' · ') + '</b></p>' : '') +
      '<p>' + esc(d.estabilidade) + '</p>' +
      '<p class="cv-st ' + (st.ok ? 'ok' : 'pend') + '">' + (st.ok ? '✅ ' : '⏳ ') + esc(st.txt) + (d.personalizado ? '' : ' · <a target="_blank" rel="noopener" href="' + esc(anvisaBusca(d.nome)) + '">abrir a bula oficial ↗</a>') + '</p>' +
      '<p class="note">Prazos variam entre fabricantes e diluentes — vale o que está na bula do produto em uso.</p></div>';
  }
  function conservListaHtml() {
    var ds = D.DRUGS.filter(function (d) { return d.estabilidade; }).slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
    var nl = ds.filter(function (d) { return window.Conservacao.analisar(d.estabilidade).luz; }).length;
    return '<p class="lead">Estabilidade após reconstituição/diluição e proteção da luz das ' + ds.length + ' fichas completas.</p>' +
      '<label class="fe-mostrar"><input type="checkbox" id="cv-luz"> Só fotossensíveis (' + nl + ')</label>' +
      '<div class="search"><input id="cv-q" type="search" placeholder="Filtrar medicamento…" autocomplete="off" aria-label="Filtrar medicamento"></div>' +
      '<div class="cv-lista" id="cv-lista">' + ds.map(function (d) { var a = window.Conservacao.analisar(d.estabilidade);
        return '<a class="cv-item" href="#/droga/' + esc(d.id) + '" data-luz="' + (a.luz ? 1 : 0) + '" data-n="' + esc(norm(d.nome)) + '"><b>' + esc(d.nome) + '</b>' +
          (a.chips.length ? '<span class="cv-chips">' + a.chips.map(function (c) { return '<span class="cv-chip cv-' + c[0] + '">' + c[1] + ' ' + esc(c[2]) + '</span>'; }).join('') + '</span>' : '') +
          '<small>' + esc(d.estabilidade) + '</small></a>'; }).join('') + '</div>' +
      '<p class="note">Texto das fichas do Plantonista. Conferência com a bula da Anvisa: pendente — confirme sempre na bula do fabricante do produto em uso.</p>';
  }
  function drugSheetHtml(d, noCalc) {
    function sec(t, v, ic) { return v ? '<div class="sec"><h3>' + ic + ' ' + t + '</h3><p>' + esc(v) + '</p></div>' : ''; }
    return (isHV(d) ? '<div class="alert bad">🔴 Medicamento de alta vigilância: dupla checagem obrigatória.</div>' : '') +
      (d.concBiblioteca ? '<div class="alert info">📦 Apresentação do seu local: <b>' + esc(concTxt(d.conc)) + '</b> (biblioteca: ' + esc(concTxt(d.concBiblioteca)) + '). Os cálculos usam a sua.</div>' : '') +
      sec('Apresentação', d.apresentacao, '📦') + sec('Reconstituição', d.reconstituicao, '🧴') + sec('Diluição', d.diluicao, '💧') +
      sec('Administração', d.administracao, '⏱️') + conservacaoHtml(d) + sec('Observações', d.obs, '⚠️') +
      (d.infusao ? '<a class="btn" href="#/infusao/' + esc(d.infusao) + '">🫀 Calcular infusão contínua</a>' : '') +
      (d.conc && !noCalc ? '<h2>Calcular volume a aspirar</h2><form class="form" id="dform" onsubmit="return false"></form><div id="dout" aria-live="polite"></div>' : '') +
      '<p class="disclaimer">' + (d.personalizado ? 'Ficha criada por você.' : 'Dados de referência; podem variar entre fabricantes.') + ' Confira a bula e o protocolo da instituição.</p>';
  }

  // Apresentação escolhida pelo usuário (lembrada por medicamento)
  function apPref(id) { var p = store.get('apPref', {}); var c = p && p[id]; return c && c.qtd > 0 && c.vol > 0 && C.UNITS[c.u] ? c : null; }
  function apSet(id, a) { var p = store.get('apPref', {}) || {}; p[id] = { qtd: a.qtd, u: a.u, vol: a.vol, rot: a.rot }; store.set('apPref', p); }
  function mesmaConc(a, b) { return !!(a && b && a.u === b.u && Math.abs(a.qtd / a.vol - b.qtd / b.vol) <= 1e-9 * Math.max(1, a.qtd / a.vol)); }
  function apChipsHtml(lista, atual, attr) {
    if (!lista.length) return '';
    var sel = -1;
    lista.forEach(function (a, i) { if (sel < 0 && AP.igual(a, atual)) sel = i; });
    if (sel < 0) lista.forEach(function (a, i) { if (sel < 0 && mesmaConc(a, atual)) sel = i; });
    return '<div class="ap-box"><span class="lbl">Sua ampola / frasco — toque para escolher</span><div class="ap-chips">' + lista.map(function (a, i) {
      return '<button type="button" class="ap-chip' + (i === sel ? ' on' : '') + '" ' + attr + '="' + i + '">' + esc(a.rot) + '</button>';
    }).join('') + '</div></div>';
  }

  // ---- Listas de seleção (valores de mercado) com opção "Outro valor…" ----
  // opções de tempo: 'Bolus' (0) só para medicamentos que o cadastro permite em bolus
  function temposDe(id) { return P.permiteBolus(id, DB) ? AP.TEMPOS : AP.TEMPOS.filter(function (t) { return t > 0; }); }
  function fmtIn(n) { return String(+(+n).toPrecision(10)).replace('.', ','); }
  function labVol(x) { return x === 0 ? 'Sem diluir (EV direto)' : fmt(x, 0) + ' mL' + (x <= 20 ? ' (seringa)' : ' (bolsa/frasco)'); }
  function labVF(x) { return fmt(x, 0) + ' mL' + (x <= 50 ? ' (seringa)' : ' (bolsa)'); }
  function labTempo(x) { return x === 0 ? 'Bolus' : fmtTempo(x); }
  function optsHtml(vals, cur, lab) {
    var v = vals.slice();
    if (cur != null && isFinite(cur) && v.indexOf(cur) < 0) { v.push(cur); v.sort(function (a, b) { return a - b; }); }
    return v.map(function (x) { return '<option value="' + x + '"' + (x === cur ? ' selected' : '') + '>' + esc(lab(x)) + '</option>'; }).join('') +
      '<option value="outro">Outro valor…</option>';
  }
  function setSel(sel, v, vals, lab) {
    if (!sel || v == null || !isFinite(v)) return;
    var has = Array.prototype.some.call(sel.options, function (o) { return o.value === String(v); });
    if (!has) sel.innerHTML = optsHtml(vals, v, lab);
    sel.value = String(v); sel.setAttribute('data-prev', String(v));
  }
  function bindOutro(sel, unidade, vals, lab, done) {
    if (!sel) return;
    if (!sel.getAttribute('data-prev')) sel.setAttribute('data-prev', sel.value);
    sel.addEventListener('change', function () {
      if (sel.value !== 'outro') { sel.setAttribute('data-prev', sel.value); return; }
      var prev = sel.getAttribute('data-prev');
      ask({ titulo: 'Outro valor', msg: 'Informe o valor em ' + unidade + '.', input: true, ph: 'ex.: 75', ok: 'Usar' }).then(function (r) {
        var n = r == null ? NaN : num(r);
        if (isFinite(n) && n >= 0) setSel(sel, n, vals, lab); else sel.value = prev;
        done();
      });
    });
  }

  function bindDrugCalc(d) {
    var form = document.getElementById('dform');
    if (!form || !d.conc) return;
    var units = C.UNITS[d.conc.u].cls === 'mass' ? ['mcg', 'mg', 'g'] : [d.conc.u];
    var fields = [
      { id: 'dose', label: 'Dose prescrita', units: units, defU: d.conc.u },
      { id: 'qtd', label: 'Apresentação: quantidade', units: units, defU: d.conc.u, def: d.conc.qtd },
      { id: 'vol', label: 'Apresentação: em volume de', unit: 'mL', def: d.conc.vol }
    ];
    var lista = d.id ? AP.lista(d.id, d.conc) : (d.aps || []);
    var pref = d.id && !d.concBiblioteca ? apPref(d.id) : null;
    if (pref && C.sameClass(pref.u, d.conc.u)) { fields[1].def = pref.qtd; fields[1].defU = pref.u; fields[2].def = pref.vol; }
    form.innerHTML = fields.map(function (f) { return fieldHtml(f, 'd'); }).join('');
    var box = document.createElement('div');
    box.innerHTML = apChipsHtml(lista, pref || d.conc, 'data-ap');
    form.parentNode.insertBefore(box, form);
    var manual = !lista.length || !lista.some(function (a) { return mesmaConc(a, pref || d.conc); });
    function mostrarManual(on) {
      ['qtd', 'vol'].forEach(function (k) { var f = form.querySelector('[data-k=' + k + ']'); if (f) f.closest('.field').hidden = !on; });
      var bo = box.querySelector('[data-outra]'); if (bo) bo.classList.toggle('on', on);
    }
    var chips = box.querySelector('.ap-chips');
    if (chips) {
      chips.insertAdjacentHTML('beforeend', '<button type="button" class="ap-chip" data-outra>✏️ Outra apresentação</button>');
      box.querySelector('[data-outra]').onclick = function () {
        box.querySelectorAll('.ap-chip').forEach(function (x) { x.classList.remove('on'); });
        mostrarManual(true); form.querySelector('[data-k=qtd]').focus();
      };
    }
    mostrarManual(manual);
    box.querySelectorAll('[data-ap]').forEach(function (b) {
      b.onclick = function () {
        mostrarManual(false);
        var a = lista[+b.getAttribute('data-ap')];
        form.querySelector('[data-k=qtd]').value = String(a.qtd).replace('.', ',');
        var su = form.querySelector('[data-k=qtd_u]'); if (su) su.value = a.u;
        form.querySelector('[data-k=vol]').value = String(a.vol).replace('.', ',');
        if (d.id) apSet(d.id, a);
        box.querySelectorAll('.ap-chip').forEach(function (x) { x.classList.toggle('on', x === b); });
        form.dispatchEvent(new Event('input'));
      };
    });
    bindLiveForm(form, fields, function (v) {
      var ml = C.volumeDose(v.dose, v.dose_u, v.qtd, v.qtd_u, v.vol);
      if (ml == null) return null;
      return { results: [{ label: 'Aspirar', value: fmt(ml, 2), unit: 'mL', main: true }],
        warns: ml > v.vol && !(d.semAviso && v.vol === 1) ? ['A dose excede uma unidade da apresentação (' + fmt(ml / v.vol, 2) + ' unidades).'] : [] };
    }, document.getElementById('dout'));
  }


  // ---- Maletas: persistência ----
  function loadMaletas() { var a = store.get('maletas', []); return Array.isArray(a) ? a : []; }
  function getMaleta(id) { return loadMaletas().filter(function (m) { return m.id === id; })[0] || null; }
  function saveMaleta(m) {
    var a = loadMaletas(), i = -1;
    a.forEach(function (x, k) { if (x.id === m.id) i = k; });
    if (i >= 0) a[i] = m; else a.push(m);
    var ok = store.trySet('maletas', a);
    if (!ok) toast('Não foi possível salvar neste navegador (armazenamento bloqueado ou cheio).', true);
    else if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    return ok;
  }
  function deleteMaleta(id) { return store.trySet('maletas', loadMaletas().filter(function (m) { return m.id !== id; })); }

  function totalAlertas() {
    var t = { vencidos: 0, vencendo: 0 };
    loadMaletas().forEach(function (m) { var a = M.alertas(m); t.vencidos += a.vencidos; t.vencendo += a.vencendo; });
    return t;
  }

  function badges(a) {
    return (a.vencidos ? '<span class="badge bad">' + a.vencidos + ' vencido' + (a.vencidos > 1 ? 's' : '') + '</span>' : '') +
      (a.vencendo ? '<span class="badge warn">' + a.vencendo + ' vencendo</span>' : '') +
      (a.semEstoque ? '<span class="badge">' + a.semEstoque + ' sem estoque</span>' : '');
  }
  function validadeBadge(it) {
    var s = M.statusValidade(it.validade);
    if (!s) return '';
    var dt = it.validade.split('-').reverse().join('/');
    return s === 'vencido' ? '<span class="badge bad">Vencido ' + dt + '</span>' : s === 'vencendo' ? '<span class="badge warn">Vence ' + dt + '</span>' : '<span class="badge">Val. ' + dt + '</span>';
  }

  function toast(msg, bad) {
    var t = document.createElement('div');
    t.className = 'toast' + (bad ? ' bad' : '');
    t.setAttribute('role', 'status');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 400); }, 2600);
  }

  // Modo "incorporado" (ex.: publicado como Artifact): sem impressão, download nem Web Share
  var EMBED = !!window.ENFCALC_EMBED;
  if (EMBED) document.documentElement.classList.add('embed');

  // Janela de confirmação/entrada do próprio app (substitui confirm/prompt nativos)
  // Diálogos: guarda quem abriu, prende Tab/Shift+Tab dentro, deixa o fundo inerte e devolve o foco ao fechar
  function prenderFoco(box) {
    var antes = document.activeElement;
    var fundo = [document.querySelector('.topbar'), $app].concat([].slice.call(document.querySelectorAll('.tabbar'))).filter(Boolean);
    fundo.forEach(function (el) { el.inert = true; el.setAttribute('aria-hidden', 'true'); });
    function tab(e) {
      if (e.key !== 'Tab') return;
      var f = [].slice.call(box.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')).filter(function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      var i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
    box.addEventListener('keydown', tab);
    return function () {
      box.removeEventListener('keydown', tab);
      fundo.forEach(function (el) { el.inert = false; el.removeAttribute('aria-hidden'); });
      if (antes && antes.focus && document.body.contains(antes)) try { antes.focus(); } catch (e) { /* ok */ }
    };
  }
  function ask(o) {
    return new Promise(function (resolve) {
      var w = document.createElement('div');
      w.className = 'modal';
      w.innerHTML = '<div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="ask-t"><h2 id="ask-t">' + esc(o.titulo || 'Confirmar') + '</h2>' +
        (o.msg ? '<p>' + esc(o.msg) + '</p>' : '') +
        (o.input ? '<input class="txt ask-in" id="ask-in" type="' + (o.tipo === 'password' ? 'password' : 'text') + '" maxlength="200" placeholder="' + esc(o.ph || '') + '" value="' + esc(o.valor || '') + '">' : '') +
        '<div class="ask-row"><button class="btn ghost" type="button" id="ask-no">Cancelar</button><button class="btn' + (o.perigo ? ' dangerb' : '') + '" type="button" id="ask-ok">' + esc(o.ok || 'Confirmar') + '</button></div></div>';
      document.body.appendChild(w);
      var inp = w.querySelector('#ask-in'), soltar = prenderFoco(w);
      function fim(v) { document.removeEventListener('keydown', key); w.remove(); soltar(); resolve(v); }
      // Enter só envia quando o foco está no campo; nos botões vale a ação do próprio botão
      function key(e) { if (e.key === 'Escape') fim(null); if (e.key === 'Enter' && inp && document.activeElement === inp) { e.preventDefault(); fim(inp.value); } }
      document.addEventListener('keydown', key);
      w.querySelector('#ask-no').onclick = function () { fim(null); };
      w.querySelector('#ask-ok').onclick = function () { fim(inp ? inp.value : true); };
      w.onclick = function (e) { if (e.target === w) fim(null); };
      (inp || w.querySelector('#ask-ok')).focus();
    });
  }

  // Exporta um arquivo JSON: compartilhar (celular) → baixar; no modo incorporado, copia o conteúdo
  function salvarArquivo(json, name, titulo, tipo) {
    if (EMBED) {
      try { navigator.clipboard.writeText(json).then(function () { toast('Conteúdo copiado. Cole num arquivo de texto “' + name + '” para guardar ou enviar.'); }, function () { toast('Não foi possível copiar aqui. Use o app instalado para exportar.', true); }); }
      catch (e) { toast('Não foi possível copiar aqui. Use o app instalado para exportar.', true); }
      return;
    }
    var file;
    try { file = new File([json], name, { type: tipo || 'application/json' }); } catch (e) { file = null; }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: titulo }).catch(function () {}); return; }
    var url = URL.createObjectURL(new Blob([json], { type: tipo || 'application/json' })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('Arquivo “' + name + '” salvo.');
  }

  function slug(s) { return norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'maleta'; }

  // ---- Maletas: telas ----
  function viewMaletas() {
    setHeader('Maletas', true);
    var ms = loadMaletas();
    $app.innerHTML =
      '<p class="lead">Monte maletas com os medicamentos que você tem no seu local de trabalho — carrinho de emergência, atendimento domiciliar, setor. Ajuste a apresentação disponível, o estoque, a validade e o protocolo local.</p>' +
      (ms.length ? '<div class="list">' + ms.map(function (m) {
        var a = M.alertas(m);
        return '<a class="card" href="#/maleta/' + esc(m.id) + '"><span class="card-ic">' + esc(m.icon) + '</span><span class="card-t"><b>' + esc(m.nome) + '</b><small>' +
          m.itens.length + ' medicamento' + (m.itens.length === 1 ? '' : 's') + (m.local ? ' · ' + esc(m.local) : '') + '</small>' +
          (a.vencidos || a.vencendo || a.semEstoque ? '<span class="badges">' + badges(a) + '</span>' : '') + '</span><span class="chev">›</span></a>';
      }).join('') + '</div>' : '<div class="empty-box">🧰<p>Nenhuma maleta ainda. Crie a sua do zero ou comece por um modelo.</p></div>') +
      '<a class="btn" href="#/maletas/nova">＋ Nova maleta</a>' +
      '<h2>Começar de um modelo</h2><div class="list">' + D.KITS.map(function (k) {
        return '<button class="card" type="button" data-kit="' + esc(k.id) + '"><span class="card-ic">' + esc(k.icon) + '</span><span class="card-t"><b>' + esc(k.nome) + '</b><small>' +
          k.drogas.length + ' medicamentos · ' + esc(k.local) + '</small></span><span class="chev">＋</span></button>';
      }).join('') + '</div>' +
      '<h2>Compartilhar e backup</h2>' +
      '<label class="btn ghost file-btn">📥 Importar maleta (.json)<input type="file" id="imp" accept=".json,application/json"></label>' +
      '<p class="note">As maletas ficam salvas neste aparelho. Use “Compartilhar” dentro de cada maleta para enviar a colegas (ex.: WhatsApp) ou guardar uma cópia de segurança.</p>';

    $app.querySelectorAll('[data-kit]').forEach(function (b) {
      b.onclick = function () {
        var k = D.KITS.filter(function (x) { return x.id === b.getAttribute('data-kit'); })[0];
        var m = M.deModelo(k);
        if (saveMaleta(m)) { toast('Maleta “' + m.nome + '” criada. Remova o que não tiver e ajuste ao seu local.'); location.hash = '#/maleta/' + m.id; }
      };
    });
    document.getElementById('imp').onchange = function (e) {
      var f = e.target.files[0];
      if (!f) return;
      if (f.size > 2 * 1024 * 1024) { toast('Arquivo grande demais.', true); return; }
      var r = new FileReader();
      r.onload = function () {
        try {
          var res = M.importar(JSON.parse(r.result), D.DRUGS.map(function (x) { return x.id; }));
          if (saveMaleta(res.maleta)) {
            toast('Maleta importada' + (res.ignorados ? ' (' + res.ignorados + ' item(ns) ignorado(s))' : '') + '.');
            location.hash = '#/maleta/' + res.maleta.id;
          }
        } catch (err) { toast(err instanceof SyntaxError ? 'Arquivo inválido.' : err.message, true); }
      };
      r.readAsText(f);
    };
  }

  function txtField(id, label, val, o) {
    o = o || {};
    var input = o.area
      ? '<textarea id="' + id + '" rows="' + (o.rows || 3) + '" placeholder="' + esc(o.ph || '') + '">' + esc(val || '') + '</textarea>'
      : '<input class="txt" id="' + id + '" type="text" value="' + esc(val || '') + '" placeholder="' + esc(o.ph || '') + '"' + (o.max ? ' maxlength="' + o.max + '"' : '') + '>';
    return '<div class="field"><label for="' + id + '">' + esc(label) + '</label>' + input + (o.hint ? '<small>' + esc(o.hint) + '</small>' : '') + '</div>';
  }

  function viewMaletaForm(id, addDrugId) {
    var m = id ? getMaleta(id) : null;
    if (id && !m) return viewNotFound();
    setHeader(m ? 'Editar maleta' : 'Nova maleta', true);
    var icon = m ? m.icon : M.ICONS[0];
    $app.innerHTML = '<form class="form" id="mf" onsubmit="return false">' +
      txtField('m-nome', 'Nome da maleta', m ? m.nome : '', { ph: 'Ex.: Maleta domiciliar, Carrinho PS, UTI 2', max: 60 }) +
      txtField('m-local', 'Local / setor (opcional)', m ? m.local : '', { ph: 'Ex.: Hospital X — Pronto-socorro', max: 120 }) +
      '<div class="field"><span class="lbl">Ícone</span><div class="icons">' + M.ICONS.map(function (ic) {
        return '<label class="ic-opt"><input type="radio" name="m-ic" value="' + ic + '"' + (ic === icon ? ' checked' : '') + '><span>' + ic + '</span></label>';
      }).join('') + '</div></div></form>' +
      '<button class="btn" id="m-save" type="button">' + (m ? 'Salvar' : 'Criar maleta') + '</button>' +
      (m ? '<button class="btn danger" id="m-del" type="button">Excluir maleta</button>' : '');
    document.getElementById('m-nome').focus();
    document.getElementById('m-save').onclick = function () {
      var nome = document.getElementById('m-nome').value.trim();
      if (!nome) { toast('Dê um nome à maleta.', true); document.getElementById('m-nome').focus(); return; }
      var ic = document.querySelector('input[name=m-ic]:checked').value;
      var local = document.getElementById('m-local').value;
      var mm = m || M.novaMaleta(nome, ic, local);
      if (m) { var t = M.novaMaleta(nome, ic, local); m.nome = t.nome; m.icon = t.icon; m.local = t.local; }
      if (!m && addDrugId && D.DRUGS.some(function (x) { return x.id === addDrugId; })) M.adicionarDrogas(mm, [addDrugId]);
      if (saveMaleta(mm)) location.replace('#/maleta/' + mm.id);
    };
    var del = document.getElementById('m-del');
    if (del) del.onclick = function () {
      ask({ titulo: 'Excluir maleta', msg: 'Excluir “' + m.nome + '” e todos os seus itens? Esta ação não pode ser desfeita.', ok: 'Excluir', perigo: true }).then(function (sim) {
        if (sim && deleteMaleta(m.id)) { toast('Maleta excluída.'); location.replace('#/maletas'); }
      });
    };
  }

  function itemRows(m) {
    return m.itens.map(function (it) { return { it: it, d: M.resolver(it, D.DRUGS) }; })
      .filter(function (x) { return x.d; })
      .sort(function (a, b) { return a.d.nome.localeCompare(b.d.nome, 'pt-BR'); });
  }

  function viewMaleta(id) {
    var m = getMaleta(id);
    if (!m) return viewNotFound();
    setHeader(m.nome, true);
    var a = M.alertas(m), rows = itemRows(m);
    $app.innerHTML =
      '<div class="kit-head"><span class="kit-ic">' + esc(m.icon) + '</span><div><b>' + esc(m.nome) + '</b>' + (m.local ? '<small>' + esc(m.local) + '</small>' : '') +
        '<small>' + rows.length + ' medicamento' + (rows.length === 1 ? '' : 's') + '</small></div></div>' +
      (rows.length ? '<a class="btn atender" href="#/maleta/' + esc(m.id) + '/atender">▶ Abrir maleta para um paciente<small>Peso e idade → dose, diluição, preparo e interações</small></a>' : '') +
      (a.vencidos ? '<div class="alert bad">⛔ ' + a.vencidos + ' item(ns) com validade vencida.</div>' : '') +
      (a.vencendo ? '<div class="alert warn">⏳ ' + a.vencendo + ' item(ns) vencem em até ' + M.DIAS_ALERTA + ' dias.</div>' : '') +
      (rows.length > 6 ? '<div class="search"><input id="kq" type="search" placeholder="Buscar nesta maleta…" aria-label="Buscar nesta maleta"></div>' : '') +
      (rows.length ? '<div class="list" id="kl">' + rows.map(function (x) {
        var it = x.it, d = x.d;
        var sub = [d.conc ? concTxt(d.conc) : (d.classe || '')];
        if (it.qtd != null) sub.push('Qtd: ' + it.qtd);
        return '<a class="card" data-name="' + esc(norm(d.nome + ' ' + (d.classe || ''))) + '" href="#/maleta/' + esc(m.id) + '/item/' + esc(it.id) + '"><span class="card-ic">' +
          (d.personalizado ? '✏️' : isHV(d) ? '🔴' : '💊') + '</span><span class="card-t"><b>' + esc(d.nome) + '</b><small>' + esc(sub.join(' · ')) + '</small>' +
          (it.validade || it.qtd === 0 || it.nota ? '<span class="badges">' + validadeBadge(it) + (it.qtd === 0 ? '<span class="badge">Sem estoque</span>' : '') + (it.nota ? '<span class="badge info">📌 Protocolo local</span>' : '') + '</span>' : '') +
          '</span><span class="chev">›</span></a>';
      }).join('') + '</div>' : '<div class="empty-box">💊<p>Maleta vazia. Adicione os medicamentos que você tem disponível.</p></div>') +
      '<div class="btn-grid">' +
        '<a class="btn" href="#/maleta/' + esc(m.id) + '/adicionar">＋ Adicionar da biblioteca</a>' +
        '<a class="btn ghost" href="#/maleta/' + esc(m.id) + '/novo">✏️ Medicamento personalizado</a>' +
        '<a class="btn ghost" href="#/maleta/' + esc(m.id) + '/ficha">📄 Ficha de diluições</a>' +
        '<a class="btn ghost" href="#/revisao/' + esc(m.id) + '">📚 Revisão das fichas</a>' +
        '<a class="btn ghost" href="#/compatibilidade/' + esc(m.id) + '">🔗 Interações</a>' +
        '<button class="btn ghost" id="k-share" type="button">📤 Compartilhar</button>' +
        '<a class="btn ghost" href="#/maleta/' + esc(m.id) + '/editar">⚙️ Editar maleta</a>' +
      '</div>';

    var kq = document.getElementById('kq');
    if (kq) kq.oninput = function () {
      var t = norm(kq.value.trim());
      document.querySelectorAll('#kl .card').forEach(function (c) { c.hidden = t && c.getAttribute('data-name').indexOf(t) < 0; });
    };
    document.getElementById('k-share').onclick = function () {
      salvarArquivo(JSON.stringify(M.exportar(m), null, 2), slug(m.nome) + '.enfcalc.json', 'Maleta ' + m.nome);
    };
  }

  function viewMaletaAdd(id) {
    var m = getMaleta(id);
    if (!m) return viewNotFound();
    setHeader('Adicionar medicamentos', true);
    var drugs = D.DRUGS.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
    $app.innerHTML = '<p class="lead">Marque os medicamentos disponíveis em “' + esc(m.nome) + '”.</p>' +
      '<div class="search"><input id="aq" type="search" placeholder="Buscar medicamento…" aria-label="Buscar medicamento"></div>' +
      '<a class="card solo" href="#/maleta/' + esc(m.id) + '/novo"><span class="card-ic">✏️</span><span class="card-t"><b>Não está na lista?</b><small>Criar medicamento personalizado</small></span><span class="chev">›</span></a>' +
      '<div class="list picks" id="al">' + drugs.map(function (d) {
        var has = M.temDroga(m, d.id);
        return '<label class="pick" data-name="' + esc(norm(d.nome + ' ' + d.classe)) + '"><input type="checkbox" value="' + esc(d.id) + '"' + (has ? ' checked disabled' : '') + '>' +
          '<span class="card-t"><b>' + esc(d.nome) + '</b><small>' + (has ? 'Já está na maleta' : esc(d.classe)) + '</small></span></label>';
      }).join('') + '</div>' +
      '<div class="sticky-act"><button class="btn" id="a-go" type="button" disabled>Adicionar</button></div>';
    var list = document.getElementById('al'), go = document.getElementById('a-go');
    function sel() { return [].map.call(list.querySelectorAll('input:checked:not(:disabled)'), function (i) { return i.value; }); }
    list.onchange = function () { var n = sel().length; go.disabled = !n; go.textContent = n ? 'Adicionar ' + n + ' medicamento' + (n > 1 ? 's' : '') : 'Adicionar'; };
    document.getElementById('aq').oninput = function (e) {
      var t = norm(e.target.value.trim());
      list.querySelectorAll('.pick').forEach(function (p) { p.hidden = t && p.getAttribute('data-name').indexOf(t) < 0; });
    };
    go.onclick = function () {
      var n = M.adicionarDrogas(m, sel());
      if (saveMaleta(m)) { toast(n + ' medicamento(s) adicionado(s).'); location.replace('#/maleta/' + m.id); }
    };
  }

  function concFields(prefix, c, ph) {
    return '<div class="field"><span class="lbl">Apresentação disponível (para os cálculos)</span><div class="conc-row">' +
      '<div class="input-wrap"><input id="' + prefix + '-cq" type="text" inputmode="decimal" placeholder="' + esc(ph ? fmt(ph.qtd, 4) : 'Qtd') + '" value="' + (c ? esc(fmt(c.qtd, 6)) : '') + '">' +
      '<select class="unit" id="' + prefix + '-cu" aria-label="Unidade">' + M.CONC_UNITS.map(function (u) { return '<option' + (u === (c ? c.u : ph ? ph.u : 'mg') ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select></div>' +
      '<span class="em">em</span><div class="input-wrap"><input id="' + prefix + '-cv" type="text" inputmode="decimal" placeholder="' + esc(ph ? fmt(ph.vol, 4) : 'Vol') + '" value="' + (c ? esc(fmt(c.vol, 6)) : '') + '"><span class="unit">mL</span></div>' +
      '</div><small>Ex.: 500 mg em 2 mL. Para pó, use o volume após reconstituir.</small></div>';
  }
  function readConc(prefix) {
    var q = num(document.getElementById(prefix + '-cq').value), v = num(document.getElementById(prefix + '-cv').value);
    return M.cleanConc({ qtd: q, u: document.getElementById(prefix + '-cu').value, vol: v });
  }

  function viewCustomForm(id, itemId) {
    var m = getMaleta(id);
    if (!m) return viewNotFound();
    var it = itemId ? M.daMaleta(m, itemId) : null;
    if (itemId && (!it || !it.custom)) return viewNotFound();
    var c = it ? it.custom : {};
    setHeader(it ? 'Editar ficha' : 'Medicamento personalizado', true);
    $app.innerHTML = '<p class="lead">Cadastre um medicamento que não está na biblioteca, com as informações do seu protocolo.</p>' +
      '<form class="form" onsubmit="return false">' +
      txtField('c-nome', 'Nome *', c.nome, { ph: 'Ex.: Cefuroxima 750 mg', max: 80 }) +
      txtField('c-classe', 'Classe', c.classe, { ph: 'Ex.: Antibiótico' }) +
      txtField('c-apresentacao', 'Apresentação', c.apresentacao, { ph: 'Ex.: Frasco-ampola 750 mg (pó)' }) +
      concFields('c', c.conc) +
      txtField('c-reconstituicao', 'Reconstituição', c.reconstituicao, { area: true }) +
      txtField('c-diluicao', 'Diluição', c.diluicao, { area: true }) +
      txtField('c-administracao', 'Administração (via, tempo)', c.administracao, { area: true }) +
      txtField('c-estabilidade', 'Estabilidade', c.estabilidade, { area: true, rows: 2 }) +
      txtField('c-obs', 'Observações / cuidados', c.obs, { area: true }) +
      '</form><button class="btn" id="c-save" type="button">Salvar</button>';
    document.getElementById('c-save').onclick = function () {
      var o = {};
      M.TEXT_FIELDS.forEach(function (k) { o[k] = document.getElementById('c-' + k).value; });
      o.conc = readConc('c');
      var cc = M.cleanCustom(o);
      if (!cc) { toast('Informe o nome do medicamento.', true); document.getElementById('c-nome').focus(); return; }
      var target = it;
      if (target) target.custom = cc; else { target = M.novoItem({ custom: cc }); m.itens.push(target); }
      if (saveMaleta(m)) { toast('Ficha salva.'); location.replace('#/maleta/' + m.id + '/item/' + target.id); }
    };
  }

  function viewMaletaItem(id, itemId) {
    var m = getMaleta(id);
    var it = m && M.daMaleta(m, itemId);
    var d = it && M.resolver(it, D.DRUGS);
    if (!d) return viewNotFound();
    setHeader(d.nome, true);
    var lib = d.personalizado ? null : D.DRUGS.filter(function (x) { return x.id === it.drugId; })[0];
    $app.innerHTML =
      '<a class="crumb" href="#/maleta/' + esc(m.id) + '">' + esc(m.icon + ' ' + m.nome) + '</a>' +
      '<p class="lead">' + esc(d.classe || '') + '</p>' +
      '<div id="it-top"></div><div id="sheet"></div>' +
      '<h2>🧰 Nesta maleta</h2><form class="form" id="itf" onsubmit="return false">' +
        (d.personalizado ? '' : concFields('it', it.conc, lib && lib.conc)) +
        '<div class="field two"><div><label for="it-qtd">Quantidade em estoque</label><div class="input-wrap"><input id="it-qtd" type="text" inputmode="numeric" placeholder="opcional" value="' + (it.qtd != null ? it.qtd : '') + '"><span class="unit">unid.</span></div></div>' +
        '<div><label for="it-val">Validade</label><input type="date" id="it-val" value="' + esc(it.validade || '') + '"></div></div>' +
        txtField('it-nota', 'Protocolo / observação local', it.nota, { area: true, ph: 'Ex.: No nosso serviço diluímos em 100 mL de SF e infundimos em 1 h.' }) +
      '</form><div class="sec conf" id="it-conf"></div><p class="note" id="it-saved" aria-live="polite">As alterações são salvas automaticamente.</p>' +
      (d.personalizado ? '<a class="btn ghost" href="#/maleta/' + esc(m.id) + '/editar/' + esc(it.id) + '">✏️ Editar ficha</a>' : '<a class="btn ghost" href="#/droga/' + esc(it.drugId) + '">📚 Ver na biblioteca</a>') +
      '<button class="btn danger" id="it-del" type="button">Remover da maleta</button>';

    function renderTop() {
      $('it-top').innerHTML = (it.nota ? '<div class="alert info">📌 <b>Protocolo local:</b> ' + esc(it.nota) + '</div>' : '') +
        (M.statusValidade(it.validade) === 'vencido' ? '<div class="alert bad">⛔ Validade vencida — não utilizar.</div>' : M.statusValidade(it.validade) === 'vencendo' ? '<div class="alert warn">⏳ Vence em breve (' + esc(it.validade.split('-').reverse().join('/')) + ').</div>' : '') +
        (it.qtd === 0 ? '<div class="alert warn">📦 Sem estoque nesta maleta.</div>' : '');
    }
    function renderSheet() { d = M.resolver(it, D.DRUGS); $('sheet').innerHTML = drugSheetHtml(d) + refsHtml(d, it); bindDrugCalc(d); }
    function $(x) { return document.getElementById(x); }
    function renderConf() {
      var c = it.conferido;
      $('it-conf').innerHTML = '<h3>☑️ Conferência com a bula do fabricante</h3>' + (c
        ? '<p>Conferido por <b>' + esc(c.por) + '</b> em ' + esc(c.data.split('-').reverse().join('/')) + '.</p><button class="btn sm ghost" id="cf-undo" type="button">Desfazer</button>'
        : '<p class="note">Depois de comparar esta ficha com a bula do medicamento que você tem na maleta, registre aqui.</p>' +
          '<div class="row"><input class="txt" id="cf-por" type="text" maxlength="80" placeholder="Seu nome / registro (COREN, CRF)" value="' + esc(store.get('conferente', '')) + '"><button class="btn sm" id="cf-ok" type="button">Conferi hoje</button></div>');
      var ok = $('cf-ok'), un = $('cf-undo');
      if (ok) ok.onclick = function () {
        var por = $('cf-por').value.trim();
        if (!por) { toast('Informe seu nome/registro.', true); $('cf-por').focus(); return; }
        var h = new Date(), data = h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') + '-' + String(h.getDate()).padStart(2, '0');
        it.conferido = M.cleanConferido({ por: por, data: data });
        store.set('conferente', por);
        if (saveMaleta(m)) toast('Conferência registrada.');
        renderConf(); renderSheet();
      };
      if (un) un.onclick = function () { it.conferido = null; saveMaleta(m); renderConf(); renderSheet(); };
    }
    renderTop(); renderSheet(); renderConf();

    var timer;
    function save(full) {
      if (!d.personalizado) {
        var cq = $('it-cq').value.trim(), cv = $('it-cv').value.trim();
        it.conc = cq || cv ? readConc('it') : null;
      }
      var q = $('it-qtd').value.trim();
      it.qtd = q === '' || !(num(q) >= 0) ? null : Math.floor(num(q));
      it.validade = $('it-val').value || null;
      it.nota = $('it-nota').value.trim().slice(0, 2000);
      if (saveMaleta(m)) $('it-saved').textContent = 'Salvo ✓';
      renderTop();
      if (full) renderSheet();
    }
    var form = $('itf');
    form.addEventListener('input', function () { clearTimeout(timer); $('it-saved').textContent = 'Salvando…'; timer = setTimeout(function () { save(false); }, 500); });
    form.addEventListener('change', function () { clearTimeout(timer); save(true); });
    $('it-del').onclick = function () {
      ask({ titulo: 'Remover da maleta', msg: 'Remover “' + d.nome + '” desta maleta?', ok: 'Remover', perigo: true }).then(function (sim) {
        if (!sim) return;
        m.itens = m.itens.filter(function (x) { return x.id !== it.id; });
        if (saveMaleta(m)) { toast('Removido.'); location.replace('#/maleta/' + m.id); }
      });
    };
  }

  function viewMaletaFicha(id) {
    var m = getMaleta(id);
    if (!m) return viewNotFound();
    setHeader('Ficha de diluições', true);
    var rows = itemRows(m), hoje = new Date().toLocaleDateString('pt-BR');
    function dd(t, v) { return v ? '<dt>' + t + '</dt><dd>' + esc(v) + '</dd>' : ''; }
    $app.innerHTML =
      '<div class="no-print"><p class="lead">Resumo de todos os medicamentos da maleta, para consulta rápida ou para imprimir e deixar junto da maleta.</p>' +
      '<button class="btn print-btn" type="button" onclick="window.print()">🖨️ Imprimir / salvar PDF</button></div>' +
      '<div class="ficha"><header><h2>' + esc(m.icon + ' ' + m.nome) + '</h2><p>' + esc(m.local || '') + ' · ' + rows.length + ' medicamentos · gerado em ' + hoje + '</p></header>' +
      rows.map(function (x) {
        var d = x.d, it = x.it;
        return '<article class="ficha-item"><h3>' + (isHV(d) ? '🔴 ' : '') + esc(d.nome) + (d.conc ? ' <small>' + esc(concTxt(d.conc)) + '</small>' : '') + '</h3><dl>' +
          dd('Apresentação', d.apresentacao) + dd('Reconstituição', d.reconstituicao) + dd('Diluição', d.diluicao) +
          dd('Administração', d.administracao) + dd('Estabilidade', d.estabilidade) + dd('Cuidados', d.obs) +
          dd('📌 Protocolo local', it.nota) + dd('Validade', it.validade ? it.validade.split('-').reverse().join('/') : '') + '</dl></article>';
      }).join('') +
      '<p class="disclaimer">Plantonista — material de apoio. Confira prescrição, bula e protocolos institucionais.</p></div>';
  }

  // ---- Referências e revisão ----
  function revisaoBadge(id) {
    var r = R.revisao(id);
    if (r) return '<span class="badge ok">✅ Revisado</span>';
    return R.verificacao(id) ? '<span class="badge info">🔎 Conferido com fontes</span>' : '<span class="badge warn">⏳ Aguardando revisão</span>';
  }
  function refsHtml(d, it) {
    if (!d.id && !(it && it.conferido)) return '';
    var h = '<div class="sec refs"><h3>📚 Referências e revisão</h3>';
    if (d.id) {
      var r = R.revisao(d.id);
      var v = R.verificacao(d.id);
      h += r
        ? '<p>✅ <b>Revisado por ' + esc(r.por) + (r.registro ? ' (' + esc(r.registro) + ')' : '') + '</b> em ' + esc(r.data.split('-').reverse().join('/')) + '.<br><small>Fonte: ' + esc(r.fonte || '') + (r.nota ? ' — ' + esc(r.nota) : '') + '</small></p>'
        : '<p>⏳ <b>Ainda não revisada por farmacêutico.</b></p>';
      h += v
        ? '<p>🔎 <b>Conferida com fontes publicadas</b> em ' + esc(v.data.split('-').reverse().join('/')) + ':</p><ul class="fontes">' +
            v.fontes.map(function (f) { return '<li><a target="_blank" rel="noopener" href="' + esc(f.url) + '">' + esc(f.t) + '</a></li>'; }).join('') +
          '</ul><p class="note">Fontes podem divergir entre si e entre fabricantes; quando divergem, a ficha cita a mais conservadora ou as duas.</p>'
        : '<p><small>' + esc(R.FONTE_PADRAO) + '</small></p>';
      h += '<div class="ref-btns"><a class="btn sm" target="_blank" rel="noopener" href="' + esc(R.urlAnvisa(d)) + '">📄 Ver bula na Anvisa</a>' +
        (isHV(d) ? '<a class="btn sm ghost" target="_blank" rel="noopener" href="https://www.ismp-brasil.org/">⚠️ ISMP Brasil</a>' : '') + '</div>' +
        '<p class="note">No Bulário, busque por “' + esc(R.termoAnvisa(d)) + '” e abra a bula profissional do fabricante que você usa.</p>';
    }
    if (it && it.conferido) h += '<p>☑️ Conferido com a bula do fabricante por <b>' + esc(it.conferido.por) + '</b> em ' + esc(it.conferido.data.split('-').reverse().join('/')) + ' (nesta maleta).</p>';
    return h + '</div>';
  }

  function viewRevisao(filtroMaleta) {
    setHeader('Revisão das fichas', true);
    var ms = loadMaletas();
    var m = filtroMaleta ? getMaleta(filtroMaleta) : null;
    var lista = D.DRUGS.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
    if (m) lista = lista.filter(function (d) { return M.temDroga(m, d.id); });
    var nRev = lista.filter(function (d) { return R.revisao(d.id); }).length;
    var nVer = lista.filter(function (d) { return R.verificacao(d.id); }).length;
    var pct = lista.length ? Math.round(nRev / lista.length * 100) : 0;
    function dd(t, v) { return v ? '<dt>' + t + '</dt><dd>' + esc(v) + '</dd>' : ''; }
    $app.innerHTML =
      '<div class="no-print">' +
      '<p class="lead">Para o app ser confiável, cada ficha deve ser conferida por farmacêutico (ou enfermeiro responsável) com a <b>bula profissional da Anvisa</b> do fabricante usado no seu serviço.</p>' +
      '<div class="progress"><div class="bar" style="width:' + pct + '%"></div><div class="bar ver" style="width:' + Math.max(0, Math.round(nVer / Math.max(lista.length, 1) * 100) - pct) + '%"></div></div>' +
      '<p class="note">' + (m ? 'Maleta “' + esc(m.nome) + '”: ' : '') + '<b>✅ ' + nRev + '</b> revisadas por profissional · <b>🔎 ' + nVer + '</b> conferidas com fontes publicadas · <b>⏳ ' + (lista.length - nVer) + '</b> sem conferência (de ' + lista.length + ').</p>' +
      '<div class="field"><label for="rv-f">Mostrar</label><select id="rv-f"><option value="">Todos os medicamentos (' + D.DRUGS.length + ')</option>' +
        ms.map(function (x) { return '<option value="' + esc(x.id) + '"' + (m && m.id === x.id ? ' selected' : '') + '>' + esc(x.icon + ' ' + x.nome) + '</option>'; }).join('') + '</select></div>' +
      '<div class="sec"><h3>Como funciona</h3><ol class="howto">' +
        '<li>Imprima ou salve em PDF a <b>ficha de conferência</b> abaixo.</li>' +
        '<li>O farmacêutico confere cada item com a bula Anvisa e anota divergências.</li>' +
        '<li>Envie as correções (foto/PDF) para atualizarmos o app; a ficha passa a mostrar “✅ Revisado por … em …”.</li></ol>' +
        '<button class="btn print-btn" type="button" onclick="window.print()">🖨️ Imprimir ficha de conferência</button></div>' +
      '<h2>Referências recomendadas</h2><div class="list">' + R.REFERENCIAS.map(function (r) {
        return (r.url ? '<a class="card" target="_blank" rel="noopener" href="' + esc(r.url) + '">' : '<div class="card">') + '<span class="card-ic">📚</span><span class="card-t"><b>' + esc(r.nome) + '</b><small>' + esc(r.desc) + '</small></span>' + (r.url ? '<span class="chev">↗</span></a>' : '</div>');
      }).join('') + '</div>' +
      '<h2>Fichas</h2><div class="list">' + lista.map(function (d) {
        return '<a class="card" href="#/droga/' + esc(d.id) + '"><span class="card-ic">' + (R.revisao(d.id) ? '✅' : '⏳') + '</span><span class="card-t"><b>' + esc(d.nome) + '</b><small>' + esc(d.classe) + '</small></span><span class="chev">›</span></a>';
      }).join('') + '</div></div>' +
      '<div class="ficha print-only"><header><h2>Ficha de conferência — Plantonista' + (m ? ' · ' + esc(m.nome) : '') + '</h2><p>Conferir cada item com a bula profissional Anvisa do fabricante utilizado. Gerado em ' + new Date().toLocaleDateString('pt-BR') + '.</p></header>' +
      lista.map(function (d) {
        var dz = DB.DOSES[d.id];
        return '<article class="ficha-item"><h3>' + esc(d.nome) + ' <small>' + esc(d.apresentacao) + '</small></h3><dl>' +
          dd('Reconstituição', d.reconstituicao) + dd('Diluição', d.diluicao) + dd('Administração', d.administracao) + dd('Estabilidade', d.estabilidade) + dd('Cuidados', d.obs) +
          (dz ? dd('Dose adulto', dz.adulto && dz.adulto.txt) + dd('Dose pediátrica', dz.ped ? dz.ped.txt : 'sem referência') + dd('Intervalo', dz.freq) +
            dd('Preparo (app)', [dz.diluente, dz.concMax ? 'conc. máx. ' + String(dz.concMax).replace('.', ',') + ' ' + d.conc.u + '/mL' : '', dz.tempo ? 'tempo ' + dz.tempo + ' min' : '', dz.vmax ? 'vel. máx. ' + String(+dz.vmax.toFixed(3)).replace('.', ',') + ' ' + d.conc.u + '/min' : ''].filter(Boolean).join(' · ')) : '') +
          '</dl><p class="check">☐ Conferido sem divergências &nbsp; ☐ Divergência: ____________________________________________<br>Fabricante/bula: ____________________ &nbsp; Revisor/registro: ____________________ &nbsp; Data: ___/___/_____</p></article>';
      }).join('') + '</div>';
    document.getElementById('rv-f').onchange = function (e) { location.hash = e.target.value ? '#/revisao/' + e.target.value : '#/revisao'; };
  }

  // ---- Modo atendimento (maleta aberta para um paciente) ----
  var NOMES = {};
  D.DRUGS.forEach(function (x) { NOMES[x.id] = x.nome; });

  function loadPaciente() { var p = store.get('paciente', null); return p && typeof p === 'object' ? p : { idadeU: 'anos', alergias: [] }; }
  function pacienteResumo(pf) {
    if (!pf.completo) return 'Informe o peso para calcular';
    var idade = pf.idadeMeses == null ? '' : pf.idadeMeses < 24 ? ' · ' + fmt(pf.idadeMeses, 0) + ' meses' : ' · ' + fmt(Math.floor(pf.idadeAnos), 0) + ' anos';
    return fmt(pf.peso, 1) + ' kg' + idade + (pf.altura ? ' · ' + fmt(pf.altura, 0) + ' cm' : '') + ' · ' + (pf.ped ? 'Pediátrico' : 'Adulto');
  }
  function sevIcon(s) { return s === 'grave' ? '⛔' : s === 'moderada' ? '⚠️' : 'ℹ️'; }
  function sevClass(s) { return s === 'grave' ? 'bad' : s === 'moderada' ? 'warn' : 'info'; }
  function alertList(list) { return list.map(function (a) { return '<div class="alert ' + sevClass(a.sev) + '">' + sevIcon(a.sev) + ' ' + esc(a.txt) + '</div>'; }).join(''); }
  function nm(id) { return NOMES[id] || id; }
  // "Maleta" virtual com toda a biblioteca (atender sem maleta)
  function getKit(id) {
    if (id !== 'lib') return getMaleta(id);
    return { id: 'lib', lib: true, nome: 'Biblioteca', icon: '📚', local: '', itens: D.DRUGS.map(function (d) {
      return { id: d.id, drugId: d.id, custom: null, conc: null, qtd: null, validade: null, nota: '', conferido: null }; }) };
  }
  function kitDrugIds(m) { if (m.lib) return []; return m.itens.filter(function (i) { return i.drugId; }).map(function (i) { return i.drugId; }); }

  // Atualiza o HTML só se mudou (evita recriar elementos sob o dedo do usuário)
  function setHtml(id, html) {
    var el = document.getElementById(id);
    if (el && el.getAttribute('data-h') !== html) { el.innerHTML = html; el.setAttribute('data-h', html); }
  }

  function viewAtender(id) {
    var m = getKit(id);
    if (!m) return viewNotFound();
    setHeader('Atendimento', true);
    var pac = loadPaciente();
    var pf0 = P.perfil(pac);
    $app.innerHTML =
      '<a class="crumb" href="' + (m.lib ? '#/drogas' : '#/maleta/' + esc(m.id)) + '">' + esc(m.icon + ' ' + m.nome) + (m.lib ? ' · todos os medicamentos' : '') + '</a>' +
      '<details class="pac-box" id="pacbox"' + (pf0.completo ? '' : ' open') + '><summary><span class="pac-ic">👤</span><span class="card-t"><b>Paciente</b><small id="pacsum">' + esc(pacienteResumo(pf0)) + '</small></span><span class="pac-edit">editar</span></summary>' +
      '<form class="pac-form" id="pf" onsubmit="return false" autocomplete="off">' +
        '<div class="field two"><div><label for="p-peso">Peso *</label><div class="input-wrap"><input id="p-peso" type="text" inputmode="decimal" value="' + esc(pac.peso != null ? String(pac.peso).replace('.', ',') : '') + '"><span class="unit">kg</span></div></div>' +
        '<div><label for="p-alt">Altura</label><div class="input-wrap"><input id="p-alt" type="text" inputmode="decimal" placeholder="opcional" value="' + esc(pac.altura != null ? String(pac.altura).replace('.', ',') : '') + '"><span class="unit">cm</span></div></div></div>' +
        '<div class="field"><label for="p-idade">Idade</label><div class="input-wrap"><input id="p-idade" type="text" inputmode="decimal" value="' + esc(pac.idade != null ? String(pac.idade).replace('.', ',') : '') + '">' +
          '<select class="unit" id="p-idu" aria-label="Unidade da idade"><option value="anos"' + (pac.idadeU !== 'meses' ? ' selected' : '') + '>anos</option><option value="meses"' + (pac.idadeU === 'meses' ? ' selected' : '') + '>meses</option></select></div></div>' +
        '<div class="field"><span class="lbl">Sexo</span><div class="seg">' + [['m', 'Masculino'], ['f', 'Feminino'], ['', 'Não informar']].map(function (o) {
          return '<label class="seg-opt"><input type="radio" name="p-sexo" value="' + o[0] + '"' + ((pac.sexo || '') === o[0] ? ' checked' : '') + '><span>' + o[1] + '</span></label>';
        }).join('') + '</div></div>' +
        '<div class="field"><label for="p-cr">Creatinina sérica (opcional)</label><div class="input-wrap"><input id="p-cr" type="text" inputmode="decimal" placeholder="para ajuste renal" value="' + esc(pac.creat != null ? String(pac.creat).replace('.', ',') : '') + '"><span class="unit">mg/dL</span></div></div>' +
        '<div class="field"><span class="lbl">Alergias</span><div class="chips">' + DB.ALERGIAS.map(function (a) {
          return '<label class="chip"><input type="checkbox" name="p-al" value="' + a.id + '"' + ((pac.alergias || []).indexOf(a.id) >= 0 ? ' checked' : '') + '><span>' + esc(a.nome) + '</span></label>';
        }).join('') + '</div></div>' +
      '</form><button class="btn ghost" id="pac-new" type="button">Novo paciente (limpar dados)</button></details>' +
      '<div id="pac-resumo"></div><div id="reg-area">' + registroHtml(m) + '</div><div id="kit-int"></div><div class="search" id="atq-w" hidden><input id="atq" type="search" placeholder="Buscar medicamento…" aria-label="Buscar medicamento"></div><div id="atl"></div>' +
      '<p class="disclaimer">Doses sugeridas são referências para conferência. Siga sempre a prescrição médica e os protocolos da instituição. Os dados do paciente ficam só neste aparelho; não registre nome.</p>';

    var form = document.getElementById('pf');
    function readPac() {
      var sx = form.querySelector('input[name=p-sexo]:checked');
      return {
        peso: num(document.getElementById('p-peso').value) || null,
        altura: num(document.getElementById('p-alt').value) || null,
        idade: isFinite(num(document.getElementById('p-idade').value)) ? num(document.getElementById('p-idade').value) : null,
        idadeU: document.getElementById('p-idu').value,
        sexo: sx ? sx.value : '',
        creat: num(document.getElementById('p-cr').value) || null,
        alergias: [].map.call(form.querySelectorAll('input[name=p-al]:checked'), function (i) { return i.value; }),
        inicio: pac.inicio || new Date().toISOString()
      };
    }
    function render() {
      var pf = P.perfil(pac);
      document.getElementById('pacsum').textContent = pacienteResumo(pf);
      var chips = [];
      if (pf.completo) {
        chips.push(pf.ped ? '👶 Pediátrico' : '🧑 Adulto');
        if (pf.neonato) chips.push('Neonato');
        if (pf.imc) chips.push('IMC ' + fmt(pf.imc, 1));
        if (pf.sc) chips.push('SC ' + fmt(pf.sc, 2) + ' m²');
        if (pf.clcr != null) chips.push('ClCr ' + fmt(pf.clcr, 0) + ' mL/min');
        if (pf.pesoAjustado) chips.push('Peso ajustado ' + fmt(pf.pesoAjustado, 0) + ' kg');
        if (pf.holliday) chips.push('Manutenção ' + fmt(pf.holliday.mlH, 0) + ' mL/h');
        pf.alergias.forEach(function (a) { var x = DB.ALERGIAS.filter(function (y) { return y.id === a; })[0]; if (x) chips.push('⚠️ Alérgico: ' + x.nome); });
      }
      setHtml('pac-resumo', chips.length ? '<div class="pchips">' + chips.map(function (c) { return '<span class="pchip' + (c.indexOf('Alérgico') >= 0 ? ' bad' : '') + '">' + esc(c) + '</span>'; }).join('') + '</div>' : '');

      var ids = kitDrugIds(m);
      var geral = P.interacoesMaleta(ids, DB);
      var keepOpen = document.querySelector('#kit-int details[open]');
      setHtml('kit-int', geral.length ?
        '<details class="int-box"><summary>⚠️ ' + geral.length + (geral.length > 1 ? ' alertas' : ' alerta') + ' de interação/incompatibilidade nesta maleta' +
        (geral.some(function (g) { return g.sev === 'grave'; }) ? ' <span class="badge bad">grave</span>' : '') + '</summary>' +
        geral.map(function (g) { return '<div class="int-item ' + sevClass(g.sev) + '"><b>' + esc(g.mesmoGrupo ? g.a.map(nm).join(' + ') : g.a.map(nm).join(', ') + ' + ' + g.b.map(nm).join(', ')) + '</b> <span class="badge ' + sevClass(g.sev) + '">' + esc(g.tipo) + '</span><p>' + esc(g.txt) + '</p></div>'; }).join('') + '</details>' : '');
      if (keepOpen && document.querySelector('#kit-int details')) document.querySelector('#kit-int details').open = true;

      var rows = itemRows(m);
      setHtml('atl', !pf.completo ? '<div class="empty-box">⚖️<p>Informe o peso do paciente para ver doses e preparos.</p></div>' :
        '<h2>Abra a medicação</h2><div class="list">' + rows.map(function (x) {
          var it = x.it, d = x.d, sub = '', bs = '';
          if (it.drugId) {
            var dd = DB.DOSES[it.drugId];
            var al = P.alertasPaciente(it.drugId, pf, DB);
            var nInt = m.lib ? 0 : P.interacoes(it.drugId, ids, DB, NOMES).filter(function (i) { return i.sev !== 'info'; }).length;
            if (dd && dd.via === 'continua') sub = 'Infusão contínua em bomba';
            else if (d.conc) {
              var s = P.doseSugerida(it.drugId, pf, DB, d.conc.u);
              sub = s && s.valor != null ? 'Sugestão: ' + fmt(s.valor, 3) + ' ' + d.conc.u + (s.calculo && s.calculo.indexOf('/kg') > 0 ? ' (' + s.calculo.split(' × ')[0] + ')' : '') : 'Dose conforme prescrição';
            }
            var graves = al.filter(function (a) { return a.sev === 'grave'; });
            if (graves.length) bs += '<span class="badge bad">' + esc(/ALÉRGICO/.test(graves[0].txt) ? 'Alergia' : 'Contraindicado') + '</span>';
            if (al.some(function (a) { return a.sev === 'moderada'; })) bs += '<span class="badge warn">Atenção</span>';
            if (nInt) bs += '<span class="badge warn">' + nInt + (nInt > 1 ? ' interações' : ' interação') + '</span>';
          } else sub = 'Personalizado · dose conforme prescrição';
          bs += validadeBadge(it).replace(/<span class="badge">Val\. [^<]*<\/span>/, '');
          var ic = /class="badge bad"/.test(bs) ? '⛔' : d.personalizado ? '✏️' : isHV(d) ? '🔴' : '💊';
          return '<a class="card" data-name="' + esc(norm(d.nome + ' ' + (d.classe || ''))) + '" href="#/maleta/' + esc(m.id) + '/atender/' + esc(it.id) + '"><span class="card-ic">' + ic + '</span><span class="card-t"><b>' + esc(d.nome) + '</b><small>' + esc(sub) + '</small>' +
            (bs ? '<span class="badges">' + bs + '</span>' : '') + '</span><span class="chev">›</span></a>';
        }).join('') + '</div>');
      document.getElementById('atq-w').hidden = !(pf.completo && rows.length > 10);
      if (document.getElementById('atq').value) filtrar();
    }
    var atq = document.getElementById('atq');
    function filtrar() {
      var t = norm(atq.value.trim());
      document.querySelectorAll('#atl .card').forEach(function (c) { c.hidden = !!t && c.getAttribute('data-name').indexOf(t) < 0; });
    }
    atq.oninput = filtrar;
    var timer, avisouFalha = false;
    form.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(save, 250); });
    form.addEventListener('change', function (e) { if (e.target.type !== 'text') save(); });
    function save() {
      if (!document.body.contains(form)) return;          // tela antiga: não grava
      pac = readPac();
      var ok = store.set('paciente', pac);
      if (pac.peso) store.set('peso', pac.peso);
      if (!ok && !avisouFalha) { avisouFalha = true; toast('Não foi possível salvar no aparelho (armazenamento bloqueado ou cheio). Os dados valem só enquanto esta tela estiver aberta.', true); }
      render();
    }
    document.getElementById('pac-new').onclick = function () {
      clearTimeout(timer);                                  // cancela salvamento pendente do paciente anterior
      ask({ titulo: 'Novo paciente', msg: 'Limpar os dados e o registro do paciente atual?', ok: 'Limpar' }).then(function (sim) {
        if (!sim) return;
        clearTimeout(timer);
        store.set('paciente', null);
        store.set('registro', []);
        viewAtender(id);
        document.getElementById('p-peso').focus();
      });
    };
    render();
    bindRegistro(m, function () { viewAtender(id); });
    if (!pf0.completo) document.getElementById('p-peso').focus();
  }

  function viewAtenderItem(id, itemId) {
    var m = getKit(id);
    var it = m && M.daMaleta(m, itemId);
    var d = it && M.resolver(it, D.DRUGS);
    if (!d) return viewNotFound();
    var pf = P.perfil(loadPaciente());
    if (!pf.completo) { location.replace('#/maleta/' + id + '/atender'); return; }
    if (m.lib && it.drugId) { var prefAp = apPref(it.drugId); if (prefAp && d.conc && C.sameClass(prefAp.u, d.conc.u)) d.conc = prefAp; }
    var listaAp = it.drugId ? AP.lista(it.drugId, d.conc) : [];
    setHeader(d.nome, true);
    var did = it.drugId, dd = did ? DB.DOSES[did] : null, ids = kitDrugIds(m);
    var sug = did && d.conc ? P.doseSugerida(did, pf, DB, d.conc.u) : null;
    var alertas = did ? P.alertasPaciente(did, pf, DB) : [];
    var st = M.statusValidade(it.validade);
    if (st === 'vencido') alertas.unshift({ sev: 'grave', txt: 'Item desta maleta com validade VENCIDA — não utilizar.' });
    else if (st === 'vencendo') alertas.push({ sev: 'moderada', txt: 'Vence em breve (' + it.validade.split('-').reverse().join('/') + ').' });
    if (it.qtd === 0) alertas.push({ sev: 'moderada', txt: 'Sem estoque nesta maleta.' });
    if (isHV(d)) alertas.unshift({ sev: 'grave', txt: 'Alta vigilância: dupla checagem obrigatória.' });
    var peso = { grave: 0, moderada: 1, info: 2 };
    alertas.sort(function (a, b) { return peso[a.sev] - peso[b.sev]; });

    function itemLink(drugId) {
      var x = m.itens.filter(function (i) { return i.drugId === drugId; })[0];
      return x ? '<a href="#/maleta/' + esc(m.id) + '/atender/' + esc(x.id) + '">' + esc(NOMES[drugId]) + '</a>' : esc(NOMES[drugId] || drugId);
    }
    var ints = did ? P.interacoes(did, ids, DB, NOMES) : [];
    var cont = dd && dd.via === 'continua';
    var pronto = dd && dd.via === 'pronto';
    var im = dd && dd.via === 'im';

    $app.innerHTML =
      '<a class="crumb" href="#/maleta/' + esc(m.id) + '/atender">‹ ' + esc(m.icon + ' ' + m.nome) + ' · atendimento</a>' +
      '<a class="pac-chip" href="#/maleta/' + esc(m.id) + '/atender">👤 ' + esc(pacienteResumo(pf)) + (pf.alergias.length ? ' · ⚠️ alergias' : '') + '</a>' +
      (it.nota ? '<div class="alert info">📌 <b>Protocolo local:</b> ' + esc(it.nota) + '</div>' : '') +
      alertList(alertas) +
      (did ? '<p class="rev-line">' + revisaoBadge(did) + (it.conferido ? ' <span class="badge ok">☑️ Conferido por ' + esc(it.conferido.por) + '</span>' : '') + '</p>' : '') +
      '<div class="sec"><h3>💊 Dose de referência (' + (pf.ped ? 'pediátrica' : 'adulto') + ')</h3>' +
        (sug || dd ? '<p>' + esc((sug && sug.ref) || (dd && (pf.ped ? (dd.ped && dd.ped.txt) || 'Sem dose pediátrica de referência.' : dd.adulto && dd.adulto.txt)) || '') + '</p>' +
          ((sug && sug.freq) ? '<p><b>Intervalo:</b> ' + esc(sug.freq) + '</p>' : '') +
          (sug && sug.valor != null ? '<p class="sug">Sugestão para este paciente: <b>' + esc(fmt(sug.valor, 3) + ' ' + sug.u) + '</b> <small>(' + esc(sug.calculo + (sug.limitado ? '; limitado à ' + sug.limitado : '')) + ')</small></p>' : '')
        : '<p>Sem dose de referência cadastrada' + (d.personalizado ? ' (medicamento personalizado)' : '') + '. Use a dose prescrita.</p>') +
      '</div>' +
      (cont ? '<a class="btn" href="#/infusao/' + esc(dd.infusao) + '">🫀 Calcular infusão contínua (' + esc(fmt(pf.peso, 1)) + ' kg)</a>' :
        !d.conc ? '<div class="alert warn">Cadastre a apresentação (quantidade em mL) deste medicamento na maleta para calcular o preparo.</div>' :
        '<h2>🧪 Preparo para este paciente</h2>' + apChipsHtml(listaAp, d.conc, 'data-apa') + '<form class="form" id="prf" onsubmit="return false" autocomplete="off">' +
          '<div class="field"><label for="pr-dose">Dose prescrita</label><div class="input-wrap"><input id="pr-dose" type="text" inputmode="decimal" value="' + (sug && sug.valor != null ? esc(String(sug.valor).replace('.', ',')) : '') + '" placeholder="informe a dose"><span class="unit">' + esc(d.conc.u) + '</span></div>' +
          '<small>Apresentação: ' + esc(concTxt(d.conc)) + (it.conc ? ' (da sua maleta)' : '') + '</small></div>' +
          (pronto || im ? '' : '<div class="row2"><div class="field"><label for="pr-diltipo">Diluente</label><select id="pr-diltipo">' +
            AP.diluentesDe(dd && dd.diluente).map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select></div>' +
            '<div class="field"><label for="pr-dil">Volume do diluente</label><select id="pr-dil">' + optsHtml(AP.VOLUMES, null, labVol) + '</select></div></div>' +
            (dd && dd.diluente ? '<small class="hint-sel">Compatível pela ficha: ' + esc(dd.diluente) + '</small>' : '')) +
          (im ? '' : '<div class="field"><label for="pr-t">Tempo de administração</label><select id="pr-t">' + optsHtml(temposDe(did), null, labTempo) + '</select></div>') +
        '</form><div id="prep" aria-live="polite"></div><div id="prep-tp"></div><div class="ref-btns">' + rxBotao() + '</div><button class="btn" id="reg-btn" type="button">✓ Registrar administração agora</button>') +
      (m.lib ? '<a class="btn ghost" href="#/compatibilidade">🔗 Checar interações com outros medicamentos</a><div hidden>' : '<div>') +
      '<h2>🔗 Interações com esta maleta</h2>' +
      (ints.length ? ints.map(function (i) {
        return '<div class="int-item ' + sevClass(i.sev) + '"><b>' + sevIcon(i.sev) + ' ' + esc(i.tipo) + '</b>' + (i.com.length ? ' — ' + i.com.map(itemLink).join(', ') : '') + '<p>' + esc(i.txt) + '</p></div>';
      }).join('') : '<p class="note">' + (did ? 'Nenhuma interação cadastrada com os outros medicamentos desta maleta.' : 'Medicamento personalizado: interações não verificadas.') + '</p>') +
      '<p class="note">A checagem cobre interações e incompatibilidades importantes e frequentes; não é exaustiva. Em caso de dúvida, consulte a farmácia.</p></div>' +
      '<details class="sheet-box"><summary>📄 Ficha completa e referências</summary>' + drugSheetHtml(d, true) + refsHtml(d, it) + '</details>';

    if (cont || !d.conc) return;
    var $d = document.getElementById('pr-dose'), $dil = document.getElementById('pr-dil'), $t = document.getElementById('pr-t'), $tipo = document.getElementById('pr-diltipo');
    function dilNome() { return $tipo ? $tipo.value : ((dd && dd.diluente) || 'diluente'); }
    $app.querySelectorAll('[data-apa]').forEach(function (b) {
      b.onclick = function () {
        var a = listaAp[+b.getAttribute('data-apa')];
        if (m.lib) apSet(it.drugId, a);
        else { it.conc = M.cleanConc(a); saveMaleta(m); toast('Apresentação salva na maleta.'); }
        viewAtenderItem(id, itemId);
      };
    });
    var dirtyDil = false, dirtyT = false, ultimo = null;
    function defaults() {
      var pad = P.preparoPadrao(did, num($d.value), d.conc, pf, DB);
      if ($dil && !dirtyDil) setSel($dil, pad.diluenteMl, AP.VOLUMES, labVol);
      if ($t && !dirtyT) setSel($t, pad.tempo, temposDe(did), labTempo);
    }
    function run() {
      var dose = num($d.value), out = document.getElementById('prep');
      var r = P.preparo(did, dose, d.conc, pf, DB, $dil ? num($dil.value) || 0 : 0, $t ? num($t.value) || 0 : 0);
      if (!r) { out.innerHTML = resultsHtml(null); porTexto($ptp, ''); return; }
      var steps = [];
      var rec = d.reconstituicao && !/^(Solução pronta|Não necessita)/.test(d.reconstituicao) ? d.reconstituicao : '';
      if (rec) steps.push('<b>Reconstituir:</b> ' + esc(rec));
      steps.push(r.via === 'pronto' ? '<b>Separar</b> <span class="big">' + fmt(r.aspirar, 1) + ' mL</span> da bolsa pronta (' + esc(concTxt(d.conc)) + ')'
        : '<b>Aspirar</b> <span class="big">' + fmt(r.aspirar, 2) + ' mL</span>' + (r.unidades > 1.0001 ? ' (' + fmt(r.unidades, 2) + ' unidades)' : ''));
      if (r.diluenteMl > 0) steps.push('<b>Diluir</b> em ' + fmt(r.diluenteMl, 0) + ' mL de ' + esc(dilNome()) + ' → volume final <b>' + fmt(r.total, 1) + ' mL</b> (' + fmt(r.concFinal, 3) + ' ' + esc(d.conc.u) + '/mL)');
      if (r.via === 'im') steps.push('<b>Aplicar</b> por via ' + esc(dd.viaTxt || 'IM/SC'));
      else if (r.tempo > 0) {
        steps.push((r.diluenteMl > 0 || r.via === 'pronto' ? '<b>Infundir</b> em ' : '<b>Administrar EV lento</b> em ') + fmtTempo(r.tempo) +
          (r.diluenteMl > 0 || r.via === 'pronto' ? ': <span class="big">' + fmt(r.mlh, 1) + ' mL/h</span> na bomba · ' + fmt(Math.round(r.gts), 0) + ' gts/min · ' + fmt(Math.round(r.mcgts), 0) + ' mcgts/min' : ''));
      } else if (!r.bloqueio) steps.push('<b>Administrar</b> em bolus');
      if (dd && dd.admTxt) steps.push(esc(dd.admTxt));
      var av = r.avisos.slice();
      if (sug && sug.max != null && dose > sug.max * 1.001) av.unshift('Dose acima da máxima de referência (' + fmt(sug.max, 3) + ' ' + d.conc.u + '). Confirme com o prescritor.');
      if (sug && sug.valor != null && (dose > sug.valor * 2 || dose < sug.valor / 2)) av.push('Dose muito diferente da sugestão (' + fmt(sug.valor, 3) + ' ' + d.conc.u + '). Confira a prescrição e a unidade.');
      ultimo = { dose: fmt(dose, 3) + ' ' + d.conc.u, prep: (r.via === 'im' ? 'aspirar ' + fmt(r.aspirar, 2) + ' mL; via ' + (dd.viaTxt || 'IM/SC')
        : (r.via === 'pronto' ? fmt(r.aspirar, 1) + ' mL da bolsa' : 'aspirar ' + fmt(r.aspirar, 2) + ' mL') +
          (r.diluenteMl > 0 ? '; diluir em ' + fmt(r.diluenteMl, 0) + ' mL de ' + dilNome() : '') +
          (r.tempo > 0 ? '; ' + (r.diluenteMl > 0 || r.via === 'pronto' ? 'infundir' : 'EV lento') + ' em ' + fmtTempo(r.tempo) + (r.mlh && (r.diluenteMl > 0 || r.via === 'pronto') ? ' (' + fmt(r.mlh, 1) + ' mL/h)' : '') : '; bolus')) };
      if (r.bloqueio) { ultimo = null; rxItem = null; porTexto($ptp, ''); out.innerHTML = '<ol class="steps">' + steps.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol><div class="alert bad" role="alert">⛔ ' + esc(r.bloqueio) + '</div>'; return; }
      out.innerHTML = '<ol class="steps">' + steps.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>' +
        av.map(function (a) { return '<div class="alert warn">⚠️ ' + esc(a) + '</div>'; }).join('');
      var ehIm = r.via === 'im', infunde = r.tempo > 0 && !ehIm;
      rxItem = { id: did || '', nome: d.nome, dose: fmt(dose, 3) + ' ' + d.conc.u, via: ehIm ? (/^SC/.test(dd.viaTxt || '') ? 'SC' : 'IM') : 'EV', intervalo: sug && sug.freq ? sug.freq : '',
        diluicao: !ehIm && r.diluenteMl > 0 ? 'em ' + fmt(r.diluenteMl, 0) + ' mL de ' + dilNome() : '', tempo: infunde ? fmtTempo(r.tempo) : '', obs: '' };
      porTexto($ptp, RS.administracao({ nome: d.nome, dose: fmt(dose, 3) + ' ' + d.conc.u, apresentacao: concTxt(d.conc), passos: steps.map(txtDe), avisos: av,
        via: ehIm ? (dd.viaTxt || 'IM/SC') : 'EV' + (infunde ? '' : ' em bolus'), diluicao: r.diluenteMl > 0 ? 'em ' + fmt(r.diluenteMl, 0) + ' mL de ' + dilNome() : '',
        tempo: infunde ? fmtTempo(r.tempo) : '', intervalo: sug && sug.freq ? sug.freq : '',
        conta: { dose: fmt(dose, 3) + ' ' + d.conc.u, concentracao: fmt(d.conc.qtd / d.conc.vol, 3) + ' ' + d.conc.u + '/mL', volume: fmt(r.aspirar, 2) + ' mL' } }, formatoTexto()));
    }
    var $ptp = document.getElementById('prep-tp'), rxItem = null;
    tpRerender = run; rxAtual = function () { return rxItem; };
    document.getElementById('reg-btn').onclick = function () {
      if (!ultimo || !(num($d.value) > 0)) { toast('Complete ou corrija o preparo antes de registrar.', true); return; }
      var dados = ultimo;
      confirmar9Certos(d.nome).then(function (sim) {
        if (!sim) return;
        var reg = loadRegistro();
        reg.push({ t: new Date().toISOString(), nome: d.nome, dose: dados.dose, prep: dados.prep, certos: true });
        if (!store.set('registro', reg.slice(-200))) { toast('Falha ao gravar o registro no aparelho (armazenamento bloqueado ou cheio). Anote no prontuário.', true); return; }
        toast('Administração registrada às ' + hhmm(reg[reg.length - 1].t) + ' (9 certos conferidos).');
      });
    };
    $d.addEventListener('input', function () { defaults(); run(); });
    if ($dil) { $dil.addEventListener('change', function () { dirtyDil = true; run(); }); bindOutro($dil, 'mL', AP.VOLUMES, labVol, run); }
    if ($t) { $t.addEventListener('change', function () { dirtyT = true; run(); }); bindOutro($t, 'minutos', temposDe(did), labTempo, run); }
    if ($tipo) $tipo.addEventListener('change', run);
    defaults(); run();
  }

  function fmtTempo(min) {
    if (min < 1) return Math.round(min * 60) + ' s';
    return min >= 60 ? fmtHM(min) : fmt(min, 1) + ' min';
  }

  // ---- Registro de administração (atendimento) ----
  function loadRegistro() { var r = store.get('registro', []); return Array.isArray(r) ? r : []; }
  function hhmm(iso) { return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function textoResumo(m) {
    var pf = P.perfil(loadPaciente()), reg = loadRegistro();
    var al = pf.alergias.map(function (a) { var x = DB.ALERGIAS.filter(function (y) { return y.id === a; })[0]; return x ? x.nome : a; });
    return 'Plantonista — resumo do atendimento (' + new Date().toLocaleDateString('pt-BR') + ')\n' +
      'Paciente: ' + pacienteResumo(pf) + (al.length ? ' · Alergias: ' + al.join(', ') : '') + '\n' +
      (m && !m.lib ? 'Maleta: ' + m.nome + '\n' : '') + '\n' +
      reg.map(function (e) { return hhmm(e.t) + ' — ' + e.nome + ' ' + e.dose + (e.prep ? ': ' + e.prep : '') + (e.certos ? ' [9 certos conferidos]' : ''); }).join('\n') +
      '\n\nGerado pelo Plantonista (ferramenta de apoio; confira a prescrição).';
  }
  function compartilharTexto(txt, titulo) {
    if (navigator.share && !EMBED) { navigator.share({ title: titulo, text: txt }).catch(function () {}); return; }
    try { navigator.clipboard.writeText(txt).then(function () { toast('Resumo copiado.'); }, function () { toast('Não foi possível copiar.', true); }); }
    catch (e) { toast('Não foi possível copiar.', true); }
  }
  function registroHtml(m) {
    var reg = loadRegistro();
    if (!reg.length) return '';
    return '<details class="reg-box" open><summary>📝 Registro deste atendimento (' + reg.length + ')</summary><ul class="reg-list">' +
      reg.map(function (e) { return '<li><b>' + esc(hhmm(e.t)) + '</b> ' + esc(e.nome) + ' ' + esc(e.dose) + (e.prep ? '<small>' + esc(e.prep) + '</small>' : '') + '</li>'; }).join('') +
      '</ul><div class="row"><button class="btn sm" type="button" id="reg-share">📤 Copiar/compartilhar resumo</button><button class="btn sm ghost" type="button" id="reg-clear">Limpar</button></div></details>';
  }
  function bindRegistro(m, rerender) {
    var sh = document.getElementById('reg-share'), cl = document.getElementById('reg-clear');
    if (sh) sh.onclick = function () { compartilharTexto(textoResumo(m), 'Resumo do atendimento'); };
    if (cl) cl.onclick = function () { ask({ titulo: 'Limpar registro', msg: 'Apagar o registro deste atendimento?', ok: 'Apagar', perigo: true }).then(function (sim) { if (sim) { store.set('registro', []); rerender(); } }); };
  }

  // ---- Verificador de interações/compatibilidade (avulso) ----
  function viewCompat(preMaleta) {
    setHeader('Interações e compatibilidade', true);
    var sel = [];
    var m = preMaleta ? getMaleta(preMaleta) : null;
    if (m) sel = kitDrugIds(m);
    var ms = loadMaletas();
    var drugs = D.DRUGS.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
    $app.innerHTML =
      '<p class="lead">Escolha dois ou mais medicamentos para ver interações clínicas, incompatibilidades (mesma via/seringa), vias exclusivas e antídotos.</p>' +
      (ms.length ? '<div class="field"><label for="cp-m">Carregar de uma maleta</label><select id="cp-m"><option value="">—</option>' +
        ms.map(function (x) { return '<option value="' + esc(x.id) + '"' + (m && m.id === x.id ? ' selected' : '') + '>' + esc(x.icon + ' ' + x.nome) + '</option>'; }).join('') + '</select></div>' : '') +
      '<div id="cp-sel" class="pchips"></div><div id="cp-out" aria-live="polite"></div>' +
      '<h2>Medicamentos</h2><div class="search"><input id="cp-q" type="search" placeholder="Buscar medicamento…" aria-label="Buscar medicamento"></div>' +
      '<div class="list picks" id="cp-l">' + drugs.map(function (d) {
        return '<label class="pick" data-name="' + esc(norm(d.nome + ' ' + d.classe)) + '"><input type="checkbox" value="' + esc(d.id) + '"' + (sel.indexOf(d.id) >= 0 ? ' checked' : '') + '><span class="card-t"><b>' + esc(d.nome) + '</b><small>' + esc(d.classe) + '</small></span></label>';
      }).join('') + '</div>';
    var list = document.getElementById('cp-l');
    function render() {
      sel = [].map.call(list.querySelectorAll('input:checked'), function (i) { return i.value; });
      document.getElementById('cp-sel').innerHTML = sel.map(function (id) { return '<span class="pchip">' + esc(NOMES[id]) + '</span>'; }).join('');
      var out = document.getElementById('cp-out');
      if (sel.length < 2) { out.innerHTML = '<div class="result empty">Selecione pelo menos 2 medicamentos.</div>'; return; }
      var geral = P.interacoesMaleta(sel, DB);
      var excl = sel.filter(function (id) { return DB.VIA_EXCLUSIVA[id]; });
      var ants = [];
      sel.forEach(function (id) { var a = DB.ANTIDOTOS[id]; if (typeof a === 'string') ants.push({ de: id, ant: a, tem: sel.indexOf(a) >= 0 }); });
      out.innerHTML =
        (geral.length ? geral.map(function (g) {
          return '<div class="int-item ' + sevClass(g.sev) + '"><b>' + sevIcon(g.sev) + ' ' + esc(g.mesmoGrupo ? g.a.map(nm).join(' + ') : g.a.map(nm).join(', ') + ' + ' + g.b.map(nm).join(', ')) + '</b> <span class="badge ' + sevClass(g.sev) + '">' + esc(g.tipo) + '</span><p>' + esc(g.txt) + '</p></div>';
        }).join('') : '<div class="alert ok-box">✅ Nenhuma interação ou incompatibilidade cadastrada entre os selecionados.</div>') +
        excl.map(function (id) { return '<div class="int-item warn"><b>⚠️ Via exclusiva — ' + esc(NOMES[id]) + '</b><p>' + esc(DB.VIA_EXCLUSIVA[id]) + '</p></div>'; }).join('') +
        ants.map(function (a) { return '<div class="int-item ' + (a.tem ? 'info' : 'warn') + '"><b>' + (a.tem ? 'ℹ️' : '⚠️') + ' Antídoto de ' + esc(NOMES[a.de]) + ':</b> ' + esc(NOMES[a.ant]) + (a.tem ? ' (selecionado)' : ' — não está entre os selecionados') + '</div>'; }).join('') +
        '<p class="note">“Nenhuma interação cadastrada” não garante compatibilidade em Y. A checagem cobre as interações mais importantes; em caso de dúvida consulte a farmácia (Trissel’s, Micromedex).</p>';
    }
    list.onchange = render;
    document.getElementById('cp-q').oninput = function (e) {
      var t = norm(e.target.value.trim());
      list.querySelectorAll('.pick').forEach(function (p) { p.hidden = t && p.getAttribute('data-name').indexOf(t) < 0; });
    };
    var cm = document.getElementById('cp-m');
    if (cm) cm.onchange = function () { location.hash = cm.value ? '#/compatibilidade/' + cm.value : '#/compatibilidade'; };
    render();
  }

  // ---- Emergência pediátrica ----
  function viewEmergPed() {
    setHeader('Emergência pediátrica', true);
    var E = window.Emergencia;
    var pac = loadPaciente(), pf0 = P.perfil(pac);
    $app.innerHTML =
      '<p class="lead">Doses, energias e materiais por idade e peso (PALS/APLS). Use o peso real sempre que disponível.</p>' +
      '<form class="form" id="ep-f" onsubmit="return false" autocomplete="off">' +
        '<div class="field"><label for="ep-id">Idade</label><div class="input-wrap"><input id="ep-id" type="text" inputmode="decimal" value="' + (pf0.ped && pac.idade != null ? esc(String(pac.idade).replace('.', ',')) : '') + '">' +
          '<select class="unit" id="ep-u" aria-label="Unidade"><option value="anos"' + (pac.idadeU !== 'meses' ? ' selected' : '') + '>anos</option><option value="meses"' + (pac.idadeU === 'meses' ? ' selected' : '') + '>meses</option></select></div></div>' +
        '<div class="field"><label for="ep-p">Peso real (se souber)</label><div class="input-wrap"><input id="ep-p" type="text" inputmode="decimal" placeholder="vazio = estimar pela idade" value="' + (pf0.ped && pac.peso ? esc(String(pac.peso).replace('.', ',')) : '') + '"><span class="unit">kg</span></div></div>' +
      '</form><div id="ep-out" aria-live="polite"></div>' +
      '<a class="btn" href="#/pcr">🚨 Abrir modo PCR</a>' +
      '<p class="note">Fontes: algoritmo PALS de PCR (AHA); fórmulas APLS de estimativa de peso; cânula com cuff idade/4 + 3,5. Fórmulas de peso são menos precisas fora de 1–10 anos.</p>';
    function linhaDroga(id, rotulo, porKg, max, min, u, extra) {
      var d = D.DRUGS.filter(function (x) { return x.id === id; })[0];
      return { d: d, rotulo: rotulo, porKg: porKg, max: max, min: min, u: u || (d && d.conc.u), extra: extra || '' };
    }
    function run() {
      var idade = num(document.getElementById('ep-id').value), u = document.getElementById('ep-u').value;
      var meses = isFinite(idade) ? (u === 'meses' ? idade : idade * 12) : null;
      var pReal = num(document.getElementById('ep-p').value);
      var est = meses != null ? E.pesoEstimado(meses) : null;
      var peso = pReal > 0 ? pReal : est ? est.kg : null;
      var out = document.getElementById('ep-out');
      if (!peso) { out.innerHTML = '<div class="result empty">Informe a idade (até 12 anos) ou o peso.</div>'; return; }
      var tubo = meses != null ? E.tuboTraqueal(meses) : null, en = E.energias(peso);
      var rows = [
        { label: 'Peso utilizado', value: fmt(peso, 1), unit: 'kg', main: true, sub: pReal > 0 ? 'Peso real informado' : 'Estimado: ' + est.formula },
        { label: 'Cânula traqueal com cuff', value: tubo ? fmt(tubo.comCuff, 1) : '—', unit: tubo ? 'mm' : '', sub: tubo ? 'Sem cuff: ' + fmt(tubo.semCuff, 1) + ' mm · ter ±0,5 mm à mão' : 'Fórmula válida a partir de 2 anos — usar fita/tabela por comprimento' },
        { label: 'Desfibrilação', value: fmt(en.desf1, 0) + ' → ' + fmt(en.desf2, 0), unit: 'J', sub: '2 J/kg → 4 J/kg; seguintes ≥ 4 J/kg (máx. ' + fmt(en.desfMax, 0) + ' J = 10 J/kg ou dose adulta)' },
        { label: 'Cardioversão sincronizada', value: fmt(en.cardio1[0], 1) + '–' + fmt(en.cardio1[1], 0), unit: 'J', sub: '0,5–1 J/kg; se necessário até ' + fmt(en.cardio2, 0) + ' J (2 J/kg)' },
        { label: 'Bolus de volume (choque)', value: fmt(10 * peso, 0) + '–' + fmt(20 * peso, 0), unit: 'mL', sub: '10–20 mL/kg de cristaloide com reavaliação após cada bolus' },
        { label: 'Glicose 10% (hipoglicemia)', value: fmt(2 * peso, 0) + '–' + fmt(5 * peso, 0), unit: 'mL', sub: '2–5 mL/kg (0,2–0,5 g/kg)' }
      ];
      var hol = C.holliday(peso);
      if (hol) rows.push({ label: 'Hidratação de manutenção', value: fmt(hol.mlH, 0), unit: 'mL/h', sub: 'Holliday-Segar: ' + fmt(hol.mlDia, 0) + ' mL/dia' });
      var drogas = [
        linhaDroga('adrenalina', 'Adrenalina (PCR)', 0.01, 1, null, 'mg', 'Solução 0,1 mg/mL (1 mL + 9 mL SF): ' + fmt(Math.min(0.01 * peso, 1) / 0.1, 1) + ' mL'),
        linhaDroga('amiodarona', 'Amiodarona (FV/TVSP)', 5, 300),
        linhaDroga('adenosina', 'Adenosina — 1ª dose', 0.1, 6),
        linhaDroga('adenosina', 'Adenosina — 2ª dose', 0.2, 12),
        linhaDroga('atropina', 'Atropina', 0.02, 0.5, 0.1),
        linhaDroga('midazolam', 'Midazolam (crise convulsiva)', 0.1, 5),
        linhaDroga('diazepam', 'Diazepam (crise convulsiva)', 0.3, 10),
        linhaDroga('naloxona', 'Naloxona (intoxicação por opioide)', 0.1, 2),
        linhaDroga('hidrocortisona', 'Hidrocortisona', 2, 100),
        linhaDroga('gluconato-calcio', 'Gluconato de cálcio 10%', 60, 2000),
        linhaDroga('bicarbonato', 'Bicarbonato de sódio 8,4%', 1, null, null, 'mEq', 'Neonatos: usar 4,2%')
      ];
      var tab = drogas.map(function (x) {
        var v = x.porKg * peso;
        if (x.min != null && v < x.min) v = x.min;
        var lim = x.max != null && v > x.max; if (lim) v = x.max;
        var ml = x.d ? v * x.d.conc.vol / x.d.conc.qtd : null;
        return '<tr><td><b>' + esc(x.rotulo) + '</b><small>' + fmt(x.porKg, 3) + ' ' + esc(x.u) + '/kg' + (x.max != null ? ' · máx. ' + fmt(x.max, 3) : '') + (x.min != null ? ' · mín. ' + fmt(x.min, 3) : '') + (x.extra ? ' · ' + esc(x.extra) : '') + '</small></td>' +
          '<td class="num">' + fmt(v, 3) + ' ' + esc(x.u) + (lim ? ' <small>(máx.)</small>' : '') + '</td><td class="num">' + (ml != null ? fmt(ml, 2) + ' mL' : '—') + '<small>' + (x.d ? esc(concTxt(x.d.conc)) : '') + '</small></td></tr>';
      }).join('');
      out.innerHTML = resultsHtml({ results: rows }) +
        '<h3>Medicações de emergência</h3><div class="tbl-wrap"><table class="tbl ep"><thead><tr><th>Medicamento</th><th>Dose</th><th>Volume*</th></tr></thead><tbody>' + tab + '</tbody></table></div>' +
        '<p class="note">* Volume a aspirar da apresentação da biblioteca (confira a ampola disponível). Doses de referência — siga o protocolo e a prescrição.</p>';
    }
    document.getElementById('ep-f').addEventListener('input', run);
    document.getElementById('ep-f').addEventListener('change', run);
    run();
  }

  // ---- Modo PCR ----
  var pcrTimer = null, metroTimer = null, audioCtx = null, wakeLock = null;
  function beep(freq, dur) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = freq || 880; g.gain.value = 0.15;
      o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + (dur || 0.15));
    } catch (e) { /* sem áudio */ }
  }
  function pararPCRTimers() {
    if (pcrTimer) { clearInterval(pcrTimer); pcrTimer = null; }
    if (metroTimer) { clearInterval(metroTimer); metroTimer = null; }
    if (wakeLock) { try { wakeLock.release(); } catch (e) { /* ok */ } wakeLock = null; }
  }

  // Causas reversíveis: o que fazer em cada uma (AHA ACLS/PALS)
  var CAUSAS_ACAO = ['Volume (cristaloide) e hemoderivados se sangramento; controle da hemorragia.',
    'O₂ a 100%, via aérea pérvia, confirmar posição do tubo (capnografia) e ventilação adequada.',
    'Ventilação adequada; bicarbonato apenas em situações específicas (hipercalemia, intoxicação por tricíclicos).',
    'Hipercalemia: cálcio EV, bicarbonato, insulina + glicose. Hipocalemia: reposição de potássio e magnésio.',
    'Reaquecimento ativo; RCP prolongada (o paciente não está morto até estar aquecido).',
    'Murmúrio abolido, desvio de traqueia, turgência jugular: descompressão por agulha e drenagem torácica.',
    'Turgência jugular, abafamento de bulhas (USG à beira-leito): pericardiocentese.',
    'Antídoto específico (opioide: naloxona; benzodiazepínico: evitar flumazenil em PCR; bloqueador de canal de cálcio/betabloqueador: cálcio, glucagon). CIATox 0800 722 6001.',
    'TEP suspeito ou confirmado: considerar trombolítico conforme protocolo; RCP pode ser prolongada após a trombólise.',
    'IAM: após RCE, ECG de 12 derivações e reperfusão coronariana (hemodinâmica).'];
  var PAPEIS = [['👑', 'Líder', 'Coordena, decide condutas, verbaliza o plano e o tempo; não executa tarefas manuais.'],
    ['🫀', 'Compressor(es)', 'Revezam a cada 2 min ou antes se cansados; minimizar pausas.'],
    ['🫁', 'Via aérea', 'Bolsa-válvula-máscara, cânula, via aérea avançada, capnografia.'],
    ['⚡', 'Monitor / desfibrilador', 'Pás/eletrodos, análise do ritmo, carga e choque com segurança.'],
    ['💉', 'Medicação / acesso', 'Acesso IV/IO, preparo e administração, sempre com flush e elevação do membro.'],
    ['📝', 'Registro / tempo', 'Anota eventos e horários, avisa os ciclos de 2 min e a janela da adrenalina (use este app).']];
  var QUALIDADE = ['Frequência de 100–120 compressões/min (use o metrônomo).', 'Profundidade de 5–6 cm no adulto (≥ 1/3 do tórax na criança) e retorno total do tórax.',
    'Pausas menores que 10 s; fração de compressão ideal > 80%.', 'Evitar hiperventilação: 30:2 sem via aérea avançada; com via aérea avançada, 1 ventilação a cada 6 s (criança: a cada 2–3 s).',
    'Trocar o compressor a cada 2 min.', 'Capnografia: EtCO₂ < 10 mmHg sugere RCP ineficaz; aumento súbito (geralmente ≥ 35–40 mmHg) sugere RCE.', 'Superfície rígida sob o tórax; mãos no centro do tórax (metade inferior do esterno).'];
  var POS_RCE = ['Via aérea: considerar via aérea avançada; capnografia contínua.', 'Oxigenação: SpO₂ 92–98% (evitar hiperóxia); ventilação para PaCO₂ 35–45 mmHg.',
    'Hemodinâmica: PAS ≥ 90 mmHg e PAM ≥ 65 mmHg — volume e vasopressor (noradrenalina) se necessário.', 'ECG de 12 derivações: supradesnível de ST ou instabilidade → reperfusão coronariana.',
    'Controle direcionado de temperatura em pacientes que não obedecem comandos; prevenir febre.', 'Glicemia, eletrólitos, gasometria e lactato; tratar a causa da parada.',
    'Avaliar neurologicamente (Glasgow, pupilas) e evitar sedação desnecessária para avaliação; EEG se disponível.', 'Registrar o horário do RCE e transferir para UTI.'];
  var ESPECIAIS = [['Bicarbonato de sódio 8,4%', '1 mEq/kg EV em bolus', 'Hipercalemia, intoxicação por tricíclicos/salicilatos, acidose metabólica grave prévia. Não usar rotineiramente.', 'bicarbonato'],
    ['Cloreto de cálcio 10% / gluconato de cálcio 10%', 'Cloreto 10%: 5–10 mL · gluconato 10%: 15–30 mL EV', 'Hipercalemia, hipocalcemia, intoxicação por bloqueador de canal de cálcio. Não misturar com bicarbonato na mesma via.', 'gluconato-calcio'],
    ['Sulfato de magnésio', '1–2 g EV diluído, em bolus na PCR', 'Torsades de pointes (TV polimórfica com QT longo).', 'sulfato-magnesio'],
    ['Glicose 50%', '25 g (50 mL) EV', 'Hipoglicemia confirmada.', 'glicose-50'],
    ['Alteplase', 'Conforme protocolo institucional', 'TEP suspeito/confirmado como causa da PCR.', 'alteplase'],
    ['Naloxona', '0,4–2 mg EV/IO/IM/IN', 'Suspeita de intoxicação por opioide (não atrasar RCP e ventilação).', 'naloxona']];

  function viewPCR() {
    pararPCRTimers();
    setHeader('Modo PCR', true);
    var E = window.Emergencia;
    var st = store.get('pcr', null);

    if (!st || !st.inicio) {
      var pac = loadPaciente();
      $app.innerHTML =
        '<div class="pcr-intro"><b>🚨 Parada cardiorrespiratória</b><ol>' +
          '<li><b>Segurança</b> da cena e uso de EPI.</li><li><b>Responsividade</b>: chame e toque nos ombros.</li>' +
          '<li><b>Chame ajuda</b>: equipe, carrinho de emergência e desfibrilador/DEA.</li>' +
          '<li><b>Respiração e pulso</b> (carotídeo; braquial no lactente) ao mesmo tempo, em até 10 s.</li>' +
          '<li>Sem pulso ou respiração agônica (gasping): <b>inicie compressões</b> e toque em INICIAR.</li></ol></div>' +
        '<form class="form" id="pcr-f" onsubmit="return false"><div class="field"><span class="lbl">Paciente</span><div class="seg">' +
          '<label class="seg-opt"><input type="radio" name="pcr-m" value="adulto"' + (faixaPed() ? '' : ' checked') + '><span>Adulto</span></label>' +
          '<label class="seg-opt"><input type="radio" name="pcr-m" value="ped"' + (faixaPed() ? ' checked' : '') + '><span>Pediátrico</span></label></div></div>' +
          '<div class="field" id="pcr-pf"' + (faixaPed() ? '' : ' hidden') + '><label for="pcr-p">Peso (kg)</label><div class="input-wrap"><input id="pcr-p" type="text" inputmode="decimal" value="' + (pac.peso ? esc(String(pac.peso).replace('.', ',')) : '') + '"><span class="unit">kg</span></div><small>Sem peso? <a href="#/emergencia-ped">Estime pela idade em Emergência pediátrica</a>.</small></div>' +
        '</form><button class="btn pcr-start" id="pcr-go" type="button">▶ INICIAR PCR</button>' +
        '<div class="sec"><h3>O que o modo PCR faz</h3><p>Mostra a <b>próxima ação</b> do algoritmo conforme o ritmo, cronometra os ciclos de 2 min e a janela da adrenalina, calcula energia e doses (inclusive por peso), lista as causas reversíveis com a conduta, os papéis da equipe e os cuidados pós-RCE, e gera o registro para o prontuário.</p></div>' +
        '<div class="ref-btns"><a class="btn sm ghost" href="#/protocolo/pcr-adulto">📑 Protocolo PCR adulto</a><a class="btn sm ghost" href="#/protocolo/pcr-ped">🧸 Protocolo PCR pediátrica</a></div>' +
        '<p class="note">Apoio baseado nas diretrizes da AHA (ACLS/PALS) e da SBC. Use com o protocolo da instituição; não substitui o líder da reanimação.</p>';
      var f = document.getElementById('pcr-f');
      f.onchange = function () { document.getElementById('pcr-pf').hidden = f.querySelector('input[name=pcr-m]:checked').value !== 'ped'; };
      document.getElementById('pcr-go').onclick = function () {
        var modo = f.querySelector('input[name=pcr-m]:checked').value, peso = num(document.getElementById('pcr-p').value);
        if (modo === 'ped' && !(peso > 0)) { toast('Informe o peso da criança.', true); document.getElementById('pcr-p').focus(); return; }
        var agora = Date.now();
        store.set('pcr', { inicio: agora, ciclo: agora, nCiclos: 1, modo: modo, peso: modo === 'ped' ? peso : null, ritmo: null, ritmos: [], choquePendente: false, rce: false,
          ultimaAdr: null, nAdr: 0, nChoques: 0, nAmio: 0, eventos: [{ t: agora, txt: 'Início da PCR / RCP iniciada' }], causas: [] });
        beep(660, 0.2);
        viewPCR();
      };
      return;
    }
    // compatibilidade com registros antigos
    if (st.nAdr == null) st.nAdr = st.eventos.filter(function (e) { return /^Adrenalina/.test(e.txt); }).length;
    if (!st.ritmos) st.ritmos = [];
    if (!st.nCiclos) st.nCiclos = 1;

    var ped = st.modo === 'ped', doses = E.dosesPCR(ped, st.peso), en = ped ? E.energias(st.peso) : null;
    function salvar() { store.set('pcr', st); }
    function registrar(txt) { st.eventos.push({ t: Date.now(), txt: txt }); salvar(); renderLog(); tick(); }
    function energiaTxt() { var n = st.nChoques + 1; return ped ? fmt(n === 1 ? en.desf1 : en.desf2, 0) + ' J (' + (n === 1 ? '2' : '4') + ' J/kg)' : 'Bifásico 120–200 J (fabricante) · monofásico 360 J'; }
    var lidoTxt = ped ? fmt(st.peso * 1, 1) + ' mg (1 mg/kg)' : '1–1,5 mg/kg (2ª: 0,5–0,75 mg/kg)';
    var adrPrep = ped ? doses.adrenalina.txt : '1 mg = 1 mL da ampola 1 mg/mL, sem diluir, EV/IO em bolus + flush de 20 mL de SF e elevar o membro';
    var amioPrep = ped ? doses.amiodarona[0].txt : '300 mg = 2 ampolas de 150 mg/3 mL (6 mL) em bolus; 2ª dose 150 mg (1 ampola)';

    var acoes = st.rce
      ? '<div class="pcr-card pcr-pos"><h3>❤️ Cuidados pós-PCR (pós-RCE)</h3><ul class="checks">' + POS_RCE.map(function (t, i) { return '<li><label><input type="checkbox" data-pos="' + i + '"' + ((st.pos || []).indexOf(i) >= 0 ? ' checked' : '') + '> ' + esc(t) + '</label></li>'; }).join('') + '</ul>' +
        '<button class="btn danger" id="pcr-perdeu" type="button">💔 Perdeu pulso → retomar RCP</button></div>'
      : '<div class="pcr-ritmos" role="group" aria-label="Ritmo encontrado"><span class="pcr-lbl">Ritmo na checagem:</span>' +
          '<button type="button" class="rit rit-ch" data-rit="chocavel">⚡ FV / TV<small>sem pulso · chocável</small></button>' +
          '<button type="button" class="rit" data-rit="aesp">〰️ AESP<small>não chocável</small></button>' +
          '<button type="button" class="rit" data-rit="assistolia">➖ Assistolia<small>não chocável</small></button>' +
          '<button type="button" class="rit rit-ok" id="pcr-rce">❤️ Pulso<small>RCE</small></button></div>' +
        '<div class="pcr-card" id="pcr-ciclo"><div class="pcr-row"><span>Ciclo <b class="tab-num" id="pcr-ncic">' + st.nCiclos + '</b> de RCP (2 min)</span><b id="pcr-cic">02:00</b></div><div class="progress"><div class="bar" id="pcr-bar"></div></div>' +
          '<button class="btn ghost" id="pcr-ritmo" type="button">🔄 Novo ciclo sem mudar o ritmo</button></div>' +
        '<div class="pcr-card" id="pcr-adr"><div class="pcr-row"><span>💉 Adrenalina <small class="pcr-n" id="pcr-nadr"></small></span><b id="pcr-adr-st"></b></div><small>' + esc(adrPrep) + ' · a cada 3–5 min</small>' +
          '<button class="btn" id="pcr-adr-b" type="button">Registrar adrenalina</button></div>' +
        '<div class="pcr-grid">' +
          '<button class="btn warnb" id="pcr-choque" type="button">⚡ Choque<small id="pcr-choque-s"></small></button>' +
          '<button class="btn ghost" id="pcr-amio" type="button">💊 Amiodarona<small id="pcr-amio-s"></small></button>' +
          '<button class="btn ghost" id="pcr-lido" type="button">💊 Lidocaína<small>' + esc(lidoTxt) + '</small></button>' +
          '<button class="btn ghost" data-ev="Via aérea avançada instalada (confirmar com capnografia)" type="button">🫁 Via aérea avançada</button>' +
          '<button class="btn ghost" data-ev="Acesso venoso/IO obtido" type="button">🩸 Acesso IV/IO</button>' +
          '<button class="btn ghost" id="pcr-etco2" type="button">📈 EtCO₂<small>registrar valor</small></button>' +
          '<button class="btn ghost" id="pcr-outro" type="button">✏️ Outro evento</button>' +
          '<button class="btn ghost" id="pcr-metro" type="button">🎵 Metrônomo<small>110/min</small></button>' +
        '</div>';

    $app.innerHTML =
      '<div class="pcr-top"><div><small>Tempo total</small><b id="pcr-total">00:00</b></div><div class="pcr-mid"><small>Ritmo</small><b id="pcr-rit-atual">' + esc(st.rce ? 'RCE' : st.ritmo ? E.RITMOS[st.ritmo] : '—') + '</b></div><div><small>' + (ped ? 'Pediátrico · ' + fmt(st.peso, 1) + ' kg' : 'Adulto') + '</small><b id="pcr-clock"></b></div></div>' +
      (st.fim ? '' :
        '<div class="pcr-next" id="pcr-next"><small>PRÓXIMA AÇÃO</small><b id="pcr-next-t"></b><span id="pcr-next-x"></span></div>' +
        '<div class="pcr-cont"><span><b id="c-cic">' + st.nCiclos + '</b>ciclos</span><span><b id="c-adr">' + st.nAdr + '</b>adrenalinas</span><span><b id="c-ch">' + st.nChoques + '</b>choques</span><span><b id="c-am">' + st.nAmio + '</b>antiarrítm.</span></div>' +
        acoes +
        '<details class="pcr-card"><summary>✅ Qualidade da RCP</summary><ul class="pcr-list">' + QUALIDADE.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ul></details>' +
        '<details class="pcr-card"><summary>🧩 Causas reversíveis (5H e 5T) <small id="pcr-ncausas"></small></summary><div class="causas-l">' + E.CAUSAS.map(function (c, i) {
          return '<label class="causa"><input type="checkbox" data-c="' + i + '"' + (st.causas.indexOf(i) >= 0 ? ' checked' : '') + '><span><b>' + esc(c) + '</b><small>' + esc(CAUSAS_ACAO[i]) + '</small></span></label>';
        }).join('') + '</div></details>' +
        '<details class="pcr-card"><summary>💊 Drogas em situações especiais</summary>' + (ped ? '<p class="note">Pediatria: doses por peso em <a href="#/emergencia-ped">Emergência pediátrica</a>.</p>' : '') +
          '<div class="esp-l">' + ESPECIAIS.map(function (x) { return '<div class="esp"><b>' + esc(x[0]) + '</b>' + (ped ? '' : '<span class="esp-d">' + esc(x[1]) + '</span>') + '<small>' + esc(x[2]) + '</small><button type="button" class="linklike" data-esp="' + esc(x[0]) + (ped ? '' : ' — ' + esc(x[1])) + '">registrar</button></div>'; }).join('') + '</div></details>' +
        '<details class="pcr-card"><summary>👥 Papéis da equipe</summary><div class="papeis">' + PAPEIS.map(function (p) { return '<div><span>' + p[0] + '</span><b>' + esc(p[1]) + '</b><small>' + esc(p[2]) + '</small></div>'; }).join('') + '</div></details>' +
        '<button class="btn danger" id="pcr-fim" type="button">⏹ Encerrar PCR</button>') +
      '<h2>Registro</h2><ol class="pcr-log" id="pcr-log"></ol>' +
      (st.fim ? '<button class="btn" id="pcr-share" type="button">📤 Copiar/compartilhar resumo</button><button class="btn ghost" id="pcr-nova" type="button">Nova PCR (apagar registro)</button>' : '');

    var $ = function (id) { return document.getElementById(id); };
    function rel(t) { return E.mmss((t - st.inicio) / 1000); }
    function renderLog() {
      $('pcr-log').innerHTML = st.eventos.slice().reverse().map(function (e) {
        return '<li><b>' + rel(e.t) + '</b> <small>' + new Date(e.t).toLocaleTimeString('pt-BR') + '</small> ' + esc(e.txt) + '</li>';
      }).join('');
      if ($('pcr-choque-s')) {
        $('pcr-choque-s').textContent = energiaTxt();
        var a = ped ? doses.amiodarona[0] : doses.amiodarona[Math.min(st.nAmio, 1)];
        $('pcr-amio-s').textContent = (ped && st.nAmio >= 3) || (!ped && st.nAmio >= 2) ? 'doses máximas registradas' : a.txt;
      }
      if ($('c-adr')) { $('c-cic').textContent = st.nCiclos; $('c-adr').textContent = st.nAdr; $('c-ch').textContent = st.nChoques; $('c-am').textContent = st.nAmio; }
      if ($('pcr-ncausas')) $('pcr-ncausas').textContent = st.causas.length ? '· ' + st.causas.length + ' marcada' + (st.causas.length > 1 ? 's' : '') : '';
      if ($('pcr-rit-atual')) $('pcr-rit-atual').textContent = st.rce ? 'RCE' : st.ritmo ? E.RITMOS[st.ritmo] : '—';
      $app.querySelectorAll('[data-rit]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-rit') === st.ritmo); });
    }
    var ultimaAcao = null;
    function tick() {
      var agora = Date.now();
      $('pcr-total').textContent = E.mmss(((st.fim || agora) - st.inicio) / 1000);
      $('pcr-clock').textContent = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      if (st.fim) return;
      var pa = E.proximaAcao(st, agora);
      $('pcr-next').className = 'pcr-next n-' + pa.nivel;
      $('pcr-next-t').textContent = pa.titulo; $('pcr-next-x').textContent = pa.txt;
      if (ultimaAcao && pa.id !== ultimaAcao && (pa.nivel === 'bad' || pa.nivel === 'warn')) { beep(pa.nivel === 'bad' ? 990 : 740, 0.25); try { navigator.vibrate && navigator.vibrate(pa.nivel === 'bad' ? [250, 120, 250] : 200); } catch (e) { /* ok */ } }
      ultimaAcao = pa.id;
      if (st.rce) return;
      var dc = (agora - st.ciclo) / 1000, rest = 120 - dc;
      $('pcr-cic').textContent = rest > 0 ? E.mmss(rest) : '+' + E.mmss(-rest);
      $('pcr-bar').style.width = Math.min(100, dc / 120 * 100) + '%';
      $('pcr-ciclo').classList.toggle('alarm', rest <= 0);
      var sa = E.statusAdrenalina(st.ultimaAdr ? (agora - st.ultimaAdr) / 1000 : null);
      $('pcr-adr-st').textContent = sa.txt;
      $('pcr-adr').className = 'pcr-card adr-' + sa.fase;
      $('pcr-nadr').textContent = st.nAdr ? '· ' + st.nAdr + ' dose' + (st.nAdr > 1 ? 's' : '') : '';
    }
    function novoCiclo() { st.ciclo = Date.now(); st.nCiclos++; }

    renderLog(); tick();
    pararPCRTimers();
    if (!st.fim) pcrTimer = setInterval(function () { if (!document.getElementById('pcr-total')) { pararPCRTimers(); return; } tick(); }, 500);
    try { if (navigator.wakeLock && !st.fim) navigator.wakeLock.request('screen').then(function (w) { wakeLock = w; }).catch(function () {}); } catch (e) { /* ok */ }

    if (!st.fim) {
      $app.querySelectorAll('[data-c]').forEach(function (c) {
        c.onchange = function () {
          var i = +c.getAttribute('data-c');
          st.causas = st.causas.filter(function (x) { return x !== i; });
          if (c.checked) { st.causas.push(i); registrar('Causa considerada/tratada: ' + E.CAUSAS[i]); } else { salvar(); renderLog(); }
        };
      });
      $app.querySelectorAll('[data-esp]').forEach(function (b) { b.onclick = function () { registrar(b.getAttribute('data-esp')); toast('Registrado'); }; });
      $('pcr-fim').onclick = function () {
        ask({ titulo: 'Encerrar PCR', msg: 'Desfecho (opcional):', input: true, ph: 'Ex.: RCE sustentado, óbito constatado, transferido', ok: 'Encerrar', perigo: true }).then(function (r) {
          if (r === null) return;
          st.eventos.push({ t: Date.now(), txt: 'Encerramento' + (r.trim() ? ': ' + r.trim().slice(0, 200) : '') });
          st.fim = Date.now(); salvar(); pararPCRTimers(); viewPCR();
        });
      };
      if (st.rce) {
        $app.querySelectorAll('[data-pos]').forEach(function (c) { c.onchange = function () { var i = +c.getAttribute('data-pos'); st.pos = (st.pos || []).filter(function (x) { return x !== i; }); if (c.checked) st.pos.push(i); salvar(); }; });
        $('pcr-perdeu').onclick = function () { st.rce = false; st.ritmo = null; st.ciclo = Date.now(); st.nCiclos++; registrar('Perda de pulso — RCP retomada'); viewPCR(); };
        return;
      }
      $app.querySelectorAll('[data-rit]').forEach(function (b) {
        b.onclick = function () {
          var r = b.getAttribute('data-rit'), primeira = !st.ritmo && st.nCiclos === 1 && !st.ritmos.length;
          st.ritmo = r; st.ritmos.push(r); st.choquePendente = r === 'chocavel';
          if (!primeira) novoCiclo(); else st.ciclo = Date.now();
          registrar('Ritmo: ' + E.RITMOS[r] + (r === 'chocavel' ? ' — indicado choque' : ' — não chocável'));
        };
      });
      $('pcr-rce').onclick = function () { st.rce = true; st.choquePendente = false; registrar('RCE — retorno da circulação espontânea'); viewPCR(); };
      $('pcr-ritmo').onclick = function () { novoCiclo(); registrar('Checagem de ritmo / troca de compressor — novo ciclo'); };
      $('pcr-adr-b').onclick = function () { st.ultimaAdr = Date.now(); st.nAdr++; registrar('Adrenalina nº ' + st.nAdr + ' — ' + fmt(doses.adrenalina.mg, 3) + ' mg'); };
      $('pcr-choque').onclick = function () {
        var e = energiaTxt(); st.nChoques++; st.choquePendente = false; st.ciclo = Date.now();
        registrar('Choque nº ' + st.nChoques + (ped ? ' — ' + e : '') + ' · RCP retomada');
      };
      $('pcr-amio').onclick = function () {
        var a = ped ? doses.amiodarona[0] : doses.amiodarona[Math.min(st.nAmio, 1)];
        st.nAmio++; registrar('Amiodarona (dose ' + st.nAmio + ') — ' + fmt(a.mg, 3) + ' mg');
      };
      $('pcr-lido').onclick = function () { st.nAmio++; registrar('Lidocaína — ' + lidoTxt); };
      $app.querySelectorAll('[data-ev]').forEach(function (b) { b.onclick = function () { registrar(b.getAttribute('data-ev')); }; });
      $('pcr-etco2').onclick = function () { ask({ titulo: 'EtCO₂', msg: 'Valor medido na capnografia (mmHg):', input: true, ph: 'ex.: 18', ok: 'Registrar' }).then(function (t) { if (t && num(t) >= 0) registrar('EtCO₂ ' + num(t) + ' mmHg' + (num(t) < 10 ? ' — baixo: melhorar qualidade da RCP' : num(t) >= 35 ? ' — elevado: checar RCE' : '')); }); };
      $('pcr-outro').onclick = function () { ask({ titulo: 'Outro evento', input: true, ph: 'Ex.: intubação, bicarbonato 50 mEq', ok: 'Registrar' }).then(function (t) { if (t && t.trim()) registrar(t.trim().slice(0, 200)); }); };
      $('pcr-metro').onclick = function () {
        if (metroTimer) { clearInterval(metroTimer); metroTimer = null; this.classList.remove('on'); return; }
        beep(1200, 0.04); metroTimer = setInterval(function () { beep(1200, 0.04); }, 60000 / 110); this.classList.add('on');
      };
    } else {
      $('pcr-share').onclick = function () {
        var txt = 'Plantonista — registro de PCR (' + new Date(st.inicio).toLocaleDateString('pt-BR') + ')\n' +
          'Paciente: ' + (ped ? 'pediátrico, ' + fmt(st.peso, 1) + ' kg' : 'adulto') + '\nInício: ' + new Date(st.inicio).toLocaleTimeString('pt-BR') + ' · Duração: ' + E.mmss((st.fim - st.inicio) / 1000) +
          '\nRitmos: ' + (st.ritmos.length ? st.ritmos.map(function (r) { return E.RITMOS[r]; }).join(' → ') : 'não registrados') +
          '\nCiclos: ' + st.nCiclos + ' · Adrenalinas: ' + st.nAdr + ' · Choques: ' + st.nChoques + ' · Antiarrítmico: ' + st.nAmio +
          (st.causas.length ? '\nCausas consideradas: ' + st.causas.map(function (i) { return E.CAUSAS[i]; }).join(', ') : '') + '\n\n' +
          st.eventos.map(function (e) { return new Date(e.t).toLocaleTimeString('pt-BR') + ' (' + rel(e.t) + ') — ' + e.txt; }).join('\n') +
          '\n\nRegistro de apoio gerado pelo Plantonista; transcrever para o prontuário.';
        compartilharTexto(txt, 'Registro de PCR');
      };
      $('pcr-nova').onclick = function () { ask({ titulo: 'Nova PCR', msg: 'Apagar este registro de PCR? Copie o resumo antes, se ainda não copiou.', ok: 'Apagar', perigo: true }).then(function (sim) { if (sim) { store.set('pcr', null); viewPCR(); } }); };
    }
  }

  // ---- Sequência rápida de intubação ----
  function viewSRI() {
    setHeader('Intubação (SRI)', true);
    var E = window.Emergencia, pac = loadPaciente();
    var sel = store.get('sri', { pre: 'fentanil', lido: '', ind: 'etomidato', bnm: 'rocuronio' }); if (!('lido' in sel)) sel.lido = '';
    var concSel = store.get('sriConc', {});
    var seq = store.get('sriSeq', null);
    var GR = [
      { k: 'pre', titulo: 'Pré-tratamento', ops: [['fentanil', 'Fentanil'], ['', 'Nenhum']], dica: 'Atenua a resposta simpática; omitir em hipotensão/choque.' },
      { k: 'lido', titulo: 'Lidocaína (pré-tratamento opcional)', ops: [['', 'Não usar'], ['lidocaina', 'Lidocaína']], dica: 'Pode ser considerada no TCE com suspeita de hipertensão intracraniana e no broncoespasmo; evidência fraca — não é rotina.' },
      { k: 'ind', titulo: 'Indutor', ops: [['etomidato', 'Etomidato'], ['cetamina', 'Cetamina'], ['propofol', 'Propofol'], ['midazolam', 'Midazolam']], dica: 'Instável/choque: cetamina ou etomidato. Broncoespasmo: cetamina. Estável: propofol.' },
      { k: 'bnm', titulo: 'Bloqueador neuromuscular', ops: [['rocuronio', 'Rocurônio'], ['succinilcolina', 'Succinilcolina']], dica: 'Hipercalemia, queimado/esmagamento > 24 h, doença neuromuscular: usar rocurônio.' }
    ];
    $app.innerHTML =
      '<p class="lead">Escolha as drogas e as ampolas disponíveis: o app calcula dose e volume e guia a sequência com cronômetro.</p>' +
      '<form class="form" id="sri-f" onsubmit="return false" autocomplete="off">' +
        '<div class="field two"><div><label for="sri-p">Peso</label><div class="input-wrap"><input id="sri-p" type="text" inputmode="decimal" value="' + (pac.peso ? esc(String(pac.peso).replace('.', ',')) : '70') + '"><span class="unit">kg</span></div></div>' +
        '<div><label for="sri-a">Altura</label><div class="input-wrap"><input id="sri-a" type="text" inputmode="decimal" value="' + (pac.altura ? esc(String(pac.altura).replace('.', ',')) : '') + '" placeholder="p/ ventilação"><span class="unit">cm</span></div></div></div>' +
        '<div class="field"><span class="lbl">Paciente</span><div class="seg"><label class="seg-opt"><input type="radio" name="sri-m" value="a"' + (faixaPed() ? '' : ' checked') + '><span>Adulto</span></label><label class="seg-opt"><input type="radio" name="sri-m" value="p"' + (faixaPed() ? ' checked' : '') + '><span>Pediátrico</span></label></div></div>' +
        '<div class="field" id="sri-sx"><span class="lbl">Sexo (peso predito)</span><div class="seg"><label class="seg-opt"><input type="radio" name="sri-s" value="m"' + (pac.sexo === 'm' ? ' checked' : '') + '><span>Masculino</span></label><label class="seg-opt"><input type="radio" name="sri-s" value="f"' + (pac.sexo === 'f' ? ' checked' : '') + '><span>Feminino</span></label></div></div>' +
        '<div class="field" id="sri-idw" hidden><label for="sri-id">Idade</label><div class="input-wrap"><input id="sri-id" type="text" inputmode="decimal" value=""><span class="unit">anos</span></div></div>' +
      '</form>' +
      '<h2>0 · Quando intubar</h2><div class="sec"><ul class="howto">' + E.IOT_INDICACOES.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
        '<details class="sri-det"><summary>Preditores de via aérea difícil (LEMON)</summary><ul class="howto">' + E.IOT_PREDITORES.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul><p class="note">Via aérea difícil prevista: chamar ajuda experiente e preparar o plano de resgate antes de começar.</p></details></div>' +
      '<h2>1 · Preparar (SOAP-ME)</h2><div class="sec chk"><div class="chips col">' +
        ['Sucção testada e ao alcance', 'Oxigênio: pré-oxigenação por 3 min (máscara com reservatório ou VNI)', 'Via aérea: laringoscópio testado, cânulas (tamanho e ½ menor), fio-guia, bougie, dispositivo supraglótico de resgate',
         'Posição: alinhamento orelha–esterno, cabeceira elevada', 'Monitorização: ECG, PA, SpO₂ e capnografia', 'Medicações aspiradas, rotuladas e acesso venoso pérvio; vasopressor à mão'].map(function (t, i) {
          return '<label class="chk-i"><input type="checkbox" id="sri-c' + i + '"><span>' + esc(t) + '</span></label>'; }).join('') + '</div></div>' +
      '<h2>2 · Escolher drogas e ampolas</h2><div class="sec sri-cen" id="sri-cen"></div><div id="sri-esc"></div>' +
      '<h2>3 · Sequência</h2><div id="sri-seq"></div>' +
      '<h2>4 · Ventilação mecânica inicial</h2><div id="sri-vent"></div>' +
      '<h2>Plano se a intubação falhar</h2><div class="sri-plano">' + E.IOT_PLANO.map(function (x) { return '<div><b>' + x[0] + '</b><span><strong>' + esc(x[1]) + '</strong><small>' + esc(x[2]) + '</small></span></div>'; }).join('') + '</div>' +
      '<h2>5 · Depois de intubar</h2><div class="sec"><ul class="howto">' +
        '<li>Confirmar com capnografia (onda contínua) e ausculta; observar expansão torácica.</li><li>Fixar a cânula e anotar a marca na rima labial.</li>' +
        '<li>Iniciar sedoanalgesia contínua (o bloqueador dura mais que o indutor).</li><li>Raio X de tórax; gasometria em 30–60 min; ajustar o ventilador.</li>' + [E.IOT_POS[0], E.IOT_POS[2], E.IOT_POS[3]].map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
        '<a class="btn ghost" href="#/infusao/fentanil">🫀 Sedação contínua (fentanil, midazolam, propofol)</a></div>' +
      '<p class="note">Fontes: MSD Manuals (medicamentos para intubação); Brown CA, Sakles JC, Mick NW — The Walls Manual of Emergency Airway Management (pré-tratamento com lidocaína); Robinson N, Clancy M. Emerg Med J 2001;18:453-7 (lidocaína no TCE: evidência insuficiente); protocolo de via aérea HCFMUSP; WikEM; Diretrizes Brasileiras de Ventilação Mecânica AMIB/SBPT 2013 (atualização em andamento desde 2023); protocolo ARDSNet. Doses de referência — siga o protocolo do serviço e a decisão da equipe médica.</p>';

    function pesoAtual() { return num(document.getElementById('sri-p').value); }
    function ped() { return document.querySelector('input[name=sri-m]:checked').value === 'p'; }
    function doseDe(id) {
      var r = E.sriDoses(pesoAtual(), ped());
      return r ? r.filter(function (x) { return x.id === id; })[0] : null;
    }
    function apsDe(id) {
      var vistos = {};
      return window.Apresentacoes.lista(id).filter(function (a) { var k = (a.qtd / a.vol).toFixed(6); if (vistos[k]) return false; vistos[k] = 1; return true; })
        .map(function (a) { return { rot: fmt(a.qtd / a.vol, 2) + ' ' + a.u + '/mL — ' + a.rot.replace(/\s*\(.*?\)\s*/g, ' ').trim(), qtd: a.qtd, u: a.u, vol: a.vol }; });
    }
    function concDe(id) {
      var aps = apsDe(id), c = concSel[id];
      if (c > 0) return c;
      var x = E.SRI.filter(function (s) { return s.id === id; })[0];
      return x ? x.conc : (aps[0] ? aps[0].qtd / aps[0].vol : 1);
    }
    function linhaDroga(id) {
      var x = doseDe(id);
      if (!x) return '<p class="note">Informe o peso.</p>';
      var c = concDe(id), aps = apsDe(id);
      return '<div class="sri-dose"><div><b>' + fmt(x.dose, 1) + ' ' + x.u + '</b><small>' + fmt(x.porKg, 2) + ' ' + x.u + '/kg' + (x.limitado ? ' · dose máx.' : '') + '</small></div>' +
        '<div class="sri-ml"><b>' + fmt(x.dose / c, 1) + ' mL</b><small>de ' + fmt(c, 2) + ' ' + x.u + '/mL</small></div></div>' +
        (aps.length ? '<div class="ap-chips">' + aps.map(function (a) {
          var ac = a.qtd / a.vol;
          return '<button type="button" class="ap-chip' + (Math.abs(ac - c) < 1e-9 ? ' on' : '') + '" data-sc="' + id + '" data-v="' + ac + '">' + esc(a.rot) + '</button>';
        }).join('') + '</div>' : '') +
        '<p class="note">' + esc(x.obs) + '</p>' + sriInfoHtml(id);
    }
    function sriInfoHtml(id) {
      var i = E.SRI_INFO[id]; if (!i) return '';
      return '<div class="sri-info"><div class="sri-t"><span>⏱ Início <b>' + esc(i.inicio) + '</b></span><span>⌛ Duração <b>' + esc(i.duracao) + '</b></span></div>' +
        '<div class="sri-ind ok"><b>✅ Indicações</b><ul>' + i.ind.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>' +
        '<div class="sri-ind bad"><b>⛔ Evitar / cautela</b><ul>' + i.evitar.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div></div>';
    }
    function renderCenario() {
      var cid = store.get('sriCen', ''), c = E.SRI_CENARIOS.filter(function (x) { return x.id === cid; })[0];
      document.getElementById('sri-cen').innerHTML = '<h3>🎯 Cenário clínico</h3><p class="note">Escolha o cenário para ver a sugestão de drogas e os cuidados. A decisão final é da equipe médica.</p><div class="sri-cens">' +
        E.SRI_CENARIOS.map(function (x) { return '<button type="button" class="pill' + (x.id === cid ? ' on' : '') + '" data-cen="' + x.id + '" aria-pressed="' + (x.id === cid) + '">' + esc(x.nome) + '</button>'; }).join('') + '</div>' +
        (c ? '<div class="sri-cen-box"><b>' + esc(c.nome) + '</b><p>Sugestão: ' + ['pre', 'lido', 'ind', 'bnm'].filter(function (k) { return c.sel[k]; }).map(function (k) { return esc(E.SRI.filter(function (d) { return d.id === c.sel[k]; })[0].nome); }).join(' + ') + '</p><ul>' +
          c.notas.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul><button type="button" class="btn sm" id="sri-aplicar">Usar esta sugestão</button></div>' : '');
      document.querySelectorAll('[data-cen]').forEach(function (b) { b.onclick = function () { store.set('sriCen', b.getAttribute('data-cen') === cid ? '' : b.getAttribute('data-cen')); renderCenario(); }; });
      var ap = document.getElementById('sri-aplicar'); if (ap) ap.onclick = function () { Object.keys(c.sel).forEach(function (k) { sel[k] = c.sel[k]; }); store.set('sri', sel); renderEscolha(); renderSeq(); toast('Sugestão aplicada — confira doses e ampolas'); };
    }
    function renderEscolha() {
      document.getElementById('sri-esc').innerHTML = GR.map(function (g) {
        return '<div class="sec sri-g"><h3>' + esc(g.titulo) + '</h3><div class="seg">' + g.ops.map(function (o) {
          return '<label class="seg-opt"><input type="radio" name="sg-' + g.k + '" value="' + o[0] + '"' + (sel[g.k] === o[0] ? ' checked' : '') + '><span>' + esc(o[1]) + '</span></label>';
        }).join('') + '</div><p class="note">💡 ' + esc(g.dica) + '</p>' + (sel[g.k] ? linhaDroga(sel[g.k]) : '') + '</div>';
      }).join('');
      document.querySelectorAll('#sri-esc input[type=radio]').forEach(function (r) {
        r.onchange = function () { sel[r.name.slice(3)] = r.value; store.set('sri', sel); renderEscolha(); renderSeq(); };
      });
      document.querySelectorAll('#sri-esc [data-sc]').forEach(function (b) {
        b.onclick = function () { concSel[b.getAttribute('data-sc')] = +b.getAttribute('data-v'); store.set('sriConc', concSel); renderEscolha(); renderSeq(); };
      });
    }
    function passos() {
      var p = [], d;
      p.push({ t: 0, txt: 'Pré-oxigenar com O₂ a 100% por 3 min; posicionar; checar o material' });
      if (sel.pre && (d = doseDe(sel.pre))) p.push({ t: 0, txt: 'Fentanil ' + fmt(d.dose, 0) + ' mcg (' + fmt(d.dose / concDe(sel.pre), 1) + ' mL) EV lento' });
      if (sel.lido && (d = doseDe(sel.lido))) p.push({ t: 0, txt: 'Lidocaína ' + fmt(d.dose, 0) + ' mg (' + fmt(d.dose / concDe(sel.lido), 1) + ' mL) EV — 2 a 3 min antes da laringoscopia' });
      if (sel.ind && (d = doseDe(sel.ind))) p.push({ t: 180, txt: d.nome + ' ' + fmt(d.dose, 1) + ' mg (' + fmt(d.dose / concDe(sel.ind), 1) + ' mL) EV' });
      if (sel.bnm && (d = doseDe(sel.bnm))) p.push({ t: 180, txt: d.nome + ' ' + fmt(d.dose, 0) + ' mg (' + fmt(d.dose / concDe(sel.bnm), 1) + ' mL) EV logo após o indutor' });
      p.push({ t: sel.bnm === 'succinilcolina' ? 225 : 240, txt: 'Aguardar relaxamento (' + (sel.bnm === 'succinilcolina' ? '45 s; fasciculações cessam' : '60 s') + ') → laringoscopia e intubação' });
      p.push({ t: 300, txt: 'Confirmar com capnografia e ausculta; fixar a cânula; iniciar ventilação' });
      return p;
    }
    var timer = null;
    function renderSeq() {
      var ps = passos(), el = document.getElementById('sri-seq');
      if (!pesoAtual()) { el.innerHTML = '<p class="note">Informe o peso.</p>'; return; }
      var decor = seq ? (Date.now() - seq.inicio) / 1000 : null;
      el.innerHTML = '<div class="sec">' + (seq ? '<div class="pcr-row"><span>Tempo desde o início</span><b id="sri-tm">' + E.mmss(decor) + '</b></div>' : '') +
        '<ol class="steps sri-steps">' + ps.map(function (p, i) {
          var ativo = seq && decor >= p.t && (i === ps.length - 1 || decor < ps[i + 1].t);
          var feito = seq && seq.feitos && seq.feitos[i];
          return '<li class="' + (ativo ? 'now' : '') + (feito ? ' done' : '') + '"><small>' + E.mmss(p.t) + '</small> ' + esc(p.txt) +
            (seq && !feito ? ' <button type="button" class="btn sm ghost" data-feito="' + i + '">Feito</button>' : feito ? ' <small>✓ ' + esc(feito) + '</small>' : '') + '</li>';
        }).join('') + '</ol>' +
        (seq ? '<div class="ask-row"><button class="btn" type="button" id="sri-copy">📋 Copiar registro</button><button class="btn ghost" type="button" id="sri-reset">Nova sequência</button></div>'
             : '<button class="btn pcr-start" type="button" id="sri-go">▶ Iniciar sequência (cronômetro)</button>') + '</div>';
      var go = document.getElementById('sri-go');
      if (go) go.onclick = function () { seq = { inicio: Date.now(), feitos: {} }; store.set('sriSeq', seq); beep(660, 0.2); renderSeq(); tick(); };
      el.querySelectorAll('[data-feito]').forEach(function (b) {
        b.onclick = function () { seq.feitos[b.getAttribute('data-feito')] = new Date().toLocaleTimeString('pt-BR'); store.set('sriSeq', seq); renderSeq(); };
      });
      var cp = document.getElementById('sri-copy');
      if (cp) cp.onclick = function () {
        compartilharTexto('Plantonista — intubação em sequência rápida (' + new Date(seq.inicio).toLocaleDateString('pt-BR') + ')\nPeso: ' + fmt(pesoAtual(), 1) + ' kg\n' +
          ps.map(function (p, i) { return (seq.feitos[i] ? seq.feitos[i] : '—') + ' · ' + p.txt; }).join('\n') + '\n\nRegistro de apoio; transcrever para o prontuário.', 'Registro da intubação');
      };
      var rs = document.getElementById('sri-reset');
      if (rs) rs.onclick = function () { ask({ titulo: 'Nova sequência', msg: 'Apagar o registro desta sequência?', ok: 'Apagar', perigo: true }).then(function (s) { if (s) { seq = null; store.set('sriSeq', null); renderSeq(); } }); };
    }
    var ultimoPasso = -1;
    function tick() {
      if (pcrTimer) clearInterval(pcrTimer);
      pcrTimer = setInterval(function () {
        if (!seq) return;
        var decor = (Date.now() - seq.inicio) / 1000, ps = passos();
        var idx = ps.reduce(function (a, p, i) { return decor >= p.t ? i : a; }, 0);
        if (idx !== ultimoPasso) { if (ultimoPasso >= 0) { beep(880, 0.25); try { navigator.vibrate && navigator.vibrate(200); } catch (e) { /* ok */ } } ultimoPasso = idx; renderSeq(); }
        var tm = document.getElementById('sri-tm'); if (tm) tm.textContent = E.mmss(decor);
      }, 500);
    }
    function renderVent() {
      var v = E.ventInicial({ ped: ped(), idadeMeses: num(document.getElementById('sri-id').value) * 12, altura: num(document.getElementById('sri-a').value),
        sexo: (document.querySelector('input[name=sri-s]:checked') || {}).value, peso: pesoAtual() });
      var el = document.getElementById('sri-vent');
      if (!v) { el.innerHTML = '<div class="result empty">' + (ped() ? 'Informe o peso.' : 'Informe altura e sexo para calcular o peso predito.') + '</div>'; return; }
      el.innerHTML = resultsHtml({ results: [
        { label: 'Volume corrente', value: fmt(v.vc[0], 0) + '–' + fmt(v.vc[1], 0), unit: 'mL', main: true, sub: '6–8 mL/kg do ' + v.baseTipo + ' (' + fmt(v.pesoBase, 1) + ' kg). Protetor: ' + fmt(v.vcProtetor, 0) + ' mL (6 mL/kg)' },
        { label: 'Frequência respiratória', value: v.fr[0] + '–' + v.fr[1], unit: 'irpm', sub: 'Ajustar pela capnografia e gasometria' },
        { label: 'PEEP inicial', value: String(v.peep), unit: 'cmH₂O' },
        { label: 'FiO₂ inicial', value: String(v.fio2Inicial), unit: '%', sub: 'Reduzir para manter SpO₂ ' + v.metas.spo2 },
        { label: 'Metas de segurança', value: 'Pplat ' + v.metas.pplat, sub: 'Driving pressure (Pplat − PEEP) ' + v.metas.driving + ' · relação I:E 1:2 a 1:3' }
      ] });
    }
    var form = document.getElementById('sri-f');
    function syncPed() {
      document.getElementById('sri-sx').hidden = ped();
      document.getElementById('sri-idw').hidden = !ped();
    }
    form.addEventListener('input', function () { renderEscolha(); renderSeq(); renderVent(); });
    form.addEventListener('change', function () { syncPed(); renderEscolha(); renderSeq(); renderVent(); });
    syncPed(); renderCenario(); renderEscolha(); renderSeq(); renderVent();
    if (seq) tick();
  }

  // ---- Hipodermóclise ----
  function viewHipo() {
    setHeader('Hipodermóclise', true);
    var E = window.Emergencia;
    var lista = function (st) {
      return D.DRUGS.filter(function (d) { return B.HIPO[d.id] && B.HIPO[d.id].st === st; }).sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); })
        .map(function (d) { return '<a class="card" href="#/droga/' + esc(d.id) + '"><span class="card-ic">' + (st === 'sim' ? '✅' : st === 'nao' ? '⛔' : '⚠️') + '</span><span class="card-t"><b>' + esc(d.nome) + '</b><small>' + esc(B.HIPO[d.id].txt) + '</small></span><span class="chev">›</span></a>'; }).join('');
    };
    $app.innerHTML =
      '<p class="lead">Infusão de líquidos e medicamentos pela via subcutânea — muito usada no domicílio, em idosos e em cuidados paliativos.</p>' +
      '<h2>💧 Hidratação por hipodermóclise</h2><form class="form" id="hp-f" onsubmit="return false" autocomplete="off">' +
        '<div class="field"><label for="hp-v">Volume prescrito</label><div class="input-wrap"><input id="hp-v" type="text" inputmode="decimal" value="1000"><span class="unit">mL</span></div></div>' +
        '<div class="field"><label for="hp-h">Em quantas horas</label><div class="input-wrap"><input id="hp-h" type="text" inputmode="decimal" value="24"><span class="unit">h</span></div></div>' +
        '<div class="field"><label for="hp-s">Número de sítios de punção</label><div class="input-wrap"><input id="hp-s" type="text" inputmode="numeric" value="1"><span class="unit">sítios</span></div></div>' +
      '</form><div id="hp-out" aria-live="polite"></div>' +
      '<div class="sec"><h3>📏 Regras gerais</h3><ul class="howto">' +
        '<li>Soluções: SF 0,9% ou SG 5% (preferir isotônicas; SG 5% pode ser associado a SF).</li>' +
        '<li>Volume: até <b>1.500 mL em 24 h por sítio</b> (≈ 62,5 mL/h); para mais volume, usar 2 sítios.</li>' +
        '<li>No máximo <b>3 medicamentos compatíveis</b> por sítio; dexametasona e omeprazol em sítio exclusivo.</li>' +
        '<li>Locais: abdômen, face anterior/lateral da coxa, região subclavicular, deltoide e escapular (conforme volume).</li>' +
        '<li>Preferir cateter flexível (não agulhado); lavar com 1–2 mL de SF entre medicamentos; observar edema, dor e hiperemia.</li>' +
        '<li>Não usar: eletrólitos concentrados, soluções hipertônicas, AINEs, diazepam (risco de necrose).</li></ul></div>' +
      '<h2>✅ Descritos em hipodermóclise</h2><div class="list">' + lista('sim') + '</div>' +
      '<h2>⛔ Não usar por via SC</h2><div class="list">' + lista('nao') + '</div>' +
      '<h2>⚠️ Fontes divergem</h2><div class="list">' + lista('diverge') + '</div>' +
      '<p class="note">Diluições e tempos variam entre instituições e o uso SC de muitos medicamentos é off-label. Siga a tabela de hipodermóclise do seu serviço. Fontes: Guia SBGG/ANCP “O uso da via subcutânea em geriatria e cuidados paliativos” (2ª ed., 2017); <a href="https://guiafarmaceutico.hospitalsaocamilosp.org.br/storags/2026/06/Tabela-hipodermoclise.pdf" target="_blank" rel="noopener">tabela de hipodermóclise — Hospital São Camilo SP</a>; revisão Infarma (CFF, 2023).</p>';
    function run() {
      var r = E.hipodermoclise(num(document.getElementById('hp-v').value), num(document.getElementById('hp-h').value), Math.floor(num(document.getElementById('hp-s').value)));
      var out = document.getElementById('hp-out');
      if (!r) { out.innerHTML = resultsHtml(null); return; }
      var warns = [];
      if (r.acimaVelocidade || r.acimaVolume) warns.push('Acima do limite por sítio (62,5 mL/h ou 1.500 mL/24 h). Use pelo menos ' + r.sitiosNecessarios + ' sítios ou aumente o tempo.');
      out.innerHTML = resultsHtml({ results: [
        { label: 'Vazão total', value: fmt(r.mlh, 1), unit: 'mL/h', main: true, sub: fmt(Math.round(r.gts), 0) + ' gts/min (macrogotas) · ' + fmt(Math.round(r.mlh), 0) + ' mcgts/min' },
        { label: 'Por sítio', value: fmt(r.porSitio, 1), unit: 'mL/h', sub: fmt(r.porSitio24, 0) + ' mL em 24 h por sítio' }
      ], warns: warns });
    }
    document.getElementById('hp-f').addEventListener('input', run);
    run();
  }

  // ---- Os 9 certos antes de registrar ----
  var NOVE_CERTOS = ['Paciente certo — conferir nome completo e identificação', 'Medicamento certo — conferir nome com a prescrição e alergias', 'Via certa', 'Hora certa', 'Dose certa — conferir o cálculo e a unidade',
    'Forma certa — apresentação e preparo adequados à via', 'Orientação certa — paciente/família orientados', 'Registro certo — horário e assinatura no prontuário', 'Resposta certa — observar efeito e reações'];
  function confirmar9Certos(nome) {
    return new Promise(function (resolve) {
      var w = document.createElement('div');
      w.className = 'modal';
      w.innerHTML = '<div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="nc-t"><h2 id="nc-t">Os 9 certos — ' + esc(nome) + '</h2>' +
        '<div class="chips col">' + NOVE_CERTOS.map(function (t, i) { return '<label class="chk-i"><input type="checkbox" id="nc-' + i + '"><span>' + esc(t) + '</span></label>'; }).join('') + '</div>' +
        '<div class="ask-row"><button class="btn ghost" type="button" id="nc-no">Cancelar</button><button class="btn" type="button" id="nc-ok" disabled>Registrar (0/9)</button></div></div>';
      document.body.appendChild(w);
      var ok = w.querySelector('#nc-ok');
      w.addEventListener('change', function () { var n = w.querySelectorAll('input:checked').length; ok.disabled = n < 9; ok.textContent = 'Registrar (' + n + '/9)'; });
      function fim(v) { w.remove(); resolve(v); }
      w.querySelector('#nc-no').onclick = function () { fim(false); };
      ok.onclick = function () { fim(true); };
      w.querySelector('#nc-0').focus();
    });
  }

  // ---- Protocolos ----
  var CALC_PROT = { sepse: ['#/infusao/noradrenalina', '🫀 Noradrenalina em mL/h'], cad: ['#/infusao/insulina', '🫀 Insulina em bomba'], hipona: ['#/calc/adrogue', '🧂 Correção de sódio'],
    queimados: ['#/calc/parkland', '🔥 Calculadora de Parkland'], 'choque-hipo': ['#/choque', '🩸 Checklist rápido do choque'], convulsao: ['#/emergencia-ped', '👶 Doses pediátricas de emergência'],
    tep: ['#/infusao/heparina', '🫀 Heparina em bomba'], 'emerg-has': ['#/infusao/nitroprussiato', '🫀 Nitroprussiato em mL/h'], eap: ['#/infusao/nitroglicerina', '🫀 Nitroglicerina em mL/h'],
    hipok: ['#/calc/reposicao-k', '🔋 Reposição de potássio (KCl EV)'], intox: ['#/compatibilidade', '🔗 Interações'],
    'pcr-adulto': ['#/pcr', '🚨 Abrir o Modo PCR'], bradicardia: ['#/infusao/dopamina', '🫀 Dopamina em mL/h'], taquicardia: ['#/droga/adenosina', '💊 Adenosina: preparo'],
    'trauma-xabcde': ['#/droga/tranexamico', '💊 Ácido tranexâmico: preparo'], tce: ['#/escala/glasgow', '📋 Escala de Glasgow'], ehh: ['#/calc/sodio-corrigido', '🧂 Sódio corrigido pela glicemia'],
    dengue: ['#/calc/holliday', '🍼 Hidratação de manutenção (criança)'], 'reanimacao-neonatal': ['#/emergencia-ped', '👶 Emergência pediátrica'], quedas: ['#/escala/morse', '📋 Escala de Morse'],
    'seguranca-paciente': ['#/escala/braden', '📋 Escala de Braden'], 'tev-profilaxia': ['#/droga/enoxaparina', '💊 Enoxaparina: preparo'] };
  function nomeMed(id) {
    var d = D.DRUGS.filter(function (x) { return x.id === id; })[0];
    if (d) return d.nome;
    var x = BX.EXTRAS.filter(function (e) { return e.id === id; })[0];
    return x ? x.nome : id;
  }
  function protocolosDoMed(id) {
    return PR.PROTOCOLOS.filter(function (p) { return p.secoes.some(function (s) { return s.tipo === 'meds' && s.itens.some(function (i) { return i[0] === id; }); }); });
  }
  function protRelHtml(id) {
    var ps = protocolosDoMed(id);
    return ps.length ? '<div class="sec"><h3>📑 Protocolos em que aparece</h3><p>' + ps.map(function (p) { return '<a href="#/protocolo/' + p.id + '">' + esc(p.nome) + '</a>'; }).join(' · ') + '</p></div>' : '';
  }
  var CONF_ST = { ok: ['ok', '✅ Conferida com a fonte'], ajustado: ['info', '🛠️ Conferida e corrigida'], parcial: ['warn', '⚠️ Conferida em parte'], 'sem-fonte': ['bad', '❔ Sem fonte oficial automática'] };
  function confHtml(id) {
    var c = BX.CONFERENCIA && BX.CONFERENCIA[id];
    if (!c) return '';
    var st = CONF_ST[c.st] || CONF_ST['sem-fonte'];
    return '<div class="sec"><h3>📚 Conferência da ficha</h3><p><span class="badge ' + st[0] + '">' + st[1] + '</span> <small>em ' + esc(fmtData(BX.CONF_DATA)) + '</small></p>' +
      (c.nota ? '<p>' + esc(c.nota) + '</p>' : '') +
      (c.fontes.length ? '<ul class="fontes">' + c.fontes.map(function (f) {
        var url = f[1].charAt(0) === '/' ? PR.urlMsd(f[1]) : f[1];
        return '<li><a target="_blank" rel="noopener" href="' + esc(url) + '">' + esc(f[0]) + '</a></li>';
      }).join('') + '</ul>' : '') +
      '<p class="note">Conferência automatizada da posologia com bulas oficiais (FDA/DailyMed, em inglês) e o Manual MSD. Não substitui a bula brasileira nem a revisão de um farmacêutico. <a href="#/conferencia">Ver relatório</a></p></div>';
  }
  function fmtData(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; }

  function viewConferencia() {
    setHeader('Conferência das fichas', true);
    var C2 = BX.CONFERENCIA || {}, ids = Object.keys(C2);
    var cont = {}; ids.forEach(function (k) { cont[C2[k].st] = (cont[C2[k].st] || 0) + 1; });
    var filtro = store.get('confFiltro', 'ajustado');
    var ordem = ['ajustado', 'parcial', 'sem-fonte', 'ok'];
    function nomeX(k) { var x = BX.EXTRAS.filter(function (e) { return e.id === k; })[0]; return x ? x.nome : k; }
    $app.innerHTML = '<p class="lead">As ' + ids.length + ' fichas resumidas tiveram a posologia comparada, uma a uma, com a bula oficial americana (FDA/DailyMed) e, quando não havia bula, com o Manual MSD. Conferência de ' + esc(fmtData(BX.CONF_DATA)) + '.</p>' +
      '<div class="chipnav">' + ordem.map(function (st) {
        return '<button type="button" class="chipnav-b' + (st === filtro ? ' on' : '') + '" data-f="' + st + '">' + CONF_ST[st][1] + ' (' + (cont[st] || 0) + ')</button>';
      }).join('') + '</div>' +
      '<div class="list">' + ids.filter(function (k) { return C2[k].st === filtro; }).sort(function (a, b) { return nomeX(a).localeCompare(nomeX(b)); }).map(function (k) {
        return card('#/droga/' + k, '💊', nomeX(k), C2[k].nota || (C2[k].fontes[0] ? C2[k].fontes[0][0] : ''));
      }).join('') + '</div>' +
      '<p class="disclaimer">As bulas da FDA refletem o registro nos EUA; doses, apresentações e indicações podem diferir no Brasil. Para uso profissional, confira a bula da Anvisa e peça a revisão de um farmacêutico.</p>';
    Array.prototype.forEach.call($app.querySelectorAll('[data-f]'), function (b) {
      b.addEventListener('click', function () { store.set('confFiltro', b.getAttribute('data-f')); viewConferencia(); });
    });
  }

  function msdLinkHtml(nome) {
    var termo = String(nome).replace(/\(.*?\)/g, '').replace(/\s[\d,]+\s?%/, '').trim();
    return '<a class="btn sm ghost" target="_blank" rel="noopener" href="' + esc(PR.buscaMsd(termo)) + '">📘 Buscar no Manual MSD</a>';
  }

  // ---- Módulos por área ----
  function drogaInfo(id) {
    var d = D.DRUGS.filter(function (x) { return x.id === id; })[0];
    if (d) return { id: id, nome: d.nome, desc: d.classe, ic: '💊' };
    var x = BX.EXTRAS.filter(function (e) { return e.id === id; })[0];
    return x ? { id: id, nome: x.nome, desc: x.classe, ic: '📄' } : null;
  }
  function viewModulo(id) {
    var m = MOD.MODULOS.filter(function (x) { return x.id === id; })[0];
    if (!m) return viewNotFound();
    setHeader(m.nome, true);
    var ps = m.protocolos.map(function (k) { return PR.PROTOCOLOS.filter(function (p) { return p.id === k; })[0]; }).filter(Boolean);
    var cs = m.calcs.map(function (k) { return CALCS.filter(function (c) { return c.id === k; })[0]; }).filter(Boolean);
    var es = m.escalas.map(function (k) { return D.SCALES.filter(function (sc) { return sc.id === k; })[0]; }).filter(Boolean);
    var ids = m.drogas.slice();
    (m.cats || []).forEach(function (c) { BX.EXTRAS.forEach(function (x) { if (x.cat === c && ids.indexOf(x.id) < 0) ids.push(x.id); }); });
    var ds = ids.map(drogaInfo).filter(Boolean).sort(function (a, b) { return a.nome.localeCompare(b.nome); });
    var secs = [['m-atalhos', '⚡ Atalhos', m.atalhos.length], ['m-prot', '📑 Protocolos', ps.length], ['m-calc', '🧮 Cálculos', cs.length], ['m-drog', '💊 Medicamentos', ds.length], ['m-esc', '📋 Escalas', es.length]]
      .filter(function (x) { return x[2]; });
    $app.innerHTML = '<div class="head-row"><p class="lead">' + esc(m.desc) + '.</p>' + favButton('mod:' + m.id) + '</div>' +
      '<div class="chipnav">' + secs.map(function (x) { return '<button type="button" class="chipnav-b" data-go="' + x[0] + '">' + x[1] + ' (' + x[2] + ')</button>'; }).join('') + '</div>' +
      (m.atalhos.length ? '<h2 id="m-atalhos">⚡ Atalhos</h2><div class="list">' + m.atalhos.map(function (a) { return card(a[0], a[1], a[2], a[3]); }).join('') + '</div>' : '') +
      (ps.length ? '<h2 id="m-prot">📑 Protocolos</h2><div class="list">' + ps.map(function (p) { return card('#/protocolo/' + p.id, p.icon, p.nome, p.resumo, 'prot:' + p.id); }).join('') + '</div>' : '') +
      (cs.length ? '<h2 id="m-calc">🧮 Cálculos</h2><div class="list">' + cs.map(function (c) { return card('#/calc/' + c.id, c.icon, c.title, c.desc, 'calc:' + c.id); }).join('') + '</div>' : '') +
      (ds.length ? '<h2 id="m-drog">💊 Medicamentos</h2><div class="list">' + ds.map(function (d) { return card('#/droga/' + d.id, d.ic, d.nome, d.desc, 'droga:' + d.id); }).join('') + '</div>' : '') +
      (es.length ? '<h2 id="m-esc">📋 Escalas</h2><div class="list">' + es.map(function (sc) { return card('#/escala/' + sc.id, '📋', sc.nome, sc.desc, 'escala:' + sc.id); }).join('') + '</div>' : '') +
      '<p class="disclaimer">Seleção do módulo; todo o conteúdo continua disponível nas abas Cálculos, Bulário e Protocolos.</p>';
    $app.querySelectorAll('[data-go]').forEach(function (b) {
      b.onclick = function () { var t = document.getElementById(b.getAttribute('data-go')); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    });
  }

  // texto pesquisável de um protocolo: nome, resumo, seções, itens e nomes dos medicamentos citados
  var PROT_TXT = {};
  function textoProtocolo(p) {
    if (PROT_TXT[p.id]) return PROT_TXT[p.id];
    var t = [p.nome, p.resumo];
    (p.secoes || []).forEach(function (sc) { t.push(sc.t); sc.itens.forEach(function (it) { if (Array.isArray(it)) { t.push(it[1]); if (it[0]) t.push(nm(it[0])); } else t.push(it); }); });
    return (PROT_TXT[p.id] = norm(t.join(' ')));
  }
  function viewProtocolos() {
    setHeader('Protocolos', false);
    $app.innerHTML = pgHead('ecg', 'Protocolos clínicos', 'Condutas resumidas para a enfermagem, com passo a passo, medicamentos e link para o Manual MSD.') +
      '<div class="search"><input id="pq" type="search" placeholder="Buscar protocolo…" aria-label="Buscar protocolo"></div><div id="pl"></div>' +
      '<p class="disclaimer">Texto próprio, elaborado a partir do Manual MSD (edição profissional) e de diretrizes consolidadas. Siga o protocolo da sua instituição.</p>';
    var pq = document.getElementById('pq');
    var INS = loadInst();
    function render() {
      var t = norm(pq.value.trim());
      document.getElementById('pl').innerHTML = PR.GRUPOS.map(function (g) {
        var ps = PR.PROTOCOLOS.filter(function (p) { return p.grupo === g.id && (!t || t.split(/\s+/).every(function (w) { return textoProtocolo(p).indexOf(w) >= 0; })); });
        return ps.length ? '<h2>' + g.icon + ' ' + esc(g.nome) + '</h2><div class="list">' + ps.map(function (p) { return card('#/protocolo/' + p.id, p.icon, p.nome, p.resumo, 'prot:' + p.id); }).join('') + '</div>' : '';
      }).join('') || '<p class="empty-msg">Nenhum protocolo encontrado.</p>';
      if (INS && INS.protocolos.length) { var lp = INS.protocolos.map(function (x, i) { return [x, i]; }).filter(function (x) { return !t || norm(x[0].titulo + ' ' + x[0].texto).indexOf(t) >= 0; });
        if (lp.length) document.getElementById('pl').insertAdjacentHTML('afterbegin', '<h2>🏥 ' + esc(INS.nome) + '</h2><div class="list">' + lp.map(function (x) { return card('#/protocolo-local/' + x[1], '🏥', x[0].titulo, 'Protocolo da instituição'); }).join('') + '</div>'); }
    }
    pq.oninput = render; render();
  }

  function viewProtocolo(id) {
    var p = PR.PROTOCOLOS.filter(function (x) { return x.id === id; })[0];
    if (!p) return viewNotFound();
    setHeader(p.nome, true);
    var calc = CALC_PROT[p.id];
    $app.innerHTML = '<div class="head-row"><p class="lead">' + esc(p.resumo) + '</p>' + favButton('prot:' + p.id) + '</div>' + revisaoLinha('prot:' + p.id) +
      (calc ? '<a class="btn" href="' + calc[0] + '">' + esc(calc[1]) + '</a>' : '') +
      p.secoes.map(function (s) {
        if (s.tipo === 'passos') return '<h2>' + esc(s.t) + '</h2><ol class="steps">' + s.itens.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ol>';
        if (s.tipo === 'meds') return '<h2>💊 ' + esc(s.t) + '</h2><div class="list">' + s.itens.map(function (i) {
          return i[0] ? '<a class="card" href="#/droga/' + esc(i[0]) + '"><span class="card-ic">💊</span><span class="card-t"><b>' + esc(nomeMed(i[0])) + '</b><small>' + esc(i[1]) + '</small></span><span class="chev">›</span></a>'
                      : '<div class="card"><span class="card-ic">💊</span><span class="card-t"><small>' + esc(i[1]) + '</small></span></div>';
        }).join('') + '</div>';
        return '<div class="sec"><h3>' + esc(s.t) + '</h3><ul class="howto">' + s.itens.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul></div>';
      }).join('') +
      (function () {
        var fs = PR.fontes(p.id), br = fs.filter(function (f) { return f.br; }), it = fs.filter(function (f) { return !f.br; });
        function li(f) { return '<li><b>' + esc(f.org) + '</b> — ' + esc(f.t) + '</li>'; }
        return '<div class="sec refs"><h3>📚 Referências</h3>' +
          (br.length ? '<p class="ref-sub">🇧🇷 Brasil</p><ul class="fontes">' + br.map(li).join('') + '</ul>' : '') +
          (it.length ? '<p class="ref-sub">🌎 Internacionais</p><ul class="fontes">' + it.map(li).join('') + '</ul>' : '') +
          '<p class="ref-sub">📘 Leitura complementar — Manual MSD</p><ul class="fontes">' + p.msd.map(function (m) { return '<li><a target="_blank" rel="noopener" href="' + esc(PR.urlMsd(m[1])) + '">' + esc(m[0]) + '</a></li>'; }).join('') + '</ul>' +
          '<p class="note">Resumo próprio para consulta rápida, baseado nas referências acima (consulte sempre a versão vigente de cada uma). Doses e condutas variam com o protocolo institucional e a prescrição.</p></div>';
      })();
    var tf = PROT_TEMA[p.id] && CI.TEMAS.filter(function (t) { return t.id === PROT_TEMA[p.id]; })[0];
    if (tf) $app.insertAdjacentHTML('beforeend', '<a class="ci-ponte" href="#/ciencia/tema/' + tf.id + '"><span class="ci-tag">BASE CIENTÍFICA</span><b>' + tf.icon + ' ' + esc(tf.nome) + '</b><small>Entenda a fisiopatologia e o porquê de cada cuidado ›</small></a>');
    $app.insertAdjacentHTML('beforeend', '<div class="ref-btns">' + reportarHtml('Protocolo: ' + p.nome) + '</div>');
  }

  // =====================================================================
  // ---- Plantão: leitor de código de barras, agenda de medicações e SBAR
  // =====================================================================
  var pararCamera = null;
  window.addEventListener('hashchange', function () { if (pararCamera) { pararCamera(); pararCamera = null; } });

  function carregarEAN(cb) {
    if (window.EAN_DB && window.EAN_DB.mapa) return cb(window.EAN_DB);
    function prep() {
      var db = window.EAN_DB; db.mapa = {};
      db.E.split(',').forEach(function (x) { var k = x.indexOf(':'); db.mapa[x.slice(0, k)] = +x.slice(k + 1); });
      cb(db);
    }
    if (window.EAN_DB) return prep();
    var sc = document.createElement('script'); sc.src = 'js/ean.js';
    sc.onload = prep; sc.onerror = function () { sc.remove(); cb(null); };   // remove para permitir nova tentativa
    document.head.appendChild(sc);
  }
  function nomeQualquer(id) {
    var n = nomeMed(id);
    if (n !== id) return n;
    var ca = CT.CAT.filter(function (a) { return a[0] === id; })[0];
    return ca ? ca[1] : id;
  }
  function eanResultadoHtml(db, codigo) {
    var i = db.mapa[codigo];
    if (i == null) return '<div class="alert warn">Código <b>' + esc(codigo) + '</b> não encontrado na lista oficial de preços (pode ser produto hospitalar sem preço CMED, manipulado, importado ou embalagem antiga). Busque pelo nome no Bulário.</div>';
    var p = db.P[i], id = db.IDS[p[0]], marca = db.BR[p[1]], tipo = p[4];
    var hist = store.get('scanHist', []).filter(function (h) { return h.c !== codigo; });
    hist.unshift({ c: codigo, m: marca, id: id }); store.set('scanHist', hist.slice(0, 10));
    return '<div class="scan-res"><div class="alias-box"><b>' + esc(marca) + '</b> <span class="tipo tipo-' + tipo + '">' + (tipo === 'R' ? '⭐ ' : '') + esc(TIPO_NOME[tipo] || 'Outro') + '</span>' +
      '<br><small>Princípio ativo: <b>' + esc(nomeQualquer(id)) + '</b></small></div>' +
      '<div class="sec"><p><b>Apresentação:</b> ' + esc(db.AP[p[2]] || '—') + '</p><p><b>Laboratório:</b> ' + esc(db.LABS[p[3]]) + '</p><p class="note">Código ' + esc(codigo) + ' · Fonte: lista CMED/Anvisa</p></div>' +
      '<a class="btn" href="' + esc(hrefAlias(id, { n: marca })) + '">📖 Abrir ficha de ' + esc(marca) + '</a>' +
      '<p class="note">Confira sempre o rótulo: nome, concentração, lote e validade.</p></div>';
  }
  function viewScanner() {
    setHeader('Ler código de barras', true);
    var hist = store.get('scanHist', []);
    $app.innerHTML = '<p class="lead">Aponte a câmera para o código de barras da caixa ou digite os números que aparecem abaixo dele.</p>' +
      '<div class="scan-area" id="scan-area" hidden><video id="scan-video" playsinline muted></video><div class="scan-mira"></div></div>' +
      '<div class="ref-btns"><button class="btn" id="scan-cam" type="button">📷 Abrir câmera</button></div>' +
      '<form class="form" id="scan-form" onsubmit="return false"><div class="field"><label for="scan-cod">Número do código de barras (EAN)</label>' +
      '<div class="row"><input id="scan-cod" type="text" inputmode="numeric" maxlength="14" autocomplete="off" placeholder="ex.: 7891058001155"><button class="btn sm" id="scan-ok" type="submit">Buscar</button></div></div></form>' +
      '<p class="scan-base" id="scan-base" role="status">⏳ Preparando a base de códigos…</p><div id="scan-out" aria-live="polite"></div>' +
      (hist.length ? '<h2>🕘 Lidos recentemente</h2><div class="list">' + hist.map(function (h) { return card(hrefAlias(h.id, { n: h.m }), '📦', h.m, nomeQualquer(h.id) + ' · ' + h.c); }).join('') + '</div>' : '') +
      '<p class="disclaimer">Base: códigos EAN da Lista de Preços CMED/Anvisa (' + esc(fmtData(CT.FONTE.data)) + '). Na primeira leitura o app baixa a base de códigos (≈ 1,6 MB).</p>';
    var out = document.getElementById('scan-out'), cod = document.getElementById('scan-cod');
    function buscar(c) {
      c = String(c || '').replace(/\D/g, '');
      if (c.length < 8) { out.innerHTML = '<div class="alert warn">Digite os 13 números do código de barras.</div>'; return; }
      out.innerHTML = '<p class="note">Carregando base de códigos…</p>';
      carregarEAN(function (db) { out.innerHTML = db ? eanResultadoHtml(db, c) : '<div class="alert bad">Não foi possível carregar a base de códigos. Verifique a conexão.</div>'; });
    }
    document.getElementById('scan-form').onsubmit = function () { buscar(cod.value); return false; };
    function estadoBase() {
      var el = document.getElementById('scan-base'); if (!el) return;
      el.innerHTML = ecgCarregando('Baixando a base de códigos (≈ 1,6 MB)');
      carregarEAN(function (db) {
        el = document.getElementById('scan-base'); if (!el) return;
        if (db) { el.className = 'scan-base ok'; el.textContent = '✅ Base de códigos pronta — a leitura funciona também sem internet neste aparelho.'; }
        else { el.className = 'scan-base bad'; el.innerHTML = '⚠️ Base de códigos indisponível (sem internet e ainda não guardada). <button type="button" class="linklike" id="scan-retry">Tentar de novo</button>'; document.getElementById('scan-retry').onclick = estadoBase; }
      });
    }
    estadoBase();
    document.getElementById('scan-cam').onclick = function () {
      var area = document.getElementById('scan-area'), video = document.getElementById('scan-video');
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { out.innerHTML = '<div class="alert warn">Este navegador não permite usar a câmera aqui. Digite o número do código.</div>'; return; }
      function achou(c) {
        if (pararCamera) { pararCamera(); pararCamera = null; }
        area.hidden = true; cod.value = c; if (navigator.vibrate) navigator.vibrate(80); buscar(c);
      }
      if ('BarcodeDetector' in window) {
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (stream) {
          area.hidden = false; video.srcObject = stream; video.play();
          var det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'code_128'] }), vivo = true;
          pararCamera = function () { vivo = false; stream.getTracks().forEach(function (t) { t.stop(); }); };
          (function loop() {
            if (!vivo) return;
            det.detect(video).then(function (r) { if (r.length && vivo) achou(r[0].rawValue); else setTimeout(loop, 250); }).catch(function () { setTimeout(loop, 400); });
          })();
        }).catch(function () { out.innerHTML = '<div class="alert warn">Câmera não autorizada. Permita o acesso à câmera ou digite o número.</div>'; });
        return;
      }
      // Navegadores sem BarcodeDetector (ex.: iPhone): biblioteca ZXing sob demanda
      out.innerHTML = '<p class="note">Preparando o leitor…</p>';
      function iniciarZXing() {
        try {
          var leitor = new window.ZXing.BrowserMultiFormatReader();
          area.hidden = false; out.innerHTML = '';
          leitor.decodeFromVideoDevice(null, video, function (res) { if (res) achou(res.getText()); });
          pararCamera = function () { try { leitor.reset(); } catch (e) { /* ignore */ } };
        } catch (e) { out.innerHTML = '<div class="alert warn">Não foi possível usar a câmera. Digite o número do código.</div>'; }
      }
      if (window.ZXing) return iniciarZXing();
      var z = document.createElement('script'); z.src = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.20.0/umd/index.min.js';
      z.onload = iniciarZXing; z.onerror = function () { out.innerHTML = '<div class="alert warn">Leitor indisponível sem internet neste aparelho. Digite o número do código.</div>'; };
      document.head.appendChild(z);
    };
  }

  // ---- Agenda de medicações do plantão ----
  function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function agoraMin() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function minDe(h) { var p = h.split(':'); return (+p[0]) * 60 + (+p[1]); }
  function loadPlantao() { var p = store.get('plantao', null); return p && Array.isArray(p.itens) ? p : { itens: [], feitos: {} }; }
  function dosesDoDia(pl, dia) {
    var out = [];
    pl.itens.forEach(function (it) {
      if (it.desde && dia < it.desde) return;
      if (it.ate && dia > it.ate) return;
      C.horariosDoDia(it.ini, +it.int).forEach(function (h) {
        if (it.desde === dia && minDe(h) < minDe(it.ini)) return;   // no 1º dia, só a partir do 1º horário
        var k = it.id + '|' + dia + '|' + h;
        out.push({ it: it, h: h, k: k, feito: pl.feitos[k] || null });
      });
    });
    return out.sort(function (a, b) { return minDe(a.h) - minDe(b.h) || (a.it.leito || '').localeCompare(b.it.leito || ''); });
  }
  function statusDose(d, dia) {
    if (d.feito) return 'feito';
    if (dia !== hojeISO()) return dia < hojeISO() ? 'atrasado' : 'futuro';
    var diff = minDe(d.h) - agoraMin();
    return diff < -30 ? 'atrasado' : diff <= 60 ? 'agora' : 'futuro';
  }
  function resumoPlantao() {
    var pl = loadPlantao(), dia = hojeISO(), ds = dosesDoDia(pl, dia), r = { atrasado: 0, agora: 0, feito: 0, total: ds.length };
    ds.forEach(function (d) { var s = statusDose(d, dia); if (r[s] != null) r[s]++; });
    return r;
  }
  function viewPlantao() {
    setHeader('Agenda do plantão', true);
    var pl = loadPlantao(), dia = store.get('plantaoDia', hojeISO());
    var nomes = D.DRUGS.map(function (d) { return d.nome; }).concat(BX.EXTRAS.map(function (x) { return x.nome; })).sort();
    var ds = dosesDoDia(pl, dia), cont = { atrasado: 0, agora: 0, feito: 0 };
    ds.forEach(function (d) { cont[statusDose(d, dia)] = (cont[statusDose(d, dia)] || 0) + 1; });
    var aviso = store.get('plantaoAviso', false);
    $app.innerHTML = '<p class="lead">Horários das medicações por leito, com checagem e alerta de atraso.</p>' +
      '<div class="row"><label class="lbl" for="pl-dia">Dia</label><input type="date" id="pl-dia" value="' + esc(dia) + '"></div>' +
      '<p class="badges"><span class="badge bad">⏰ Atrasadas: ' + (cont.atrasado || 0) + '</span><span class="badge warn">🔔 Próxima hora: ' + (cont.agora || 0) + '</span><span class="badge ok">✓ Feitas: ' + (cont.feito || 0) + ' de ' + ds.length + '</span></p>' +
      '<details class="sheet-box" id="pl-add"' + (pl.itens.length ? '' : ' open') + '><summary>➕ Adicionar medicação</summary><form class="form" id="pl-form" onsubmit="return false">' +
        '<div class="row2"><div class="field"><label for="pl-leito">Leito / paciente</label><input id="pl-leito" type="text" maxlength="40" placeholder="ex.: 12A" list="pl-leitos"></div>' +
        '<div class="field"><label for="pl-via">Via</label><select id="pl-via">' + ['EV', 'IM', 'SC', 'VO', 'SNE/SNG', 'Inalatória', 'Tópica', 'Retal', 'Outra'].map(function (v) { return '<option>' + v + '</option>'; }).join('') + '</select></div></div>' +
        '<datalist id="pl-leitos">' + pl.itens.map(function (i) { return i.leito; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).map(function (l) { return '<option value="' + esc(l) + '">'; }).join('') + '</datalist>' +
        '<div class="field"><label for="pl-med">Medicamento</label><input id="pl-med" type="text" maxlength="80" list="pl-meds" placeholder="digite ou escolha"><datalist id="pl-meds">' + nomes.map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist></div>' +
        '<div class="field"><label for="pl-dose">Dose</label><input id="pl-dose" type="text" maxlength="40" placeholder="ex.: 1 g, 500 mg, 10 UI"></div>' +
        '<div class="row2"><div class="field"><label for="pl-ini">1º horário</label><input id="pl-ini" type="time" value="08:00"></div>' +
        '<div class="field"><label for="pl-int">Intervalo</label><select id="pl-int">' + [[0, 'Dose única'], [2, '2/2 h'], [3, '3/3 h'], [4, '4/4 h'], [6, '6/6 h'], [8, '8/8 h'], [12, '12/12 h'], [24, '1x ao dia']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === 8 ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div></div>' +
        '<button class="btn" type="submit">Adicionar</button></form></details>' +
      '<div id="pl-lista">' + (ds.length ? ds.map(function (d) {
        var st = statusDose(d, dia);
        return '<div class="dose-row st-' + st + '"><span class="dose-h">' + d.h + '</span><span class="dose-t"><b>' + esc(d.it.med) + '</b> ' + esc(d.it.dose || '') + ' · ' + esc(d.it.via) +
          '<small>Leito ' + esc(d.it.leito || '—') + (d.feito ? ' · checado às ' + esc(d.feito) : st === 'atrasado' ? ' · ATRASADA' : st === 'agora' ? ' · próxima hora' : '') + '</small></span>' +
          '<button type="button" class="btn sm' + (d.feito ? ' ghost' : '') + '" data-chk="' + esc(d.k) + '">' + (d.feito ? '↩' : '✓') + '</button></div>';
      }).join('') : '<p class="empty-msg">Nenhuma medicação para este dia. Toque em “Adicionar medicação”.</p>') + '</div>' +
      (pl.itens.length ? '<details class="sheet-box"><summary>🗂️ Gerenciar prescrições (' + pl.itens.length + ')</summary><div class="list">' + pl.itens.map(function (it) {
        return '<div class="card"><span class="card-ic">💊</span><span class="card-t"><b>' + esc(it.med) + ' ' + esc(it.dose || '') + '</b><small>Leito ' + esc(it.leito || '—') + ' · ' + esc(it.via) + ' · ' + (it.int > 0 ? 'de ' + it.int + '/' + it.int + ' h' : 'dose única') + ' a partir de ' + esc(it.ini) + '</small></span>' +
          '<button type="button" class="btn sm ghost" data-del="' + esc(it.id) + '">Excluir</button></div>';
      }).join('') + '</div><button type="button" class="btn ghost" id="pl-limpar">Limpar tudo</button></details>' : '') +
      '<div class="ref-btns"><button type="button" class="btn sm ghost" id="pl-aviso">' + (aviso ? '🔕 Desativar lembretes' : '🔔 Ativar lembretes') + '</button>' +
      '<button type="button" class="btn sm ghost" id="pl-copiar">📋 Copiar resumo</button><a class="btn sm ghost" href="#/sbar">📝 Passagem de plantão</a></div>' +
      '<p class="disclaimer">Os dados ficam só neste aparelho. Os lembretes funcionam enquanto o app estiver aberto. A agenda não substitui a prescrição nem o registro oficial do prontuário.</p>';
    document.getElementById('pl-dia').onchange = function (e) { store.set('plantaoDia', e.target.value || hojeISO()); viewPlantao(); };
    document.getElementById('pl-form').onsubmit = function () {
      var med = document.getElementById('pl-med').value.trim(), ini = document.getElementById('pl-ini').value;
      if (!med || !ini) { toast('Informe o medicamento e o 1º horário.', true); return false; }
      pl.itens.push({ id: 'p' + Date.now().toString(36), leito: document.getElementById('pl-leito').value.trim(), med: med, dose: document.getElementById('pl-dose').value.trim(),
        via: document.getElementById('pl-via').value, ini: ini, int: +document.getElementById('pl-int').value, desde: dia });
      store.set('plantao', pl); toast('Medicação adicionada.'); viewPlantao(); return false;
    };
    $app.querySelectorAll('[data-chk]').forEach(function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-chk');
        if (pl.feitos[k]) delete pl.feitos[k]; else { var n = new Date(); pl.feitos[k] = ('0' + n.getHours()).slice(-2) + ':' + ('0' + n.getMinutes()).slice(-2); }
        store.set('plantao', pl); viewPlantao();
      };
    });
    $app.querySelectorAll('[data-del]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-del');
        ask({ titulo: 'Excluir prescrição?', msg: 'Os horários desta medicação saem da agenda.', ok: 'Excluir', perigo: true }).then(function (sim) {
          if (!sim) return; pl.itens = pl.itens.filter(function (i) { return i.id !== id; }); store.set('plantao', pl); viewPlantao();
        });
      };
    });
    var lim = document.getElementById('pl-limpar');
    if (lim) lim.onclick = function () { ask({ titulo: 'Limpar a agenda?', msg: 'Remove todas as prescrições e checagens deste aparelho.', ok: 'Limpar', perigo: true }).then(function (sim) { if (sim) { store.set('plantao', { itens: [], feitos: {} }); viewPlantao(); } }); };
    document.getElementById('pl-aviso').onclick = function () {
      if (aviso) { store.set('plantaoAviso', false); viewPlantao(); return; }
      store.set('plantaoAviso', true);
      if (window.Notification && Notification.permission === 'default') Notification.requestPermission().then(function () { viewPlantao(); });
      else viewPlantao();
      toast('Lembretes ativados: o app avisa no horário de cada dose (com o app aberto).');
    };
    document.getElementById('pl-copiar').onclick = function () {
      var txt = 'Agenda de medicações — ' + dia.split('-').reverse().join('/') + '\n' + ds.map(function (d) {
        return d.h + ' · Leito ' + (d.it.leito || '—') + ' · ' + d.it.med + ' ' + (d.it.dose || '') + ' ' + d.it.via + ' — ' + (d.feito ? 'feito às ' + d.feito : statusDose(d, dia) === 'atrasado' ? 'ATRASADA' : 'pendente');
      }).join('\n');
      copiarTexto(txt);
    };
  }
  function copiarTexto(txt) {
    try {
      if (navigator.share && !EMBED && /Android|iPhone|iPad/i.test(navigator.userAgent)) { navigator.share({ text: txt }).catch(function () {}); return; }
      navigator.clipboard.writeText(txt).then(function () { toast('Texto copiado.'); }, function () { toast('Não foi possível copiar neste navegador.', true); });
    } catch (e) { toast('Não foi possível copiar neste navegador.', true); }
  }
  // Lembretes: verifica a cada minuto (com o app aberto)
  var ultimoAviso = '';
  setInterval(function () {
    if (!store.get('plantaoAviso', false)) return;
    var pl = loadPlantao(), dia = hojeISO(), agora = agoraMin();
    dosesDoDia(pl, dia).forEach(function (d) {
      if (d.feito || minDe(d.h) !== agora || ultimoAviso === d.k) return;
      ultimoAviso = d.k;
      var msg = d.h + ' — Leito ' + (d.it.leito || '—') + ': ' + d.it.med + ' ' + (d.it.dose || '') + ' ' + d.it.via;
      toast('🔔 ' + msg);
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      try { if (window.Notification && Notification.permission === 'granted') new Notification('Hora da medicação', { body: msg }); } catch (e) { /* ignore */ }
    });
  }, 20000);

  // ---- Passagem de plantão (SBAR) com NEWS2 automático ----
  // ---- Passagem de plantão (SBAR): pacientes por local, pendências marcáveis e PDF do local ----
  var SB_NIVEL = { baixo: ['ok', 'Risco baixo — manter monitorização de rotina'], 'baixo-medio': ['warn', 'Um parâmetro com 3 pontos — avaliação urgente pela equipe'], medio: ['warn', 'Risco médio — avaliação urgente; aumentar a frequência dos sinais vitais'], alto: ['bad', 'Risco alto — avaliação de emergência (time de resposta rápida)'] };
  function sbNews(o) { return C.news2({ fr: num(o.fr), spo2: num(o.spo2), o2: o.o2 === 's', pas: num(o.pas), fc: num(o.fc), consc: o.consc, temp: num(o.temp) }); }
  function sbPendAgenda(leito) {
    if (!leito) return [];
    var pl = loadPlantao(), dia = hojeISO(), ag = agoraMin(), chave = norm(leito).split(/\s|—|-/)[0];
    return dosesDoDia(pl, dia).filter(function (d) { return !d.feito && d.it.leito && norm(d.it.leito).split(/\s|—|-/)[0] === chave && minDe(d.h) >= ag - 120 && minDe(d.h) <= ag + 360; });
  }
  function sbTexto(o, comTitulo) {
    var n = sbNews(o), pd = sbPendAgenda(o.leito), pend = (o.pend || []).filter(function (x) { return x && x.t; });
    var sv = ['FR ' + (o.fr || '—'), 'SpO₂ ' + (o.spo2 || '—') + '%' + (o.o2 === 's' ? ' (com O₂)' : ''), 'PA ' + (o.pas || '—') + 'x' + (o.pad || '—'), 'FC ' + (o.fc || '—'), 'T ' + (o.temp || '—') + '°C'];
    if (o.gli) sv.push('Glicemia ' + o.gli); if (o.dor) sv.push('Dor ' + o.dor + '/10');
    return (comTitulo ? 'PASSAGEM DE PLANTÃO (SBAR)\n' : '') + (o.leito ? 'Leito/paciente: ' + o.leito + (o.local ? ' · ' + o.local : '') + '\n' : '') + (o.dx ? 'Diagnóstico: ' + o.dx + '\n' : '') +
      '\nS — ' + (o.s || '—') + '\nB — ' + (o.b || '—') + '\nA — ' + sv.join(' · ') + (o.consc === 'CVPU' ? ' · Alteração de consciência' : ' · Alerta') +
      (n ? '\n    NEWS2 = ' + n.score + ' (' + SB_NIVEL[n.nivel][1] + ')' : '') + (o.a ? '\n    ' + o.a : '') +
      '\nR — ' + (o.r || '—') +
      (pend.length ? '\n    Pendências: ' + pend.map(function (x) { return (x.ok ? '[x] ' : '[ ] ') + x.t; }).join('; ') : '') +
      (pd.length ? '\n    Medicações pendentes: ' + pd.map(function (d) { return d.h + ' ' + d.it.med + ' ' + (d.it.dose || ''); }).join('; ') : '');
  }
  function viewSBAR() {
    setHeader('Passagem de plantão', true);
    document.body.classList.add('rc-imprimir');
    var todos = store.get('sbar', {}), atual = store.get('sbarAtual', ''), localSel = store.get('sbarLocal', '');
    var f = todos[atual] || {}, pend = Array.isArray(f.pend) ? f.pend.slice() : [];
    function campo(id, lab, tipo, ph, lista) {
      return '<div class="field"><label for="sb-' + id + '">' + lab + '</label>' + (tipo === 'area' ? '<textarea id="sb-' + id + '" data-sb="' + id + '" rows="3" placeholder="' + esc(ph || '') + '">' + esc(f[id] || '') + '</textarea>'
        : '<input class="txt" id="sb-' + id + '" data-sb="' + id + '" type="text"' + (lista ? ' list="' + lista + '"' : '') + ' inputmode="' + (tipo === 'num' ? 'decimal' : 'text') + '" value="' + esc(f[id] || '') + '" placeholder="' + esc(ph || '') + '">') + '</div>';
    }
    var chaves = Object.keys(todos), locais = [];
    chaves.forEach(function (k) { var l = (todos[k].local || '').trim(); if (l && locais.indexOf(l) < 0) locais.push(l); });
    if (localSel && locais.indexOf(localSel) < 0) localSel = '';
    var doLocal = chaves.filter(function (k) { return !localSel || (todos[k].local || '').trim() === localSel; });
    if (!f.local && localSel && !atual) f.local = localSel;
    $app.innerHTML = '<p class="lead">Passagem estruturada (SBAR) por paciente, organizada por local, com pendências para marcar. O NEWS2 é calculado com os sinais vitais.</p>' +
      (locais.length ? '<div class="chipnav sb-locais" aria-label="Locais"><button type="button" class="chipnav-b' + (!localSel ? ' on' : '') + '" data-sb-local="">🏥 Todos (' + chaves.length + ')</button>' +
        locais.map(function (l) { var n = chaves.filter(function (k) { return (todos[k].local || '').trim() === l; }).length; return '<button type="button" class="chipnav-b' + (l === localSel ? ' on' : '') + '" data-sb-local="' + esc(l) + '">🏥 ' + esc(l) + ' (' + n + ')</button>'; }).join('') + '</div>' : '') +
      (chaves.length ? '<div class="chipnav">' + doLocal.map(function (k) { var n = sbNews(todos[k]); return '<button type="button" class="chipnav-b' + (k === atual ? ' on' : '') + '" data-pac="' + esc(k) + '">🛏️ ' + esc(k) + (n && n.score >= 5 ? ' ⚠️' : '') + '</button>'; }).join('') + '<button type="button" class="chipnav-b" data-pac="">➕ Novo</button></div>' : '') +
      (doLocal.length > 1 ? '<div class="ref-btns sb-todos"><button type="button" class="btn sm ghost" id="sb-copiar-todos">📋 Copiar todos' + (localSel ? ' de ' + esc(localSel) : '') + '</button><button type="button" class="btn sm ghost" id="sb-pdf">🖨️ PDF' + (localSel ? ' de ' + esc(localSel) : ' de todos') + '</button></div>' : '') +
      '<datalist id="sb-locais-l">' + locais.map(function (l) { return '<option value="' + esc(l) + '">'; }).join('') + '</datalist>' +
      '<form class="form" id="sb-form" onsubmit="return false"><div class="row2">' + campo('leito', 'Leito / paciente', 'txt', 'ex.: 12A — Maria S.') + campo('local', 'Local / unidade', 'txt', 'ex.: UTI 2, PA, Hospital X', 'sb-locais-l') + '</div>' + campo('dx', 'Diagnóstico / motivo da internação', 'txt') +
      '<h3 class="sub-h">S — Situação</h3>' + campo('s', 'O que está acontecendo agora', 'area', 'queixa atual, mudanças no plantão') +
      '<h3 class="sub-h">B — Breve histórico</h3>' + campo('b', 'Antecedentes, alergias, dispositivos, isolamento', 'area', 'ex.: HAS, DM; alergia a dipirona; AVP MSE (dia 2), SVD') +
      '<h3 class="sub-h">A — Avaliação</h3><div class="row2">' + campo('fr', 'FR (irpm)', 'num') + campo('spo2', 'SpO₂ (%)', 'num') + campo('pas', 'PA sistólica', 'num') + campo('pad', 'PA diastólica', 'num') +
      campo('fc', 'FC (bpm)', 'num') + campo('temp', 'Temperatura (°C)', 'num') + campo('gli', 'Glicemia (mg/dL)', 'num') + campo('dor', 'Dor (0–10)', 'num') + '</div>' +
      '<div class="field"><span class="lbl">Oxigênio suplementar</span><div class="seg"><label class="seg-opt"><input type="radio" name="sb-o2" value="n"' + (f.o2 !== 's' ? ' checked' : '') + '><span>Não (ar ambiente)</span></label><label class="seg-opt"><input type="radio" name="sb-o2" value="s"' + (f.o2 === 's' ? ' checked' : '') + '><span>Sim</span></label></div></div>' +
      '<div class="field"><span class="lbl">Consciência</span><div class="seg"><label class="seg-opt"><input type="radio" name="sb-consc" value="A"' + (f.consc !== 'CVPU' ? ' checked' : '') + '><span>Alerta</span></label><label class="seg-opt"><input type="radio" name="sb-consc" value="CVPU"' + (f.consc === 'CVPU' ? ' checked' : '') + '><span>Confusão nova / voz / dor / sem resposta</span></label></div></div>' +
      '<div id="sb-news"></div>' + campo('a', 'Sua avaliação', 'area', 'ex.: estável, melhora da dispneia; diurese 0,8 mL/kg/h') +
      '<h3 class="sub-h">R — Recomendações</h3>' + campo('r', 'Recomendações para o próximo plantão', 'area', 'cuidados, metas, o que observar') +
      '<h3 class="sub-h">☑️ Pendências e ações <small id="sb-pn"></small></h3><ul class="checks sb-pend" id="sb-pl"></ul>' +
      '<div class="sb-add"><input class="txt" id="sb-pt" type="text" placeholder="ex.: Resultado da hemocultura" aria-label="Nova pendência"><button type="button" class="btn sm" id="sb-pa">Adicionar</button></div>' +
      '<div class="pills sb-sug">' + ['Exames pendentes', 'Avaliação de especialidade', 'Reavaliar sinais vitais', 'Resultado de cultura', 'Ajustar dieta', 'Trocar curativo'].map(function (t) { return '<button type="button" class="pill" data-sb-sug="' + esc(t) + '">+ ' + esc(t) + '</button>'; }).join('') + '</div>' +
      '<div id="sb-pend"></div></form>' +
      '<div class="ref-btns"><button type="button" class="btn" id="sb-copiar">📋 Copiar / enviar passagem</button><button type="button" class="btn ghost" id="sb-novo">➕ Novo paciente</button><button type="button" class="btn ghost" id="sb-excluir">Excluir este paciente</button></div>' +
      '<div class="rc-docs sb-docs" id="sb-docs"></div>' +
      '<p class="disclaimer">Os dados ficam só neste aparelho e não são enviados a nenhum servidor. Evite dados identificáveis desnecessários e siga a política de privacidade da instituição. NEWS2: Royal College of Physicians (2017).</p>';
    var form = document.getElementById('sb-form');
    function ler() {
      var o = {}; form.querySelectorAll('[data-sb]').forEach(function (el) { o[el.getAttribute('data-sb')] = el.value; });
      o.o2 = form.querySelector('input[name=sb-o2]:checked').value; o.consc = form.querySelector('input[name=sb-consc]:checked').value; o.pend = pend; return o;
    }
    function renderPend() {
      document.getElementById('sb-pl').innerHTML = pend.map(function (x, i) {
        return '<li class="' + (x.ok ? 'feito' : '') + '"><label><input type="checkbox" data-sb-ok="' + i + '"' + (x.ok ? ' checked' : '') + '> ' + esc(x.t) + '</label><button type="button" class="linklike" data-sb-rm="' + i + '" aria-label="Remover pendência">✕</button></li>';
      }).join('') || '<li class="note">Nenhuma pendência. Adicione abaixo ou toque numa sugestão.</li>';
      var feitos = pend.filter(function (x) { return x.ok; }).length;
      document.getElementById('sb-pn').textContent = pend.length ? '(' + feitos + '/' + pend.length + ')' : '';
    }
    function render() {
      var o = ler(), n = sbNews(o), el = document.getElementById('sb-news');
      el.innerHTML = n ? '<div class="alert ' + (SB_NIVEL[n.nivel][0] === 'ok' ? 'info' : SB_NIVEL[n.nivel][0]) + '"><b>NEWS2 = ' + n.score + '</b> — ' + SB_NIVEL[n.nivel][1] + '</div>' : '<p class="note">Preencha FR, SpO₂, PA sistólica, FC e temperatura para calcular o NEWS2.</p>';
      var pd = sbPendAgenda(o.leito);
      document.getElementById('sb-pend').innerHTML = pd.length ? '<div class="sec"><h3>🗓️ Medicações da agenda (próximas horas)</h3><ul class="howto">' + pd.map(function (d) { return '<li>' + d.h + ' — ' + esc(d.it.med + ' ' + (d.it.dose || '') + ' ' + d.it.via) + '</li>'; }).join('') + '</ul></div>' : '';
      var k = (o.leito || '').trim();
      if (k) { todos[k] = o; if (atual && atual !== k) delete todos[atual]; atual = k; store.set('sbar', todos); store.set('sbarAtual', k); }
    }
    function addPend(t) { t = String(t || '').trim(); if (!t) return; pend.push({ t: t, ok: false }); renderPend(); render(); }
    form.addEventListener('input', function (e) { if (e.target.id !== 'sb-pt') render(); });
    form.addEventListener('change', function (e) {
      var ok = e.target.getAttribute && e.target.getAttribute('data-sb-ok');
      if (ok != null) { pend[+ok].ok = e.target.checked; renderPend(); }
      if (e.target.id !== 'sb-pt') render();
    });
    form.addEventListener('click', function (e) {
      var rm = e.target.closest('[data-sb-rm]'), sg = e.target.closest('[data-sb-sug]');
      if (rm) { pend.splice(+rm.getAttribute('data-sb-rm'), 1); renderPend(); render(); }
      if (sg) addPend(sg.getAttribute('data-sb-sug'));
    });
    document.getElementById('sb-pa').onclick = function () { var i = document.getElementById('sb-pt'); addPend(i.value); i.value = ''; i.focus(); };
    document.getElementById('sb-pt').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); document.getElementById('sb-pa').click(); } });
    renderPend(); render();
    $app.querySelectorAll('[data-pac]').forEach(function (b) { b.onclick = function () { store.set('sbarAtual', b.getAttribute('data-pac')); viewSBAR(); }; });
    $app.querySelectorAll('[data-sb-local]').forEach(function (b) { b.onclick = function () { var l = b.getAttribute('data-sb-local'); store.set('sbarLocal', l); var prim = Object.keys(todos).filter(function (k) { return !l || (todos[k].local || '').trim() === l; })[0]; store.set('sbarAtual', prim || ''); viewSBAR(); }; });
    function listaLocal() { var t2 = store.get('sbar', {}); return Object.keys(t2).filter(function (k) { return !localSel || (t2[k].local || '').trim() === localSel; }).map(function (k) { return t2[k]; }); }
    var ct = document.getElementById('sb-copiar-todos');
    if (ct) ct.onclick = function () { var ls = listaLocal(); copiarTexto('PASSAGEM DE PLANTÃO (SBAR)' + (localSel ? ' — ' + localSel : '') + ' · ' + ls.length + ' pacientes\n\n' + ls.map(function (o) { return sbTexto(o, false); }).join('\n\n———\n\n')); };
    var pdf = document.getElementById('sb-pdf');
    if (pdf) pdf.onclick = function () {
      var ls = listaLocal(), agora = new Date();
      document.getElementById('sb-docs').innerHTML = '<div class="rc-folha sb-folha"><h2>Passagem de plantão' + (localSel ? ' — ' + esc(localSel) : '') + '</h2><p class="note">' + esc(agora.toLocaleString('pt-BR')) + ' · ' + ls.length + ' pacientes</p>' +
        ls.map(function (o) { return '<pre class="sb-pre">' + esc(sbTexto(o, false)) + '</pre>'; }).join('') + '<p class="note">Gerado no Plantonista. Conferir com o prontuário.</p></div>';
      setTimeout(function () { window.print(); }, 50);
    };
    document.getElementById('sb-copiar').onclick = function () { copiarTexto(sbTexto(ler(), true)); };
    document.getElementById('sb-novo').onclick = function () { store.set('sbarAtual', ''); viewSBAR(); window.scrollTo(0, 0); var l = document.getElementById('sb-leito'); if (l) l.focus(); };
    document.getElementById('sb-excluir').onclick = function () {
      if (!atual) { viewSBAR(); return; }
      ask({ titulo: 'Excluir ' + atual + '?', msg: 'Remove a passagem deste paciente deste aparelho.', ok: 'Excluir', perigo: true }).then(function (sim) {
        if (!sim) return; delete todos[atual]; store.set('sbar', todos); store.set('sbarAtual', ''); viewSBAR();
      });
    };
  }

  // ---- Busca por voz (quando o navegador permite) ----
  function addVoz(input) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR || !input || EMBED) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'voz-btn'; b.setAttribute('aria-label', 'Buscar por voz'); b.textContent = '🎤';
    input.parentNode.classList.add('com-voz'); input.parentNode.appendChild(b);
    b.onclick = function () {
      var r = new SR(); r.lang = 'pt-BR'; r.interimResults = false; r.maxAlternatives = 1;
      b.classList.add('ouvindo');
      r.onresult = function (e) { input.value = e.results[0][0].transcript.replace(/\.$/, ''); input.dispatchEvent(new Event('input', { bubbles: true })); };
      r.onend = function () { b.classList.remove('ouvindo'); };
      r.onerror = function () { b.classList.remove('ouvindo'); toast('Não foi possível ouvir. Verifique a permissão do microfone.', true); };
      r.start();
    };
  }

  // ---- Classes de medicamentos (classificação terapêutica CMED/EphMRA) ----
  var GRUPOS_CLASSE = {
    A: ['🍽️', 'Aparelho digestivo e metabolismo'], B: ['🩸', 'Sangue e órgãos hematopoéticos'], C: ['❤️', 'Aparelho cardiovascular'], D: ['🧴', 'Dermatológicos'],
    F: ['🌿', 'Fitoterápicos'], G: ['🚻', 'Aparelho geniturinário e hormônios sexuais'], H: ['🧬', 'Hormônios sistêmicos (exceto sexuais e insulinas)'],
    J: ['🦠', 'Anti-infecciosos de uso sistêmico'], K: ['💧', 'Soluções hospitalares'], L: ['🎗️', 'Antineoplásicos e imunomoduladores'], M: ['🦴', 'Aparelho musculoesquelético'],
    N: ['🧠', 'Sistema nervoso'], P: ['🪱', 'Antiparasitários'], R: ['🫁', 'Aparelho respiratório'], S: ['👁️', 'Órgãos dos sentidos'], T: ['🔬', 'Agentes de diagnóstico'],
    V: ['🧪', 'Vários (antídotos, radiofármacos e outros)'], Z: ['📋', 'Outras classes (registro Anvisa)']
  };
  var IDX_CLASSE = null;
  function chaveClasse(cc, classe) { return cc || ('Z:' + (classe || 'Sem classe')); }
  function nomeClasse(k) { return k.indexOf('Z:') === 0 ? k.slice(2) : (CT.CLASSES[k] || k); }
  function grupoDe(k) { return k.indexOf('Z:') === 0 ? 'Z' : k.charAt(0); }
  function indiceClasses() {
    if (IDX_CLASSE) return IDX_CLASSE;
    var idx = {};
    function add(k, item) { (idx[k] = idx[k] || []).push(item); }
    D.DRUGS.forEach(function (d) { var mk = CT.mercado(d.id); if (mk && mk.cc) add(mk.cc, { id: d.id, nome: d.nome, ic: '💊', marcas: mk.marcas, ord: 0 }); });
    BX.EXTRAS.forEach(function (x) { var mk = CT.mercado(x.id); if (mk && mk.cc) add(mk.cc, { id: x.id, nome: x.nome, ic: '📄', marcas: mk.marcas, ord: 1 }); });
    CT.CAT.forEach(function (a) { var c = CT.item(a); add(chaveClasse(c.cc, c.classe), { id: c.id, nome: c.nome, ic: '📚', marcas: c.marcas, ord: 2 }); });
    Object.keys(idx).forEach(function (k) { idx[k].sort(function (a, b) { return a.ord - b.ord || a.nome.localeCompare(b.nome, 'pt-BR'); }); });
    IDX_CLASSE = idx;
    return idx;
  }
  function classeLinha(cc, classe) {
    var k = chaveClasse(cc, classe);
    if (!cc && !classe) return '';
    return '<p class="marcas-linha">🧭 <b>Classe:</b> <a href="#/classe/' + encodeURIComponent(k) + '">' + esc(nomeClasse(k)) + '</a>' + (cc ? ' <small>(' + esc(cc) + ')</small>' : '') + '</p>';
  }
  function viewClasses(grupo) {
    var idx = indiceClasses(), chaves = Object.keys(idx);
    if (!grupo) {
      setHeader('Classes de medicamentos', true);
      var porG = {};
      chaves.forEach(function (k) { var g = grupoDe(k); porG[g] = porG[g] || { c: 0, m: 0 }; porG[g].c++; porG[g].m += idx[k].length; });
      $app.innerHTML = '<p class="lead">Navegue pelos medicamentos por sistema do corpo e por classe terapêutica (mecanismo/atuação).</p>' +
        '<div class="search"><input id="cq" type="search" placeholder="Buscar classe (ex.: estatinas, betabloqueadores, SSRI)…" autocomplete="off" aria-label="Buscar classe"></div><div id="cres"></div>' +
        '<div id="cgrid" class="hub">' + Object.keys(GRUPOS_CLASSE).filter(function (g) { return porG[g]; }).map(function (g) {
          return '<a class="hub-tile" href="#/classes/' + g + '"><span class="hub-ic">' + GRUPOS_CLASSE[g][0] + '</span><b>' + esc(GRUPOS_CLASSE[g][1]) + '</b><small>' + porG[g].c + ' classes · ' + porG[g].m.toLocaleString('pt-BR') + ' medicamentos</small></a>';
        }).join('') + '</div>' +
        '<p class="disclaimer">Classificação terapêutica da Lista de Preços CMED/Anvisa (padrão EphMRA). Medicamentos só do registro da Anvisa aparecem em “Outras classes”.</p>';
      var cq = document.getElementById('cq');
      addVoz(cq);
      cq.addEventListener('input', function () {
        var t = norm(cq.value.trim()), res = document.getElementById('cres');
        document.getElementById('cgrid').hidden = !!t;
        if (!t) { res.innerHTML = ''; return; }
        var ws = t.split(/\s+/);
        var hits = chaves.filter(function (k) { var n = norm(nomeClasse(k) + ' ' + k); return ws.every(function (w) { return n.indexOf(w) >= 0; }); })
          .sort(function (a, b) { return idx[b].length - idx[a].length; }).slice(0, 60);
        res.innerHTML = hits.length ? '<div class="list">' + hits.map(function (k) { var g = GRUPOS_CLASSE[grupoDe(k)] || ['🧭']; return card('#/classe/' + encodeURIComponent(k), g[0], nomeClasse(k), (k.indexOf('Z:') ? k + ' · ' : '') + idx[k].length + ' medicamento' + (idx[k].length > 1 ? 's' : '')); }).join('') + '</div>'
          : '<p class="empty-msg">Nenhuma classe encontrada.</p>';
      });
      return;
    }
    var G = GRUPOS_CLASSE[grupo] || ['🧭', grupo];
    setHeader(G[1], true);
    var ks = chaves.filter(function (k) { return grupoDe(k) === grupo; }).sort(function (a, b) { return grupo === 'Z' ? nomeClasse(a).localeCompare(nomeClasse(b)) : a.localeCompare(b, 'en', { numeric: true }); });
    $app.innerHTML = '<p class="lead">' + G[0] + ' ' + ks.length + ' classes · toque para ver os medicamentos.</p><div class="list">' + ks.map(function (k) {
      return card('#/classe/' + encodeURIComponent(k), G[0], nomeClasse(k), (grupo === 'Z' ? '' : k + ' · ') + idx[k].length + ' medicamento' + (idx[k].length > 1 ? 's' : ''));
    }).join('') + '</div>';
  }
  function viewClasse(k) {
    var idx = indiceClasses(), itens = idx[k];
    if (!itens) return viewNotFound();
    var G = GRUPOS_CLASSE[grupoDe(k)] || ['🧭', ''];
    setHeader(nomeClasse(k), true);
    $app.innerHTML = '<p class="lead"><a href="#/classes/' + grupoDe(k) + '">' + G[0] + ' ' + esc(G[1]) + '</a>' + (k.indexOf('Z:') ? ' › ' + esc(k) : '') + '<br><small>' + itens.length + ' medicamento' + (itens.length > 1 ? 's' : '') + ' nesta classe</small></p>' +
      (k.indexOf('Z:') ? perfilHtml(k) : '') + '<h3 class="sub-h">💊 Medicamentos</h3>' +
      '<div class="list">' + itens.map(function (i) {
        var mc = marcasCurtas(i.marcas, 3);
        return card('#/droga/' + i.id, i.ic, i.nome, (mc ? '🏷️ ' + mc : 'sem nome comercial na lista') + (i.ord === 2 ? ' · catálogo' : i.ord === 1 ? ' · ficha resumida' : ' · ficha completa'), 'droga:' + i.id);
      }).join('') + '</div>' +
      '<p class="disclaimer">💊 ficha completa (preparo e dose) · 📄 ficha resumida · 📚 catálogo oficial. Medicamentos da mesma classe podem ter doses e indicações diferentes.</p>';
  }

  // ---- Escalas ----
  var GRUPOS_ESCALA = [['neuro', '🧠', 'Neurológicas e consciência'], ['uti', '🏥', 'Terapia intensiva e sepse'], ['clinica', '🩺', 'Avaliação clínica'], ['dor', '😣', 'Dor e sedação'],
    ['pele', '🩹', 'Pele, feridas e acessos'], ['seguranca', '🛡️', 'Segurança do paciente (quedas)'], ['cardio', '🫀', 'Cardiovascular e tromboembolismo'], ['funcional', '🧍', 'Funcionalidade e dependência'], ['neo', '👶', 'Obstetrícia e neonatologia']];
  var CAT_ESCALA_ANT = { glasgow: 'neuro', cincinnati: 'neuro', braden: 'pele', push: 'pele', morse: 'seguranca', rass: 'uti', ramsay: 'uti', qsofa: 'uti', apgar: 'neo', bishop: 'neo', news2: 'clinica', curb65: 'clinica', aldrete: 'clinica', bristol: 'clinica', flacc: 'dor', cpot: 'dor', dor: 'dor', 'wells-tep': 'cardio', katz: 'funcional', ecog: 'funcional' };
  function catEscala(sc) { return sc.cat || CAT_ESCALA_ANT[sc.id] || 'clinica'; }
  function viewScales() {
    setHeader('Escalas', false);
    $app.innerHTML = '<div class="search"><input id="eq" type="search" placeholder="Buscar escala (ex.: dor, queda, AVC, sepse)…" autocomplete="off" aria-label="Buscar escala"></div>' +
      '<p class="note">' + D.SCALES.length + ' escalas e índices clínicos · toque para aplicar; o resultado pode ser copiado para a evolução.</p><div id="el"></div>' +
      (store.get('escHist', []).length ? '<div class="ref-btns"><a class="btn sm ghost" href="#/escala-historico">🗂️ Avaliações salvas (' + store.get('escHist', []).length + ')</a></div>' : '');
    var eq = document.getElementById('eq'), el = document.getElementById('el');
    function render() {
      var t = norm(eq.value.trim()), ws = t ? t.split(/\s+/) : [];
      var ok = D.SCALES.filter(function (sc) { var n = norm(sc.nome + ' ' + sc.desc + ' ' + (GRUPOS_ESCALA.filter(function (g) { return g[0] === catEscala(sc); })[0] || [, , ''])[2]); return ws.every(function (w) { return n.indexOf(w) >= 0; }); });
      el.innerHTML = GRUPOS_ESCALA.map(function (g) {
        var ss = ok.filter(function (sc) { return catEscala(sc) === g[0]; });
        return ss.length ? '<h3 class="sub-h">' + g[1] + ' ' + esc(g[2]) + '</h3><div class="list">' + ss.map(function (sc) { return card('#/escala/' + sc.id, g[1], sc.nome, sc.desc, 'escala:' + sc.id); }).join('') + '</div>' : '';
      }).join('') || '<p class="empty-msg">Nenhuma escala encontrada.</p>';
    }
    addVoz(eq); eq.addEventListener('input', render); render();
  }
  var ESCALA_PROT = { nihss: ['avc'], abcd2: ['avc'], perc: ['tep'], heart: ['sca'], timi: ['sca'], cincinnati: ['avc'], 'hunt-hess': ['avc'], rankin: ['avc'], qsofa: ['sepse'], sofa: ['sepse'], news2: ['sepse'], 'cam-icu': ['delirium'], 'wells-tep': ['tep'],
    'wells-tvp': ['tev-profilaxia'], padua: ['tev-profilaxia'], morse: ['quedas'], downton: ['quedas'], 'humpty-dumpty': ['quedas'], braden: ['lesao-pressao'], push: ['lesao-pressao'], glasgow: ['tce'], 'glasgow-ped': ['tce'],
    silverman: ['reanimacao-neonatal'], apgar: ['reanimacao-neonatal'], poss: ['dor'], dor: ['dor'], bps: ['dor'], cpot: ['dor'], flacc: ['dor'], flebite: ['extravasamento'], infiltracao: ['extravasamento'], cha2ds2vasc: ['fa'], hasbled: ['fa'], curb65: ['pneumonia'], 'child-pugh': ['hda'], bishop: ['tpp'] };
  function protEscala(id) {
    return (ESCALA_PROT[id] || []).map(function (pid) { var p = PR.PROTOCOLOS.filter(function (x) { return x.id === pid; })[0]; return p ? '<a class="btn sm ghost" href="#/protocolo/' + pid + '">' + p.icon + ' Protocolo: ' + esc(p.nome) + '</a>' : ''; }).join('');
  }
  function viewEscalaHistorico() {
    setHeader('Avaliações salvas', true);
    var h = store.get('escHist', []);
    $app.innerHTML = '<p class="lead">Resultados de escalas salvos neste aparelho (não saem do celular).</p>' +
      (h.length ? '<div class="list">' + h.map(function (r, i) {
        return '<div class="card"><span class="card-ic">📋</span><span class="card-t"><b>' + esc(r.nome) + ' = ' + esc(String(r.score)) + '</b><small>' + esc(r.txt) + '<br>' + esc(r.quando) + (r.ref ? ' · ' + esc(r.ref) : '') + '</small></span><button type="button" class="btn sm ghost" data-del="' + i + '" aria-label="Apagar">🗑️</button></div>';
      }).join('') + '</div><div class="ref-btns"><button class="btn sm" id="eh-copy" type="button">📋 Copiar todas</button><button class="btn sm ghost" id="eh-clear" type="button">Apagar todas</button></div>'
        : '<p class="empty-msg">Nenhuma avaliação salva ainda.</p>');
    $app.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = function () { h.splice(+b.getAttribute('data-del'), 1); store.set('escHist', h); viewEscalaHistorico(); }; });
    var c = document.getElementById('eh-copy');
    if (c) c.onclick = function () { copiarTexto(h.map(function (r) { return r.quando + (r.ref ? ' — ' + r.ref : '') + ' — ' + r.nome + ': ' + r.score + ' (' + r.txt + ')'; }).join('\n')); };
    var cl = document.getElementById('eh-clear');
    if (cl) cl.onclick = function () { ask({ titulo: 'Apagar avaliações', msg: 'Apagar todas as avaliações salvas?', ok: 'Apagar', perigo: true }).then(function (sim) { if (sim) { store.set('escHist', []); viewEscalaHistorico(); } }); };
  }

  function viewScale(id) {
    var s = D.SCALES.filter(function (x) { return x.id === id; })[0];
    if (!s) return viewNotFound();
    setHeader(s.nome, true);
    $app.innerHTML = '<div class="head-row"><p class="lead">' + esc(s.desc) + (s.fonte ? '<br><small>Fonte: ' + esc(s.fonte) + '</small>' : '') + '</p>' + favButton('escala:' + s.id) + '</div>' +
      '<form id="sform" class="scale" onsubmit="return false">' + s.items.map(function (it, i) {
        return '<fieldset><legend>' + esc(it.label) + '</legend>' + it.opts.map(function (o) {
          return '<label class="opt"><input type="radio" name="s' + i + '" value="' + o[0] + '"><span class="opt-t">' + esc(o[1]) + '</span><span class="opt-p">' + (o[0] > 0 && s.id !== 'rass' ? '+' : '') + o[0] + '</span></label>';
        }).join('') + '</fieldset>';
      }).join('') + '</form>' +
      '<div class="score-bar" id="sbar"></div>' +
      '<div class="esc-acoes" id="sacoes" hidden><input id="sref" type="text" placeholder="Leito / paciente (opcional)" aria-label="Identificação"><button class="btn sm" id="scopy" type="button">📋 Copiar</button><button class="btn sm ghost" id="ssave" type="button">💾 Salvar</button></div>' +
      '<button class="btn ghost" id="sreset" type="button">Reiniciar</button>' +
      '<div class="ref-btns">' + protEscala(s.id) + reportarHtml('Escala: ' + s.nome) + '</div>' + revisaoLinha('escala:' + s.id);
    var ultimo = null;
    var form = document.getElementById('sform'), bar = document.getElementById('sbar');
    function run() {
      var vals = [], missing = 0, sum = 0;
      s.items.forEach(function (it, i) {
        var r = form.querySelector('input[name=s' + i + ']:checked');
        if (r) { vals[i] = +r.value; sum += +r.value; } else if (!it.optional) missing++;
      });
      document.getElementById('sacoes').hidden = !!missing;
      if (missing) { ultimo = null; bar.className = 'score-bar'; bar.innerHTML = '<span>Faltam ' + missing + ' ' + (missing > 1 ? 'itens' : 'item') + '</span><b>' + (vals.length ? sum : '—') + '</b>'; return; }
      var r = s.interp(sum, vals);
      ultimo = r;
      var mn = 0, mx = 0; s.items.forEach(function (it) { var ps = it.opts.map(function (o) { return o[0]; }); mn += Math.min.apply(null, ps); mx += Math.max.apply(null, ps); });
      bar.style.setProperty('--p', mx > mn ? Math.round((r.score - mn) / (mx - mn) * 100) : 0);
      bar.className = 'score-bar gauge ' + r.level;
      bar.innerHTML = '<span>' + esc(r.txt) + (r.label ? '<small>' + esc(r.label) + '</small>' : '') + '</span><b>' + (r.score > 0 && s.id === 'rass' ? '+' : '') + r.score + '</b>';
    }
    form.addEventListener('change', run);
    document.getElementById('sreset').onclick = function () { form.reset(); run(); window.scrollTo(0, 0); };
    function textoRes() {
      var itens = s.items.map(function (it, i) { var r = form.querySelector('input[name=s' + i + ']:checked'); return r ? it.label.replace(/^\d+[a-z]?\.\s*/, '') + ': ' + r.parentNode.querySelector('.opt-t').textContent : ''; }).filter(Boolean);
      var ref = document.getElementById('sref').value.trim();
      return new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) + (ref ? ' — ' + ref : '') + '\n' + s.nome + ' = ' + ultimo.score + ' — ' + ultimo.txt + (s.items.length > 1 ? '\n(' + itens.join('; ') + ')' : '');
    }
    document.getElementById('scopy').onclick = function () { if (ultimo) copiarTexto(textoRes()); };
    document.getElementById('ssave').onclick = function () {
      if (!ultimo) return;
      var h = store.get('escHist', []);
      h.unshift({ id: s.id, nome: s.nome, score: ultimo.score, txt: ultimo.txt, ref: document.getElementById('sref').value.trim(), quando: new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) });
      store.set('escHist', h.slice(0, 200)); toast('Avaliação salva');
    };
    run();
  }

  function viewAbout() {
    setHeader('Sobre', true);
    $app.innerHTML = '<div class="sec"><h3>Plantonista</h3><p>Calculadora de bolso para profissionais de enfermagem: gotejamento, regra de três, reconstituição, diluições, drogas vasoativas, transformação de soro, eletrólitos, pediatria, escalas e avaliações clínicas. Funciona offline e pode ser instalada na tela inicial do celular.</p></div>' +
      '<div class="alert warn">⚠️ <b>Aviso importante:</b> este aplicativo é uma ferramenta de apoio e não substitui o julgamento clínico, a prescrição médica, a bula do fabricante nem os protocolos institucionais. Diluições e doses variam entre fabricantes e serviços. Realize dupla checagem de medicamentos de alta vigilância.</div>' +
      '<div class="sec"><h3>Instalar no celular</h3><p>Android (Chrome): menu ⋮ → “Instalar app” ou “Adicionar à tela inicial”.<br>iPhone (Safari): botão Compartilhar → “Adicionar à Tela de Início”.</p></div>' +
      '<div class="sec"><h3>Fontes e revisão</h3><p><a href="#/conteudo">Conteúdo, conselho editorial, histórico de versões e privacidade</a> · <a href="#/instituicao">Pacote da minha instituição</a>.</p><p>As fichas são uma compilação de referências usuais e indicam se já foram revisadas por farmacêutico. Cada ficha tem link para a bula oficial no Bulário da Anvisa. <a href="#/revisao">Ver painel de revisão e referências</a>.</p></div>' +
      '<div class="sec"><h3>Backup e troca de aparelho</h3><p>Maletas, favoritos, anotações do caderno, flashcards e progresso de estudo ficam salvos apenas neste aparelho. Exporte um backup para guardar ou levar para outro celular.</p>' +
        '<button class="btn" id="bk-exp" type="button">📦 Exportar backup completo</button>' +
        '<label class="btn ghost file-btn">📥 Restaurar backup (.json)<input type="file" id="bk-imp" accept=".json,application/json"></label></div>' +
      '<button class="btn ghost" id="clear-data" type="button">Apagar dados do paciente e do uso (mantém as maletas)</button>' +
      '<p class="note">Apaga: paciente em atendimento, registro de administração, agenda do plantão, passagem SBAR, avaliações de escalas, registro de PCR, favoritos, recentes, leituras de código de barras e preferências de filtros. As maletas ficam (faça backup antes, se quiser apagar tudo).</p>';
    document.getElementById('bk-exp').onclick = function () {
      var bk = M.exportarBackup(loadMaletas(), favs()); bk.estudo = {}; ES.CHAVES_ESTUDO.forEach(function (k) { var v = store.get(k, null); if (v != null) bk.estudo[k] = v; });
      salvarArquivo(JSON.stringify(bk, null, 2), 'plantonista-backup-' + new Date().toISOString().slice(0, 10) + '.json', 'Backup Plantonista');
    };
    document.getElementById('bk-imp').onchange = function (e) {
      var f = e.target.files[0];
      if (!f) return;
      if (f.size > 5 * 1024 * 1024) { toast('Arquivo grande demais.', true); return; }
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var bruto = JSON.parse(rd.result), r = M.importarBackup(bruto, D.DRUGS.map(function (x) { return x.id; }));
          if (bruto.estudo) { var loc = {}; ES.CHAVES_ESTUDO.forEach(function (k) { loc[k] = store.get(k, undefined); }); var mes = ES.mesclarEstudo(loc, bruto.estudo); Object.keys(mes).forEach(function (k) { store.set(k, mes[k]); }); toast('Estudo restaurado: anotações, flashcards, progresso e provas.'); }
          var atuais = loadMaletas(), nomes = atuais.map(function (m) { return m.nome; });
          var novas = r.maletas.filter(function (m) { return nomes.indexOf(m.nome) < 0; });
          if (!store.trySet('maletas', atuais.concat(novas))) { toast('Não foi possível salvar neste navegador.', true); return; }
          var fv = favs(); r.favs.forEach(function (k) { if (fv.indexOf(k) < 0) fv.push(k); }); store.set('favs', fv);
          toast(novas.length + ' maleta(s) restaurada(s)' + (r.maletas.length - novas.length ? '; ' + (r.maletas.length - novas.length) + ' já existia(m)' : '') + '.');
        } catch (err) { toast(err instanceof SyntaxError ? 'Arquivo inválido.' : err.message, true); }
      };
      rd.readAsText(f);
    };
    document.getElementById('clear-data').onclick = function () {
      var btn = this;
      ask({ titulo: 'Apagar dados', msg: 'Apagar os dados do paciente, registros, agenda, SBAR, avaliações, PCR, favoritos e preferências deste aparelho? As maletas serão mantidas.', ok: 'Apagar', perigo: true }).then(function (sim) {
        if (!sim) return;
        var CHAVES = ['favs', 'simProg', 'simFiltro', 'notas', 'flash', 'estudoDias', 'temasLidos', 'fonte', 'ciFormVals', 'provas', 'provaCfg', 'certosTmp', 'aplAba', 'contaDepois', 'fabAcoes', 'fabMostrar', 'menuFechadas', 'recentes', 'paciente', 'registro', 'peso', 'plantao', 'plantaoDia', 'plantaoAviso', 'sbar', 'sbarAtual', 'escHist', 'pcr', 'scanHist',
          'apPref', 'bulCat', 'bulTipo', 'bulLetra', 'drugTab', 'confFiltro', 'amEstado', 'conferente', 'sri', 'sriConc', 'sriSeq'];
        var falhas = CHAVES.filter(function (k) { return !store.del(k); });
        if (falhas.length) { toast('Não foi possível apagar tudo (' + falhas.join(', ') + '). Tente de novo.', true); return; }
        btn.textContent = 'Dados apagados ✓'; btn.disabled = true; toast('Dados apagados deste aparelho.');
      });
    };
  }

  function viewNotFound() {
    setHeader('Não encontrado', true);
    $app.innerHTML = '<p class="empty-msg">Página não encontrada. <a href="#/">Voltar ao início</a></p>';
  }

  // ---------- roteador ----------
  function decodificar(x) { try { return decodeURIComponent(x); } catch (e) { return null; } }
  // ---------- menu lateral, favoritos e botão de emergência personalizável ----------
  var FAB_PADRAO = [['#/pcr', '🚨', 'PCR', 1], ['#/codigo/sepse', '🦠', 'Código Sepse', 1], ['#/codigo/avc', '🧠', 'Código AVC', 1], ['#/codigo/iam', '❤️', 'Código IAM', 1], ['#/codigo/trauma', '🚑', 'Código Trauma', 1],
    ['#/sri', '💉', 'Intubação (SRI)', 0], ['#/emergencia-ped', '👶', 'Emergência pediátrica', 0], ['#/emergencia', '🧰', 'Central de emergência', 0]];
  var FAB_MAX = 10;
  // ações prontas para o botão: as do padrão e outras de urgência/UTI
  var FAB_SUGERIDAS = FAB_PADRAO.concat([['#/codigos', '⏱️', 'Códigos de emergência', 0], ['#/infusao/noradrenalina', '🫀', 'Noradrenalina (mL/h)', 0], ['#/infusao', '💧', 'Bomba de infusão / DVA', 0],
    ['#/assistente-vm', '🫁', 'Assistente de ventilação', 0], ['#/gasometria', '🧪', 'Gasometria', 0], ['#/queimados', '🔥', 'Queimados (Parkland)', 0],
    ['#/escala/glasgow', '🧠', 'Escala de Glasgow', 0], ['#/escala/news2', '📋', 'NEWS2', 0], ['#/sbar', '📝', 'Passagem SBAR', 0], ['#/compatibilidade', '🔗', 'Compatibilidade em Y', 0], ['#/antimicrobianos', '🦠', 'Antibióticos', 0]]);
  function fabValida(a) { return Array.isArray(a) && typeof a[0] === 'string' && /^#\/[\w\-\/%.]*$/.test(a[0]) && typeof a[2] === 'string' && a[2].length > 0 && a[2].length <= 60; }
  function fabAcoes() { var v = store.get('fabAcoes', null); v = Array.isArray(v) ? v.filter(fabValida).slice(0, FAB_MAX) : null; return v && v.length ? v : FAB_PADRAO.slice(); }
  function fabSalvar(lista) { var ok = lista ? store.set('fabAcoes', lista.slice(0, FAB_MAX)) : store.del('fabAcoes'); window.dispatchEvent(new Event('enfcalc:fab')); return ok; }

  function menuSecoes() {
    return [
      ['emerg', '🚨', 'Emergência', [['#/pcr', '🚨', 'Modo PCR'], ['#/urgencias', '🚑', 'Urgências por sistema'], ['#/trombolise', '💥', 'Trombólise (AVC, IAM, TEP)'], ['#/codigos', '⏱️', 'Códigos de emergência'], ['#/codigo/sepse', '🦠', 'Código Sepse'], ['#/codigo/avc', '🧠', 'Código AVC'], ['#/codigo/iam', '❤️', 'Código IAM'],
        ['#/codigo/trauma', '🚑', 'Código Trauma'], ['#/choque', '🩸', 'Choque — checklist rápido'], ['#/cardioversao', '⚡', 'Cardioversão elétrica'], ['#/sri', '💉', 'Intubação — sequência rápida'], ['#/emergencia-ped', '👶', 'Emergência pediátrica'], ['#/queimados', '🔥', 'Queimados: mapa e Parkland'], ['#/emergencia', '🧰', 'Central de emergência']]],
      ['uti', '🫁', 'UTI e paciente crítico', [['#/uti', '🏥', 'Aba UTI'], ['#/assistente-vm', '🫁', 'Assistente de ventilação (VM, VNI, alto fluxo)'], ['#/infusao', '🫀', 'Drogas vasoativas / infusão contínua'],
        ['#/gasometria', '🧪', 'Interpretar gasometria'], ['#/calc/relacao-pf', '🫁', 'Relação P/F'], ['#/escala/rass', '📋', 'RASS'], ['#/ecg', '💓', 'ECG básico']]],
      ['med', '💊', 'Medicamentos', [['#/drogas', '💊', 'Bulário'], ['#/diluicoes', '🧴', 'Diluições'], ['#/aplicacao', '💉', 'Aplicação de medicamentos'], ['#/aplicacao/sonda', '🧷', 'Posso triturar? (sonda)'], ['#/aplicacao/certos', '✅', 'Checklist dos 9 certos'], ['#/aplicacao/conserv', '🗓️', 'Estabilidade e proteção da luz'], ['#/classes', '🧭', 'Classes de medicamentos'], ['#/antimicrobianos', '🦠', 'Antibióticos e resistência'], ['#/compatibilidade', '🔗', 'Interações e compatibilidade em Y'],
        ['#/hipodermoclise', '💧', 'Hipodermóclise'], ['#/scanner', '📷', 'Ler código de barras da caixa'], ['#/conferencia', '✅', 'Conferência das fichas'], ['#/prescricao', '🧾', 'Receita e prescrição'], ['#/exames', '🧪', 'Pedido de exames'], ['#/atestado', '📄', 'Atestado e declarações'], ['#/ajuste-renal', '🫘', 'Ajuste renal de doses'], ['#/alta-vigilancia', '🔴', 'Alta vigilância']]],
      ['calc', '🧮', 'Cálculos e avaliação', [['#/calculadoras', '🧮', 'Todas as calculadoras'], ['#/calc/gotejamento', '💧', 'Gotejamento'], ['#/escalas', '📋', 'Escalas clínicas'], ['#/escala/glasgow', '🧠', 'Glasgow'], ['#/escala/news2', '📊', 'NEWS2'],
        ['#/escala-historico', '🗂️', 'Avaliações salvas'], ['#/laboratorio', '🧪', 'Valores laboratoriais'], ['#/conversores', '🔄', 'Conversores de unidades'], ['#/cid', '📖', 'CID-10']]],
      ['cuid', '📑', 'Protocolos e cuidado', [['#/protocolos', '📑', 'Protocolos'], ['#/pops', '📘', 'POPs de enfermagem'], ['#/processo-enfermagem', '🧾', 'Processo de Enfermagem']].concat(MOD.MODULOS.map(function (m) { return ['#/modulo/' + m.id, m.icon, m.nome]; }))],
      ['ciencia', '📚', 'Conhecimento técnico-científico', [['#/ciencia', '📚', 'Base científica (' + window.Ciencia.TEMAS.length + ' temas)'], ['#/ciencia/formulas', '🧮', 'Fórmulas interativas'], ['#/ciencia/glossario', '🔤', 'Glossário de siglas'], ['#/ciencia/trilhas', '🧭', 'Trilhas de estudo'], ['#/ciencia/caderno', '📝', 'Meu caderno']].concat(window.Ciencia.TEMAS.map(function (t) { return ['#/ciencia/tema/' + t.id, t.icon, t.nome]; }))],
      ['plant', '🩺', 'Plantão', [['#/perfil', '🧭', 'Por profissão'], ['#/turno', '🩺', 'Painel do plantão'], ['#/plantao', '🗓️', 'Agenda de medicações'], ['#/modelos', '📝', 'Modelos de texto'], ['#/minha-escala', '📅', 'Minha escala de plantões'], ['#/sbar', '📝', 'Passagem de plantão (SBAR)'], ['#/atender', '🏠', 'Atendimento / administração'], ['#/maletas', '🧰', 'Minhas maletas']]],
      ['app', '⚙️', 'Personalizar e app', [['#/favoritos', '★', 'Meus favoritos'], ['#/botao-emergencia', '🎛️', 'Personalizar botão de emergência'], ['#/instituicao', '🏥', 'Protocolos da instituição'], ['#/conteudo', '🛡️', 'Conteúdo, revisão e fontes'],
        ['#/ferramentas', '🛠️', 'Ferramentas'], ['#/sobre', 'ⓘ', 'Sobre, backup e dados']]]
    ];
  }
  function entradasPorChave() { var m = {}; allEntries().forEach(function (e) { if (!m[e.key]) m[e.key] = e; }); return m; }
  function favEntradas(mapa) { mapa = mapa || entradasPorChave(); return favs().map(function (k) { return mapa[k]; }).filter(Boolean); }

  var soltarMenu = null;
  function fecharMenu() {
    var g = document.getElementById('gaveta'); if (!g) return;
    g.classList.remove('aberta'); var b = document.getElementById('btn-menu'); if (b) b.setAttribute('aria-expanded', 'false');
    if (soltarMenu) { soltarMenu(); soltarMenu = null; }
    setTimeout(function () { g.remove(); }, 260);
  }
  function abrirMenu() {
    if (document.getElementById('gaveta')) return;
    var hash = location.hash || '#/', fechadas = store.get('menuFechadas', []), fe = favs().length ? favEntradas() : [];
    function item(a) { var at = hash === a[0]; return '<a href="' + esc(a[0]) + '" class="gav-i' + (at ? ' atual' : '') + '"' + (at ? ' aria-current="page"' : '') + ' data-busca="' + esc(norm(a[2])) + '"><span>' + a[1] + '</span>' + esc(a[2]) + '</a>'; }
    var g = document.createElement('div'); g.id = 'gaveta'; g.className = 'gaveta';
    g.innerHTML = '<div class="gav-fundo"></div><nav class="gav-painel" role="dialog" aria-modal="true" aria-label="Menu">' +
      '<div class="gav-topo"><div class="gav-logo">✚ Plantonista<small>plantão · medicamentos · estudo</small></div>' + contaChip() + '<button type="button" class="icon-btn gav-x" aria-label="Fechar menu">✕</button></div>' +
      '<svg class="gav-ecg" viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true"><path d="M0 14 H110 l4 -3 l4 3 H130 l3 -12 l5 20 l3 -10 l2 2 H160 l6 -4 l6 4 H300"/></svg>' +
      '<div class="gav-busca"><input id="gav-q" type="search" placeholder="Filtrar o menu…" aria-label="Filtrar o menu" autocomplete="off"></div>' +
      '<div class="gav-corpo">' +
        '<a class="gav-sim" href="#/simuladores" data-busca="simulacao treino simulador caso quiz estudo"><span class="sim-tag">SIMULAÇÃO</span><b>🎓 Simulação e treino</b><small>Área separada de estudo: simuladores, casos clínicos e quiz de ' + SIM.AREAS.length + ' áreas</small></a>' +
        '<div class="gav-sec gav-fav"><div class="gav-h"><span>★ Favoritos</span><a href="#/favoritos" class="gav-mais">editar</a></div>' +
          (fe.length ? fe.slice(0, 8).map(function (e) { return item([e.href, e.icon, e.title]); }).join('') : '<p class="gav-vazio">Toque na ☆ de qualquer tela para fixar aqui.</p>') + '</div>' +
        menuSecoes().map(function (s) {
          return '<details class="gav-sec" data-sec="' + s[0] + '"' + (fechadas.indexOf(s[0]) >= 0 ? '' : ' open') + '><summary class="gav-h"><span>' + s[1] + ' ' + esc(s[2]) + '</span><small>' + s[3].length + '</small></summary>' + s[3].map(item).join('') + '</details>';
        }).join('') +
        '<div class="gav-fonte" role="group" aria-label="Tamanho do texto"><span>Tamanho do texto</span><button type="button" data-fs="-" aria-label="Diminuir texto">A−</button><output id="fs-v">' + store.get('fonte', 100) + '%</output><button type="button" data-fs="+" aria-label="Aumentar texto">A+</button><button type="button" data-fs="0" aria-label="Tamanho padrão">↺</button></div>' +
        '<p class="gav-rodape">Plataforma de apoio à prática, informação e estudo — confira prescrição, bula e protocolos da instituição.</p>' +
      '</div></nav>';
    document.body.appendChild(g);
    var b = document.getElementById('btn-menu'); if (b) b.setAttribute('aria-expanded', 'true');
    void g.offsetWidth; g.classList.add('aberta');
    soltarMenu = prenderFoco(g);
    g.querySelector('.gav-fundo').onclick = fecharMenu;
    g.querySelector('.gav-x').onclick = fecharMenu;
    g.addEventListener('keydown', function (e) { if (e.key === 'Escape') fecharMenu(); });
    g.addEventListener('click', function (e) { var a = e.target.closest('a[href]'); if (a) { if (a.getAttribute('href') === hash) fecharMenu(); else setTimeout(fecharMenu, 0); } });
    g.querySelectorAll('details.gav-sec').forEach(function (d) {
      d.addEventListener('toggle', function () { if (g.classList.contains('filtrando')) return; var f = store.get('menuFechadas', []).filter(function (x) { return x !== d.getAttribute('data-sec'); }); if (!d.open) f.push(d.getAttribute('data-sec')); store.set('menuFechadas', f); });
    });
    var q = g.querySelector('#gav-q');
    q.oninput = function () {
      var t = norm(q.value.trim());
      g.classList.toggle('filtrando', !!t);
      g.querySelectorAll('.gav-sec').forEach(function (s) {
        var n = 0; s.querySelectorAll('.gav-i').forEach(function (a) { var v = !t || a.getAttribute('data-busca').indexOf(t) >= 0; a.hidden = !v; if (v) n++; });
        s.hidden = !!t && !n; if (t && s.tagName === 'DETAILS') s.open = true;
      });
      var gs = g.querySelector('.gav-sim'); if (gs) gs.hidden = !!t && gs.getAttribute('data-busca').indexOf(t) < 0;
    };
    var at = g.querySelector('.gav-i.atual'); (at || g.querySelector('.gav-x')).focus({ preventScroll: true });
    if (at && at.scrollIntoView) at.scrollIntoView({ block: 'center' });
  }
  document.addEventListener('click', function (e) { if (e.target.closest('#btn-menu')) abrirMenu(); });
  // deslizar a partir da borda esquerda abre o menu
  (function () {
    var x0 = null, y0 = 0;
    document.addEventListener('touchstart', function (e) { var t = e.touches[0]; x0 = t.clientX < 20 && !document.getElementById('gaveta') && !document.querySelector('.modal:not([hidden])') ? t.clientX : null; y0 = t.clientY; }, { passive: true });
    document.addEventListener('touchend', function (e) { if (x0 == null) return; var t = e.changedTouches[0]; if (t.clientX - x0 > 70 && Math.abs(t.clientY - y0) < 60) abrirMenu(); x0 = null; }, { passive: true });
  })();

  // estrela da barra superior: favorita a tela atual quando ela não tem estrela própria
  function chaveFavRota(parts) {
    var k = { uti: 'view:uti', emergencia: 'view:emergencia', codigos: 'view:codigos', pops: 'view:pops', escalas: 'view:escalas', turno: 'view:turno', calculadoras: 'view:calculadoras', drogas: 'view:drogas',
      protocolos: 'view:protocolos', maletas: parts[1] ? '' : 'view:maletas', plantao: 'view:plantao', sbar: 'view:sbar', laboratorio: 'view:lab', ecg: 'view:ecg', gasometria: 'view:gaso', queimados: 'view:queim',
      monitor: 'view:monitor', treino: parts[1] ? '' : 'view:treino', simuladores: 'view:sims', aplicacao: parts[1] === 'sonda' ? 'view:triturar' : parts[1] === 'conserv' ? 'view:conserv' : !parts[1] ? 'view:aplicacao' : '', ciencia: parts[1] === 'tema' && parts[2] ? '' : !parts[1] ? 'view:ciencia' : parts[1] === 'trilhas' ? 'view:trilhas' : parts[1] === 'caderno' ? 'view:caderno' : parts[1] === 'trilha' && parts[2] ? 'trilha:' + parts[2] : parts[1] === 'formulas' ? 'view:formulas' : parts[1] === 'glossario' ? 'view:glossario' : '', sim: parts[1] === 'flash' && !parts[2] ? 'view:flash' : parts[1] === 'prova' ? 'view:prova' : parts[1] === 'caso' && parts[2] ? 'simcaso:' + parts[2] : parts[1] === 'quiz' && parts[2] ? 'simquiz:' + parts[2] : '', ventilador: 'view:vent', 'assistente-vm': 'view:avm', pcr: 'view:pcr', sri: 'view:sri', 'emergencia-ped': 'view:emergped', antimicrobianos: 'view:antimicrobianos',
      compatibilidade: 'view:compat', hipodermoclise: 'view:hipo', scanner: 'view:scanner', classes: 'view:classes', 'processo-enfermagem': 'view:pe', codigo: parts[1] ? 'cod:' + parts[1] : '',
      maleta: parts[1] && !parts[2] ? 'maleta:' + parts[1] : '', infusao: 'view:infusao' }[parts[0]];
    return k || '';
  }
  function atualizaEstrela(parts) {
    var b = document.getElementById('btn-fav'); if (!b) return;
    var k = chaveFavRota(parts), propria = k && $app.querySelector('[data-fav="' + k + '"]');
    b.hidden = !k || !!propria;
    if (!k) return;
    var on = isFav(k); b.setAttribute('data-k', k); b.textContent = on ? '★' : '☆'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Remover dos favoritos' : 'Adicionar aos favoritos');
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('#btn-fav'); if (!b) return;
    var k = b.getAttribute('data-k'); if (!k) return;
    var on = toggleFav(k); b.textContent = on ? '★' : '☆'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Remover dos favoritos' : 'Adicionar aos favoritos');
    toast(on ? '★ Adicionado aos favoritos' : 'Removido dos favoritos');
  });

  // ---- tela de Favoritos ----
  function viewFavoritos() {
    setHeader('Favoritos', false);
    var mapa = entradasPorChave(), todas = null;
    var SUG = ['view:pcr', 'cod:sepse', 'cod:avc', 'view:sri', 'view:infusao', 'view:avm', 'view:gaso', 'escala:glasgow', 'escala:news2', 'view:compat', 'view:sbar', 'view:antimicrobianos'];
    $app.innerHTML = '<p class="lead">Suas telas, medicamentos, cálculos, escalas e protocolos fixados — na ordem que você quiser.</p>' +
      '<div id="fv-lista"></div>' +
      secT('Adicionar aos favoritos') +
      '<div class="search"><input id="fv-q" type="search" placeholder="Buscar medicamento, cálculo, escala, protocolo…" autocomplete="off" aria-label="Buscar para favoritar"></div><div id="fv-res" class="list"></div>' +
      '<div id="fv-sug"></div>' +
      secT('Atalhos') + '<div class="list">' + card('#/botao-emergencia', '🎛️', 'Personalizar botão de emergência', 'Escolha e ordene as ações do botão 🚨') +
        '<button type="button" class="card" id="fv-menu"><span class="card-ic">☰</span><span class="card-t"><b>Abrir o menu completo</b><small>Todas as seções do app</small></span><span class="chev">›</span></button></div>' +
      '<p class="note">Os favoritos ficam salvos só neste aparelho e entram no backup (Sobre → Backup).</p>';
    function linhaAdd(e) { var on = isFav(e.key); return '<div class="fv-add"><a class="fv-add-t" href="' + esc(e.href) + '"><span>' + e.icon + '</span><b>' + esc(e.title) + '</b><small>' + esc(e.desc || '') + '</small></a><button type="button" class="fv-tg' + (on ? ' on' : '') + '" data-tg="' + esc(e.key) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Remover ' : 'Favoritar ') + esc(e.title) + '">' + (on ? '★' : '☆') + '</button></div>'; }
    function desenhar() {
      var fe = favEntradas(mapa);
      document.getElementById('fv-lista').innerHTML = fe.length ?
        '<ol class="fv-lista">' + fe.map(function (e, i) {
          return '<li class="fv-it"><a href="' + esc(e.href) + '" class="fv-l"><span class="fv-ic">' + e.icon + '</span><span class="card-t"><b>' + esc(e.title) + '</b><small>' + esc(e.desc || '') + '</small></span></a>' +
            '<span class="fv-acoes"><button type="button" class="fv-b" data-mv="-1" data-i="' + i + '" aria-label="Subir ' + esc(e.title) + '"' + (i ? '' : ' disabled') + '>↑</button><button type="button" class="fv-b" data-mv="1" data-i="' + i + '" aria-label="Descer ' + esc(e.title) + '"' + (i < fe.length - 1 ? '' : ' disabled') + '>↓</button>' +
            '<button type="button" class="fv-b fv-rm" data-rm="' + esc(e.key) + '" aria-label="Remover ' + esc(e.title) + ' dos favoritos">✕</button></span></li>';
        }).join('') + '</ol>' :
        '<div class="vazio-fav"><div class="vf-ic">☆</div><b>Nenhum favorito ainda</b><p>Toque na estrela ☆ de uma ficha, cálculo, escala, protocolo ou tela, ou adicione abaixo.</p></div>';
      var sg = SUG.filter(function (k) { return mapa[k] && !isFav(k); });
      document.getElementById('fv-sug').innerHTML = sg.length ? secT('Sugestões para urgência e emergência') + '<div class="list">' + sg.map(function (k) { return linhaAdd(mapa[k]); }).join('') + '</div>' : '';
      buscar();
    }
    function buscar() {
      var q = norm(document.getElementById('fv-q').value.trim()), out = document.getElementById('fv-res');
      if (q.length < 2) { out.innerHTML = ''; return; }
      if (!todas) todas = Object.keys(mapa).map(function (k) { return mapa[k]; });
      var ach = todas.filter(function (e) { return norm(e.title).indexOf(q) >= 0; }).concat(todas.filter(function (e) { return norm(e.title).indexOf(q) < 0 && norm(e.search || '').indexOf(q) >= 0; })).slice(0, 15);
      out.innerHTML = ach.length ? ach.map(linhaAdd).join('') : '<p class="note">Nada encontrado para “' + esc(q) + '”.</p>';
    }
    function mover(i, d) { var f = favEntradas(mapa).map(function (e) { return e.key; }), j = i + d; if (j < 0 || j >= f.length) return; var t = f[i]; f[i] = f[j]; f[j] = t; store.set('favs', f); }
    document.getElementById('fv-q').oninput = buscar;
    document.getElementById('fv-menu').onclick = abrirMenu;
    $app.onclick = function (e) {
      var mv = e.target.closest('[data-mv]'), rm = e.target.closest('[data-rm]'), tg = e.target.closest('[data-tg]');
      if (mv) { var i = +mv.getAttribute('data-i'), d = +mv.getAttribute('data-mv'); mover(i, d); desenhar(); var alvo = $app.querySelector('[data-mv="' + d + '"][data-i="' + (i + d) + '"]'); if (alvo && !alvo.disabled) alvo.focus(); else { var o = $app.querySelectorAll('.fv-it')[i + d]; if (o) o.querySelector('a').focus(); } }
      else if (rm) { var k = rm.getAttribute('data-rm'), nome = (mapa[k] || {}).title || 'item'; toggleFav(k); desenhar(); toast('Removido: ' + nome); }
      else if (tg) { var on = toggleFav(tg.getAttribute('data-tg')); desenhar(); toast(on ? '★ Adicionado aos favoritos' : 'Removido dos favoritos'); var nb = $app.querySelector('[data-tg="' + tg.getAttribute('data-tg') + '"]'); if (nb) nb.focus(); }
    };
    desenhar();
  }

  // ---- personalizar o botão de emergência ----
  function viewBotaoEmergencia() {
    setHeader('Botão de emergência', true);
    var lista = fabAcoes(), mapa = null;
    function igual(a, b) { return a.length === b.length && a.every(function (x, i) { return x[0] === b[i][0] && x[2] === b[i][2]; }); }
    function salvar() { if (!fabSalvar(igual(lista, FAB_PADRAO) ? null : lista)) toast('Não foi possível salvar neste navegador', true); }
    function tem(h) { return lista.some(function (a) { return a[0] === h; }); }
    function linhaCat(a) { var on = tem(a[0]); return '<button type="button" class="fe-cat' + (on ? ' on' : '') + '" data-add="' + esc(JSON.stringify(a)) + '"' + (on ? ' aria-pressed="true"' : ' aria-pressed="false"') + '><span>' + a[1] + '</span>' + esc(a[2]) + '<i>' + (on ? '✓' : '+') + '</i></button>'; }
    $app.innerHTML = '<p class="lead">Escolha o que aparece no botão 🚨 que fica em todas as telas — até ' + FAB_MAX + ' ações, na ordem que você usa no plantão.</p>' +
      '<label class="fe-mostrar"><input type="checkbox" id="fe-mostrar"' + (store.get('fabMostrar', true) ? ' checked' : '') + '> Mostrar o botão de emergência</label>' +
      '<div class="fe-prev" aria-hidden="true"><div class="fe-prev-menu" id="fe-prev"></div><span class="fe-prev-fab">🚨</span></div>' +
      secT('Ações do botão', '<span class="fe-cont" id="fe-cont"></span>') + '<ol class="fv-lista" id="fe-lista"></ol>' +
      '<div class="ref-btns"><button type="button" class="btn sm ghost" id="fe-padrao">↺ Restaurar padrão</button><button type="button" class="btn sm" id="fe-abrir">Testar o botão</button></div>' +
      secT('Urgência, emergência e UTI') + '<div class="fe-grade" id="fe-sug"></div>' +
      secT('Dos seus favoritos') + '<div class="fe-grade" id="fe-fav"></div>' +
      secT('Qualquer tela do app') + '<div class="search"><input id="fe-q" type="search" placeholder="Buscar medicamento, cálculo, escala, protocolo…" autocomplete="off" aria-label="Buscar ação"></div><div class="fe-grade" id="fe-res"></div>';
    function desenhar() {
      document.getElementById('fe-cont').textContent = lista.length + '/' + FAB_MAX;
      document.getElementById('fe-lista').innerHTML = lista.map(function (a, i) {
        return '<li class="fv-it"><span class="fv-l"><span class="fv-ic' + (a[3] ? ' verm' : '') + '">' + a[1] + '</span><span class="card-t"><b>' + esc(a[2]) + '</b><small>' + esc(a[0].replace(/^#\//, '')) + '</small></span></span>' +
          '<span class="fv-acoes"><button type="button" class="fv-b" data-cor="' + i + '" aria-pressed="' + !!a[3] + '" aria-label="Destacar em vermelho: ' + esc(a[2]) + '" title="Destaque vermelho">' + (a[3] ? '🔴' : '⚪') + '</button>' +
          '<button type="button" class="fv-b" data-mv="-1" data-i="' + i + '" aria-label="Subir ' + esc(a[2]) + '"' + (i ? '' : ' disabled') + '>↑</button><button type="button" class="fv-b" data-mv="1" data-i="' + i + '" aria-label="Descer ' + esc(a[2]) + '"' + (i < lista.length - 1 ? '' : ' disabled') + '>↓</button>' +
          '<button type="button" class="fv-b fv-rm" data-rm="' + i + '" aria-label="Tirar ' + esc(a[2]) + ' do botão"' + (lista.length > 1 ? '' : ' disabled') + '>✕</button></span></li>';
      }).join('');
      document.getElementById('fe-prev').innerHTML = lista.slice().reverse().map(function (a) { return '<span class="' + (a[3] ? 'verm' : '') + '">' + esc(a[2]) + '<i>' + a[1] + '</i></span>'; }).join('');
      document.getElementById('fe-sug').innerHTML = FAB_SUGERIDAS.map(linhaCat).join('');
      if (!mapa) mapa = entradasPorChave();
      var fe = favEntradas(mapa);
      document.getElementById('fe-fav').innerHTML = fe.length ? fe.map(function (e) { return linhaCat([e.href, e.icon, e.title, 0]); }).join('') : '<p class="note">Sem favoritos ainda. <a href="#/favoritos">Adicionar favoritos</a></p>';
      buscar();
    }
    function buscar() {
      var q = norm(document.getElementById('fe-q').value.trim()), out = document.getElementById('fe-res');
      if (q.length < 2) { out.innerHTML = ''; return; }
      if (!mapa) mapa = entradasPorChave();
      var ach = Object.keys(mapa).map(function (k) { return mapa[k]; }).filter(function (e) { return norm(e.title).indexOf(q) >= 0; }).slice(0, 12);
      out.innerHTML = ach.length ? ach.map(function (e) { return linhaCat([e.href, e.icon, e.title, 0]); }).join('') : '<p class="note">Nada encontrado.</p>';
    }
    document.getElementById('fe-q').oninput = buscar;
    document.getElementById('fe-mostrar').onchange = function () { store.set('fabMostrar', this.checked); window.dispatchEvent(new Event('enfcalc:fab')); toast(this.checked ? 'Botão de emergência visível' : 'Botão de emergência oculto (o 🚨 PCR continua no topo)'); };
    document.getElementById('fe-padrao').onclick = function () { lista = FAB_PADRAO.slice(); fabSalvar(null); desenhar(); toast('Padrão restaurado'); };
    document.getElementById('fe-abrir').onclick = function () { var f = document.getElementById('fab-emerg'); if (f && !f.classList.contains('fab-off')) f.click(); else toast('Ative “Mostrar o botão de emergência” primeiro'); };
    $app.onclick = function (e) {
      var mv = e.target.closest('[data-mv]'), rm = e.target.closest('[data-rm]'), add = e.target.closest('[data-add]'), cor = e.target.closest('[data-cor]');
      if (mv) { var i = +mv.getAttribute('data-i'), d = +mv.getAttribute('data-mv'), j = i + d; if (j < 0 || j >= lista.length) return; var t = lista[i]; lista[i] = lista[j]; lista[j] = t; salvar(); desenhar(); var al = $app.querySelector('[data-mv="' + d + '"][data-i="' + j + '"]'); if (al && !al.disabled) al.focus(); }
      else if (rm) { if (lista.length < 2) return; var x = lista.splice(+rm.getAttribute('data-rm'), 1)[0]; salvar(); desenhar(); toast('Tirado do botão: ' + x[2]); }
      else if (cor) { var c = +cor.getAttribute('data-cor'); lista[c] = lista[c].slice(); lista[c][3] = lista[c][3] ? 0 : 1; salvar(); desenhar(); var nc = $app.querySelector('[data-cor="' + c + '"]'); if (nc) nc.focus(); }
      else if (add) {
        var a; try { a = JSON.parse(add.getAttribute('data-add')); } catch (er) { return; }
        if (!fabValida(a)) return;
        var k = lista.findIndex(function (y) { return y[0] === a[0]; });
        if (k >= 0) { if (lista.length < 2) return; lista.splice(k, 1); toast('Tirado do botão: ' + a[2]); }
        else if (lista.length >= FAB_MAX) { toast('Limite de ' + FAB_MAX + ' ações — tire uma antes de adicionar', true); return; }
        else { lista.push([a[0], a[1], a[2], a[3] ? 1 : 0]); toast('Adicionado ao botão: ' + a[2]); }
        salvar(); var sel = add.getAttribute('data-add'); desenhar();
        var nb = [].slice.call($app.querySelectorAll('[data-add]')).filter(function (b) { return b.getAttribute('data-add') === sel || (function () { try { return JSON.parse(b.getAttribute('data-add'))[0] === a[0]; } catch (er) { return false; } })(); })[0]; if (nb) nb.focus();
      }
    };
    desenhar();
  }

  function route() {
    limparTimersView();
    $app.onclick = null; $app.oninput = null; $app.onkeydown = null;
    fecharMenu();
    var pal = document.getElementById('paleta'); if (pal) { pal.remove(); document.body.classList.remove('pal-aberta'); if (paletaSoltar) { paletaSoltar(); paletaSoltar = null; } }
    var h = location.hash.replace(/^#\/?/, '');
    var parts = h.split('/');
    window.scrollTo(0, 0);
    pararPCRTimers();
    tpRerender = null; tpTexto = ''; rxAtual = null; document.body.classList.remove('rc-imprimir'); if (ROTAS_DOC.indexOf(parts[0]) < 0) { rxPacTransito = ''; rxAtTransito = null; }
    var rk = { protocolo: 'prot:' + parts[1], sri: 'view:sri', hipodermoclise: 'view:hipo', calc: 'calc:' + parts[1], droga: 'droga:' + parts[1], escala: 'escala:' + parts[1], pcr: 'view:pcr', 'emergencia-ped': 'view:emergped', compatibilidade: 'view:compat', infusao: 'view:infusao', modulo: 'mod:' + parts[1], scanner: 'view:scanner', classes: 'view:classes', plantao: 'view:plantao', sbar: 'view:sbar', antimicrobianos: 'view:antimicrobianos', pop: 'pop:' + parts[1], 'processo-enfermagem': 'view:pe', laboratorio: 'view:lab', ecg: 'view:ecg', ventilador: 'view:vent', 'assistente-vm': 'view:avm', codigo: 'cod:' + parts[1], choque: 'view:choque', cardioversao: 'view:cardioversao', conversores: 'view:conversores', urgencias: parts[1] ? '' : 'view:urgencias', trombolise: 'view:trombolise', diluicoes: parts[1] ? '' : 'view:diluicoes', modelos: !parts[1] ? 'view:modelos' : parts[1] === 'meus' ? 'view:meus-modelos' : parts[1] === 'encaminhamento' ? 'view:encaminhamento' : parts[1] === 'evolucao' && !parts[2] ? 'view:evolucoes' : '', cid: 'view:cid', 'minha-escala': 'view:minha-escala', prescricao: 'view:prescricao', exames: 'view:exames', atestado: 'view:atestado', 'historico-receitas': 'view:historico-receitas', 'ajuste-renal': 'view:ajuste-renal', 'alta-vigilancia': 'view:alta-vigilancia', gasometria: 'view:gaso', queimados: 'view:queim', monitor: 'view:monitor', treino: 'view:treino' }[parts[0]];
    if (rk && (parts[1] || rk.indexOf('view:') === 0)) addRecente(rk);
    var bloqueado = !window.Conta.liberado(location.hash || '#/');
    if (bloqueado) viewPaywall(parts[0]); else switch (parts[0]) {
      case '': viewHome(); break;
      case 'conta': viewConta(parts.slice(1).join('/')); break;
      case 'indicacao': viewIndicacao(); break;
      case 'admin': viewAdmin(parts[1]); break;
      case 'calculadoras': viewCalcList(); break;
      case 'favoritos': viewFavoritos(); break;
      case 'perfil': viewPerfil(parts[1]); break;
      case 'choque': viewChoque(); break;
      case 'cardioversao': viewCardioversao(); break;
      case 'conversores': viewConversores(parts[1]); break;
      case 'cid': viewCID(parts[1], parts[2]); break;
      case 'minha-escala': viewMinhaEscala(); break;
      case 'prescricao': viewPrescricao(); break;
      case 'receita': viewReceita(); break;
      case 'exames': viewExames(); break;
      case 'atestado': viewAtestado(); break;
      case 'historico-receitas': viewHistoricoRx(); break;
      case 'ajuste-renal': viewAjusteRenal(); break;
      case 'alta-vigilancia': viewAltaVigilancia(); break;
      case 'botao-emergencia': viewBotaoEmergencia(); break;
      case 'calc': viewCalc(parts[1], parts[2]); break;
      case 'infusao': viewInfusao(parts[1]); break;
      case 'drogas': viewDrugs(); break;
      case 'droga': { var al = parts[2] ? decodificar(parts[2]) : ''; if (al === null) viewNotFound(); else viewDrug(parts[1], al); } break;
      case 'escalas': viewScales(); break;
      case 'escala': viewScale(parts[1]); break;
      case 'escala-historico': viewEscalaHistorico(); break;
      case 'sobre': viewAbout(); break;
      case 'revisao': viewRevisao(parts[1]); break;
      case 'pcr': viewPCR(); break;
      case 'emergencia': viewEmergencia(); break;
      case 'urgencias': viewUrgencias(parts[1]); break;
      case 'trombolise': viewTrombolise(parts[1]); break;
      case 'modelos': viewModelos(parts[1], parts[2]); break;
      case 'diluicoes': viewDiluicoes(parts[1]); break;
      case 'protocolos': viewProtocolos(); break;
      case 'modulo': viewModulo(parts[1]); break;
      case 'conferencia': viewConferencia(); break;
      case 'protocolo': viewProtocolo(parts[1]); break;
      case 'sri': viewSRI(); break;
      case 'hipodermoclise': viewHipo(); break;
      case 'ferramentas': viewFerramentas(); break;
      case 'scanner': viewScanner(); break;
      case 'classes': viewClasses(parts[1]); break;
      case 'classe': { var kc = decodificar(parts[1] || ''); if (kc === null) viewNotFound(); else viewClasse(kc); } break;
      case 'plantao': viewPlantao(); break;
      case 'turno': viewTurno(); break;
      case 'antimicrobianos': viewAntimicrobianos(); break;
      case 'pops': viewPOPs(); break;
      case 'pop': viewPOP(parts[1]); break;
      case 'processo-enfermagem': viewPE(); break;
      case 'laboratorio': viewLab(); break;
      case 'ecg': viewECG(); break;
      case 'instituicao': viewInstituicao(); break;
      case 'protocolo-local': viewProtocoloLocal(parts[1]); break;
      case 'conteudo': viewConteudo(); break;
      case 'uti': viewUTI(); break;
      case 'simuladores': viewSimuladores(); break;
      case 'ciencia': viewCiencia(parts[1], parts[2]); break;
      case 'aplicacao': viewAplicacao(parts[1], parts[2]); break;
      case 'sim': viewSim(parts[1], parts[2]); break;
      case 'sair-simulacao': { var vf = '#/'; try { vf = sessionStorage.getItem('enfcalc.foraSim') || '#/'; } catch (e) { /* ok */ } location.replace(vf); return; }
      case 'assistente-vm': viewAssistenteVM(); break;
      case 'ventilador': viewVentilador(); break;
      case 'codigos': viewCodigos(); break;
      case 'codigo': viewCodigo(parts[1]); break;
      case 'gasometria': viewGasometria(); break;
      case 'queimados': viewQueimados(); break;
      case 'monitor': viewMonitor(parts[1]); break;
      case 'treino': viewTreino(parts[1]); break;
      case 'sbar': viewSBAR(); break;
      case 'atender': viewAtender('lib'); break;
      case 'emergencia-ped': viewEmergPed(); break;
      case 'compatibilidade': viewCompat(parts[1]); break;
      case 'maletas': if (parts[1] === 'nova') viewMaletaForm(null, parts[2]); else viewMaletas(); break;
      case 'maleta':
        if (!parts[2]) viewMaleta(parts[1]);
        else if (parts[2] === 'adicionar') viewMaletaAdd(parts[1]);
        else if (parts[2] === 'novo') viewCustomForm(parts[1]);
        else if (parts[2] === 'editar') { if (parts[3]) viewCustomForm(parts[1], parts[3]); else viewMaletaForm(parts[1]); }
        else if (parts[2] === 'item') viewMaletaItem(parts[1], parts[3]);
        else if (parts[2] === 'ficha') viewMaletaFicha(parts[1]);
        else if (parts[2] === 'atender') { if (parts[3]) viewAtenderItem(parts[1], parts[3]); else viewAtender(parts[1]); }
        else viewNotFound();
        break;
      default: viewNotFound();
    }
    acessibilidade();
    atualizaEstrela(parts);
    var emSim = !bloqueado && /^(simuladores|sim|ventilador|monitor|treino)$/.test(parts[0]);
    document.body.classList.toggle('modo-sim', emSim);
    if (!emSim) try { sessionStorage.setItem('enfcalc.foraSim', location.hash || '#/'); } catch (e) { /* ok */ }
  }

  // validação visual de todo campo numérico do app
  $app.addEventListener('input', function (e) { if (e.target.matches && e.target.matches('input[inputmode="decimal"]')) validarCampo(e.target); });

  // favoritos (delegação)
  $app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-fav]');
    if (!b) return;
    var on = toggleFav(b.getAttribute('data-fav'));
    b.classList.toggle('on', on);
    b.textContent = on ? '★' : '☆';
    b.setAttribute('aria-pressed', on);
  });

  $back.addEventListener('click', function () {
    if (history.length > 1) history.back(); else location.hash = '#/';
  });

  // aviso inicial
  var modal = document.getElementById('disclaimer-modal');
  if (!store.get('aceite', false)) {
    modal.hidden = false;
    var soltarAviso = prenderFoco(modal);
    document.getElementById('btn-aceite').focus();
    document.getElementById('btn-aceite').onclick = function () {
      store.set('aceite', true);
      modal.hidden = true; soltarAviso();
    };
  }

  window.addEventListener('hashchange', route);
  route();
  window.Conta.iniciar().then(function () { var h = location.hash || '#/'; if (window.Conta.rotaPremium(h) || h === '#/' || h === '#' || /^#\/(conta|indicacao|admin)/.test(h)) route(); });

  if (!EMBED && !LJ.nativo() && 'serviceWorker' in navigator && location.protocol !== 'file:') { // no app nativo os arquivos já vêm no pacote
    var tinhaSW = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!tinhaSW || document.getElementById('upd-bar')) return;
      var b = document.createElement('div'); b.id = 'upd-bar'; b.className = 'upd-bar';
      b.innerHTML = '✨ Nova versão do Plantonista instalada. <button type="button" class="btn sm">Atualizar agora</button>';
      b.querySelector('button').onclick = function () { location.reload(); };
      document.body.appendChild(b);
    });
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* offline indisponível */ }); });
  }

  // exposto para testes
  window.EnfCalc = { CALCS: CALCS, num: num, fmt: fmt, palette: abrirPaleta, toast: toast, FAB_PADRAO: FAB_PADRAO, FAB_MAX: FAB_MAX, menu: abrirMenu };
})();
