// Texto pronto para copiar na infusão contínua, no formato da área do perfil
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), errs = [], res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  async function pagina(perfil) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
    await ctx.addInitScript((pf) => { localStorage.setItem('enfcalc.aceite', 'true'); if (pf) localStorage.setItem('enfcalc.profissao', JSON.stringify(pf)); }, perfil);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    return p;
  }
  const txt = (p) => p.textContent('#tp-txt');

  const m = await pagina('medicina');
  await m.goto(base + '#/infusao/noradrenalina'); await m.waitForTimeout(900);
  ok('Medicina: abre como Prescrição sugerida', /^Prescrição sugerida — Noradrenalina/.test(await txt(m)) && !!(await m.$('.tp-fmt button.on[data-tp-fmt="medicina"]')));
  const mlh = (await m.textContent('.res.main')).match(/(\d+,\d) ?mL\/h/);
  ok('Texto usa a mesma vazão do resultado', !!mlh && (await txt(m)).includes(mlh[1] + ' mL/h'), mlh && mlh[1]);
  ok('Texto traz preparo com diluente da solução padrão', /4 × 4 mg\/4 mL \+ 234 mL de SG 5%/.test(await txt(m)));
  await m.fill('#i-val', '0,2'); await m.waitForTimeout(300);
  ok('Texto acompanha a mudança de dose', /0,2 mcg\/kg\/min/.test(await txt(m)));
  await m.click('[data-tp-fmt="enfermagem"]'); await m.waitForTimeout(300);
  ok('Trocar o formato na hora', /^Resumo do preparo e da administração/.test(await txt(m)) && /Dupla checagem/.test(await txt(m)));
  await m.click('[data-tp-fmt="estudante"]'); await m.waitForTimeout(300);
  ok('Formato de estudo mostra a conta', /mL\/h = dose × peso × 60 ÷ concentração/.test(await txt(m)));
  await m.click('#tp-copiar'); await m.waitForTimeout(400);
  const copiado = await m.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok('Copiar leva o texto para a área de transferência', /Resumo do cálculo — Noradrenalina/.test(copiado));
  ok('Sem estouro de largura', !(await m.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));

  const f = await pagina('farmacia');
  await f.goto(base + '#/infusao/nitroprussiato'); await f.waitForTimeout(900);
  ok('Farmácia: validação com faixa e cuidado da solução', /^Resumo para validação farmacêutica — Nitroprussiato/.test(await txt(f)) && /dentro da faixa/.test(await txt(f)) && /proteger da luz/.test(await txt(f)));

  const e = await pagina(null);
  await e.goto(base + '#/infusao/dobutamina'); await e.waitForTimeout(900);
  ok('Sem perfil: formato da enfermagem', /^Resumo do preparo e da administração — Dobutamina/.test(await txt(e)));
  await e.locator('.tp').scrollIntoViewIfNeeded();
  if (out) await e.screenshot({ path: path.join(out, 'v31-texto-pronto.png') });
  await m.click('[data-tp-fmt="medicina"]'); await m.waitForTimeout(300);
  await m.locator('.tp').scrollIntoViewIfNeeded();
  if (out) await m.screenshot({ path: path.join(out, 'v31-texto-medicina.png') });

  // calculadoras: gotejamento (preparo) e IMC (registro)
  const c = await pagina('enfermagem');
  await c.goto(base + '#/calc/gotejamento'); await c.waitForTimeout(700);
  ok('Calculadora de preparo tem texto no formato da área', /^Resumo do preparo e da administração — Gotejamento/.test(await txt(c)) && /• Volume a infundir: 500 mL/.test(await txt(c)) && !!(await c.$('.tp-fmt')));
  await c.fill('input[data-k=vol]', '1000'); await c.waitForTimeout(300);
  ok('Texto da calculadora acompanha os campos', /• Volume a infundir: 1000 mL/.test(await txt(c)));
  await c.click('[data-tp-fmt="medicina"]'); await c.waitForTimeout(300);
  ok('Trocar formato na calculadora', /^Apoio à prescrição — Gotejamento/.test(await txt(c)));
  await c.goto(base + '#/calc/imc'); await c.waitForTimeout(700);
  ok('Calculadora clínica gera Registro do cálculo, sem formatos', /^Registro do cálculo — /.test(await txt(c)) && !(await c.$('.tp-fmt')));

  // reposição de potássio
  await c.goto(base + '#/calc/reposicao-k'); await c.waitForTimeout(700);
  const ko = (await c.textContent('#calc-out')).replace(/\s+/g, ' ');
  ok('KCl 10 mEq em 100 mL em 1 h, periférico: sem alerta de limite', /3,9 mL/.test(ko) && /10 mEq\/h/.test(ko) && !/acima de 10 mEq\/100 mL/i.test(ko) && /Nunca EV direto/.test(ko), ko.slice(0, 160));
  await c.fill('input[data-k=meq]', '40'); await c.waitForTimeout(300);
  const ko2 = await c.textContent('#calc-out');
  ok('40 mEq em 100 mL em 1 h, periférico: alerta de concentração e de velocidade', /acima de 10 mEq\/100 mL/i.test(ko2) && /acima de 10 mEq\/h/i.test(ko2));
  await c.check('input[data-k=acesso][value=central]', { force: true }); await c.waitForTimeout(300);
  const ko3 = await c.textContent('#calc-out');
  ok('Central a 40 mEq/h: alerta de acima de 20 mEq/h (bula)', /Acima de 20 mEq\/h/.test(ko3) && !/acima de 10 mEq\/100 mL/i.test(ko3));
  ok('Texto da reposição inclui os alertas', /Atenção: Acima de 20 mEq\/h/.test(await txt(c)));
  await c.goto(base + '#/protocolo/hipok'); await c.waitForTimeout(600);
  ok('Protocolo de hipopotassemia leva à calculadora', !!(await c.$('a[href="#/calc/reposicao-k"]')));

  // preparo para o paciente (Atender)
  await c.evaluate(() => localStorage.setItem('enfcalc.paciente', JSON.stringify({ peso: 70, idade: 40, idadeU: 'anos', alergias: [] })));
  await c.goto(base + '#/maleta/lib/atender/ceftriaxona'); await c.waitForTimeout(900);
  if (!(await c.inputValue('#pr-dose'))) { await c.fill('#pr-dose', '1'); await c.waitForTimeout(300); }
  ok('Atender: mantém o formato escolhido antes nesta sessão (Medicina)', /^Prescrição sugerida/.test(await txt(c)));
  await c.click('[data-tp-fmt="enfermagem"]'); await c.waitForTimeout(300);
  ok('Atender: resumo do preparo com passos numerados', /^Resumo do preparo e da administração — Ceftriaxona/.test(await txt(c)) && /Preparo:\n1\. /.test(await txt(c)));
  await c.click('[data-tp-fmt="medicina"]'); await c.waitForTimeout(300);
  ok('Atender: prescrição sugerida em uma linha', /^Prescrição sugerida — Ceftriaxona\n\n1\. Ceftriaxona .+ EV/.test(await txt(c)), (await txt(c)).split('\n').slice(0, 4).join(' | '));
  if (out) { await c.locator('.tp').scrollIntoViewIfNeeded(); await c.screenshot({ path: path.join(out, 'v32-atender-texto.png') }); }

  // checklist do choque
  const q = await pagina('medicina');
  await q.goto(base + '#/choque'); await q.waitForTimeout(800);
  ok('Choque: 4 etapas e 6 tipos', (await q.$$('.cq-l')).length === 4 && (await q.$$('[data-cq-tipo]')).length === 6);
  await q.fill('#cq-fc', '120'); await q.fill('#cq-pas', '80'); await q.fill('#cq-peso', '70'); await q.waitForTimeout(300);
  const cr = await q.textContent('#cq-res');
  ok('Choque: índice de choque 1,5 e 30 mL/kg = 2.100 mL', /1,5/.test(cr) && /2\.100/.test(cr), cr.replace(/\s+/g, ' ').slice(0, 140));
  await q.check('[data-cq="hipotensao"]'); await q.waitForTimeout(300);
  await q.click('[data-cq-tipo="septico"]'); await q.waitForTimeout(300);
  ok('Choque: tipo séptico mostra conduta e links', /Pacote da 1ª hora/.test(await q.textContent('.cq-tipo')) && !!(await q.$('.cq-tipo a[href="#/protocolo/sepse"]')));
  ok('Choque: registro com horário e tipo', /Registro do atendimento ao choque/.test(await txt(q)) && /Tipo provável: Distributivo — séptico/.test(await txt(q)) && /\d\d:\d\d — Hipotensão/.test(await txt(q)));
  ok('Choque: horário no item marcado', /\d\d:\d\d/.test(await q.textContent('.cq-h')));
  ok('Choque sem estouro de largura', !(await q.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
  if (out) await q.screenshot({ path: path.join(out, 'v32-choque.png') });
  await q.reload(); await q.waitForTimeout(700);
  ok('Choque: registro continua após recarregar', !!(await q.$('[data-cq="hipotensao"]:checked')) && /Início às/.test(await q.textContent('.cq-topo')));

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
