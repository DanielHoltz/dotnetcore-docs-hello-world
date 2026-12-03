/*
 * Plantonista — busca na CID-10 (tabela oficial do DATASUS, revisão 2008, em data/cid10.json).
 * Busca por código (com ou sem ponto) ou por palavras da descrição, sem acentos.
 */
(function (root) {
  'use strict';

  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9.\s]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function semPonto(c) { return String(c).replace('.', '').toUpperCase(); }

  /** Prepara o índice a partir do JSON carregado. */
  function indice(dados) {
    return { dados: dados, n: dados.cod.map(function (c) { return norm(c[1]); }), c: dados.cod.map(function (c) { return semPonto(c[0]); }) };
  }

  /** Capítulo e agrupamento de um código. */
  function onde(dados, codigo) {
    var k = semPonto(codigo).slice(0, 3), cap = null, grp = null;
    dados.cap.forEach(function (c) { if (k >= c[1] && k <= c[2]) cap = c; });
    dados.grp.forEach(function (g) { if (k >= g[0] && k <= g[1]) grp = g; });
    return { cap: cap, grp: grp };
  }

  /** Busca: devolve até `max` itens [código, descrição], com as categorias antes das subcategorias. */
  function buscar(ix, q, max) {
    max = max || 50;
    var t = norm(q); if (!t) return [];
    var cod = ix.dados.cod, out = [];
    var qc = semPonto(t.replace(/\s/g, ''));
    if (/^[A-Z]\d{0,2}\d?$/.test(qc) || /^[A-Z]\d\d\.?\d?$/i.test(t)) {
      for (var i = 0; i < cod.length && out.length < max; i++) if (ix.c[i].indexOf(qc) === 0) out.push(cod[i]);
      if (out.length) return out;
    }
    var termos = t.split(' '), ach = [];
    for (var j = 0; j < cod.length; j++) {
      var d = ix.n[j], ok = true;
      for (var k = 0; k < termos.length; k++) if (d.indexOf(termos[k]) < 0) { ok = false; break; }
      if (!ok) continue;
      var p = (d.indexOf(termos[0]) === 0 ? 0 : (' ' + d).indexOf(' ' + termos[0]) >= 0 ? 1 : 2) * 2 + (cod[j][0].length === 3 ? 0 : 1);
      ach.push([p, d.length, j]);
    }
    ach.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; });
    return ach.slice(0, max).map(function (a) { return cod[a[2]]; });
  }

  /** Categorias (3 caracteres) de um capítulo, agrupadas. */
  function capitulo(dados, romano) {
    var cap = null; dados.cap.forEach(function (c) { if (c[0] === romano) cap = c; }); if (!cap) return null;
    var grupos = dados.grp.filter(function (g) { return g[0] >= cap[1] && g[1] <= cap[2]; }).map(function (g) {
      return { de: g[0], ate: g[1], nome: g[2], itens: dados.cod.filter(function (c) { return c[0].length === 3 && c[0] >= g[0] && c[0] <= g[1]; }) };
    });
    return { cap: cap, grupos: grupos };
  }

  var FONTE = 'Ministério da Saúde / DATASUS — CID-10: Classificação Estatística Internacional de Doenças e Problemas Relacionados à Saúde, 10ª revisão, versão 2008 (arquivos CSV oficiais). OMS / Centro Colaborador da OMS para a Família de Classificações Internacionais em Português (USP).';

  var api = { norm: norm, indice: indice, onde: onde, buscar: buscar, capitulo: capitulo, FONTE: FONTE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CID = api;
})(this);
