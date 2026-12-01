// Recursos de estudo: trilhas com progresso automático, caderno de anotações, flashcards (revisão espaçada), sequência de estudo e tamanho do texto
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

  // trilhas
  await p.goto(base + '#/ciencia/trilhas'); await p.waitForTimeout(500);
  ok('Lista de trilhas', (await p.$$('.tr-card')).length >= 7);
  await p.click('.tr-card[href="#/ciencia/trilha/critico"]'); await p.waitForTimeout(400);
  ok('Trilha começa no 1º passo', /Choque/.test(await p.textContent('.tr-cont')) && (await p.$$('.tr-p')).length === 10);
  await p.click('.tr-cont'); await p.waitForTimeout(400);
  ok('Continuar abre o tema', (await p.evaluate(() => location.hash)) === '#/ciencia/tema/choque');

  // caderno: anotação no tema
  await p.fill('#nota-tema', 'Lactato > 2 = hipoperfusão; reavaliar após volume.'); await p.waitForTimeout(700);
  ok('Anotação do tema salva', /Salvo/.test(await p.textContent('#nota-st')));
  await p.goto(base + '#/ciencia/trilha/critico'); await p.waitForTimeout(400);
  ok('Tema lido conta na trilha', (await p.$$('.tr-p.feito')).length === 1 && /Hemodinâmica/.test(await p.textContent('.tr-cont')));
  await shot('v19-trilha');
  await p.goto(base + '#/ciencia/caderno'); await p.waitForTimeout(400);
  ok('Caderno lista a anotação do tema', /Lactato/.test(await p.textContent('#app')));
  await p.fill('#cad-livre', 'Revisar a fórmula de Parkland.'); await p.waitForTimeout(700);
  await p.reload(); await p.waitForTimeout(500);
  ok('Anotação livre persiste', (await p.inputValue('#cad-livre')) === 'Revisar a fórmula de Parkland.');

  // flashcards
  await p.goto(base + '#/sim/flash'); await p.waitForTimeout(500);
  ok('Flashcards dentro da área de Simulação, com 4 baralhos', (await p.$$('.fl-deck')).length === 4 && await p.$eval('body', b => b.classList.contains('modo-sim')) && /active/.test(await p.$eval('.sim-tabbar a[href="#/sim/quiz"]', a => a.className)));
  await p.click('.fl-deck[href="#/sim/flash/siglas"]'); await p.waitForTimeout(400);
  ok('Cartão mostra a pergunta e esconde a resposta', await p.isVisible('.fl-frente') && !(await p.isVisible('.fl-verso')));
  await p.click('#fl-card'); await p.waitForTimeout(400);
  ok('Virar mostra a resposta e os botões', await p.isVisible('.fl-verso') && await p.isVisible('#fl-ok'));
  await shot('v19-flash');
  await p.click('#fl-ok'); await p.waitForTimeout(200);
  await p.keyboard.press(' '); await p.waitForTimeout(200); await p.keyboard.press('1'); await p.waitForTimeout(200);
  ok('Responder por toque e por teclado', /Cartão 3 de/.test(await p.textContent('.sim-passo')));
  const est = await p.evaluate(() => JSON.parse(localStorage.getItem('enfcalc.flash')));
  const vals = Object.values(est);
  ok('Revisão espaçada salva (1 acerto → caixa 2; 1 erro → caixa 1)', vals.length === 2 && vals.some(v => v.cx === 2) && vals.some(v => v.cx === 1));
  await p.goto(base + '#/sim/flash'); await p.waitForTimeout(300);
  ok('Resumo do baralho mostra revisões pendentes', /1 para revisar/.test(await p.textContent('.fl-deck[href="#/sim/flash/siglas"]')));

  // sequência de estudo e tamanho do texto
  await p.goto(base + '#/'); await p.waitForTimeout(600);
  ok('Sequência de estudo no início', /1 dia seguido/.test(await p.textContent('.dia-cab')));
  await p.click('#btn-menu'); await p.waitForTimeout(400);
  await p.click('[data-fs="+"]'); await p.click('[data-fs="+"]'); await p.waitForTimeout(100);
  ok('Aumentar o texto', (await p.evaluate(() => document.documentElement.style.fontSize)) === '120%' && /120%/.test(await p.textContent('#fs-v')));
  await p.keyboard.press('Escape'); await p.reload(); await p.waitForTimeout(600);
  ok('Tamanho do texto mantido e sem estouro', (await p.evaluate(() => document.documentElement.style.fontSize)) === '120%' && !(await estoura()));
  await shot('v19-texto-grande');
  await p.click('#btn-menu'); await p.waitForTimeout(400); await p.click('[data-fs="0"]'); await p.waitForTimeout(100);
  ok('Voltar ao tamanho padrão', (await p.evaluate(() => document.documentElement.style.fontSize)) === '');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);

  // busca
  await p.keyboard.press('/'); await p.waitForTimeout(300); await p.fill('#pal-q', 'flashcards'); await p.waitForTimeout(300);
  ok('Busca encontra os flashcards', /Flashcards/.test(await p.textContent('#pal-res')));
  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
