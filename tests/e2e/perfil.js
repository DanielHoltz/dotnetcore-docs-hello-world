// Perfis profissionais: escolha no primeiro acesso, convite na tela inicial, página "Para você" e troca de perfil
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), errs = [], res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const shotDe = (p) => async (n) => { if (out) await p.screenshot({ path: path.join(out, n + '.png') }); };
  const estoura = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  const perfilSalvo = (p) => p.evaluate(() => localStorage.getItem('enfcalc.profissao'));

  // 1) primeiro acesso: aviso → escolha da área
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errs.push(e.message));
  const shot = shotDe(p);
  await p.goto(base); await p.waitForTimeout(900);
  ok('Aviso inicial aparece', await p.isVisible('#disclaimer-modal'));
  await p.click('#btn-aceite'); await p.waitForTimeout(300);
  ok('Segunda etapa pergunta a área', /Qual é a sua área/.test(await p.textContent('#disclaimer-modal')) && (await p.$$('#disclaimer-modal [data-pf]')).length === 4);
  await shot('v30-perfil-escolha');
  await p.click('#disclaimer-modal [data-pf="enfermagem"]'); await p.waitForTimeout(600);
  ok('Modal fecha e salva o perfil', await p.isHidden('#disclaimer-modal') && (await perfilSalvo(p)) === '"enfermagem"');
  ok('Início personalizado para a Enfermagem', /Processo de Enfermagem/.test(await p.textContent('.hh-sub')) && /Gotejamento/.test(await p.textContent('.qa')) && /Para você · Enfermagem/.test(await p.textContent('#app')));
  ok('Seis destaques do perfil', (await p.$$('.pf-dest .pf-d')).length === 6);
  ok('Sem estouro de largura no início', !(await estoura(p)));
  await shot('v30-perfil-inicio');

  await p.click('.sec-a[href="#/perfil"]'); await p.waitForTimeout(600);
  ok('Página Para você da Enfermagem', /técnicos e auxiliares/.test(await p.textContent('.pf-hero')) && /Preparo e administração/.test(await p.textContent('#app')) && (await p.$$('.checks li')).length >= 5);
  ok('Legislação, fontes e revisão', /Lei nº 7\.498\/1986/.test(await p.textContent('#app')) && /pendente|Revisado/.test(await p.textContent('.rev-linha')));
  ok('Sem estouro de largura na página do perfil', !(await estoura(p)));
  await shot('v30-perfil-pagina');

  await p.click('.pf-troca a[href="#/perfil/medicina"]'); await p.waitForTimeout(500);
  ok('Ver outro perfil sem trocar', /Medicina/.test(await p.textContent('.pf-hero')) && !!(await p.$('#pf-usar')) && /Escores de decisão clínica/.test(await p.textContent('#app')) && (await perfilSalvo(p)) === '"enfermagem"');
  await p.click('#pf-usar'); await p.waitForTimeout(500);
  ok('Usar o perfil de Medicina', (await perfilSalvo(p)) === '"medicina"' && !(await p.$('#pf-usar')));
  await p.goto(base + '#/'); await p.waitForTimeout(500);
  ok('Início da Medicina com Emergência primeiro nos módulos', /Emergência/.test(await p.textContent('.hscroll .mod-c')) && /Vasoativos/.test(await p.textContent('.qa')));

  await p.goto(base + '#/perfil/escolher'); await p.waitForTimeout(400);
  ok('Tela de troca marca o perfil atual', !!(await p.$('.pf-chip.on[data-pf="medicina"]')));
  await p.click('#pf-limpar'); await p.waitForTimeout(500);
  ok('Usar sem perfil volta ao início padrão', (await perfilSalvo(p)) === null && /PCR/.test(await p.textContent('.qa')) && !(await p.$('.pf-convite')));

  await p.goto(base + '#/ferramentas'); await p.waitForTimeout(300);
  ok('Ferramentas tem Minha área de atuação', !!(await p.$('a[href="#/perfil/escolher"]')));

  // perfil antigo (por cargo) é migrado para a área
  await p.evaluate(() => localStorage.setItem('enfcalc.profissao', '"tecnico"'));
  await p.goto(base + '#/perfil'); await p.waitForTimeout(500);
  ok('Perfil antigo “técnico” vira a área Enfermagem', (await perfilSalvo(p)) === '"enfermagem"' && /Enfermagem/.test(await p.textContent('.pf-hero')));

  // 2) quem já usava o app: convite não bloqueante na tela inicial
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('ini')) { sessionStorage.setItem('ini', '1'); localStorage.setItem('enfcalc.aceite', 'true'); } });
  const q = await ctx.newPage(); q.on('pageerror', e => errs.push(e.message));
  await q.goto(base); await q.waitForTimeout(900);
  ok('Usuário antigo vê o convite no início', !!(await q.$('.pf-convite')) && (await q.$$('[data-pf-home]')).length === 4);
  await q.click('[data-pf-home="farmacia"]'); await q.waitForTimeout(500);
  ok('Escolher pelo convite personaliza o início', !(await q.$('.pf-convite')) && /Farmácia/.test(await q.textContent('#app')) && /Estabilidade/.test(await q.textContent('.qa')));
  ok('Sem estouro de largura no computador', !(await estoura(q)));
  await shotDe(q)('v30-perfil-pc');

  const r = await ctx.newPage(); r.on('pageerror', e => errs.push(e.message));
  await r.goto(base + '#/perfil/estudante'); await r.waitForTimeout(800);
  ok('Página do estudante com trilhas e quiz', /Trilhas de estudo/.test(await r.textContent('#app')) && (await r.$$('.sim-tab a')).length >= 8);

  const ctx2 = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx2.addInitScript(() => localStorage.setItem('enfcalc.aceite', 'true'));
  const s = await ctx2.newPage(); s.on('pageerror', e => errs.push(e.message));
  await s.goto(base); await s.waitForTimeout(900);
  await s.click('#pf-depois'); await s.waitForTimeout(400);
  ok('“Agora não” esconde o convite', !(await s.$('.pf-convite')) && (await s.evaluate(() => localStorage.getItem('enfcalc.profissaoVista'))) === 'true');

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
