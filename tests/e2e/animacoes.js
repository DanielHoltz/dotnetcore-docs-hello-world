// Abertura com ECG, QRS nas trocas de tela, direção das transições, carregamentos e botão de emergência
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('enfcalc.aceite', 'true'));
  const res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const shot = async (n) => { if (out) await p.screenshot({ path: path.join(out, n + '.png') }); };

  await p.goto(base + '#/', { waitUntil: 'domcontentloaded' });
  ok('Abertura com ECG visível ao carregar', await p.$eval('#splash', s => getComputedStyle(s).visibility !== 'hidden').catch(() => false));
  await shot('v11-splash');
  await p.waitForTimeout(1400);
  ok('Abertura some depois de montar a tela', !(await p.$('#splash')));
  ok('Faixa de emergência na tela inicial', (await p.$$('.emerg-strip a')).length === 5);

  await p.click('.tile >> nth=0'); await p.waitForTimeout(60);
  ok('QRS percorre a barra na troca de tela', await p.$eval('#rota-ecg', e => e.classList.contains('rodando')));
  ok('Avançar desliza da direita', await p.$eval('#app', e => e.classList.contains('ir')));
  await p.goBack(); await p.waitForTimeout(60);
  ok('Voltar desliza da esquerda', await p.$eval('#app', e => e.classList.contains('voltar')));

  await p.waitForTimeout(400);
  await p.click('#fab-emerg'); await p.waitForTimeout(400);
  ok('Botão de emergência abre 8 ações', (await p.$$('.fab-menu.aberto a:not(.fab-pers)')).length === 8 && await p.$eval('#fab-emerg', b => b.getAttribute('aria-expanded')) === 'true');
  await shot('v11-fab');
  await p.click('.fab-menu a[href="#/codigo/avc"]'); await p.waitForTimeout(400);
  ok('Ação leva ao Código AVC e o botão some na tela do código', (await p.evaluate(() => location.hash)) === '#/codigo/avc' && await p.$eval('#fab-emerg', b => b.classList.contains('fab-oculto')));

  // abrindo o Bulário direto (sem a tela inicial ter preparado os dados) aparece o monitor de carregamento
  const p2 = await b.newPage({ viewport: { width: 390, height: 844 } });
  await p2.addInitScript(() => {
    localStorage.setItem('enfcalc.aceite', 'true');
    window.__viuLoader = false;
    new MutationObserver(() => { if (document.querySelector('#app .ecg-load')) window.__viuLoader = true; }).observe(document, { childList: true, subtree: true });
  });
  await p2.goto(base + '#/drogas', { waitUntil: 'domcontentloaded' });
  await p2.waitForSelector('#dq');
  const viuLoader = await p2.evaluate(() => window.__viuLoader);
  if (out) await p2.screenshot({ path: path.join(out, 'v11-loader.png') });
  ok('Bulário mostra o monitor de carregamento e depois a lista', viuLoader && (await p2.$$('#dl .card')).length > 10);
  await p2.close();

  await p.goto(base + '#/'); await p.waitForTimeout(500);
  await p.keyboard.press('/');
  ok('Busca rápida mostra o carregamento', !!(await p.$('#pal-res .ecg-load')) || (await p.$$('#pal-res .card')).length > 0);
  await p.fill('#pal-q', 'noradrenalina'); await p.waitForTimeout(300);
  ok('Busca funciona depois de carregar', (await p.$$('#pal-res .card')).length > 0);

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
