// Um usuário só: sem escolha de área; páginas por profissão abertas a todos
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), errs = [], res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const shotDe = (p) => async (n) => { if (out) await p.screenshot({ path: path.join(out, n + '.png') }); };
  const estoura = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);

  // 1) primeiro acesso: só o aviso, sem perguntar a área
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errs.push(e.message));
  const shot = shotDe(p);
  await p.goto(base); await p.waitForTimeout(900);
  ok('Aviso inicial aparece', await p.isVisible('#disclaimer-modal'));
  await p.click('#btn-aceite'); await p.waitForTimeout(300);
  ok('Aceitar fecha o aviso sem perguntar a área', await p.isHidden('#disclaimer-modal') && !(await p.$('[data-pf]')));
  const home = await p.textContent('#app');
  ok('Início único: atalhos gerais e seção Por profissão com as 5 áreas', /PCR/.test(await p.textContent('.qa')) && /Prescrição/.test(await p.textContent('.qa')) && /Por profissão/.test(home) && (await p.$$('.pf-areas .pf-area')).length === 5);
  ok('Sem convite para escolher área', !(await p.$('.pf-convite')) && !/Para você/.test(home));
  ok('Sem estouro de largura no início', !(await estoura(p)));
  await p.locator('.pf-areas').scrollIntoViewIfNeeded(); await shot('v38-inicio-areas');

  // 2) páginas por profissão: abertas, sem "usar perfil"
  await p.click('.pf-area[href="#/perfil/enfermagem"]'); await p.waitForTimeout(600);
  ok('Página da Enfermagem', /técnicos e auxiliares/.test(await p.textContent('.pf-hero')) && /Preparo e administração/.test(await p.textContent('#app')) && (await p.$$('.checks li')).length >= 5);
  ok('Legislação, fontes e revisão', /Lei nº 7\.498\/1986/.test(await p.textContent('#app')) && /pendente|Revisado/.test(await p.textContent('.rev-linha')));
  ok('Sem botão de usar perfil', !(await p.$('#pf-usar')) && !/SEU PERFIL/.test(await p.textContent('.pf-hero')));
  await p.click('.pf-troca a[href="#/perfil/medicina"]'); await p.waitForTimeout(500);
  ok('Navegar entre profissões', /Medicina/.test(await p.textContent('.pf-hero')) && /Escores de decisão clínica/.test(await p.textContent('#app')));
  ok('Nada de perfil salvo', await p.evaluate(() => localStorage.getItem('enfcalc.profissao')) === null);
  ok('Sem estouro de largura na página da área', !(await estoura(p)));

  await p.goto(base + '#/perfil'); await p.waitForTimeout(500);
  ok('#/perfil lista todas as profissões', (await p.$$('.pf-areas .pf-area')).length === 5 && /aberto para qualquer profissional/.test(await p.textContent('#app')));
  await p.goto(base + '#/perfil/escolher'); await p.waitForTimeout(400);
  ok('Endereço antigo de escolha também lista as profissões', (await p.$$('.pf-areas .pf-area')).length === 5);
  await p.goto(base + '#/ferramentas'); await p.waitForTimeout(300);
  ok('Ferramentas leva a Por profissão', !!(await p.$('a[href="#/perfil"]')));

  // 3) quem tinha escolhido um perfil: a escolha some, mas vira o formato de texto preferido
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('ini')) { sessionStorage.setItem('ini', '1'); localStorage.setItem('enfcalc.aceite', 'true'); localStorage.setItem('enfcalc.profissao', '"medico"'); } });
  const q = await ctx.newPage(); q.on('pageerror', e => errs.push(e.message));
  await q.goto(base); await q.waitForTimeout(900);
  ok('Perfil antigo é removido e o início é o mesmo para todos', (await q.evaluate(() => localStorage.getItem('enfcalc.profissao'))) === null && (await q.$$('.pf-areas .pf-area')).length === 5);
  ok('Perfil antigo vira o formato de texto (Medicina)', (await q.evaluate(() => localStorage.getItem('enfcalc.formato'))) === '"medicina"');
  ok('Sem estouro de largura no computador', !(await estoura(q)));
  await shotDe(q)('v38-inicio-pc');
  await q.goto(base + '#/perfil/estudante'); await q.waitForTimeout(800);
  ok('Página do estudante com trilhas e quiz', /Trilhas de estudo/.test(await q.textContent('#app')) && (await q.$$('.sim-tab a')).length >= 8);

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
