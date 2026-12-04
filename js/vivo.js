/*
 * Plantonista — ilustrações animadas em traço leve: soro com gotejamento até o cateter (início),
 * cabeçalhos das áreas (ECG, gotas, pulmão, checklist) e o gotejador das calculadoras, que pinga
 * no ritmo calculado. Decorativo: tudo com aria-hidden; respeita "reduzir movimento".
 */
(function (root) {
  'use strict';

  /** Soro no suporte → câmara de gotejamento → equipo com pinça rolete → cateter fixado. */
  function soro() {
    return '<svg class="vv-soro" viewBox="0 0 220 170" aria-hidden="true" focusable="false">' +
      '<path class="vv-suporte" d="M60 2 v6"/><path class="vv-suporte" d="M48 8 h24"/>' +
      '<rect class="vv-bolsa" x="36" y="10" width="48" height="60" rx="11"/>' +
      '<path class="vv-liq" d="M38 34 q11 -3 22 0 t22 0 V58 q0 10 -10 10 H48 q-10 0 -10 -10 z"/>' +
      '<path class="vv-marca" d="M44 24 h8 M44 32 h5 M44 40 h8 M44 48 h5"/>' +
      '<rect class="vv-bolsa" x="55" y="70" width="10" height="8" rx="2"/>' +
      '<rect class="vv-camara" x="52" y="80" width="16" height="28" rx="5"/>' +
      '<rect class="vv-liq" x="54" y="99" width="12" height="7" rx="2"/>' +
      '<circle class="vv-gota" cx="60" cy="85" r="2.6"/><ellipse class="vv-respingo" cx="60" cy="99.5" rx="5" ry="1.4"/>' +
      '<path class="vv-tubo" d="M60 108 V132 C60 156 84 158 118 154 S168 150 178 150"/>' +
      '<path class="vv-fluxo" d="M60 108 V132 C60 156 84 158 118 154 S168 150 178 150"/>' +
      '<rect class="vv-pinca" x="53" y="118" width="14" height="12" rx="3"/><circle class="vv-roda" cx="60" cy="124" r="2.5"/>' +
      '<rect class="vv-fita" x="168" y="140" width="34" height="20" rx="4"/>' +
      '<path class="vv-asa" d="M182 144 l-6 -6 M182 156 l-6 6"/>' +
      '<rect class="vv-canhao" x="178" y="145" width="14" height="10" rx="3"/>' +
      '<path class="vv-agulha" d="M192 150 H214"/>' +
      '</svg>';
  }

  var ECG_D = 'M0 30 H22 l4 -3 l4 3 H40 l3 -20 l5 34 l4 -18 l3 4 H64 l7 -5 l7 5 H120';
  var ART = {
    ecg: '<svg viewBox="0 0 120 44" aria-hidden="true" focusable="false"><path class="vv-trilha" d="' + ECG_D + '"/><path class="vv-traco" pathLength="100" d="' + ECG_D + '"/></svg>',
    gotas: '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><rect class="vv-bolsa" x="20" y="2" width="24" height="16" rx="5"/><rect class="vv-camara" x="24" y="20" width="16" height="26" rx="5"/>' +
      '<rect class="vv-liq" x="26" y="38" width="12" height="6" rx="2"/><circle class="vv-gota" cx="32" cy="25" r="2.4"/><ellipse class="vv-respingo" cx="32" cy="38.5" rx="4.5" ry="1.2"/><path class="vv-tubo" d="M32 46 V62"/></svg>',
    pulmao: '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><path class="vv-tubo" d="M32 4 V26 M32 26 q-4 4 -9 5 M32 26 q4 4 9 5"/>' +
      '<g class="vv-resp"><path class="vv-pulmao" d="M27 16 C17 16 8 30 8 46 C8 56 14 59 21 56 C26 54 28 50 28 44 V20 C28 18 28 16 27 16 Z"/><path class="vv-pulmao" d="M37 16 C47 16 56 30 56 46 C56 56 50 59 43 56 C38 54 36 50 36 44 V20 C36 18 36 16 37 16 Z"/></g></svg>',
    lista: '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><rect class="vv-bolsa" x="12" y="8" width="40" height="52" rx="6"/><rect class="vv-camara" x="24" y="4" width="16" height="8" rx="3"/>' +
      [20, 32, 44].map(function (y, i) { return '<path class="vv-check c' + i + '" pathLength="10" d="M19 ' + y + ' l3 3 l6 -6"/><path class="vv-linha" d="M32 ' + (y - 1) + ' h13"/>'; }).join('') + '</svg>'
  };

  /** Cabeçalho de área: título, subtítulo e ilustração animada à direita. */
  function cabecalho(tipo, titulo, sub) {
    var e = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    return '<div class="pg-head pg-' + tipo + '"><div class="pg-t"><b>' + e(titulo) + '</b><span>' + e(sub) + '</span></div><div class="pg-art">' + (ART[tipo] || '') + '</div></div>';
  }

  /** Intervalo entre gotas em ms para um gotejamento (gotas/min); null se não houver gotejamento a mostrar. */
  function intervalo(gtsMin) { return gtsMin > 0 && isFinite(gtsMin) ? 60000 / gtsMin : null; }

  /**
   * Gotejador: câmara que pinga no ritmo informado. el recebe o desenho; devolve { definir(gtsMin, micro) }.
   * Acima de 180 gotas/min o olho não separa as gotas: mostra fluxo contínuo. Para sozinho ao sair da tela.
   */
  function gotejador(el) {
    var reduz = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.classList.add('gotejador');
    el.innerHTML = '<svg viewBox="0 0 80 150" aria-hidden="true" focusable="false"><rect class="vv-bolsa" x="22" y="2" width="36" height="34" rx="8"/><path class="vv-liq" d="M24 16 h32 V28 q0 6 -6 6 H30 q-6 0 -6 -6 z"/>' +
      '<rect class="vv-bolsa" x="35" y="36" width="10" height="6" rx="2"/><rect class="vv-camara" x="26" y="44" width="28" height="54" rx="8"/>' +
      '<rect class="vv-liq" x="29" y="84" width="22" height="11" rx="3"/><path class="vv-fio" d="M40 50 V92"/><g class="gt-gotas"></g>' +
      '<path class="vv-tubo" d="M40 98 V148"/></svg><div class="gt-info"><b class="gt-n">—</b><small class="gt-s">Informe os dados</small><small class="gt-dica">Para conferir no equipo, conte as gotas por 15 s e multiplique por 4.</small></div>';
    var g = el.querySelector('.gt-gotas'), fio = el.querySelector('.vv-fio'), nEl = el.querySelector('.gt-n'), sEl = el.querySelector('.gt-s');
    var timer = null, passo = null, micro = false;
    function pinga() {
      if (!el.isConnected) { clearTimeout(timer); return; }
      var d = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      d.setAttribute('cx', 40); d.setAttribute('cy', 51); d.setAttribute('r', micro ? 1.8 : 3); d.setAttribute('class', 'gt-gota');
      g.appendChild(d); setTimeout(function () { d.remove(); }, 700);
      var s = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
      s.setAttribute('cx', 40); s.setAttribute('cy', 84.5); s.setAttribute('rx', 6); s.setAttribute('ry', 1.6); s.setAttribute('class', 'gt-resp');
      setTimeout(function () { if (!el.isConnected) return; g.appendChild(s); setTimeout(function () { s.remove(); }, 450); }, 330);
      el.classList.remove('bate'); void el.offsetWidth; el.classList.add('bate');
      timer = setTimeout(pinga, passo);
    }
    function definir(gtsMin, ehMicro) {
      clearTimeout(timer); timer = null; micro = !!ehMicro;
      var ms = intervalo(gtsMin), un = micro ? 'microgotas/min' : 'gotas/min';
      fio.classList.toggle('on', !!ms && gtsMin > 180 && !reduz);
      if (!ms) { nEl.textContent = '—'; sEl.textContent = 'Informe os dados'; el.classList.remove('ativo'); return; }
      nEl.textContent = Math.round(gtsMin) + ' ' + un;
      sEl.textContent = gtsMin > 180 ? 'Rápido demais para contar: fluxo quase contínuo' : '1 gota a cada ' + String(Math.round(ms / 100) / 10).replace('.', ',') + ' s — ritmo real';
      el.classList.add('ativo');
      if (reduz || gtsMin > 180) return;
      passo = ms; timer = setTimeout(pinga, 150);
    }
    return { definir: definir };
  }

  var api = { soro: soro, cabecalho: cabecalho, gotejador: gotejador, intervalo: intervalo, ART: ART };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Vivo = api;
})(this);
