// Modo prova, calendário de estudo, novos baralhos, resumo da trilha e backup do estudo
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('enfcalc.aceite', 'true'));
  const res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const shot = async (n) => { if (out) await p.screenshot({ path: path.join(out, n + '.png') }); };
  const estoura = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);

  // modo prova
  await p.goto(base + '#/sim/prova'); await p.waitForTimeout(500);
  ok('Configuração da prova', (await p.$$('.pv-nb')).length === 4 && (await p.$$('.pv-areas input')).length === 10 && !(await estoura()));
  await p.click('.pv-nb[data-n="10"]'); await p.click('#pv-ir'); await p.waitForTimeout(300);
  ok('Prova com cronômetro e mapa de questões', /Questão 1 de 10/.test(await p.textContent('.sim-passo')) && /\d+:\d\d/.test(await p.textContent('#pv-rel')) && (await p.$$('.pv-mapa button')).length === 10);
  await shot('v20-prova');
  // responde 9 corretamente (pelo banco) e deixa a última em branco
  for (let i = 0; i < 9; i++) {
    const certa = await p.evaluate(() => { const per = document.querySelector('.sim-perg').textContent; for (const a of window.Simulacao.AREAS) { const q = window.Simulacao.QUIZ[a[0]].q.find(x => x[0] === per); if (q) return q[2]; } return -1; });
    await p.click('.sim-op[data-k="' + certa + '"]'); await p.waitForTimeout(80);
  }
  ok('Não mostra a resposta antes de entregar', !(await p.$('.sim-op.certo, .sim-op.errado')));
  await p.click('#pv-ent'); await p.waitForTimeout(200);
  ok('Avisa questões em branco ao entregar', await p.isVisible('text=sem resposta'));
  await p.click('[role=dialog]:visible button:has-text("Entregar")'); await p.waitForTimeout(400);
  ok('Resultado 90% com desempenho por área e revisão do erro', /90%/.test(await p.textContent('.sim-fim-n')) && (await p.$$('.pv-rev')).length === 1 && /Sem resposta/.test(await p.textContent('.pv-rev')));
  await shot('v20-resultado');
  await p.goto(base + '#/'); await p.goto(base + '#/sim/prova'); await p.waitForTimeout(300);
  ok('Histórico de provas', (await p.$$('.pv-h')).length === 1);

  // progresso com calendário
  await p.goto(base + '#/sim/progresso'); await p.waitForTimeout(400);
  ok('Calendário de estudo com hoje marcado', (await p.$$('.cal-sem')).length === 12 && (await p.$$('.cal-sem i.on')).length === 1);
  ok('Progresso mostra provas e trilhas', /90%/.test(await p.textContent('#app')) && (await p.$$('.sim-tab a[href^="#/ciencia/trilha/"]')).length === 7);
  await shot('v20-progresso');

  // baralhos de consulta
  await p.goto(base + '#/sim/flash'); await p.waitForTimeout(400);
  ok('7 baralhos, incluindo medicamentos, escalas e protocolos', (await p.$$('.fl-deck')).length === 7);
  await p.click('.fl-deck[href="#/sim/flash/drogas"]'); await p.waitForTimeout(300); await p.click('#fl-card'); await p.waitForTimeout(400);
  ok('Cartão de medicamento mostra classe e diluição', /Diluição/.test(await p.textContent('.fl-verso')));

  // resumo da trilha
  await p.goto(base + '#/ciencia/tema/choque'); await p.waitForTimeout(300);
  await p.fill('#nota-tema', 'Resumo pessoal do choque.'); await p.waitForTimeout(600);
  await p.goto(base + '#/ciencia/trilha/critico'); await p.waitForTimeout(300);
  await p.click('#tr-resumo'); await p.waitForTimeout(300);
  ok('Resumo da trilha com etapas e anotações', (await p.$$('.tr-resumo tr')).length === 10 && /Resumo pessoal do choque/.test(await p.textContent('.tr-resumo')) && await p.isVisible('#tr-print'));

  // backup do estudo: exporta, apaga e restaura
  await p.goto(base + '#/sobre'); await p.waitForTimeout(400);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }).catch(() => null), p.click('#bk-exp')]);
  let bk = null;
  if (dl) { const fs = require('fs'); bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8')); }
  ok('Backup inclui o estudo', !!(bk && bk.estudo && bk.estudo.notas && bk.estudo.notas.choque && bk.estudo.provas && bk.estudo.provas.length === 1 && bk.estudo.estudoDias));
  if (bk) {
    await p.evaluate(() => { ['notas', 'provas', 'flash', 'estudoDias', 'temasLidos'].forEach(k => localStorage.removeItem('enfcalc.' + k)); });
    await p.reload(); await p.waitForTimeout(400);
    await p.setInputFiles('#bk-imp', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(bk)) });
    await p.waitForTimeout(600);
    const volta = await p.evaluate(() => ({ n: JSON.parse(localStorage.getItem('enfcalc.notas') || '{}'), pv: JSON.parse(localStorage.getItem('enfcalc.provas') || '[]') }));
    ok('Restaurar devolve anotações e provas', volta.n.choque && /Resumo pessoal/.test(volta.n.choque.t) && volta.pv.length === 1);
  }
  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
