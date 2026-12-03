/*
 * Plantonista — motor gráfico: monitor cardíaco (ECG sintético) e tela de ventilador mecânico (pressão, fluxo, volume).
 * Traçados SIMULADOS para ensino e apoio visual; não representam um paciente real.
 */
(function (root) {
  'use strict';
  var ativos = [];
  function pararTudo() { ativos.slice().forEach(function (c) { c.parar(); }); ativos = []; }
  function g(s, mu, sd) { var d = s - mu; return Math.exp(-d * d / (2 * sd * sd)); }

  // ---------------- ECG sintético ----------------
  var ECG_TIPOS = [
    ['sinusal', 'Ritmo sinusal', 75], ['taqui-sinusal', 'Taquicardia sinusal', 125], ['bradi-sinusal', 'Bradicardia sinusal', 42],
    ['fa', 'Fibrilação atrial', 110], ['flutter', 'Flutter atrial', 150], ['tsv', 'Taquicardia supraventricular', 180],
    ['tv', 'Taquicardia ventricular', 170], ['fv', 'Fibrilação ventricular', 0], ['assistolia', 'Assistolia', 0],
    ['bav1', 'BAV de 1º grau', 70], ['mobitz1', 'BAV de 2º grau Mobitz I', 60], ['mobitz2', 'BAV de 2º grau Mobitz II', 50],
    ['bavt', 'BAV total (3º grau)', 38], ['supra', 'Supradesnivelamento do ST', 85]
  ];
  function criarECG(tipo) {
    var seed = 7, ev = [], ate = 0;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function estender(t) {
      while (ate < t + 2) {
        var c = ev.length;
        switch (tipo) {
          case 'sinusal': case 'taqui-sinusal': case 'bradi-sinusal': case 'supra': case 'bav1': {
            var fc = { sinusal: 75, 'taqui-sinusal': 125, 'bradi-sinusal': 42, supra: 85, bav1: 70 }[tipo], rr = 60 / fc * (0.98 + rnd() * 0.04);
            ev.push({ p: ate, q: ate + (tipo === 'bav1' ? 0.32 : 0.16), supra: tipo === 'supra' }); ate += rr; break;
          }
          case 'fa': { var r1 = 0.33 + rnd() * 0.5; ev.push({ p: null, q: ate + 0.05 }); ate += r1; break; }
          case 'flutter': case 'tsv': { ev.push({ p: null, q: ate }); ate += tipo === 'tsv' ? 60 / 180 : 0.4; break; }
          case 'tv': { ev.push({ p: null, q: ate, largo: true }); ate += 60 / 170; break; }
          case 'mobitz1': { var prs = [0.16, 0.26, 0.34, null], pr = prs[c % 4]; ev.push({ p: ate, q: pr == null ? null : ate + pr }); ate += 0.8; break; }
          case 'mobitz2': { ev.push({ p: ate, q: c % 3 === 2 ? null : ate + 0.18 }); ate += 0.8; break; }
          case 'bavt': { ev.push({ p: ate, q: null }); ate += 0.8; break; }
          default: ate += 1;
        }
      }
    }
    var qrsBAVT = [];
    function valor(t) {
      estender(t);
      var v = 0, i;
      if (tipo === 'fv') return 0.45 * Math.sin(2 * Math.PI * 4.7 * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 0.35 * t)) + 0.25 * Math.sin(2 * Math.PI * 6.9 * t + 1) + 0.12 * Math.sin(2 * Math.PI * 9.1 * t);
      if (tipo === 'assistolia') return 0.015 * Math.sin(2 * Math.PI * 0.3 * t) + 0.008 * Math.sin(2 * Math.PI * 13 * t);
      if (tipo === 'fa') v += 0.04 * Math.sin(2 * Math.PI * 6.1 * t) + 0.03 * Math.sin(2 * Math.PI * 8.7 * t + 0.5);
      if (tipo === 'flutter') { var ph = (t * 5) % 1; v += -0.16 * (ph < 0.8 ? ph / 0.8 : (1 - ph) / 0.2) + 0.08; }
      for (i = ev.length - 1; i >= 0; i--) {
        var e = ev[i];
        if ((e.p != null ? e.p : e.q) < t - 1.2) break;
        if (e.p != null) { var sp = t - e.p; if (sp > -0.1 && sp < 0.3) v += 0.13 * g(sp, 0.06, 0.025); }
        if (e.q != null) {
          var s = t - e.q;
          if (s > -0.1 && s < 0.9) {
            if (e.largo) v += 0.9 * g(s, 0.06, 0.035) - 0.55 * g(s, 0.16, 0.045) - 0.25 * g(s, 0.36, 0.07);
            else { v += -0.08 * g(s, 0.0, 0.008) + 1.1 * g(s, 0.02, 0.009) - 0.25 * g(s, 0.045, 0.01) + 0.28 * g(s, 0.28, 0.05); if (e.supra) v += 0.3 * g(s, 0.15, 0.06); }
          }
        }
      }
      if (tipo === 'bavt') {   // escape ventricular independente
        var per = 60 / 38, k = Math.floor(t / per);
        for (var j = k - 1; j <= k; j++) { var s2 = t - (j * per + 0.37); if (s2 > -0.1 && s2 < 0.8) v += 0.85 * g(s2, 0.05, 0.03) - 0.4 * g(s2, 0.14, 0.04) - 0.22 * g(s2, 0.33, 0.07); }
      }
      return v;
    }
    function qrsEntre(a, b) {
      estender(b);
      if (tipo === 'bavt') { var per = 60 / 38; return Math.floor((b - 0.37) / per) > Math.floor((a - 0.37) / per); }
      if (tipo === 'fv' || tipo === 'assistolia') return false;
      for (var i = ev.length - 1; i >= 0; i--) { var q = ev[i].q; if (q == null) continue; if (q <= a) break; if (q <= b) return true; }
      return false;
    }
    return { valor: valor, qrsEntre: qrsEntre };
  }

  function prepararCanvas(cv) {
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }
  var audio = null;
  function bip(f, d) {
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); var o = audio.createOscillator(), gg = audio.createGain();
      o.frequency.value = f; gg.gain.value = 0.05; o.connect(gg); gg.connect(audio.destination); o.start(); o.stop(audio.currentTime + (d || 0.05)); } catch (e) { /* sem áudio */ }
  }

  // Monitor cardíaco com varredura (como nos monitores de beira de leito)
  function monitorECG(cv, tipo, opts) {
    opts = opts || {};
    var c = prepararCanvas(cv), ctx = c.ctx, gen = criarECG(tipo), pxs = opts.pxPorSeg || 110, t0 = null, ultT = 0, ultX = null, ultY = null, vivo = true, som = !!opts.som, raf;
    var cor = opts.cor || '#22e07a', y0 = c.h * 0.58, ganho = c.h * 0.36;
    ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.strokeStyle = cor; ctx.shadowColor = cor; ctx.shadowBlur = 6;
    function quadro(ts) {
      if (!vivo) return;
      if (t0 == null) t0 = ts;
      var t = (ts - t0) / 1000, passo = 1 / 250;
      for (var tt = ultT + passo; tt <= t; tt += passo) {
        var x = (tt * pxs) % c.w, y = y0 - gen.valor(tt) * ganho;
        ctx.clearRect(x, 0, 14, c.h);
        if (ultX != null && x > ultX) { ctx.beginPath(); ctx.moveTo(ultX, ultY); ctx.lineTo(x, y); ctx.stroke(); }
        ultX = x; ultY = y;
      }
      if (som && gen.qrsEntre(ultT, t)) bip(880, 0.04);
      if (opts.onQRS && gen.qrsEntre(ultT, t)) opts.onQRS();
      ultT = t;
      raf = requestAnimationFrame(quadro);
    }
    raf = requestAnimationFrame(quadro);
    var ctl = { parar: function () { vivo = false; cancelAnimationFrame(raf); ativos = ativos.filter(function (x) { return x !== ctl; }); }, som: function (s) { som = s; } };
    ativos.push(ctl);
    return ctl;
  }

  // Tela do ventilador: pressão (amarelo), fluxo (verde), volume (azul)
  function ventilador(cv, obter, aoCiclo) {
    var c = prepararCanvas(cv), ctx = c.ctx, vivo = true, t0 = null, ultT = 0, raf, janela = 8, ult = [null, null, null], ciclo = -1;
    var canais = [['Pressão (cmH₂O)', '#facc15'], ['Fluxo (L/min)', '#4ade80'], ['Volume (mL)', '#60a5fa']], hC = c.h / 3;
    function escalas(s) { return [[0, Math.max(30, Math.ceil((s.r.ppico + 5) / 10) * 10)], [-Math.max(60, s.maxFluxo), Math.max(60, s.maxFluxo)], [0, Math.max(300, Math.ceil(s.r.vt * 1.25 / 100) * 100)]]; }
    function yDe(k, v, esc) { var a = esc[k][0], b = esc[k][1]; return k * hC + hC - 8 - (v - a) / (b - a) * (hC - 20); }
    function rotulos(esc) {
      ctx.save(); ctx.shadowBlur = 0; ctx.font = '600 10px ui-monospace, monospace';
      for (var k = 0; k < 3; k++) {
        ctx.clearRect(0, k * hC, 120, 14); ctx.fillStyle = canais[k][1]; ctx.fillText(canais[k][0] + '  ' + esc[k][1], 6, k * hC + 11);
        if (k === 1) { ctx.strokeStyle = 'rgba(148,163,184,.35)'; ctx.lineWidth = 1; var yz = yDe(1, 0, esc); ctx.beginPath(); ctx.moveTo(0, yz); ctx.lineTo(c.w, yz); ctx.stroke(); }
      }
      ctx.restore();
    }
    var escAtual = null, chave = '';
    function quadro(ts) {
      if (!vivo) return;
      if (t0 == null) t0 = ts;
      var s = obter(); if (!s || !s.r) { raf = requestAnimationFrame(quadro); return; }
      var k = JSON.stringify(s.p);
      if (k !== chave) { chave = k; s.maxFluxo = Math.max(Math.abs(s.r.fluxoPico || 0), s.r.vt / 1000 / s.r.tau * 60); escAtual = escalas(s); ctx.clearRect(0, 0, c.w, c.h); ult = [null, null, null]; }
      var t = (ts - t0) / 1000, passo = 1 / 120;
      for (var tt = ultT + passo; tt <= t; tt += passo) {
        var x = (tt % janela) / janela * c.w, a = window.UTI.amostra(s.p, s.r, tt), vals = [a.paw, a.fluxo, a.vol];
        ctx.clearRect(x, 14, 10, c.h);
        for (var kk = 0; kk < 3; kk++) {
          var y = yDe(kk, vals[kk], escAtual);
          if (ult[kk] && x > ult[kk][0]) { ctx.strokeStyle = canais[kk][1]; ctx.shadowColor = canais[kk][1]; ctx.shadowBlur = 5; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ult[kk][0], ult[kk][1]); ctx.lineTo(x, y); ctx.stroke(); }
          ult[kk] = [x, y];
        }
        var nc = Math.floor(tt / s.r.T); if (nc !== ciclo) { ciclo = nc; if (aoCiclo) aoCiclo(); }
      }
      rotulos(escAtual);
      ultT = t; raf = requestAnimationFrame(quadro);
    }
    raf = requestAnimationFrame(quadro);
    var ctl = { parar: function () { vivo = false; cancelAnimationFrame(raf); ativos = ativos.filter(function (x) { return x !== ctl; }); } };
    ativos.push(ctl);
    return ctl;
  }

  var api = { ECG_TIPOS: ECG_TIPOS, criarECG: criarECG, monitorECG: monitorECG, ventilador: ventilador, pararTudo: pararTudo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Graficos = api;
})(this);
