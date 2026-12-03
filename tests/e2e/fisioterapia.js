// Fisioterapia: perfil, escalas (MRC, IMS) e calculadoras de reabilitação e ventilação
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), errs = [], res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', '1');
    localStorage.setItem('enfcalc.aceite', 'true'); localStorage.setItem('enfcalc.profissao', JSON.stringify('fisioterapeuta'));
  });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const saida = async () => (await p.textContent('#calc-out')).replace(/\s+/g, ' ');
  async function calc(id, campos) {
    await p.goto(base + '#/calc/' + id); await p.waitForTimeout(600);
    for (const [k, v] of Object.entries(campos)) {
      if (k === 'sexo') await p.check(`input[data-k=sexo][value=${v}]`, { force: true });
      else await p.fill(`input[data-k=${k}]`, String(v));
    }
    await p.waitForTimeout(250);
    return saida();
  }

  // início com o perfil (o antigo "fisioterapeuta" vira a área Fisioterapia)
  await p.goto(base + '#/'); await p.waitForTimeout(800);
  const ini = await p.textContent('#app');
  ok('Início no perfil Fisioterapia com atalhos', /Fisioterapia/.test(ini) && !!(await p.$('a[href="#/calc/tobin"]')) && !!(await p.$('a[href="#/escala/mrc"]')));
  if (out) await p.screenshot({ path: path.join(out, 'v37-fisio-inicio.png') });
  await p.goto(base + '#/perfil/fisioterapia'); await p.waitForTimeout(700);
  const pg = await p.textContent('#app');
  ok('Página da Fisioterapia com grupos e base legal', /Ventilação mecânica e desmame/.test(pg) && /Força e mobilidade na UTI/.test(pg) && /Decreto-Lei nº 938\/1969/.test(pg) && /COFFITO/.test(pg));
  ok('Revisão profissional pendente na página', /Revisão profissional: pendente/.test(pg));
  if (out) await p.screenshot({ path: path.join(out, 'v37-fisio-perfil.png'), fullPage: true });

  // calculadoras
  let o = await calc('tobin', { fr: 30, vt: 300 });
  ok('Tobin 30 ÷ 0,3 L = 100, favorável', /100 irpm\/L/.test(o) && /favorável/.test(o), o.slice(0, 120));
  o = await calc('tobin', { fr: 35, vt: 250 });
  ok('Tobin 140: alerta', /140/.test(o) && /Índice ≥ 105/.test(o));
  o = await calc('mecanica-resp', { vt: 420, ppico: 28, pplat: 22, peep: 8, fluxo: 60 });
  ok('Mecânica: Cst 30, driving 14, resistência 6', /30 mL\/cmH₂O/.test(o) && /14 cmH₂O/.test(o) && /6 cmH₂O\/L\/s/.test(o) && !/acima de 15/i.test(o), o.slice(0, 200));
  o = await calc('mecanica-resp', { vt: 500, ppico: 40, pplat: 32, peep: 10, fluxo: 60 });
  ok('Mecânica: platô 32 e driving 22 geram alertas', /Pressão de distensão acima de 15/.test(o) && /Platô acima de 30/.test(o));
  o = await calc('pimax', { idade: 50, sexo: 'm', pi: 92 });
  ok('PImáx prevista homem 50 anos = −115; medida 80%', /−115/.test(o) && /125 cmH₂O/.test(o) && /80 % do previsto/.test(o), o.slice(0, 200));
  o = await calc('tc6', { idade: 60, sexo: 'm', alt: 170, peso: 75, dist: 380 });
  ok('TC6 previsto 545 m, LIN 392, abaixo do limite', /545 m/.test(o) && /392 m/.test(o) && /abaixo do limite inferior/.test(o), o.slice(0, 200));
  o = await calc('tug', { t: 14 });
  ok('TUG 14 s: risco de quedas', /maior risco de quedas/.test(o));
  o = await calc('karvonen', { idade: 55, fcr: 75, int: 60 });
  ok('Karvonen: 75 + 60% × (165 − 75) = 129 bpm', /129 bpm/.test(o) && /165 bpm/.test(o));
  await p.goto(base + '#/calculadoras'); await p.waitForTimeout(600);
  ok('Calculadoras com a categoria Fisioterapia e reabilitação', /Fisioterapia e reabilitação/.test(await p.textContent('#app')));

  // escalas
  await p.goto(base + '#/escala/mrc'); await p.waitForTimeout(700);
  const n = (await p.$$('#sform fieldset')).length;
  await p.evaluate((n) => { for (let i = 0; i < n; i++) document.querySelector(`input[name=s${i}][value="${i < 6 ? 4 : 3}"]`).checked = true; document.getElementById('sform').dispatchEvent(new Event('change', { bubbles: true })); }, n);
  await p.waitForTimeout(200);
  ok('MRC: 12 grupos; soma 42 = fraqueza adquirida na UTI', n === 12 && /42/.test(await p.textContent('#sbar b')) && /fraqueza adquirida/i.test(await p.textContent('#sbar')));
  await p.goto(base + '#/escala/ims'); await p.waitForTimeout(600);
  await p.evaluate(() => { document.querySelector('input[name=s0][value="8"]').checked = true; document.getElementById('sform').dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(200);
  ok('IMS 8: deambula', /Deambula/.test(await p.textContent('#sbar')));
  ok('Sem estouro de largura', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
