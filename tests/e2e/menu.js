// Menu lateral, aba Favoritos (estrela, ordem, busca) e botão de emergência personalizável
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('enfcalc.aceite', 'true'));
  const res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const shot = async (n) => { if (out) await p.screenshot({ path: path.join(out, n + '.png') }); };
  const estoura = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);

  await p.goto(base + '#/gasometria'); await p.waitForTimeout(900);
  // barra inferior com 7 abas sem cortar rótulos
  const tabs = await p.$$eval('.tabbar:not(.sim-tabbar) a:not(.nav-extra)', as => as.map(a => a.textContent.trim()));
  ok('Barra inferior com a aba Favoritos', tabs.length === 7 && tabs.some(t => /Favoritos/.test(t)), tabs.join(' | '));
  for (const w of [390, 360]) {
    await p.setViewportSize({ width: w, height: 800 });
    ok('Rótulos da barra cabem em ' + w + ' px', !(await p.evaluate(() => [...document.querySelectorAll('.tabbar:not(.sim-tabbar) a:not(.nav-extra)')].some(a => a.scrollWidth > a.clientWidth + 1))));
  }
  await p.setViewportSize({ width: 390, height: 844 });

  // menu lateral
  await p.click('#btn-menu'); await p.waitForTimeout(450);
  const n = await p.$$eval('#gaveta .gav-i', a => a.length), secs = await p.$$eval('#gaveta .gav-sec', s => s.length);
  ok('Menu lateral abre com muitas opções', n >= 45 && secs >= 8, n + ' itens em ' + secs + ' seções');
  ok('Tela atual destacada no menu', (await p.$eval('#gaveta .gav-i.atual', a => a.getAttribute('href'))) === '#/gasometria');
  ok('Foco preso no menu (fundo inerte)', await p.$eval('#app', a => a.inert === true));
  await shot('v12-menu');
  await p.fill('#gav-q', 'codigo'); await p.waitForTimeout(100);
  const vis = await p.$$eval('#gaveta .gav-i:not([hidden])', a => a.map(x => x.textContent));
  ok('Filtro do menu', vis.length >= 5 && vis.every(t => /c[óo]digo/i.test(t)), vis.length + ' itens');
  await p.keyboard.press('Escape'); await p.waitForTimeout(350);
  ok('Esc fecha o menu', !(await p.$('#gaveta')) && !(await p.$eval('#app', a => a.inert)));
  await p.click('#btn-menu'); await p.waitForTimeout(400);
  await p.click('#gaveta a[href="#/ecg"]'); await p.waitForTimeout(500);
  ok('Item do menu navega e fecha', (await p.evaluate(() => location.hash)) === '#/ecg' && !(await p.$('#gaveta')));

  // estrela da barra superior
  await p.goto(base + '#/gasometria'); await p.waitForTimeout(400);
  ok('Estrela na barra superior em telas sem estrela própria', await p.isVisible('#btn-fav'));
  await p.click('#btn-fav'); await p.waitForTimeout(100);
  ok('Estrela marca o favorito', (await p.textContent('#btn-fav')) === '★');
  await p.goto(base + '#/calc/gotejamento'); await p.waitForTimeout(400);
  ok('Sem estrela duplicada onde a tela já tem a sua', !(await p.isVisible('#btn-fav')) && !!(await p.$('[data-fav="calc:gotejamento"]')));
  await p.click('[data-fav="calc:gotejamento"]');
  await p.goto(base + '#/codigo/sepse'); await p.waitForTimeout(400);
  await p.click('#btn-fav');

  // aba Favoritos
  await p.click('.tabbar a[href="#/favoritos"]'); await p.waitForTimeout(500);
  let itens = await p.$$eval('.fv-it b', b => b.map(x => x.textContent));
  ok('Aba Favoritos lista na ordem em que foram favoritados', itens.length === 3 && /gasometria/i.test(itens[0]) && /Gotejamento/.test(itens[1]) && /Sepse/.test(itens[2]), itens.join(' | '));
  await p.click('.fv-it >> nth=2 >> [data-mv="-1"]'); await p.waitForTimeout(100);
  itens = await p.$$eval('.fv-it b', b => b.map(x => x.textContent));
  ok('Reordenar favoritos', /Sepse/.test(itens[1]), itens.join(' | '));
  await p.fill('#fv-q', 'noradren'); await p.waitForTimeout(150);
  await p.click('#fv-res [data-tg] >> nth=0'); await p.waitForTimeout(150);
  ok('Buscar e favoritar pela aba', (await p.$$('.fv-it')).length === 4);
  await p.click('.fv-it >> nth=0 >> [data-rm]'); await p.waitForTimeout(100);
  ok('Remover favorito', (await p.$$('.fv-it')).length === 3);
  ok('Sugestões de urgência aparecem', (await p.$$('#fv-sug [data-tg]')).length >= 5);
  ok('Aba Favoritos sem estouro de largura', !(await estoura()));
  await shot('v12-favoritos');
  await p.goto(base + '#/'); await p.waitForTimeout(400);
  ok('Tela inicial mostra os favoritos na ordem escolhida', /Sepse/.test(await p.textContent('.sec-t:has(.sec-link) + .list .card >> nth=0')));

  // botão de emergência personalizável
  ok('Menu do botão invisível quando fechado', await p.$eval('.fab-menu a.fab-pers', a => getComputedStyle(a).opacity === '0'));
  await p.click('#fab-emerg'); await p.waitForTimeout(350);
  ok('Botão tem atalho para personalizar', !!(await p.$('.fab-menu.aberto a.fab-pers')));
  await p.click('.fab-menu a.fab-pers'); await p.waitForTimeout(500);
  ok('Abre a tela de personalização', (await p.evaluate(() => location.hash)) === '#/botao-emergencia' && (await p.$$('#fe-lista .fv-it')).length === 8);
  await p.click('#fe-sug [data-add*="#/gasometria"]'); await p.waitForTimeout(100);
  await p.click('#fe-lista .fv-it >> nth=4 >> [data-rm]'); await p.waitForTimeout(100);   // tira Código Trauma
  await p.click('#fe-lista .fv-it >> nth=7 >> [data-mv="-1"]'); await p.waitForTimeout(100);
  await p.fill('#fe-q', 'Glasgow'); await p.waitForTimeout(150);
  await p.click('#fe-res [data-add] >> nth=0'); await p.waitForTimeout(100);
  const lista = await p.$$eval('#fe-lista .fv-it b', b => b.map(x => x.textContent));
  ok('Adicionar, tirar, reordenar e buscar ações', lista.length === 9 && !lista.includes('Código Trauma') && lista[6] === 'Gasometria' && /Glasgow/.test(lista[8]), lista.join(' | '));
  ok('Pré-visualização acompanha', (await p.$$('#fe-prev span')).length === 9);
  ok('Tela de personalização sem estouro', !(await estoura()));
  await shot('v12-botao');
  const menuFab = await p.$$eval('.fab-menu a', a => a.map(x => x.textContent));
  ok('Botão flutuante atualizado na hora', menuFab.some(t => /Gasometria/.test(t)) && !menuFab.some(t => /Trauma/.test(t)) && menuFab.length === 10);
  await p.reload(); await p.waitForTimeout(800);
  ok('Personalização mantida ao recarregar', (await p.$$eval('.fab-menu a', a => a.map(x => x.textContent))).some(t => /Glasgow/.test(t)));
  await p.click('#fe-abrir'); await p.waitForTimeout(400);
  await shot('v12-fab-pers');
  await p.click('.fab-fundo', { position: { x: 20, y: 120 } }); await p.waitForTimeout(300);
  await p.uncheck('#fe-mostrar'); await p.waitForTimeout(100);
  ok('Ocultar o botão', !(await p.isVisible('#fab-emerg')));
  await p.check('#fe-mostrar'); await p.click('#fe-padrao'); await p.waitForTimeout(150);
  ok('Restaurar padrão', (await p.$$('#fe-lista .fv-it')).length === 8 && await p.isVisible('#fab-emerg'));

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
