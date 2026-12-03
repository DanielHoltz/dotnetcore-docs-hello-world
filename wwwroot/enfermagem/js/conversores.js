/*
 * Plantonista — conversores de unidades usados no plantão.
 * Fatores lineares a partir de massas molares (pesos atômicos IUPAC) e das definições exatas das unidades.
 */
(function (root) {
  'use strict';

  // cada unidade: [id, rótulo, fator para a unidade-base do grupo] (valor_base = valor × fator)
  var GRUPOS = [
    { id: 'massa', nome: 'Massa (dose)', icon: '⚖️', un: [['kg', 'kg', 1e9], ['g', 'g', 1e6], ['mg', 'mg', 1e3], ['mcg', 'mcg (µg)', 1], ['ng', 'ng', 1e-3]] },
    { id: 'volume', nome: 'Volume', icon: '🧪', un: [['L', 'L', 1000], ['dL', 'dL', 100], ['mL', 'mL', 1], ['uL', 'µL', 1e-3]] },
    { id: 'gotas', nome: 'Gotejamento', icon: '💧', nota: 'Equipo macrogotas: 20 gotas = 1 mL. Microgotas: 60 microgotas = 1 mL. Confira o equipo em uso.',
      un: [['mlh', 'mL/h', 1], ['gtt', 'gotas/min', 3], ['mgtt', 'microgotas/min', 1]] },
    { id: 'solucao', nome: 'Concentração', icon: '🧴', nota: '1% = 1 g em 100 mL = 10 mg/mL. Razão 1:1.000 = 1 g em 1.000 mL = 1 mg/mL.',
      un: [['pct', '% (g/100 mL)', 10], ['gL', 'g/L', 1], ['mgmL', 'mg/mL', 1], ['mcgmL', 'mcg/mL', 1e-3], ['razao', 'Razão 1:x (informe x)', 'razao']] },
    { id: 'eletrolito', nome: 'mEq · mmol · mg', icon: '⚡', ions: true, nota: 'mmol = mg ÷ massa molar; mEq = mmol × valência.',
      un: [['g', 'g', 'g'], ['mg', 'mg', 'mg'], ['mmol', 'mmol', 'mmol'], ['mEq', 'mEq', 'mEq']] },
    { id: 'temperatura', nome: 'Temperatura', icon: '🌡️', un: [['C', '°C', 'C'], ['F', '°F', 'F'], ['K', 'K', 'K']] },
    { id: 'pressao', nome: 'Pressão', icon: '🎈', un: [['mmHg', 'mmHg', 0.1333224], ['kPa', 'kPa', 1], ['cmH2O', 'cmH₂O', 0.0980665], ['atm', 'atm', 101.325]] },
    { id: 'peso', nome: 'Peso corporal', icon: '🧍', un: [['kg', 'kg', 1], ['g', 'g', 0.001], ['lb', 'libra (lb)', 0.45359237]] },
    { id: 'altura', nome: 'Altura', icon: '📏', un: [['cm', 'cm', 1], ['m', 'm', 100], ['pol', 'polegada', 2.54], ['pe', 'pé', 30.48]] },
    { id: 'glicose', nome: 'Glicose', icon: '🩸', un: [['mgdL', 'mg/dL', 1], ['mmolL', 'mmol/L', 18.016]] },
    { id: 'creatinina', nome: 'Creatinina', icon: '🫘', un: [['mgdL', 'mg/dL', 1], ['umolL', 'µmol/L', 1 / 88.42]] },
    { id: 'ureia', nome: 'Ureia e BUN', icon: '🧫', nota: 'Ureia (mg/dL) = BUN × 2,14.', un: [['ureia', 'Ureia mg/dL', 1], ['bun', 'BUN mg/dL', 2.144], ['mmolL', 'Ureia mmol/L', 6.006]] },
    { id: 'hb', nome: 'Hemoglobina', icon: '🔴', un: [['gdL', 'g/dL', 1], ['gL', 'g/L', 0.1], ['mmolL', 'mmol/L', 1.6114]] },
    { id: 'calcio', nome: 'Cálcio', icon: '🦴', un: [['mgdL', 'mg/dL', 1], ['mmolL', 'mmol/L', 4.008], ['mEqL', 'mEq/L', 2.004]] },
    { id: 'magnesio', nome: 'Magnésio', icon: '🧂', un: [['mgdL', 'mg/dL', 1], ['mmolL', 'mmol/L', 2.4305], ['mEqL', 'mEq/L', 1.2153]] },
    { id: 'fosforo', nome: 'Fósforo', icon: '🧬', un: [['mgdL', 'mg/dL', 1], ['mmolL', 'mmol/L', 3.0974]] },
    { id: 'bilirrubina', nome: 'Bilirrubina', icon: '🟡', un: [['mgdL', 'mg/dL', 1], ['umolL', 'µmol/L', 1 / 17.104]] },
    { id: 'lactato', nome: 'Lactato', icon: '📈', un: [['mmolL', 'mmol/L', 1], ['mgdL', 'mg/dL', 1 / 9.008]] },
    { id: 'colesterol', nome: 'Colesterol', icon: '🫀', un: [['mgdL', 'mg/dL', 1], ['mmolL', 'mmol/L', 38.67]] },
    { id: 'triglicerides', nome: 'Triglicerídeos', icon: '🧈', un: [['mgdL', 'mg/dL', 1], ['mmolL', 'mmol/L', 88.57]] }
  ];

  // massa molar (g/mol) e valência
  var IONS = [
    { id: 'na', nome: 'Sódio (Na⁺)', mm: 22.99, val: 1 },
    { id: 'k', nome: 'Potássio (K⁺)', mm: 39.098, val: 1 },
    { id: 'cl', nome: 'Cloreto (Cl⁻)', mm: 35.45, val: 1 },
    { id: 'ca', nome: 'Cálcio (Ca²⁺)', mm: 40.078, val: 2 },
    { id: 'mg', nome: 'Magnésio (Mg²⁺)', mm: 24.305, val: 2 },
    { id: 'hco3', nome: 'Bicarbonato (HCO₃⁻)', mm: 61.017, val: 1 },
    { id: 'kcl', nome: 'Cloreto de potássio (KCl)', mm: 74.55, val: 1 },
    { id: 'nacl', nome: 'Cloreto de sódio (NaCl)', mm: 58.44, val: 1 },
    { id: 'nahco3', nome: 'Bicarbonato de sódio (NaHCO₃)', mm: 84.007, val: 1 },
    { id: 'mgso4', nome: 'Sulfato de magnésio heptaidratado (MgSO₄·7H₂O)', mm: 246.47, val: 2 },
    { id: 'cacl2', nome: 'Cloreto de cálcio di-hidratado (CaCl₂·2H₂O)', mm: 147.01, val: 2 }
  ];

  function grupo(id) { for (var i = 0; i < GRUPOS.length; i++) if (GRUPOS[i].id === id) return GRUPOS[i]; return null; }
  function ion(id) { for (var i = 0; i < IONS.length; i++) if (IONS[i].id === id) return IONS[i]; return null; }

  function tempParaC(v, u) { return u === 'C' ? v : u === 'F' ? (v - 32) * 5 / 9 : v - 273.15; }
  function tempDeC(c, u) { return u === 'C' ? c : u === 'F' ? c * 9 / 5 + 32 : c + 273.15; }

  /** Converte `valor` da unidade `de` para todas as unidades do grupo. Devolve [{id, rot, v}] ou null. */
  function converter(gid, valor, de, ionId) {
    var g = grupo(gid); if (!g || typeof valor !== 'number' || !isFinite(valor)) return null;
    var u = null; g.un.forEach(function (x) { if (x[0] === de) u = x; }); if (!u) return null;
    if (gid === 'temperatura') { var c = tempParaC(valor, de); return g.un.map(function (x) { return { id: x[0], rot: x[1], v: tempDeC(c, x[0]) }; }); }
    if (gid === 'eletrolito') {
      var io = ion(ionId); if (!io) return null;
      var mg = de === 'g' ? valor * 1000 : de === 'mg' ? valor : de === 'mmol' ? valor * io.mm : valor / io.val * io.mm;
      var mmol = mg / io.mm;
      return [{ id: 'g', rot: 'g', v: mg / 1000 }, { id: 'mg', rot: 'mg', v: mg }, { id: 'mmol', rot: 'mmol', v: mmol }, { id: 'mEq', rot: 'mEq', v: mmol * io.val }];
    }
    if (valor < 0) return null;
    var base;
    if (u[2] === 'razao') { if (!(valor > 0)) return null; base = 1000 / valor; } else base = valor * u[2];
    return g.un.map(function (x) {
      if (x[2] === 'razao') return { id: x[0], rot: 'Razão 1:x', v: base > 0 ? 1000 / base : null, razao: true };
      return { id: x[0], rot: x[1], v: base / x[2] };
    });
  }

  var FONTES = [
    'IUPAC — Standard atomic weights (pesos atômicos usados nas massas molares).',
    'AMA Manual of Style — SI conversion calculator / tabelas de conversão de unidades laboratoriais.',
    'BIPM — The International System of Units (SI), 9ª ed., 2019 (definições de unidades e prefixos).'
  ];

  var api = { GRUPOS: GRUPOS, IONS: IONS, grupo: grupo, ion: ion, converter: converter, FONTES: FONTES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Conversores = api;
})(this);
