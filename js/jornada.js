/*
 * Plantonista — escala pessoal de plantões: tipos de turno, geração por padrão (12x36, 24x48...),
 * resumo do mês, próximo plantão e exportação para calendário (.ics). Tudo fica no aparelho.
 */
(function (root) {
  'use strict';

  // id, nome curto, nome, início, horas
  var TIPOS = [
    { id: 'D', curto: 'D', nome: 'Diurno', ini: '07:00', h: 12 },
    { id: 'N', curto: 'N', nome: 'Noturno', ini: '19:00', h: 12 },
    { id: 'I', curto: '24', nome: '24 horas', ini: '07:00', h: 24 },
    { id: 'M', curto: 'M', nome: 'Manhã', ini: '07:00', h: 6 },
    { id: 'T', curto: 'T', nome: 'Tarde', ini: '13:00', h: 6 }
  ];
  // padrão: dias entre o início de um plantão e o do próximo
  var PADROES = [
    { id: '12x36', nome: '12 × 36', passo: 2 },
    { id: '12x60', nome: '12 × 60', passo: 3 },
    { id: '24x48', nome: '24 × 48', passo: 3 },
    { id: '24x72', nome: '24 × 72', passo: 4 },
    { id: '12x36x12x60', nome: 'Dia, noite e folga (D · N · folga · folga)', seq: ['D', 'N', null, null] }
  ];
  function tipo(id) { for (var i = 0; i < TIPOS.length; i++) if (TIPOS[i].id === id) return TIPOS[i]; return null; }
  function padrao(id) { for (var i = 0; i < PADROES.length; i++) if (PADROES[i].id === id) return PADROES[i]; return null; }

  function d2s(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function s2d(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); }
  function somaDias(s, n) { var d = s2d(s); d.setDate(d.getDate() + n); return d2s(d); }

  /** Lista de plantões [{d, t}] de `inicio` até `fim` (inclusive), no padrão escolhido. */
  function gerar(inicio, fim, padraoId, tipoId) {
    var p = padrao(padraoId), out = [];
    if (!p || !inicio || !fim || inicio > fim) return out;
    if (p.seq) {
      for (var i = 0, d = inicio; d <= fim && i < 1000; i++, d = somaDias(d, 1)) { var t = p.seq[i % p.seq.length]; if (t) out.push({ d: d, t: t }); }
      return out;
    }
    if (!tipo(tipoId)) return out;
    for (var k = 0, e = inicio; e <= fim && k < 1000; k++, e = somaDias(e, p.passo)) out.push({ d: e, t: tipoId });
    return out;
  }

  /** Junta plantões novos à lista (um por dia: o novo substitui). Devolve a lista ordenada. */
  function mesclar(lista, novos) {
    var m = {}; (lista || []).forEach(function (x) { m[x.d] = x; }); (novos || []).forEach(function (x) { m[x.d] = x; });
    return Object.keys(m).sort().map(function (k) { return m[k]; });
  }

  /** Resumo do mês (ano, mês 1–12): número de plantões, horas e noturnos. */
  function resumoMes(lista, ano, mes) {
    var pre = ano + '-' + ('0' + mes).slice(-2) + '-', r = { n: 0, horas: 0, noturnos: 0, por: {} };
    (lista || []).forEach(function (x) {
      if (x.d.indexOf(pre) !== 0) return; var t = tipo(x.t); if (!t) return;
      r.n++; r.horas += t.h; if (t.id === 'N') r.noturnos++; r.por[t.id] = (r.por[t.id] || 0) + 1;
    });
    return r;
  }

  function inicioEm(x) { var t = tipo(x.t), d = s2d(x.d), hm = t.ini.split(':'); d.setHours(+hm[0], +hm[1], 0, 0); return d; }
  /** Próximo plantão a partir de `agora` (Date), incluindo o que está em andamento. */
  function proximo(lista, agora) {
    var a = agora.getTime();
    for (var i = 0; i < (lista || []).length; i++) {
      var x = lista[i], t = tipo(x.t); if (!t) continue;
      var ini = inicioEm(x).getTime(), fim = ini + t.h * 3600000;
      if (fim > a) return { item: x, tipo: t, inicio: new Date(ini), fim: new Date(fim), emAndamento: ini <= a };
    }
    return null;
  }

  function icsData(d) { return d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) + 'T' + ('0' + d.getHours()).slice(-2) + ('0' + d.getMinutes()).slice(-2) + '00'; }
  function icsTexto(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  /** Arquivo de calendário (iCalendar) com os plantões, em horário local. */
  function ics(lista, carimbo) {
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Plantonista//Escala de plantoes//PT', 'CALSCALE:GREGORIAN'];
    (lista || []).forEach(function (x) {
      var t = tipo(x.t); if (!t) return;
      var ini = inicioEm(x), fim = new Date(ini.getTime() + t.h * 3600000);
      L.push('BEGIN:VEVENT', 'UID:plantao-' + x.d + '-' + x.t + '@plantonista', 'DTSTAMP:' + (carimbo || icsData(new Date())),
        'DTSTART:' + icsData(ini), 'DTEND:' + icsData(fim), 'SUMMARY:' + icsTexto('Plantão ' + t.nome.toLowerCase() + (x.local ? ' — ' + x.local : '')), 'END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.join('\r\n') + '\r\n';
  }

  var api = { TIPOS: TIPOS, PADROES: PADROES, tipo: tipo, padrao: padrao, gerar: gerar, mesclar: mesclar, resumoMes: resumoMes, proximo: proximo, ics: ics, somaDias: somaDias, d2s: d2s };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Jornada = api;
})(this);
