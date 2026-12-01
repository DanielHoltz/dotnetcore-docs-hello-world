// Simuladores separados das ferramentas do plantão: área própria, visual roxo e faixa de simulação
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('enfcalc.aceite', 'true'));
  const res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const sim = () => p.$eval('body', b => b.classList.contains('modo-sim'));
  const faixa = () => p.$eval('#app', a => getComputedStyle(a, '::before').content);

  await p.goto(base + '#/simuladores'); await p.waitForTimeout(600);
  ok('Central de simulação com aviso de ambiente de estudo', /Ambiente de simulação/.test(await p.textContent('.sim-aviso')) && (await p.$$('.sim-card')).length === 5);
  ok('Barra roxa e faixa SIMULAÇÃO', await sim() && /SIMULAÇÃO/.test(await faixa()));
  if (out) await p.screenshot({ path: path.join(out, 'v13-simulacao.png'), fullPage: true });
  for (const h of ['#/ventilador', '#/monitor/fa', '#/treino/ritmo']) {
    await p.goto(base + h); await p.waitForTimeout(500);
    ok('Modo simulação em ' + h, await sim());
  }
  for (const h of ['#/uti', '#/assistente-vm', '#/gasometria', '#/infusao', '#/codigos', '#/']) {
    await p.goto(base + h); await p.waitForTimeout(400);
    ok('Ferramenta do plantão sem modo simulação: ' + h, !(await sim()) && (await faixa()) === 'none');
  }
  await p.goto(base + '#/uti'); await p.waitForTimeout(400);
  if (out) await p.screenshot({ path: path.join(out, 'v13-uti.png'), fullPage: true });
  await p.goto(base + '#/'); await p.waitForTimeout(400);
  const pills = await p.$$eval('.pills a', a => a.map(x => x.getAttribute('href')));
  ok('Tela inicial: atalhos do plantão sem simuladores', !pills.some(h => /ventilador|monitor|treino/.test(h)) && !!(await p.$('.sim-banner')));
  await p.goto(base + '#/emergencia'); await p.waitForTimeout(400);
  ok('Central de emergência sem simuladores', !(await p.$('#app a[href="#/ventilador"], #app a[href="#/monitor"]')));
  await p.click('#btn-menu'); await p.waitForTimeout(400);
  const uti = await p.$$eval('.gav-sec[data-sec="uti"] .gav-i', a => a.map(x => x.getAttribute('href')));
  const est = await p.$$eval('.gav-sec[data-sec="estudo"] .gav-i', a => a.map(x => x.getAttribute('href')));
  ok('Menu: seção UTI sem simuladores e seção própria de simulação', !uti.some(h => /ventilador|monitor|treino/.test(h)) && est.includes('#/ventilador') && est.includes('#/monitor') && est.includes('#/simuladores'));
  await p.keyboard.press('Escape');
  ok('Sem estouro de largura', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
