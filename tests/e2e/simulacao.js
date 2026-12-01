// Simulação e treino: área separada com menu inferior próprio, submenus, casos clínicos e quizzes por área
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('enfcalc.aceite', 'true'));
  const res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const shot = async (n, full) => { if (out) await p.screenshot({ path: path.join(out, n + '.png'), fullPage: !!full }); };
  const sim = () => p.$eval('body', b => b.classList.contains('modo-sim'));
  const vis = (s) => p.isVisible(s);
  const estoura = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);

  // ferramentas do plantão: nada de simulação anexado
  await p.goto(base + '#/uti'); await p.waitForTimeout(700);
  ok('UTI sem simulação anexada', !(await p.$('#app .sim-banner, #app .sim-divisor, #app a[href="#/ventilador"], #app a[href="#/monitor"], #app a[href^="#/treino"]')));
  ok('Fora da simulação: menu principal visível, menu da simulação oculto', await vis('.tabbar:not(.sim-tabbar)') && !(await vis('.sim-tabbar')));
  await p.goto(base + '#/emergencia'); await p.waitForTimeout(300);
  ok('Central de emergência sem simuladores', !(await p.$('#app a[href="#/ventilador"], #app a[href="#/monitor"]')));

  // entrada pelo menu lateral (fora das seções)
  await p.click('#btn-menu'); await p.waitForTimeout(400);
  ok('Menu lateral: Simulação é uma entrada própria, fora das seções', await vis('#gaveta .gav-sim') && !(await p.$('#gaveta .gav-sec a[href="#/ventilador"], #gaveta .gav-sec a[href="#/monitor"]')));
  await p.click('#gaveta .gav-sim'); await p.waitForTimeout(600);

  // hub da simulação com menu inferior próprio
  ok('Entrou no modo simulação', (await p.evaluate(() => location.hash)) === '#/simuladores' && await sim());
  const st = await p.$$eval('.sim-tabbar a', a => a.map(x => x.textContent.trim()));
  ok('Menu inferior próprio da simulação (Início, Simular, Casos, Quiz, Progresso, Sair)', st.length === 6 && await vis('.sim-tabbar') && !(await vis('.tabbar:not(.sim-tabbar)')), st.join(' | '));
  ok('Botão de emergência oculto na simulação', !(await vis('#fab-emerg')));
  ok('Submenus e áreas no início', (await p.$$('.sim-sub a')).length === 8 && (await p.$$('.sim-areas a')).length >= 10);
  ok('Rótulos do menu da simulação cabem em 360 px', await (async () => { await p.setViewportSize({ width: 360, height: 800 }); const r = await p.evaluate(() => [...document.querySelectorAll('.sim-tabbar a')].some(a => a.scrollWidth > a.clientWidth + 1)); await p.setViewportSize({ width: 390, height: 844 }); return !r; })());
  await shot('v14-sim-inicio');

  // submenus
  await p.click('.sim-tabbar a[href="#/sim/simuladores"]'); await p.waitForTimeout(400);
  ok('Submenu Simuladores', (await p.$$('.sim-card')).length >= 7 && /active/.test(await p.$eval('.sim-tabbar a[href="#/sim/simuladores"]', a => a.className)));
  await p.click('.sim-card[href="#/ventilador"]'); await p.waitForTimeout(800);
  ok('Ventilador dentro do modo simulação, com a aba Simular ativa', await sim() && /active/.test(await p.$eval('.sim-tabbar a[href="#/sim/simuladores"]', a => a.className)));
  await p.click('.sim-tabbar a[href="#/sim/casos"]'); await p.waitForTimeout(400);
  ok('Submenu Casos com 24+ casos', (await p.$$('.sim-item')).length >= 24);
  await p.click('.chipnav-b[data-f="obstetricia"]'); await p.waitForTimeout(200);
  ok('Filtro por área', (await p.$$('.sim-item')).length === 2);
  await p.click('.chipnav-b[data-f=""]');

  // caso clínico interativo: errar uma vez e depois acertar todas
  await p.goto(base + '#/sim/caso/sepse'); await p.waitForTimeout(400);
  ok('Caso mostra monitor de sinais e decisões', (await p.$$('.sim-mon .sim-v')).length >= 4 && (await p.$$('.sim-op')).length === 3);
  await shot('v14-caso');
  let etapas = 0;
  while (await p.$('.sim-op') && etapas < 8) {
    const ops = await p.$$eval('.sim-op', bs => bs.map(b => b.textContent));
    const certa = await p.evaluate(() => { const c = window.Simulacao.CASOS.find(c => c.id === 'sepse'); const e = c.etapas[document.querySelector('.sim-passo span').textContent.match(/Etapa (\d+)/)[1] - 1]; return e.opcoes.find(o => o[1])[0]; });
    const k = ops.findIndex(t => t.includes(certa)), errada = ops.findIndex((t, i) => i !== k);
    if (etapas === 0) { await p.click('.sim-op >> nth=' + errada); await p.waitForTimeout(100); ok('Erro mostra comentário e permite tentar de novo', /Repense/.test(await p.textContent('#sc-fb')) && !(await p.$eval('.sim-op >> nth=' + k, b => b.disabled))); }
    await p.click('.sim-op >> nth=' + k); await p.waitForTimeout(100);
    await p.click('#sc-prox'); await p.waitForTimeout(150); etapas++;
  }
  ok('Desfecho com nota (2 de 3 na 1ª tentativa), pontos-chave e fonte', /67%/.test(await p.textContent('.sim-fim-n')) && /Pontos-chave/.test(await p.textContent('#app')) && /Fonte/.test(await p.textContent('#app')));
  await shot('v14-desfecho');

  // quiz por área
  await p.click('.sim-tabbar a[href="#/sim/quiz"]'); await p.waitForTimeout(300);
  ok('Submenu Quiz com 10 áreas + treino rápido', (await p.$$('.sim-item')).length >= 10 && (await p.$$('.sim-card.mini')).length === 3);
  await p.click('.sim-item[href="#/sim/quiz/farmaco"]'); await p.waitForTimeout(300);
  const nq = await p.evaluate(() => window.Simulacao.QUIZ.farmaco.q.length);
  for (let i = 0; i < nq; i++) {
    const resp = await p.evaluate(() => { const per = document.querySelector('.sim-perg').textContent; const q = window.Simulacao.QUIZ.farmaco.q.find(q => q[0] === per); return q[1][q[2]]; });
    const ops = await p.$$eval('.sim-op', bs => bs.map(b => b.textContent.slice(1)));
    await p.click('.sim-op >> nth=' + ops.findIndex(t => t === resp)); await p.waitForTimeout(80);
    if (i === 0) { ok('Quiz mostra explicação após responder', /Correto/.test(await p.textContent('#sq-fb'))); await shot('v14-quiz'); }
    await p.click('#sq-prox'); await p.waitForTimeout(80);
  }
  ok('Quiz termina com 100% e salva a nota', /100%/.test(await p.textContent('.sim-fim-n')));

  // área e progresso
  await p.goto(base + '#/sim/area/uti'); await p.waitForTimeout(300);
  ok('Submenu da área reúne quiz, casos e simuladores', (await p.$$('.sim-item')).length >= 5);
  await p.click('.sim-tabbar a[href="#/sim/progresso"]'); await p.waitForTimeout(300);
  const prog = await p.textContent('#app');
  ok('Progresso registra caso e quiz', /1\/2\d/.test(prog) && /Quiz 100%/.test(prog));
  await shot('v14-progresso');
  ok('Sem estouro de largura', !(await estoura()));

  // sair volta para onde estava
  await p.click('.sim-tabbar a.sim-sair'); await p.waitForTimeout(500);
  ok('Sair volta à última tela fora da simulação', (await p.evaluate(() => location.hash)) === '#/emergencia' && !(await sim()) && await vis('.tabbar:not(.sim-tabbar)'));

  // busca encontra casos e quizzes
  await p.keyboard.press('/'); await p.waitForTimeout(300); await p.fill('#pal-q', 'eclampsia'); await p.waitForTimeout(300);
  ok('Busca encontra o caso simulado', /Caso simulado/.test(await p.textContent('#pal-res')));

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
