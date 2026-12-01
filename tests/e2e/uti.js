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
  const tabs = await p.$$eval('.tabbar:not(.sim-tabbar) a:not(.nav-extra)', as => as.map(a => [a.textContent.trim(), a.getBoundingClientRect().width]));
  ok('Barra com 7 abas incluindo UTI e Favoritos', tabs.length === 7 && tabs.some(t => /UTI/.test(t[0])), tabs.map(t => t[0] + ':' + Math.round(t[1])).join(' '));
  const ov0 = await p.evaluate(() => [...document.querySelectorAll('.tabbar:not(.sim-tabbar) a:not(.nav-extra)')].some(a => a.scrollWidth > a.clientWidth + 1));
  ok('Rótulos da barra cabem no celular', !ov0);
  await p.click('.tabbar a[href="#/uti"]'); await p.waitForTimeout(400);
  ok('Aba UTI ativa só com ferramentas do plantão', /active/.test(await p.$eval('.tabbar a[href="#/uti"]', a => a.className)) && (await p.$$('.tile')).length === 4 &&
    !(await p.$('#app .tile[href="#/ventilador"], #app .tile[href="#/monitor"], #app .card[href="#/ventilador"]')));
  ok('Simulação não fica anexada à aba UTI', !(await p.$('#app .sim-banner, #app .sim-divisor')));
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

  // VNI e alto fluxo
  ok('SDRA: primeira escolha alto fluxo, aba aberta', /alto fluxo/i.test(await txt('.sup-escolha')) && !(await p.$eval('#pane-cnaf', x => x.hidden)));
  await p.fill('#r-spo2', '92'); await p.fill('#r-fr', '30'); await p.waitForTimeout(200);
  ok('Índice ROX calculado (FiO₂ 60%)', /5,11/.test(await txt('#r-out')));
  if (out) await p.screenshot({ path: path.join(out, 'v10-cnaf.png'), fullPage: true });
  await p.click('[data-cond=dpoc]'); await p.waitForTimeout(300);
  ok('DPOC: primeira escolha BiPAP e aba VNI aberta', /BiPAP/.test(await txt('.sup-escolha')) && !(await p.$eval('#pane-vni', x => x.hidden)));
  ok('VNI com IPAP/EPAP sugeridos', /IPAP/.test(await txt('#pane-vni')) && /12 cmH₂O/.test(await txt('#pane-vni')));
  for (const [id, v] of [['h-fc', '125'], ['h-ph', '7,28'], ['h-gcs', '14'], ['h-pao2', '84'], ['h-fr', '36']]) await p.fill('#' + id, v);
  await p.waitForTimeout(200);
  ok('Campos de reavaliação sem estouro', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
  ok('HACOR calculado (alto risco)', /HACOR > 5/.test(await txt('#h-out')) && /12/.test(await txt('#h-out')));
  if (out) await p.screenshot({ path: path.join(out, 'v10-vni.png'), fullPage: true });
  await p.click('[data-cond=tce]'); await p.waitForTimeout(300);
  ok('TCE: intubação como primeira escolha', /Intubação/.test(await txt('.sup-escolha')) && !(await p.$eval('#pane-invasiva', x => x.hidden)));
  await p.click('[data-cond=sdra]'); await p.waitForTimeout(300);
  await p.click('#tab-invasiva'); await p.waitForTimeout(100);

  await p.click('#avm-sim'); await p.waitForTimeout(800);
  ok('Abre o simulador com os parâmetros', (await p.evaluate(() => location.hash)) === '#/ventilador' && (await p.inputValue('#vm-vt')) === '400' && (await p.inputValue('#vm-peep')) === '10');
  ok('Simulador marcado como ambiente de simulação', await p.$eval('body', b => b.classList.contains('modo-sim')) && /Simulador/.test(await p.textContent('#page-title')));

  const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  ok('Sem estouro de largura', !ov);
  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
