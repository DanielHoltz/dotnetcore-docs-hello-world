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

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
