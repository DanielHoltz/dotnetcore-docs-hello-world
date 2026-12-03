// Base técnico-científica: temas, fórmulas interativas, glossário e ligação com os protocolos
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('enfcalc.aceite', 'true'));
  const res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const shot = async (n, full) => { if (out) await p.screenshot({ path: path.join(out, n + '.png'), fullPage: !!full }); };
  const estoura = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);

  await p.goto(base + '#/'); await p.waitForTimeout(500);
  await p.click('.cats a[href="#/ciencia"]'); await p.waitForTimeout(500);
  ok('Abre a Base científica pela tela inicial, dentro da aba Protocolos', (await p.evaluate(() => location.hash)) === '#/ciencia' && /active/.test(await p.$eval('.tabbar a[href="#/protocolos"]', a => a.className)));
  ok('Lista os 36 temas', (await p.$$('.ci-card')).length >= 36);
  await shot('v16-ciencia');
  await p.fill('#ci-q', 'potassio'); await p.waitForTimeout(150);
  ok('Busca de tema', (await p.$$('.ci-card')).length >= 1 && /Potássio/.test(await p.textContent('#ci-lista')));
  await p.fill('#ci-q', '');
  await p.click('.chipnav-b[data-f="resp"]'); await p.waitForTimeout(150);
  ok('Filtro por área', (await p.$$('.ci-card')).length === 4);
  await p.click('.chipnav-b[data-f=""]');

  await p.goto(base + '#/ciencia/tema/oxigenacao'); await p.waitForTimeout(400);
  const t = await p.textContent('#app');
  ok('Tema com conceito, fundamentos, avaliação, porquês, valores e referências', ['Conceito', 'Fundamentos', 'Avaliação de enfermagem', 'Por quê?', 'Valores e parâmetros', 'Referências'].every(s => t.includes(s)));
  ok('Tabela de valores', (await p.$$('.ci-tab tr')).length >= 5);
  ok('Tema sem estouro de largura', !(await estoura()));
  await shot('v16-tema');

  // fórmulas interativas
  await p.goto(base + '#/ciencia/formula/ag'); await p.waitForTimeout(500);
  ok('Abre a fórmula pedida já expandida', await p.$eval('#fo-ag', d => d.open));
  const campos = { na: '140', cl: '104', hco3: '24', alb: '2' };
  for (const [k, v] of Object.entries(campos)) await p.fill('#fo-ag [data-v="' + k + '"]', v);
  await p.waitForTimeout(100);
  ok('Ânion gap corrigido pela albumina = 17', /^17 /.test((await p.textContent('#fr-ag')).trim()));
  await shot('v16-formula');
  await p.fill('#fo-q', 'clearance'); await p.waitForTimeout(100);
  ok('Busca de fórmula', (await p.$$('details.fo:not([hidden])')).length === 1);
  await p.reload(); await p.waitForTimeout(500);
  ok('Valores da fórmula lembrados ao voltar', /^17 /.test((await p.textContent('#fr-ag')).trim()));

  // glossário
  await p.goto(base + '#/ciencia/glossario'); await p.waitForTimeout(300);
  ok('Glossário com 60+ termos', (await p.$$('.glo-i')).length >= 60);
  await p.fill('#gl-q', 'dope'); await p.waitForTimeout(100);
  ok('Busca no glossário', (await p.$$('.glo-i')).length === 1);

  // ponte protocolo → ciência
  await p.goto(base + '#/protocolo/hiperk'); await p.waitForTimeout(400);
  ok('Protocolo leva aos fundamentos científicos', (await p.getAttribute('.ci-ponte', 'href')) === '#/ciencia/tema/potassio');
  // menu lateral e busca rápida
  await p.click('#btn-menu'); await p.waitForTimeout(400);
  ok('Menu lateral com a seção de conhecimento', (await p.$$('.gav-sec[data-sec="ciencia"] .gav-i')).length >= 39);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.keyboard.press('/'); await p.waitForTimeout(300); await p.fill('#pal-q', 'frank-starling'); await p.waitForTimeout(400);
  ok('Busca rápida encontra o conteúdo científico', /Base científica/.test(await p.textContent('#pal-res')));

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
