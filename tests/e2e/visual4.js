// Visual clínico leve: ilustração do soro no início, cabeçalhos animados e gotejador no ritmo calculado
const { chromium } = require('playwright');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/';
  const b = await chromium.launch(), errs = [], res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  for (const [nome, vp] of [['celular', { width: 390, height: 844 }], ['computador', { width: 1366, height: 820 }]]) {
    const ctx = await b.newContext({ viewport: vp });
    await ctx.addInitScript(() => localStorage.setItem('enfcalc.aceite', 'true'));
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    const estoura = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    await p.goto(base + '#/'); await p.waitForTimeout(800);
    ok(nome + ': relógio preenchido ao abrir', /^\d\d:\d\d$/.test(await p.textContent('#hh-clock')));
    const arte = await p.$('.hh-arte'), hh = await p.$('.hh-t');
    const ba = await arte.boundingBox(), bt = await hh.boundingBox(), bc = await (await p.$('#hh-clock')).boundingBox();
    ok(nome + ': ilustração do soro sem cobrir a saudação nem o relógio', ba.x >= bt.x + bt.width - 2 && ba.y >= bc.y + bc.height - 2, JSON.stringify([ba, bt, bc]));
    ok(nome + ': sem estouro de largura no início', !(await estoura()));
    for (const [rota, cls] of [['#/turno', 'pg-lista'], ['#/calculadoras', 'pg-gotas'], ['#/protocolos', 'pg-ecg'], ['#/uti', 'pg-pulmao']]) {
      await p.goto(base + rota); await p.waitForTimeout(400);
      ok(nome + ': cabeçalho animado em ' + rota, !!(await p.$('.pg-head.' + cls + ' svg')) && !(await estoura()));
    }
    await ctx.close();
  }
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => localStorage.setItem('enfcalc.aceite', 'true'));
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(base + '#/'); await p.waitForTimeout(500);
  await p.click('.hh-arte'); await p.waitForTimeout(500);
  ok('Toque no soro abre o gotejamento', /#\/calc\/gotejamento/.test(p.url()) && !!(await p.$('.gotejador')));
  await p.fill('input[data-k="vol"]', '500'); await p.fill('input[data-k="h"]', '8'); await p.waitForTimeout(300);
  ok('Gotejador: 21 gotas/min, 1 gota a cada 2,9 s', /21 gotas\/min/.test(await p.textContent('.gt-n')) && /2,9 s/.test(await p.textContent('.gt-s')));
  // conta as gotas criadas em 3 s: com 500 mL em 1 h = ~167 gts/min ≈ 8 gotas em 3 s
  await p.fill('input[data-k="h"]', '1'); await p.waitForTimeout(200);
  const n = await p.evaluate(() => new Promise(r => { let c = 0; const g = document.querySelector('.gt-gotas'); const mo = new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(x => { if (x.classList && x.classList.contains('gt-gota')) c++; }))); mo.observe(g, { childList: true }); setTimeout(() => { mo.disconnect(); r(c); }, 3000); }));
  ok('Gotas caem no ritmo calculado (≈ 8 em 3 s a 167 gts/min)', n >= 6 && n <= 10, 'gotas: ' + n);
  await p.fill('input[data-k="vol"]', '1000'); await p.waitForTimeout(200);
  ok('Acima de 180 gotas/min: fluxo contínuo', /contínuo/.test(await p.textContent('.gt-s')) && await p.$eval('.vv-fio', e => e.classList.contains('on')));
  await p.click('label:has-text("Microgotas")'); await p.waitForTimeout(200);
  ok('Microgotas mudam a unidade', /microgotas\/min/.test(await p.textContent('.gt-n')));
  await p.goto(base + '#/calc/tempo-infusao'); await p.waitForTimeout(400);
  ok('Tempo de infusão também mostra o gotejador', /21 gotas\/min/.test(await p.textContent('.gt-n')));
  await p.emulateMedia({ colorScheme: 'dark' }); await p.goto(base + '#/'); await p.waitForTimeout(500);
  ok('Tema escuro: painel do início escuro', await p.$eval('.hh-t', e => getComputedStyle(e).color === 'rgb(255, 255, 255)'));
  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
