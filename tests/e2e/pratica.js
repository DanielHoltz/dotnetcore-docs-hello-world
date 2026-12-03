// Prática: central de aplicação (vias, 9 certos, sonda, agulhas, conversões), aba “Como aplicar” nas fichas e POPs novos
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

  await p.goto(base + '#/'); await p.waitForTimeout(600);
  await p.click('.cats a[href="#/diluicoes"]'); await p.waitForTimeout(400); await p.click('a[href="#/aplicacao"]'); await p.waitForTimeout(500);
  ok('Central de aplicação aberta na aba Plantão', (await p.evaluate(() => location.hash)) === '#/aplicacao' && /active/.test(await p.$eval('.tabbar a[href="#/turno"]', a => a.className)));
  ok('10 vias com locais, agulha, volume e POP', (await p.$$('.via-card')).length === 10 && (await p.$$('.via-pop')).length === 10);
  ok('Sem estouro (vias)', !(await estoura()));
  await shot('v21-vias');

  await p.click('#tab-certos'); await p.waitForTimeout(200);
  const cs = await p.$$('#certos input');
  for (const c of cs) await c.check();
  ok('Checklist dos 9 certos completo', cs.length === 9 && /Todos os 9 certos/.test(await p.textContent('#certos-st')));
  await p.click('#certos-limpar'); await p.waitForTimeout(100);
  ok('Limpar o checklist', /0 de 9/.test(await p.textContent('#certos-st')));

  await p.click('#tab-sonda'); await p.waitForTimeout(200);
  await p.fill('#tri-q', 'metformina'); await p.waitForTimeout(300);
  await p.click('#tri-sug [data-tri] >> nth=0'); await p.waitForTimeout(300);
  const tri = await p.textContent('#tri-out');
  ok('Posso triturar: metformina com apresentações LP marcadas como “Não triturar”', /Não triturar/.test(tri) && /Em geral pode/.test(tri) && (await p.$$('.tri-lista li')).length >= 3);
  ok('Sem estouro (sonda)', !(await estoura()));
  await shot('v21-sonda');

  await p.click('#tab-material'); await p.waitForTimeout(200);
  ok('Agulhas e cores dos cateteres', (await p.$$('.cat-c')).length === 7 && /40×12/.test(await p.textContent('#pane-material')));
  await p.click('#tab-conv'); await p.waitForTimeout(200);
  ok('Conversões', /20 gotas = 60 microgotas/.test(await p.textContent('#pane-conv')));

  await p.click('#tab-conserv'); await p.waitForTimeout(200);
  const nAll = (await p.$$('.cv-item')).length;
  await p.check('#cv-luz'); await p.waitForTimeout(100);
  const nLuz = await p.$$eval('.cv-item', xs => xs.filter(x => !x.hidden).length);
  ok('Lista de conservação com filtro de fotossensíveis', nAll >= 79 && nLuz === 15, nAll + '/' + nLuz);
  await p.goto(base + '#/droga/nitroprussiato'); await p.waitForTimeout(600);
  const cv = await p.textContent('.conserv').catch(() => '');
  ok('Ficha destaca proteção da luz, prazos e conferência Anvisa pendente', /Proteger da luz/.test(cv) && /Prazos citados/.test(cv) && /pendente/.test(cv) && !!(await p.$('.conserv a[href*="anvisa"]')));
  await shot('v22-conserv');

  // abas “Como aplicar” nas fichas
  await p.goto(base + '#/droga/ceftriaxona'); await p.waitForTimeout(500);
  if (await p.$('#tab-aplicar')) { await p.click('#tab-aplicar'); await p.waitForTimeout(200); }
  const ap = await p.textContent('#pane-aplicar').catch(() => '');
  ok('Ficha mostra “Como aplicar” com as vias e o POP', /Endovenosa|Intramuscular/.test(ap) && !!(await p.$('#pane-aplicar a[href^="#/pop/"]')));
  await shot('v21-ficha');
  await p.goto(base + '#/droga/omeprazol'); await p.waitForTimeout(500);
  if (await p.$('#tab-aplicar')) { await p.click('#tab-aplicar'); await p.waitForTimeout(200); }
  ok('Ficha oral traz a análise para sonda', /Por sonda/.test(await p.textContent('#pane-aplicar').catch(() => '')));

  // POPs novos
  await p.goto(base + '#/pops'); await p.waitForTimeout(400);
  ok('Lista de POPs com 32 procedimentos', (await p.$$('#popl .card')).length >= 32);
  await p.goto(base + '#/pop/med-sonda'); await p.waitForTimeout(300);
  ok('POP de medicamentos por sonda', /Lavar a sonda/.test(await p.textContent('#app')));
  await p.goto(base + '#/pop/caneta'); await p.waitForTimeout(300);
  ok('POP de insulina com caneta', /10 segundos/.test(await p.textContent('#app')) && !(await estoura()));

  await p.keyboard.press('/'); await p.waitForTimeout(300); await p.fill('#pal-q', 'triturar'); await p.waitForTimeout(300);
  ok('Busca rápida encontra “Posso triturar?”', /Posso triturar/.test(await p.textContent('#pal-res')));
  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
