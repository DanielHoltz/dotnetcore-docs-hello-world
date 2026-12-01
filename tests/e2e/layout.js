// Layout v4 em celular, tablet e computador: navegação certa para cada tamanho, pilares, destaques do dia e nada estourando a largura
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch();
  const res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const errs = [];
  const TELAS = ['#/', '#/drogas', '#/calculadoras', '#/protocolos', '#/uti', '#/turno', '#/favoritos', '#/ciencia', '#/ciencia/tema/choque', '#/ciencia/formulas', '#/simuladores', '#/sim/caso/sepse', '#/escala/glasgow', '#/droga/noradrenalina'];
  for (const [nome, w, h] of [['celular', 390, 844], ['tablet', 834, 1112], ['tablet paisagem', 1024, 768], ['computador', 1440, 900]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    p.on('pageerror', e => errs.push(nome + ': ' + e.message));
    await p.addInitScript(() => localStorage.setItem('enfcalc.aceite', 'true'));
    await p.goto(base + '#/'); await p.waitForTimeout(1200);
    const nav = await p.evaluate(() => { const t = document.querySelector('.tabbar:not(.sim-tabbar)'), r = t.getBoundingClientRect(); return { w: r.width, h: r.height, left: r.left, bottom: innerHeight - r.bottom, extras: [...t.querySelectorAll('.nav-extra')].filter(a => a.offsetParent).length, grupos: [...t.querySelectorAll('.nav-g')].filter(g => g.offsetParent && g.textContent && getComputedStyle(g).fontSize !== '0px').length }; });
    if (w < 760) ok(nome + ': barra inferior flutuante', nav.left > 0 && nav.bottom > 0 && nav.extras === 0, JSON.stringify(nav));
    else if (w < 1024) ok(nome + ': trilho lateral com atalhos de estudo', nav.w < 120 && nav.h >= h - 1 && nav.extras === 3, JSON.stringify(nav));
    else ok(nome + ': barra lateral com grupos Prática/Informação/Estudo', nav.w >= 240 && nav.extras === 3 && nav.grupos === 3, JSON.stringify(nav));
    ok(nome + ': 4 pilares e destaques do dia', (await p.$$('.pilar')).length === 4 && (await p.$$('.dia-i')).length === 3);
    if (w >= 1200) ok(nome + ': início em duas colunas', await p.$eval('.home-grid', g => getComputedStyle(g).gridTemplateColumns.split(' ').length === 2));
    if (out) await p.screenshot({ path: path.join(out, 'v18-' + nome.replace(' ', '-') + '.png') });
    const estouros = [];
    for (const t of TELAS) {
      await p.goto(base + t); await p.waitForTimeout(t === '#/drogas' ? 900 : 350);
      if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) estouros.push(t);
    }
    ok(nome + ': ' + TELAS.length + ' telas sem estouro de largura', !estouros.length, estouros.join(' '));
    if (w >= 760) {
      await p.goto(base + '#/ciencia'); await p.waitForTimeout(300);
      const ativos = await p.$$eval('.tabbar:not(.sim-tabbar) a.active', as => as.map(a => a.textContent.trim()));
      ok(nome + ': só “Base científica” ativa no menu agrupado', ativos.length === 1 && /Base científica/.test(ativos[0]), ativos.join(','));
      await p.goto(base + '#/simuladores'); await p.waitForTimeout(400);
      ok(nome + ': simulação troca o menu pelo da área de estudo, com Início primeiro', await p.isVisible('.sim-tabbar') && !(await p.isVisible('.tabbar:not(.sim-tabbar)')) && await p.evaluate(() => { const as = [...document.querySelectorAll('.sim-tabbar a')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left); return /Início/.test(as[0].textContent); }));
    } else {
      const lbl = await p.evaluate(() => [...document.querySelectorAll('.tabbar:not(.sim-tabbar) a')].filter(a => a.offsetParent).some(a => a.scrollWidth > a.clientWidth + 1));
      ok(nome + ': rótulos da barra cabem', !lbl);
    }
    await p.close();
  }
  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
