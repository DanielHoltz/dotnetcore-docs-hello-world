// Passagem de plantão por local (pendências, copiar todos, PDF) e cardioversão elétrica
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), errs = [], res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', '1'); localStorage.setItem('enfcalc.aceite', 'true'); } });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { window.print = () => { window.__impresso = (window.__impresso || 0) + 1; }; });
  const salvo = () => p.evaluate(() => JSON.parse(localStorage.getItem('enfcalc.sbar') || '{}'));

  // ---- passagem de plantão ----
  await p.goto(base + '#/sbar'); await p.waitForTimeout(700);
  async function paciente(leito, local, fr) {
    await p.fill('#sb-leito', leito); await p.fill('#sb-local', local);
    await p.fill('#sb-fr', String(fr)); await p.fill('#sb-spo2', '95'); await p.fill('#sb-pas', '120'); await p.fill('#sb-fc', '80'); await p.fill('#sb-temp', '36,5');
    await p.waitForTimeout(150);
  }
  await paciente('12A — Maria', 'UTI 2', 18);
  await p.click('[data-sb-sug="Exames pendentes"]');
  await p.fill('#sb-pt', 'Resultado da hemocultura'); await p.press('#sb-pt', 'Enter'); await p.waitForTimeout(150);
  ok('Pendências adicionadas (sugestão e digitada)', (await p.$$('#sb-pl input[type=checkbox]')).length === 2 && /0\/2/.test(await p.textContent('#sb-pn')));
  await p.check('#sb-pl input[data-sb-ok="0"]'); await p.waitForTimeout(150);
  ok('Marcar pendência: contador e risco', /1\/2/.test(await p.textContent('#sb-pn')) && !!(await p.$('#sb-pl li.feito')));
  let s = await salvo();
  ok('Paciente salvo com local e pendências', s['12A — Maria'] && s['12A — Maria'].local === 'UTI 2' && s['12A — Maria'].pend.length === 2 && s['12A — Maria'].pend[0].ok === true);

  await p.click('#sb-novo'); await p.waitForTimeout(400);
  await paciente('14B — João', 'UTI 2', 26);
  await p.click('#sb-novo'); await p.waitForTimeout(400);
  await paciente('3 — Ana', 'Pronto-socorro', 16);
  await p.reload(); await p.waitForTimeout(700);
  ok('Locais agrupam os pacientes', /UTI 2 \(2\)/.test(await p.textContent('.sb-locais')) && /Pronto-socorro \(1\)/.test(await p.textContent('.sb-locais')) && /Todos \(3\)/.test(await p.textContent('.sb-locais')));
  await p.click('[data-sb-local="UTI 2"]'); await p.waitForTimeout(400);
  ok('Filtrar pelo local mostra só os pacientes dele', (await p.$$('[data-pac]:not([data-pac=""])')).length === 2);
  await p.click('#sb-copiar-todos'); await p.waitForTimeout(300);
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok('Copiar todos do local', /PASSAGEM DE PLANTÃO \(SBAR\) — UTI 2 · 2 pacientes/.test(clip) && /12A — Maria/.test(clip) && /14B — João/.test(clip) && !/Ana/.test(clip) && /\[x\] Exames pendentes; \[ \] Resultado da hemocultura/.test(clip), clip.slice(0, 120));
  await p.click('#sb-pdf'); await p.waitForTimeout(300);
  ok('PDF do local: folha com os 2 pacientes e impressão', (await p.$$('#sb-docs .sb-pre')).length === 2 && await p.evaluate(() => window.__impresso === 1));
  ok('Folha do PDF não aparece na tela', !(await p.isVisible('#sb-docs')));
  if (out) await p.screenshot({ path: path.join(out, 'v40-passagem.png'), fullPage: true });
  ok('Sem estouro de largura na passagem', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));

  // ---- cardioversão ----
  await p.goto(base + '#/cardioversao'); await p.waitForTimeout(700);
  let t = await p.textContent('#app');
  ok('Cardioversão: TSV 50–100 J sincronizada', /Cardioversão SINCRONIZADA/.test(t) && /50–100 J/.test(t));
  await p.click('[data-cv-r="fa"]'); await p.waitForTimeout(200);
  ok('FA: 120–200 J e nota da AHA 2023', /120–200 J/.test(await p.textContent('#app')) && /pelo menos 200 J/.test(await p.textContent('#app')));
  await p.click('[data-cv-r="tvpoli"]'); await p.waitForTimeout(200);
  ok('QRS largo irregular: não sincronizar', /Desfibrilação \(não sincronizada\)/.test(await p.textContent('#app')) && /NÃO sincronizar/.test(await p.textContent('#app')));
  await p.check('input[name=cv-p][value=p]', { force: true }); await p.waitForTimeout(200);
  await p.click('[data-cv-r="tsv"]'); await p.waitForTimeout(200);
  await p.fill('#cv-peso', '20'); await p.waitForTimeout(200);
  ok('Pediatria 20 kg: 10–20 J, depois 40 J', /10–20 J/.test(await p.textContent('#app')) && /\(40 J\)/.test(await p.textContent('#app')));
  await p.check('input[data-cv="sinc"]'); await p.waitForTimeout(200);
  await p.click('#cv-choque'); await p.waitForTimeout(150);
  ok('Registrar choque sugere a energia', (await p.inputValue('#ask-in')) === '20');
  await p.click('#ask-ok'); await p.waitForTimeout(200);
  const tp = await p.textContent('#tp-txt');
  ok('Registro com item marcado e choque', /Modo SINCRONIZADO ligado/.test(tp) && /Choque 1: \d\d:\d\d · 20 J/.test(tp) && /1\/16 itens/.test(await p.textContent('.cq-topo')), tp.slice(0, 160));
  if (out) await p.screenshot({ path: path.join(out, 'v40-cardioversao.png'), fullPage: true });
  ok('Sem estouro de largura na cardioversão', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
  await p.goto(base + '#/'); await p.waitForTimeout(500);
  await p.fill('#hh-search', '').catch(() => {});

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
