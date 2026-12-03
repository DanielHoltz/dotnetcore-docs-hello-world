// Medicina e Farmácia: prescrição e validação, ajuste renal, alta vigilância e novos escores
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), errs = [], res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  async function pagina(perfil, extra) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
    await ctx.addInitScript(([pf, ex]) => {
      if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', '1');
      localStorage.setItem('enfcalc.aceite', 'true'); if (pf) localStorage.setItem('enfcalc.profissao', JSON.stringify(pf));
      Object.keys(ex || {}).forEach(k => localStorage.setItem('enfcalc.' + k, JSON.stringify(ex[k])));
    }, [perfil, extra]);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    return p;
  }
  const txt = (p) => p.textContent('#tp-txt');
  async function adicionar(p, busca, dose, via) {
    await p.fill('#rx-q', busca); await p.waitForTimeout(200);
    await p.click('#rx-res [data-rx-d]'); await p.waitForTimeout(200);
    await p.fill('#rx-dose', dose);
    if (via) await p.selectOption('#rx-via', via);
    await p.click('#rx-ok'); await p.waitForTimeout(250);
  }

  // Farmácia: validação
  const f = await pagina('farmacia', { paciente: null });
  await f.goto(base + '#/perfil/farmacia'); await f.waitForTimeout(800);
  ok('Página da Farmácia leva à validação, ajuste renal e alta vigilância', !!(await f.$('a[href="#/prescricao"]')) && !!(await f.$('a[href="#/ajuste-renal"]')) && !!(await f.$('a[href="#/alta-vigilancia"]')));
  await f.goto(base + '#/prescricao'); await f.waitForTimeout(700);
  ok('Prescrição vazia: mensagem e paciente aberto', /Nenhum item ainda/.test(await f.textContent('#rx-itens')) && !!(await f.$('details.rx-pac[open]')));
  await f.fill('#rx-idade', '80'); await f.fill('#rx-peso', '60'); await f.fill('#rx-creat', '2'); await f.check('input[name="rx-sexo"][value="m"]', { force: true });
  await f.click('[data-rx-al="penicilinas"]'); await f.waitForTimeout(200);
  ok('ClCr por Cockcroft-Gault no resumo do paciente (≈ 25)', /ClCr ≈ 25 mL\/min/.test(await f.textContent('#rx-pac-res')), await f.textContent('#rx-pac-res'));
  await f.fill('#rx-q', 'amicacina'); await f.waitForTimeout(200); await f.click('#rx-res [data-rx-d]'); await f.waitForTimeout(200);
  ok('Formulário sugere via, intervalo e diluição da referência', (await f.inputValue('#rx-via')) === 'EV' && /24 h/.test(await f.inputValue('#rx-intervalo')) && /SF 0,9%/.test(await f.inputValue('#rx-diluicao')));
  await f.click('#rx-cancel');
  await adicionar(f, 'morfina', '2 mg');
  await adicionar(f, 'midazolam', '5 mg');
  await adicionar(f, 'ceftriaxona', '1 g');
  await adicionar(f, 'amicacina', '1 g');
  const it = await f.$$('.rx-i');
  ok('4 itens na lista', it.length === 4);
  const v = (await f.textContent('#rx-val')).replace(/\s+/g, ' ');
  ok('Validação: interação grave morfina + midazolam', /Interação.*Morfina \+ Midazolam/.test(v));
  ok('Validação: reação cruzada com penicilina', /Alergia \(reação cruzada\)/.test(v));
  ok('Validação: ajuste renal da amicacina com ClCr 25', /Ajuste renal.*Amicacina \(ClCr ≈ 25/.test(v));
  ok('Validação: alta vigilância e antídotos', /Alta vigilância/.test(v) && /Naloxona/.test(v));
  ok('Item com alerta grave fica marcado', (await f.$$('.rx-i.bad')).length >= 2);
  ok('Texto da Farmácia: triagem e validação', /^Resumo para validação farmacêutica — 4 itens/.test(await txt(f)) && /Triagem: 1 grave/.test(await txt(f)) && /Intervenção farmacêutica/.test(await txt(f)));
  await f.click('[data-tp-fmt="medicina"]'); await f.waitForTimeout(250);
  ok('Mesmo conteúdo em formato de prescrição (Medicina)', /^Prescrição sugerida — 4 itens/.test(await txt(f)) && /1\. Morfina 2 mg EV/.test(await txt(f)) && /Conferir antes de assinar/.test(await txt(f)));
  await f.click('[data-rx-ed="0"]'); await f.waitForTimeout(200);
  await f.fill('#rx-dose', '3 mg'); await f.click('#rx-ok'); await f.waitForTimeout(250);
  ok('Editar item', /Morfina 3 mg EV/.test(await txt(f)));
  await f.click('[data-rx-rm="1"]'); await f.waitForTimeout(250);
  ok('Remover item tira a interação', (await f.$$('.rx-i')).length === 3 && !/Morfina \+ Midazolam/.test(await f.textContent('#rx-val')));
  ok('Sem estouro de largura', !(await f.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
  await f.locator('#rx-val').scrollIntoViewIfNeeded();
  if (out) await f.screenshot({ path: path.join(out, 'v33-validacao.png') });
  await f.reload(); await f.waitForTimeout(700);
  ok('Prescrição continua após recarregar', (await f.$$('.rx-i')).length === 3);
  await f.fill('#rx-q', 'xarope caseiro'); await f.waitForTimeout(200);
  await f.click('#rx-livre'); await f.fill('#rx-dose', '10 mL'); await f.selectOption('#rx-via', 'VO'); await f.click('#rx-ok'); await f.waitForTimeout(250);
  ok('Item livre (fora do bulário)', /xarope caseiro 10 mL VO/.test(await txt(f)));
  ok('Medicamentos por classe terapêutica', (await f.$$('.rx-cl')).length >= 10);
  await f.click('[data-rx-cl="antiemeticos"] summary'); await f.waitForTimeout(200);
  ok('Classe Antieméticos lista ondansetrona e metoclopramida', /Ondansetrona/.test(await f.textContent('[data-rx-cl="antiemeticos"]')) && /Metoclopramida/.test(await f.textContent('[data-rx-cl="antiemeticos"]')));
  if (out) { await f.locator('[data-rx-cl="antiemeticos"]').scrollIntoViewIfNeeded(); await f.screenshot({ path: path.join(out, 'v34-classes.png') }); }
  await f.click('[data-rx-cl="antiemeticos"] [data-rx-d="ondansetrona"]'); await f.waitForTimeout(200);
  await f.fill('#rx-dose', '4 mg'); await f.click('#rx-ok'); await f.waitForTimeout(250);
  ok('Adicionar pela classe', /Ondansetrona 4 mg/.test(await txt(f)));
  await f.fill('#rx-q', 'cef'); await f.waitForTimeout(200);
  ok('Busca esconde as classes', await f.$eval('#rx-cls', e => e.hidden));
  await f.fill('#rx-q', ''); await f.waitForTimeout(150);

  // Ajuste renal
  await f.goto(base + '#/ajuste-renal'); await f.waitForTimeout(700);
  const ar = (await f.textContent('#ar-res')).replace(/\s+/g, ' ');
  ok('Ajuste renal usa os mesmos dados do paciente (ClCr 25, G4)', /25/.test(ar) && /G4/.test(ar), ar.slice(0, 120));
  ok('Lista com alerta para quem pede ajuste', (await f.$$('.ar-i.warn')).length > 0 && (await f.$$('.ar-i')).length >= 20);
  await f.fill('#ar-q', 'amica'); await f.waitForTimeout(200);
  ok('Filtro do ajuste renal', (await f.$$('.ar-i')).length === 1);
  if (out) { await f.fill('#ar-q', ''); await f.waitForTimeout(150); await f.screenshot({ path: path.join(out, 'v33-ajuste-renal.png') }); }

  // Alta vigilância
  await f.goto(base + '#/alta-vigilancia'); await f.waitForTimeout(700);
  ok('Alta vigilância: lista com antídotos', (await f.$$('#hv-l .card')).length >= 10 && /Protamina/.test(await f.textContent('#hv-l')));

  // Medicina: escores novos e botão no preparo
  const m = await pagina('medicina', { paciente: { peso: 70, idade: 40, idadeU: 'anos', alergias: [] } });
  await m.goto(base + '#/escala/heart'); await m.waitForTimeout(700);
  const radios = await m.$$('#sform fieldset');
  await m.evaluate((n) => { for (let i = 0; i < n; i++) document.querySelector(`input[name=s${i}][value="2"]`).checked = true; document.getElementById('sform').dispatchEvent(new Event('change', { bubbles: true })); }, radios.length);
  await m.waitForTimeout(200);
  ok('HEART máximo = 10, alto risco', /Alto risco/.test(await m.textContent('#sbar')) && /10/.test(await m.textContent('#sbar b')));
  await m.goto(base + '#/escala/centor'); await m.waitForTimeout(600);
  ok('Centor permite pontuação negativa (≥ 45 anos)', !!(await m.$('input[name=s4][value="-1"]')));
  await m.goto(base + '#/escalas'); await m.waitForTimeout(600);
  ok('Escalas listam os novos escores', /PERC/.test(await m.textContent('#el')) && /ABCD²/.test(await m.textContent('#el')));
  await m.goto(base + '#/maleta/lib/atender/ceftriaxona'); await m.waitForTimeout(900);
  if (!(await m.inputValue('#pr-dose'))) { await m.fill('#pr-dose', '1'); await m.waitForTimeout(300); }
  await m.click('#rx-add'); await m.waitForTimeout(250);
  ok('Atender: “Adicionar à prescrição” vira link para a prescrição', /Adicionado/.test(await m.textContent('#rx-ver')));
  await m.goto(base + '#/infusao/noradrenalina'); await m.waitForTimeout(900);
  await m.click('#rx-add'); await m.waitForTimeout(250);
  await m.click('#rx-ver'); await m.waitForTimeout(700);
  const mt = await txt(m);
  ok('Medicina: prescrição com o preparo e a infusão', /^Prescrição sugerida — 2 itens/.test(mt) && /1\. Ceftriaxona .+ EV/.test(mt) && /2\. Noradrenalina .+ EV contínuo/.test(mt) && /mL\/h/.test(mt), mt.split('\n').slice(0, 5).join(' | '));
  if (out) { await m.locator('#rx-itens').scrollIntoViewIfNeeded(); await m.screenshot({ path: path.join(out, 'v33-prescricao-medicina.png') }); }
  await m.goto(base + '#/perfil/medicina'); await m.waitForTimeout(600);
  ok('Página da Medicina traz prescrição e escores novos', !!(await m.$('a[href="#/prescricao"]')) && !!(await m.$('a[href="#/escala/heart"]')));

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
