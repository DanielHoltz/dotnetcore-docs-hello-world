// Central de cuidados críticos: ventilador, códigos, gasometria, queimados, monitor e treino
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('enfcalc.aceite', 'true'));
  const res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const txt = async (s) => ((await p.textContent(s)) || '').replace(/\s+/g, ' ').trim();
  const shot = async (n, full) => { if (out) await p.screenshot({ path: path.join(out, n + '.png'), fullPage: !!full }); };
  const pixels = (sel) => p.$eval(sel, cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; });

  // ventilador
  await p.goto(base + '#/ventilador'); await p.waitForTimeout(2500);
  ok('Ventilador desenha as curvas', await pixels('#vm-cv') > 2000);
  ok('Ventilador calcula platô e ΔP', /\d/.test(await txt('#d-pplat')) && /\d/.test(await txt('#d-dp')));
  await shot('v8-vent');
  await p.click('[data-pulmao=sdra]'); await p.$eval('#vm-vt', el => { el.value = 650; el.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(300);
  ok('Alarme de VT alto e platô na SDRA', /mL\/kg/.test(await txt('#vm-alarmes')) && /platô/i.test(await txt('#vm-alarmes')));
  await p.check('input[name=vm-modo][value=pcv]', { force: true }); await p.waitForTimeout(300);
  ok('Modo PCV mostra pressão inspiratória', !(await p.$eval('#vm-pcv', x => x.hidden)));

  // código sepse
  await p.goto(base + '#/codigo/sepse'); await p.waitForTimeout(300);
  await p.click('#cod-go'); await p.waitForTimeout(1300);
  ok('Código sepse cronometra', /00:0[12]/.test(await txt('#cod-tempo')));
  await p.click('[data-passo=atb]'); await p.waitForTimeout(200);
  ok('Etapa registrada dentro da meta', (await p.$$('.cod-p.st-ok')).length >= 1);
  await shot('v8-sepse');
  await p.goto(base + '#/codigo/avc'); await p.waitForTimeout(300);
  await p.fill('#cod-uvb', '00:00'); await p.click('#cod-go'); await p.waitForTimeout(500);
  ok('Código AVC mostra janelas', (await p.$$('#cod-jan span')).length === 3);
  await p.goto(base + '#/codigos'); await p.waitForTimeout(300);
  ok('Hub mostra códigos em andamento', (await p.$$('.cod-tile.ativo')).length === 2);

  // gasometria
  await p.goto(base + '#/gasometria'); await p.waitForTimeout(300);
  ok('Gasometria: acidose metabólica com AG elevado', /Acidose metabólica/.test(await txt('#g-out')) && /ELEVADO/.test(await txt('#g-out')));
  await p.fill('#g-ph', '7,28'); await p.fill('#g-paco2', '58'); await p.fill('#g-hco3', '26,5'); await p.waitForTimeout(200);
  ok('Gasometria: acidose respiratória aguda', /Acidose respiratória/.test(await txt('#g-out')) && /agudo/.test(await txt('#g-out')));
  await shot('v8-gaso', true);

  // queimados
  await p.goto(base + '#/queimados'); await p.waitForTimeout(300);
  await p.click('.qreg[data-reg=tronco-a]'); await p.click('.qreg[data-reg=msd] >> nth=0'); await p.fill('#q-peso', '70'); await p.waitForTimeout(200);
  ok('Queimados: tronco anterior + MSD = 27%', /27%/.test(await txt('#q-pct')));
  ok('Queimados: Parkland calculado', /mL\/h/.test(await txt('#q-park')));
  await shot('v8-queim');
  await p.click('#q-calc'); await p.waitForTimeout(400);
  ok('Parkland abre preenchido', (await p.inputValue('input[data-k=scq]')) === '27');

  // monitor
  await p.goto(base + '#/monitor/fa'); await p.waitForTimeout(2000);
  ok('Monitor desenha o ECG', await pixels('#mon-cv') > 800);
  await shot('v8-monitor');

  // treino
  await p.goto(base + '#/treino/calculo'); await p.waitForTimeout(300);
  await p.fill('#tr-resp', '1'); await p.click('#tr-ok'); await p.waitForTimeout(200);
  ok('Treino de cálculo dá retorno', !!(await p.$('.tr-fb')) && /\/1/.test(await txt('.tr-bar')));
  await p.goto(base + '#/treino/ritmo'); await p.waitForTimeout(800);
  await p.click('.tr-op >> nth=0'); await p.waitForTimeout(200);
  ok('Treino de ritmo marca a resposta certa', (await p.$$('.tr-op.certa')).length === 1);
  await shot('v8-treino');
  await p.goto(base + '#/treino/gaso'); await p.waitForTimeout(300);
  await p.click('.tr-op >> nth=1'); await p.waitForTimeout(200);
  ok('Treino de gasometria explica', /\./.test(await txt('.tr-fb')));

  await p.goto(base + '#/emergencia'); await p.waitForTimeout(400);
  ok('Central de emergência com códigos e ferramentas', (await p.$$('.cod-tile')).length === 4 && (await p.$$('.tile')).length >= 4);
  await shot('v8-emerg', true);
  await p.goto(base + '#/'); await p.waitForTimeout(500);
  const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  ok('Sem estouro de largura', !ov);
  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
