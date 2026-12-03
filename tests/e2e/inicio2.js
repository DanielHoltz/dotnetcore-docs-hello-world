// Início reorganizado (faixa Adulto/Pediatria, abas, categorias), conversores, CID-10 e minha escala de plantões
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), errs = [], res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', '1'); localStorage.setItem('enfcalc.aceite', 'true'); } });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const estoura = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  const clip = () => p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  const txt = async (s) => (await p.innerText(s)).replace(/\s+/g, ' ');

  // ---- início ----
  await p.goto(base + '#/'); await p.waitForTimeout(900);
  ok('Faixa de urgência com CAD', (await p.$$('.emerg-strip a')).length === 6 && /CAD/.test(await p.textContent('.emerg-strip')));
  ok('Aba Conteúdo aberta com categorias em grade', await p.isVisible('#hp-conteudo') && !(await p.isVisible('#hp-plantao')) && (await p.$$('.cats .tile')).length >= 16 && !(await p.$('.cats.lista')));
  if (out) await p.screenshot({ path: path.join(out, 'v41-inicio.png') });
  await p.click('[data-vista="lista"]'); await p.waitForTimeout(200);
  ok('Exibir em lista e lembrar', !!(await p.$('.cats.lista')) && await p.evaluate(() => localStorage.getItem('enfcalc.homeVista')) === '"lista"');
  await p.click('[data-vista="grade"]'); await p.waitForTimeout(200);
  await p.click('[data-aba="plantao"]'); await p.waitForTimeout(200);
  ok('Aba Meu plantão: atalhos, próximo plantão e turno', await p.isVisible('#hp-plantao') && !(await p.isVisible('#hp-conteudo')) && /Minha escala de plantões/.test(await p.textContent('#hp-plantao')) && /Passagem/.test(await p.textContent('.qa')));
  await p.click('[data-aba="conteudo"]'); await p.waitForTimeout(200);
  ok('Sem estouro de largura no início', !(await estoura()));
  await p.click('[data-faixa="p"]'); await p.waitForTimeout(300);
  ok('Pediatria: Urgências com pediatria primeiro', /Pediatria primeiro/.test(await p.textContent('.cats a[href="#/urgencias"]')) && (await p.getAttribute('[data-faixa="p"]', 'aria-checked')) === 'true');
  await p.goto(base + '#/pcr'); await p.waitForTimeout(500);
  ok('Pediatria: Modo PCR já abre no pediátrico', await p.isChecked('input[name=pcr-m][value=ped]') && await p.isVisible('#pcr-pf'));
  await p.goto(base + '#/sri'); await p.waitForTimeout(500);
  ok('Pediatria: SRI no pediátrico', await p.isChecked('input[name=sri-m][value=p]'));
  await p.goto(base + '#/cardioversao'); await p.waitForTimeout(500);
  ok('Pediatria: cardioversão no pediátrico', await p.isChecked('input[name=cv-p][value=p]'));
  await p.evaluate(() => { localStorage.setItem('enfcalc.faixa', '"a"'); localStorage.setItem('enfcalc.cardioversao', 'null'); });

  // ---- conversores ----
  await p.goto(base + '#/conversores/eletrolito'); await p.waitForTimeout(500);
  await p.selectOption('#cv-ion', 'kcl'); await p.selectOption('#cv-de', 'g'); await p.fill('#cv-v', '1'); await p.waitForTimeout(200);
  let t = await txt('#cv-out');
  ok('1 g de KCl = 13,41 mEq', /13,41 mEq/.test(t) && /1\.000 mg/.test(t), t);
  await p.goto(base + '#/conversores/temperatura'); await p.waitForTimeout(400);
  await p.selectOption('#cv-de', 'F'); await p.fill('#cv-v', '98,6'); await p.waitForTimeout(200);
  ok('98,6 °F = 37 °C', /37 °C/.test(await txt('#cv-out')));
  await p.goto(base + '#/conversores/gotas'); await p.waitForTimeout(400);
  await p.selectOption('#cv-de', 'mlh'); await p.fill('#cv-v', '60'); await p.waitForTimeout(200);
  t = await txt('#cv-out');
  ok('60 mL/h = 20 gotas/min = 60 microgotas/min', /20 gotas\/min/.test(t) && /60 microgotas\/min/.test(t), t);
  await p.goto(base + '#/conversores/solucao'); await p.waitForTimeout(400);
  await p.selectOption('#cv-de', 'razao'); await p.fill('#cv-v', '1000'); await p.waitForTimeout(200);
  t = await txt('#cv-out');
  ok('1:1.000 = 1 mg/mL = 0,1%', /1 mg\/mL/.test(t) && /0,1 %/.test(t), t);
  if (out) await p.screenshot({ path: path.join(out, 'v41-conversores.png'), fullPage: true });
  ok('Sem estouro de largura nos conversores', !(await estoura()));

  // ---- CID-10 ----
  await p.goto(base + '#/cid'); await p.waitForSelector('#cid-res .card', { timeout: 8000 }).catch(() => {});
  ok('CID-10: 22 capítulos', (await p.$$('#cid-res .card')).length === 22);
  await p.fill('#cid-q', 'pneumonia nao especificada'); await p.waitForTimeout(400);
  ok('Busca por palavras sem acento', /J18\.9/.test(await p.textContent('#cid-res')));
  await p.fill('#cid-q', 'i21'); await p.waitForTimeout(400);
  ok('Busca por código', /Infarto agudo do miocárdio/.test(await p.textContent('#cid-res')) && (await p.textContent('.cid-i >> nth=0')).includes('I21'));
  await p.click('.cid-i >> nth=0'); await p.waitForTimeout(200);
  ok('Tocar copia o código', /^I21 — Infarto agudo do miocárdio/.test(await clip()));
  if (out) await p.screenshot({ path: path.join(out, 'v41-cid.png') });
  await p.goto(base + '#/cid/cap/X'); await p.waitForSelector('.cid-grp', { timeout: 8000 }).catch(() => {});
  ok('Capítulo X com agrupamentos', (await p.$$('.cid-grp')).length === 10);

  // ---- minha escala ----
  await p.goto(base + '#/minha-escala'); await p.waitForTimeout(500);
  await p.click('#jg summary'); await p.selectOption('#jg-pad', '12x36'); await p.selectOption('#jg-tipo', 'N'); await p.selectOption('#jg-meses', '1');
  const ini = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-01'; });
  const dia2 = ini.slice(0, 8) + '02';
  await p.fill('#jg-ini', ini); await p.fill('#jm-local', 'UTI 2'); await p.click('#jg-ok'); await p.waitForTimeout(300);
  let l = await p.evaluate(() => JSON.parse(localStorage.getItem('enfcalc.jornada')));
  ok('Gerar 12x36 noturno no mês', l.length >= 14 && l.every(x => x.t === 'N' && x.local === 'UTI 2') && /noturno/.test(await p.textContent('#jm-res')), l.length + ' ' + await p.textContent('#jm-res'));
  await p.click('[data-jp="D"]'); await p.click(`[data-jd="${dia2}"]`); await p.waitForTimeout(200);
  l = await p.evaluate(() => JSON.parse(localStorage.getItem('enfcalc.jornada')));
  ok('Tocar no dia marca diurno', l.some(x => x.d === dia2 && x.t === 'D'));
  await p.click(`[data-jd="${dia2}"]`); await p.waitForTimeout(200);
  l = await p.evaluate(() => JSON.parse(localStorage.getItem('enfcalc.jornada')));
  ok('Tocar de novo apaga', !l.some(x => x.d === dia2));
  await p.click('#jm-copiar'); await p.waitForTimeout(200);
  const c = await clip();
  ok('Copiar o mês', /MINHA ESCALA/.test(c) && /Noturno \(19:00, 12 h\) · UTI 2/.test(c), c.slice(0, 120));
  if (out) await p.screenshot({ path: path.join(out, 'v41-escala.png'), fullPage: true });
  ok('Sem estouro de largura na escala', !(await estoura()));
  await p.goto(base + '#/'); await p.waitForTimeout(500); await p.click('[data-aba="plantao"]'); await p.waitForTimeout(200);
  ok('Início mostra o próximo plantão', /Próximo plantão|Plantão em andamento/.test(await p.textContent('#hp-plantao')));
  await p.click('[data-aba="conteudo"]');

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
