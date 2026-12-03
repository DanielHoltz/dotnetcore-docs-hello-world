// Urgências por sistema, trombólise, cirrose, diluições e modelos (evolução, encaminhamento, meus modelos)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), errs = [], res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', '1'); localStorage.setItem('enfcalc.aceite', 'true'); } });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { window.print = () => { window.__impresso = (window.__impresso || 0) + 1; }; });
  const estoura = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  const clip = () => p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  const txt = async (s) => (await p.innerText(s)).replace(/\s+/g, ' ');

  // ---- urgências ----
  await p.goto(base + '#/'); await p.waitForTimeout(700);
  await p.click('.cats a[href="#/urgencias"]'); await p.waitForTimeout(500);
  ok('Urgências: todos os sistemas', (await p.$$('.urg-h')).length === 9 && /Via aérea e respiração/.test(await p.textContent('#app')) && /Cirrose/.test(await p.textContent('#app')));
  if (out) await p.screenshot({ path: path.join(out, 'v42-urgencias.png') });
  await p.click('[data-urg="neuro"]'); await p.waitForTimeout(300);
  ok('Filtro Neurológico', (await p.$$('.urg-h')).length === 1 && /Trombólise — AVC/.test(await p.textContent('#app')) && /Cefaleia|cefaleia/.test(await p.textContent('#app')));
  ok('Sem estouro de largura nas urgências', !(await estoura()));

  // ---- trombólise ----
  await p.goto(base + '#/trombolise/avc'); await p.waitForTimeout(500);
  await p.fill('#tb-peso', '70'); await p.waitForTimeout(200);
  let t = await txt('#tb-out');
  ok('AVC 70 kg: alteplase 63 mg (6,3 bolus + 56,7) e tenecteplase 17,5 mg', /63 mg/.test(t) && /6,3 mg em bolus/.test(t) && /56,7 mg/.test(t) && /17,5 mg/.test(t), t.slice(0, 200));
  await p.fill('#tb-peso', '120'); await p.waitForTimeout(200);
  t = await txt('#tb-out');
  ok('AVC 120 kg: tetos de 90 mg e 25 mg', /90 mg/.test(t) && /25 mg/.test(t));
  await p.click('[data-ti="iam"]'); await p.waitForTimeout(300);
  await p.fill('#tb-peso', '72'); await p.waitForTimeout(200);
  t = await txt('#tb-out');
  ok('IAM 72 kg: tenecteplase 40 mg e alteplase 15 + 50 + 35', /40 mg/.test(t) && /15 mg em bolus/.test(t) && /50 mg em 30 min/.test(t) && /35 mg em 60 min/.test(t), t.slice(0, 220));
  await p.check('#tb-idoso'); await p.waitForTimeout(200);
  ok('IAM ≥ 75 anos: metade da dose (20 mg)', /20 mg/.test(await txt('#tb-out')));
  await p.check('input[data-tc="a0"]'); await p.waitForTimeout(200);
  ok('Contraindicação absoluta marcada gera alerta', /contraindicação absoluta marcada/.test(await p.textContent('#app')));
  await p.click('[data-ti="tep"]'); await p.waitForTimeout(300);
  ok('TEP: 100 mg em 2 h; marcação limpa ao trocar', /100 mg EV em 2 h/.test(await txt('#tb-out')) && !/contraindicação absoluta marcada/.test(await p.textContent('#app')));
  if (out) await p.screenshot({ path: path.join(out, 'v42-trombolise.png'), fullPage: true });
  ok('Sem estouro de largura na trombólise', !(await estoura()));

  await p.goto(base + '#/protocolo/cirrose'); await p.waitForTimeout(500);
  t = await p.textContent('#app');
  ok('Protocolo de cirrose com PBE e albumina', /Peritonite bacteriana espontânea/.test(t) && /1,5 g\/kg/.test(t) && /AASLD|Baveno/.test(t));

  // ---- diluições ----
  await p.goto(base + '#/'); await p.waitForTimeout(500);
  await p.click('.cats a[href="#/diluicoes"]'); await p.waitForTimeout(400);
  ok('Diluições: drogas e soluções', (await p.$$('.urg-h')).length === 2 && /Heparina em bomba/.test(await p.textContent('#app')) && /Noradrenalina/.test(await p.textContent('#app')));
  await p.click('a[href="#/diluicoes/solucoes"]'); await p.waitForTimeout(300);
  ok('Filtro Soluções', (await p.$$('.urg-h')).length === 1 && /Transformação de soro/.test(await p.textContent('#app')));
  await p.click('a[href="#/infusao/custom"]'); await p.waitForTimeout(400);
  ok('Solução personalizada abre a infusão no modo personalizado', (await p.inputValue('#i-preset')) === 'custom');

  // ---- modelos ----
  await p.goto(base + '#/'); await p.waitForTimeout(500);
  await p.click('.cats a[href="#/modelos"]'); await p.waitForTimeout(400);
  ok('Modelos: hub', /Meus modelos/.test(await p.textContent('#app')) && /Encaminhamento/.test(await p.textContent('#app')));
  await p.click('a[href="#/modelos/evolucao"]'); await p.waitForTimeout(300);
  ok('7 modelos de evolução', (await p.$$('#app .card')).length === 7);
  await p.click('a[href="#/modelos/evolucao/uti"]'); await p.waitForTimeout(300);
  ok('Evolução UTI por sistemas', /Hemodinâmico: PAM/.test(await p.inputValue('#ev-t')));
  await p.click('#ev-prox'); await p.keyboard.type('15/12'); await p.waitForTimeout(100);
  ok('Próximo ___ seleciona o campo', /EVOLUÇÃO UTI — 15\/12/.test(await p.inputValue('#ev-t')));
  await p.click('#ev-copiar'); await p.waitForTimeout(200);
  ok('Copiar a evolução', /EVOLUÇÃO UTI — 15\/12/.test(await clip()));
  await p.click('#ev-salvar'); await p.waitForTimeout(200); await p.fill('#ask-in', 'UTI — meu padrão'); await p.click('#ask-ok'); await p.waitForTimeout(200);
  await p.goto(base + '#/modelos/meus'); await p.waitForTimeout(300);
  ok('Salvo em Meus modelos, na pasta Evoluções', /Evoluções/.test(await p.textContent('.urg-h')) && /UTI — meu padrão/.test(await p.textContent('#app')));
  await p.click('a[href="#/modelos/editar"]'); await p.waitForTimeout(300);
  await p.fill('#mm-t', 'Orientação de alta — curativo'); await p.fill('#mm-p', 'Orientações'); await p.fill('#mm-x', 'Lavar com água e sabão neutro.'); await p.click('#mm-salvar'); await p.waitForTimeout(400);
  ok('Novo modelo em outra pasta', (await p.$$('.urg-h')).length === 2 && /Orientações/.test(await p.textContent('#app')));
  await p.locator('.mm-i', { hasText: 'Orientação de alta' }).locator('[data-mm]').click(); await p.waitForTimeout(200);
  ok('Copiar modelo da lista', /sabão neutro/.test(await clip()));
  await p.locator('.mm-i', { hasText: 'Orientação de alta' }).locator('a').click(); await p.waitForTimeout(300);
  await p.click('#mm-excluir'); await p.waitForTimeout(200); await p.click('#ask-ok'); await p.waitForTimeout(300);
  ok('Excluir modelo', !/Orientação de alta/.test(await p.textContent('#app')) && (await p.$$('.urg-h')).length === 1);

  await p.goto(base + '#/modelos/encaminhamento'); await p.waitForTimeout(400);
  await p.fill('#en-para', 'Cardiologia'); await p.fill('#rc-nome', 'Maria Teste'); await p.fill('#en-idade', '58 anos'); await p.fill('#en-motivo', 'dor torácica atípica');
  await p.fill('#en-resumo', 'Dor há 2 semanas, aos esforços.'); await p.fill('#en-cid', 'I20.8'); await p.waitForTimeout(200);
  t = await txt('#rc-docs');
  ok('Encaminhamento montado; CID só com autorização', /Ao serviço de Cardiologia/.test(t) && /Encaminho Maria Teste, 58 anos, para avaliação e conduta por dor torácica atípica/.test(t) && !/CID-10 I20\.8/.test(t) && /só sai no documento/.test(t), t.slice(0, 200));
  await p.check('#en-cida'); await p.waitForTimeout(200);
  ok('Com autorização, o CID entra', /CID-10 I20\.8/.test(await txt('#rc-docs')));
  await p.click('#en-print'); await p.waitForTimeout(200);
  ok('Imprimir', await p.evaluate(() => window.__impresso === 1));
  ok('Nome do paciente não fica guardado', !/Maria/.test(await p.evaluate(() => localStorage.getItem('enfcalc.encaminhamento'))));
  if (out) await p.screenshot({ path: path.join(out, 'v42-encaminhamento.png'), fullPage: true });
  ok('Sem estouro de largura no encaminhamento', !(await estoura()));

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
