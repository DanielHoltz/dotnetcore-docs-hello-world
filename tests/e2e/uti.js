// Aba UTI e assistente de ventilação (exemplo: SDRA, midazolam + fentanil, PEEP 4, succinilcolina)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('enfcalc.aceite', 'true'));
  const res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const txt = async (s) => ((await p.textContent(s)) || '').replace(/\s+/g, ' ').trim();

  await p.goto(base + '#/'); await p.waitForTimeout(400);
  const tabs = await p.$$eval('.tabbar a', as => as.map(a => [a.textContent.trim(), a.getBoundingClientRect().width]));
  ok('Barra com 6 abas incluindo UTI', tabs.length === 6 && tabs.some(t => /UTI/.test(t[0])), tabs.map(t => t[0] + ':' + Math.round(t[1])).join(' '));
  const ov0 = await p.evaluate(() => [...document.querySelectorAll('.tabbar a')].some(a => a.scrollWidth > a.clientWidth + 1));
  ok('Rótulos da barra cabem no celular', !ov0);
  await p.click('.tabbar a[href="#/uti"]'); await p.waitForTimeout(400);
  ok('Aba UTI ativa e com simuladores', /active/.test(await p.$eval('.tabbar a[href="#/uti"]', a => a.className)) && (await p.$$('.tile')).length === 4);
  if (out) await p.screenshot({ path: path.join(out, 'v9-uti.png'), fullPage: true });

  await p.click('.uti-hero'); await p.waitForTimeout(300);
  await p.fill('#avm-alt', '170'); await p.fill('#avm-peso', '80'); await p.fill('#avm-peep', '4'); await p.fill('#avm-fio2', '60');
  await p.click('[data-cond=sdra]');
  for (const m of ['midazolam', 'fentanil', 'succinilcolina']) await p.click('[data-med=' + m + ']');
  await p.waitForTimeout(300);
  const o = await txt('#avm-out');
  ok('VT 400 mL pelo peso predito', /400 mL/.test(o));
  ok('PEEP sugerida pela tabela e alerta de PEEP 4', /PEEP 10|10 cmH₂O/.test(o) && /PEEP atual de 4/.test(o) && /insuficiente/.test(o));
  ok('Midazolam e fentanil com mL/h calculados', (o.match(/mL\/h/g) || []).length >= 4);
  ok('Succinilcolina com bolus em mL e contraindicações', /Succinilcolina/.test(o) && /CONTRAINDICADA/.test(o) && /Bolus/.test(o));
  ok('Alerta da combinação sedoanalgesia', /Sedoanalgesia/.test(o));
  if (out) await p.screenshot({ path: path.join(out, 'v9-avm.png'), fullPage: true });

  await p.click('[data-med=midazolam]'); await p.click('[data-med=fentanil]'); await p.click('[data-med=rocuronio]'); await p.waitForTimeout(200);
  ok('Rocurônio sem sedativo gera alerta crítico', /SEM sedativo/.test(await txt('#avm-out')));

  await p.click('#avm-sim'); await p.waitForTimeout(800);
  ok('Abre o simulador com os parâmetros', (await p.evaluate(() => location.hash)) === '#/ventilador' && (await p.inputValue('#vm-vt')) === '400' && (await p.inputValue('#vm-peep')) === '10');
  ok('Ventilador dentro da aba UTI', /active/.test(await p.$eval('.tabbar a[href="#/uti"]', a => a.className)));

  const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  ok('Sem estouro de largura', !ov);
  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
