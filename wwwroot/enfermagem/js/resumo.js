/*
 * Plantonista — texto pronto para copiar (prontuário, prescrição, passagem de plantão).
 * O mesmo cálculo vira um texto diferente conforme a área de quem usa o app:
 *   medicina    → "Prescrição sugerida"
 *   enfermagem  → "Resumo do preparo e da administração"
 *   farmacia    → "Resumo para validação farmacêutica"
 *   estudante   → "Resumo do cálculo" (mostra a conta passo a passo)
 * Só monta texto com os números que o próprio app calculou; não acrescenta doses nem condutas.
 * Nunca inclui dados que identifiquem o paciente.
 */
(function (root) {
  'use strict';

  var FORMATOS = [
    { id: 'enfermagem', icon: '🩺', nome: 'Enfermagem', titulo: 'Resumo do preparo e da administração' },
    { id: 'medicina', icon: '🥼', nome: 'Medicina', titulo: 'Prescrição sugerida' },
    { id: 'farmacia', icon: '⚗️', nome: 'Farmácia', titulo: 'Resumo para validação farmacêutica' },
    { id: 'estudante', icon: '🎓', nome: 'Estudo', titulo: 'Resumo do cálculo' }
  ];
  function formato(id) { for (var i = 0; i < FORMATOS.length; i++) if (FORMATOS[i].id === id) return FORMATOS[i]; return FORMATOS[0]; }

  function fmt(n, d) {
    if (n == null || !isFinite(n)) return '—';
    if (d == null) d = Math.abs(n) >= 100 ? 1 : Math.abs(n) >= 1 ? 2 : 3;
    var a = Math.abs(n);
    if (a > 0 && a < 0.5 * Math.pow(10, -d)) return n.toLocaleString('pt-BR', { maximumSignificantDigits: 3 });
    return n.toLocaleString('pt-BR', { maximumFractionDigits: d });
  }
  function fmtHM(min) {
    if (!isFinite(min) || min <= 0) return '—';
    var t = Math.round(min), h = Math.floor(t / 60), m = t % 60;
    return (h ? h + ' h ' : '') + m + ' min';
  }
  function dataHora(agora) {
    var d = agora || new Date();
    return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
  function maiuscula(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  /** Diluente e observação escritos na solução padrão do app, ex.: "4 amp (4 mg/4 mL) + 234 mL SG 5% — proteger da luz". */
  function lerSolucao(txt) {
    var s = String(txt || ''), partes = s.split(' — '), r = { diluente: '', obs: partes[1] ? partes.slice(1).join(' — ') : '' };
    var m = partes[0].match(/\b(SF 0,9%(?: ou SG 5%)?|SG 5%(?: ou SF 0,9%)?|SG 10%|ABD|água para injeção)(?=\s|$|[,.;)])/i);
    if (m) r.diluente = m[1];
    return r;
  }

  /**
   * Texto da infusão contínua.
   * d = { nome, qtd, u, vol, conc, concU, dose, doseU, perKg, peso, mlh, duracaoMin,
   *       preparo?: { n, apresentacao, aspirar, diluenteMl, diluente? }, obs?, faixa?: [min, max] }
   */
  function infusao(d, formatoId, agora) {
    var f = formato(formatoId), L = [];
    var doseTxt = fmt(d.dose) + ' ' + d.doseU + (d.perKg ? ' (peso ' + fmt(d.peso) + ' kg)' : '');
    var solTxt = fmt(d.qtd) + ' ' + d.u + ' em ' + fmt(d.vol, 0) + ' mL';
    var concTxt = fmt(d.conc, 3) + ' ' + d.concU + '/mL';
    var mlhTxt = fmt(d.mlh, 1) + ' mL/h';
    var pr = d.preparo, dil = pr && pr.diluente ? pr.diluente : 'diluente compatível';
    var prepTxt = pr ? 'aspirar ' + fmt(pr.aspirar, 1) + ' mL (' + pr.n + ' × ' + pr.apresentacao + ' = ' + fmt(d.qtd) + ' ' + d.u + ')' +
      (pr.diluenteMl > 0 ? ' + ' + fmt(pr.diluenteMl, 1) + ' mL de ' + dil : '') + ' → volume final ' + fmt(d.vol, 0) + ' mL' : solTxt;
    var fora = d.faixa && (d.dose < d.faixa[0] || d.dose > d.faixa[1]);

    L.push(f.titulo + ' — ' + d.nome);
    if (f.id === 'medicina') {
      L.push('');
      L.push('1. ' + d.nome + ' ' + solTxt + (pr && pr.diluenteMl > 0 ? ' (' + pr.n + ' × ' + pr.apresentacao + ' + ' + fmt(pr.diluenteMl, 1) + ' mL de ' + dil + ')' : '') +
        ' — concentração ' + concTxt + '.');
      L.push('   Infundir EV contínuo em bomba de infusão a ' + mlhTxt + ' (' + doseTxt + ').');
      L.push('   Meta de titulação: ____________________');
      if (d.obs) L.push('   Obs.: ' + d.obs + '.');
    } else if (f.id === 'farmacia') {
      L.push('Medicamento: ' + d.nome);
      L.push('Solução: ' + solTxt + (pr ? ' (' + pr.n + ' × ' + pr.apresentacao + (pr.diluenteMl > 0 ? ' + ' + fmt(pr.diluenteMl, 1) + ' mL de ' + dil : '') + ')' : ''));
      L.push('Concentração final: ' + concTxt);
      L.push('Dose: ' + doseTxt);
      L.push('Vazão: ' + mlhTxt + (d.duracaoMin > 0 ? ' · duração da solução ' + fmtHM(d.duracaoMin) : ''));
      if (d.faixa) L.push('Faixa usual de referência do app: ' + fmt(d.faixa[0], 3) + '–' + fmt(d.faixa[1], 3) + ' ' + d.doseU + (fora ? ' → DOSE FORA DA FAIXA, confirmar com o prescritor' : ' → dentro da faixa'));
      if (d.obs) L.push('Estabilidade/cuidados: ' + d.obs);
      L.push('Conferir: diluente e compatibilidade em Y, via exclusiva se necessário, ajuste à função orgânica.');
      L.push('Validado por: ____________________');
    } else if (f.id === 'estudante') {
      var per = d.doseU.split('/').pop() === 'min';
      L.push('1) Concentração = quantidade ÷ volume = ' + fmt(d.qtd) + ' ' + d.u + ' ÷ ' + fmt(d.vol, 0) + ' mL = ' + concTxt);
      L.push('2) mL/h = dose' + (d.perKg ? ' × peso' : '') + (per ? ' × 60' : '') + ' ÷ concentração');
      L.push('   = ' + fmt(d.dose) + (d.perKg ? ' × ' + fmt(d.peso) : '') + (per ? ' × 60' : '') + ' ÷ ' + fmt(d.conc, 3) + ' = ' + mlhTxt);
      if (d.duracaoMin > 0) L.push('3) Duração = volume ÷ vazão = ' + fmt(d.vol, 0) + ' ÷ ' + fmt(d.mlh, 1) + ' = ' + fmtHM(d.duracaoMin));
      if (pr) L.push('Preparo: ' + prepTxt);
    } else {
      L.push('Medicamento: ' + d.nome);
      L.push('Preparo: ' + maiuscula(prepTxt));
      L.push('Concentração: ' + concTxt);
      L.push('Dose: ' + doseTxt);
      L.push('Bomba de infusão: ' + mlhTxt + (d.duracaoMin > 0 ? ' (a solução dura ' + fmtHM(d.duracaoMin) + ')' : ''));
      if (d.obs) L.push('Cuidados: ' + d.obs);
      if (fora) L.push('Atenção: dose fora da faixa usual do app — confirmar a prescrição.');
      L.push('Dupla checagem: ____________  Instalado às: ____');
    }
    L.push('');
    L.push('Gerado no Plantonista em ' + dataHora(agora) + '. Conferir com a prescrição, a bula e o protocolo da instituição.');
    return L.join('\n');
  }

  var TIT_CALC = { enfermagem: 'Resumo do preparo e da administração', medicina: 'Apoio à prescrição', farmacia: 'Resumo para validação farmacêutica', estudante: 'Resumo do cálculo' };
  function rodape(agora) { return 'Gerado no Plantonista em ' + dataHora(agora) + '. Conferir com a prescrição, a bula e o protocolo da instituição.'; }

  /**
   * Texto de qualquer calculadora.
   * d = { titulo, medicamento?, entradas: [[rótulo, valor]], resultados: [[rótulo, valor]], avisos: [], notas: [], tipo: 'med' | 'registro' }
   * 'registro' (IMC, clearance, ânion gap…) não depende da área: vira "Registro do cálculo".
   */
  function calculo(d, formatoId, agora) {
    var f = formato(formatoId), reg = d.tipo !== 'med', L = [];
    L.push((reg ? 'Registro do cálculo' : TIT_CALC[f.id]) + ' — ' + d.titulo + (d.medicamento ? ' (' + d.medicamento + ')' : ''));
    if (d.entradas.length) { L.push('Dados:'); d.entradas.forEach(function (e) { L.push('• ' + e[0] + ': ' + e[1]); }); }
    L.push('Resultado:'); d.resultados.forEach(function (r) { L.push('• ' + r[0] + ': ' + r[1]); });
    var av = d.avisos || [], nt = d.notas || [];
    if (reg || f.id === 'estudante') nt.forEach(function (n) { L.push('Como calcular: ' + n); });
    if (!reg && f.id !== 'estudante') av.forEach(function (a) { L.push('Atenção: ' + a); });
    if (!reg && f.id === 'enfermagem') L.push('Dupla checagem: ____________  Horário: ____');
    if (!reg && f.id === 'medicina') L.push('Medicamento, via e intervalo: ____________________');
    if (!reg && f.id === 'farmacia') L.push('Validado por: ____________________');
    L.push(''); L.push(rodape(agora));
    return L.join('\n');
  }

  /**
   * Preparo de uma dose para o paciente (tela Atender).
   * d = { nome, dose, apresentacao, passos: [texto], avisos: [], via: 'EV'|'IM/SC'|…, diluicao?: 'em 100 mL de SF 0,9%', tempo?: '30 min',
   *       intervalo?, conta?: { dose, concentracao, volume } }
   */
  function administracao(d, formatoId, agora) {
    var f = formato(formatoId), L = [];
    L.push(f.titulo + ' — ' + d.nome);
    if (f.id === 'medicina') {
      L.push('');
      L.push('1. ' + d.nome + ' ' + d.dose + ' ' + d.via + (d.diluicao ? ', diluído ' + d.diluicao : '') + (d.tempo ? ', infundir em ' + d.tempo : '') + '.');
      L.push('   Intervalo: ' + (d.intervalo || '____________'));
    } else {
      L.push('Dose: ' + d.dose + ' · Apresentação: ' + d.apresentacao);
      if (f.id === 'estudante' && d.conta) L.push('Volume = dose ÷ concentração = ' + d.conta.dose + ' ÷ ' + d.conta.concentracao + ' = ' + d.conta.volume);
      L.push('Preparo:');
      d.passos.forEach(function (p, i) { L.push((i + 1) + '. ' + p); });
      if (f.id !== 'estudante') (d.avisos || []).forEach(function (a) { L.push('Atenção: ' + a); });
      if (f.id === 'enfermagem') L.push('Dupla checagem: ____________  Administrado às: ____');
      if (f.id === 'farmacia') { if (d.intervalo) L.push('Intervalo de referência: ' + d.intervalo); L.push('Validado por: ____________________'); }
    }
    L.push(''); L.push(rodape(agora));
    return L.join('\n');
  }

  var api = { FORMATOS: FORMATOS, formato: formato, lerSolucao: lerSolucao, infusao: infusao, calculo: calculo, administracao: administracao };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Resumo = api;
})(this);
