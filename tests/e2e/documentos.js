// Pedido de exames, atestados e histórico opcional por paciente
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), errs = [], res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', '1');
    localStorage.setItem('enfcalc.aceite', 'true'); localStorage.setItem('enfcalc.profissao', JSON.stringify('medicina'));
    localStorage.setItem('enfcalc.prescritor', JSON.stringify({ nome: 'Dr. Exemplo', conselho: 'CRM', registro: '999', uf: 'SC', cidade: 'Joinville', especialidade: 'Medicina de família' }));
  });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const folha = () => p.textContent('#rc-docs');
  const salvo = () => p.evaluate(() => JSON.stringify(localStorage));

  // links a partir da prescrição
  await p.goto(base + '#/prescricao'); await p.waitForTimeout(700);
  ok('Prescrição (modo Receita) leva a exames, atestado e histórico', !(await p.$eval('#rx-outros', e => e.hidden)) && !!(await p.$('#rx-outros a[href="#/exames"]')) && !!(await p.$('#rx-outros a[href="#/atestado"]')));

  // exames
  await p.goto(base + '#/exames'); await p.waitForTimeout(700);
  ok('Sem exames: orientação', /Marque os exames/.test(await folha()));
  await p.fill('#rc-nome', 'Maria Teste');
  await p.fill('#ex-q', 'hemog'); await p.waitForTimeout(150);
  ok('Filtro abre o grupo certo', await p.$eval('[data-ex-g="hemato"]', e => e.open && !e.hidden) && await p.$eval('[data-ex-g="imagem"]', e => e.hidden));
  await p.evaluate((v) => { const i = document.querySelector(`.ex-g input[value="${v}"]`); i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })); }, 'Hemograma completo');
  await p.fill('#ex-q', ''); await p.waitForTimeout(100);
  await p.evaluate(() => { document.querySelector('[data-ex-g="bioq"]').open = true; });
  await p.evaluate((v) => { const i = document.querySelector(`.ex-g input[value="${v}"]`); i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })); }, 'Creatinina');
  await p.fill('#ex-extra', 'Radiografia de joelho direito');
  await p.fill('#ex-ind', 'investigação de anemia'); await p.fill('#ex-cid', 'D64.9'); await p.waitForTimeout(200);
  let f = await folha();
  ok('Folha de exames com cabeçalho, paciente e itens', /Dr\. Exemplo/.test(f) && /Paciente: Maria Teste/.test(f) && /Hemograma completo/.test(f) && /Radiografia de joelho direito/.test(f) && /Indicação clínica: investigação de anemia/.test(f));
  ok('CID não sai sem autorização', !/D64\.9/.test(await p.textContent('.rc-folha')) && /autorização do paciente/.test(f));
  await p.check('#ex-cida'); await p.waitForTimeout(150);
  ok('CID sai com autorização', /CID-10: D64\.9/.test(await p.textContent('.rc-folha')));
  ok('Contador de exames', /\(3\)/.test(await p.textContent('#ex-n')));
  if (out) { await p.locator('.rc-folha').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(out, 'v36-exames.png') }); }
  await p.click('#ex-msalvar'); await p.fill('#ask-in', 'Anemia'); await p.click('#ask-ok'); await p.waitForTimeout(200);
  ok('Modelo de exames salvo', /Anemia/.test(await p.textContent('#ex-mods')));
  await p.evaluate(() => { window.print = () => { window.__impresso = (window.__impresso || 0) + 1; }; });
  await p.click('#rc-print'); await p.waitForTimeout(200);
  ok('Imprimir sem histórico não guarda o nome', !(/Maria Teste/.test(await salvo())) && await p.evaluate(() => window.__impresso === 1));
  await p.click('#ex-limpar'); await p.waitForTimeout(100);
  await p.click('[data-ex-m="0"]'); await p.waitForTimeout(150);
  ok('Aplicar modelo marca os exames de novo', (await p.$$('.ex-g input:checked')).length === 2 && /Radiografia de joelho/.test(await p.inputValue('#ex-extra')));

  // ligar o histórico (com consentimento) e imprimir
  await p.click('#rc-hist'); await p.waitForTimeout(150);
  ok('Ligar o histórico pede consentimento (LGPD)', /LGPD/.test(await p.locator('.modal-box').last().textContent()));
  await p.click('#ask-ok'); await p.waitForTimeout(150);
  ok('Consentimento liga a opção', await p.isChecked('#rc-hist'));
  await p.click('#rc-print'); await p.waitForTimeout(200);
  ok('Imprimir com histórico guarda o pedido', /Maria Teste/.test(await salvo()));

  // atestado
  await p.goto(base + '#/atestado'); await p.waitForTimeout(700);
  await p.evaluate(() => { window.print = () => {}; });
  await p.fill('#rc-nome', 'Maria Teste'); await p.fill('#at-dias', '2'); await p.waitForTimeout(150);
  f = await folha();
  ok('Atestado com dias por extenso', /afastamento de suas atividades por 2 \(dois\) dias, a partir de \d\d\/\d\d\/\d{4}\./.test(f) && /Atestado médico/i.test(f));
  await p.check('input[name=at-tipo][value=comparecimento]', { force: true });
  await p.fill('#at-de', '08:00'); await p.fill('#at-ate', '09:30'); await p.waitForTimeout(150);
  ok('Declaração de comparecimento com horário', /esteve neste serviço em \d\d\/\d\d\/\d{4}, das 08:00 às 09:30, para atendimento\./.test(await folha()) && await p.$eval('#at-af', e => e.hidden));
  if (out) { await p.locator('.rc-folha').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(out, 'v36-atestado.png') }); }
  await p.click('#rc-print'); await p.waitForTimeout(200);

  // receita vai para o histórico e pode ser repetida
  await p.evaluate(() => {
    const it = { modo: 'receita', id: 'amb:amoxicilina-500', nome: 'Amoxicilina', apres: '500 mg cápsula', forma: 'cápsula', qtdDose: '1', via: 'VO', intervalo: 'de 8 em 8 horas', duracao: '7', quantidade: '21 cápsulas', posologia: 'Tomar 1 cápsula por via oral de 8 em 8 horas, por 7 dias.' };
    localStorage.setItem('enfcalc.prescricao', JSON.stringify({ itens: [it], modo: 'receita', alergias: [] }));
  });
  await p.goto(base + '#/receita'); await p.waitForTimeout(700);
  await p.evaluate(() => { window.print = () => {}; });
  ok('Receita lembra que o histórico está ligado', await p.isChecked('#rc-hist'));
  await p.fill('#rc-nome', 'José da Silva'); await p.click('#rc-print'); await p.waitForTimeout(200);

  await p.goto(base + '#/historico-receitas'); await p.waitForTimeout(700);
  ok('Histórico agrupa por paciente', (await p.$$('.hi-p')).length === 2 && /Maria Teste[\s\S]*2 documentos/.test(await p.textContent('#hi-l')));
  await p.fill('#hi-q', 'jose'); await p.waitForTimeout(150);
  ok('Busca sem acento encontra José', (await p.$$('.hi-p')).length === 1);
  if (out) { await p.fill('#hi-q', ''); await p.waitForTimeout(100); await p.screenshot({ path: path.join(out, 'v36-historico.png') }); await p.fill('#hi-q', 'jose'); await p.waitForTimeout(100); }
  await p.evaluate(() => localStorage.setItem('enfcalc.prescricao', JSON.stringify({ itens: [], modo: 'receita', alergias: [] })));
  await p.click('[data-hi-rep]'); await p.waitForTimeout(700);
  ok('Repetir: item de volta', /Amoxicilina/.test(await p.textContent('#rx-itens')));
  await p.click('#rx-gerar'); await p.waitForTimeout(600);
  ok('Repetir: nome do paciente já preenchido na impressão', (await p.inputValue('#rc-nome')) === 'José da Silva');
  await p.goto(base + '#/calculadoras'); await p.waitForTimeout(300);
  await p.goto(base + '#/receita'); await p.waitForTimeout(500);
  ok('Nome em trânsito some ao sair do fluxo', (await p.inputValue('#rc-nome')) === '');

  await p.goto(base + '#/historico-receitas'); await p.waitForTimeout(600);
  await p.click('#hi-apagar'); await p.click('#ask-ok'); await p.waitForTimeout(300);
  ok('Apagar tudo remove os nomes e desliga', !(/Maria Teste|José da Silva/.test(await salvo())) && !!(await p.$('#hi-on')));
  ok('Sem estouro de largura', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
