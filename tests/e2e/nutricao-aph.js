// Nutrição e Atendimento pré-hospitalar: páginas, NRS-2002 e calculadoras novas
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), errs = [], res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', '1'); localStorage.setItem('enfcalc.aceite', 'true'); } });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const saida = async () => (await p.textContent('#calc-out')).replace(/\s+/g, ' ');
  async function calc(id, campos) {
    await p.goto(base + '#/calc/' + id); await p.waitForTimeout(600);
    for (const [k, v] of Object.entries(campos)) {
      const radio = await p.$(`input[type=radio][data-k=${k}]`);
      if (radio) await p.check(`input[data-k=${k}][value=${v}]`, { force: true });
      else await p.fill(`input[data-k=${k}]`, String(v));
    }
    await p.waitForTimeout(250);
    return saida();
  }

  await p.goto(base + '#/'); await p.waitForTimeout(800);
  ok('Início com Nutrição e Pré-hospitalar em Por profissão', !!(await p.$('.pf-area[href="#/perfil/nutricao"]')) && !!(await p.$('.pf-area[href="#/perfil/aph"]')) && (await p.$$('.pf-area')).length === 7);
  await p.goto(base + '#/perfil/nutricao'); await p.waitForTimeout(700);
  let t = await p.textContent('#app');
  ok('Página da Nutrição', /Triagem e avaliação/.test(t) && /Terapia nutricional enteral/.test(t) && /Lei nº 8\.234\/1991/.test(t) && /Revisão profissional: pendente/.test(t));
  if (out) await p.screenshot({ path: path.join(out, 'v39-nutricao.png'), fullPage: true });
  await p.goto(base + '#/perfil/aph'); await p.waitForTimeout(700);
  t = await p.textContent('#app');
  ok('Página do Atendimento pré-hospitalar', /Avaliação primária e PCR/.test(t) && /Múltiplas vítimas/.test(t) && /Portaria GM\/MS nº 2\.048\/2002/.test(t) && !!(await p.$('a[href="#/calc/start"]')));
  ok('Sem estouro de largura', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));

  // Nutrição
  let o = await calc('gasto-energetico', { peso: 70, alt: 170, idade: 50, sexo: 'm' });
  ok('Mifflin 1.518 e Harris-Benedict 1.542 kcal; 25–30 kcal/kg; proteína 84–140 g', /1\.518 kcal/.test(o) && /1\.542 kcal/.test(o) && /1\.750–2\.100/.test(o) && /84–140 g/.test(o), o.slice(0, 220));
  o = await calc('gasto-energetico', { peso: 110 });
  ok('Obesidade: aviso sobre o peso de referência', /na obesidade/.test(o));
  o = await calc('dieta-enteral', { meta: 1800, dens: 1.5, h: 22, ptn: 60, agua: 76 });
  ok('Enteral: 1.200 mL/dia, 55 mL/h, 72 g de proteína, 912 mL de água', /55 mL\/h/.test(o) && /1\.200 mL\/dia/.test(o) && /72 g\/dia/.test(o) && /912 mL\/dia/.test(o), o.slice(0, 200));
  o = await calc('peso-ajustado', { peso: 110, alt: 170 });
  ok('Peso ideal 63,6 kg e ajustado 75,2 kg', /63,6 kg/.test(o) && /75,2 kg/.test(o) && /38,1/.test(o), o.slice(0, 200));
  o = await calc('perda-peso', { usual: 70, atual: 65, per: 'm1' });
  ok('Perda de 7,1% em 1 mês: grave', /7,1 %/.test(o) && /Perda grave/.test(o));
  o = await calc('perda-peso', { usual: 70, atual: 69.2, per: 's' });
  ok('Perda de 1,1% em 1 semana: significativa', /1,1 %/.test(o) && /Perda significativa/.test(o));

  await p.goto(base + '#/escala/nrs2002'); await p.waitForTimeout(700);
  await p.evaluate(() => { [2, 1, 1].forEach((v, i) => { document.querySelector(`input[name=s${i}][value="${v}"]`).checked = true; }); document.getElementById('sform').dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(200);
  ok('NRS-2002 = 4: em risco nutricional', /4/.test(await p.textContent('#sbar b')) && /Em risco nutricional/.test(await p.textContent('#sbar')));

  // Pré-hospitalar
  o = await calc('start', {});
  ok('START padrão: amarelo', /AMARELO/.test(o));
  if (out) await p.screenshot({ path: path.join(out, 'v39-start.png'), fullPage: true });
  o = await calc('start', { fr: 's' });
  ok('START: FR > 30 = vermelho', /VERMELHO/.test(o) && /acima de 30/.test(o));
  o = await calc('start', { resp: 'n' });
  ok('START: não respira com via aérea aberta = preto', /PRETO/.test(o));
  o = await calc('start', { anda: 's' });
  ok('START: anda = verde', /VERDE/.test(o));
  o = await calc('rts', { gcs: 8, pas: 80, fr: 32 });
  ok('RTS: Glasgow 8, PAS 80, FR 32 → T-RTS 8, RTS 4,94', /8 de 12/.test(o) && /4,94/.test(o) && /2 \/ 3 \/ 3/.test(o), o.slice(0, 200));
  await p.goto(base + '#/calculadoras'); await p.waitForTimeout(600);
  t = await p.textContent('#app');
  ok('Calculadoras com as categorias Nutrição e Trauma e pré-hospitalar', /Nutrição/.test(t) && /Trauma e pré-hospitalar/.test(t));

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
