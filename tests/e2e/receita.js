// Receituário (consultório e alta): posologia por campos, tipos de receita, modelos, recentes e impressão
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), errs = [], res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', '1');
    localStorage.setItem('enfcalc.aceite', 'true'); 
  });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const val = (s) => p.inputValue(s);
  async function escolher(busca, id) {
    await p.fill('#rx-q', busca); await p.waitForTimeout(200);
    await p.click(`#rx-res [data-rx-d="${id}"]`); await p.waitForTimeout(200);
  }

  await p.goto(base + '#/prescricao'); await p.waitForTimeout(800);
  ok('Sem dados de prescritor, abre na prescrição hospitalar', await p.isChecked('input[name=rx-modo][value=hospitalar]'));
  await p.check('input[name=rx-modo][value=receita]', { force: true }); await p.waitForTimeout(300);
  ok('Trocar para Receita mostra os dados do prescritor', await p.isChecked('input[name=rx-modo][value=receita]') && !(await p.$eval('#rx-presc', e => e.hidden)));
  await p.click('#rx-presc summary');
  await p.fill('#pr-nome', 'Dra. Teste da Silva'); await p.fill('#pr-registro', '12345'); await p.fill('#pr-uf', 'SC');
  await p.fill('#pr-especialidade', 'Clínica médica'); await p.fill('#pr-cidade', 'Joinville'); await p.waitForTimeout(200);
  ok('Dados do prescritor salvos', /Dra\. Teste da Silva · CRM 12345\/SC/.test(await p.textContent('#rx-presc-res')));
  ok('Classes incluem medicamentos de consultório', (await p.$$('#rx-cls [data-rx-d^="amb:"]')).length >= 60);

  await escolher('amoxi', 'amb:amoxicilina-500');
  ok('Formulário de receita: apresentação, unidade e via preenchidas', (await val('#rx-apres')) === '500 mg cápsula' && (await val('#rx-forma')) === 'cápsula' && (await val('#rx-via')) === 'VO');
  await p.fill('#rx-qtd', '1'); await p.selectOption('#rx-iv', 'de 8 em 8 horas'); await p.fill('#rx-dur', '7'); await p.waitForTimeout(200);
  ok('Quantidade total calculada (1 × 3/dia × 7 dias = 21)', (await val('#rx-qt')) === '21 cápsulas');
  ok('Prévia da posologia', /Tomar 1 cápsula por via oral de 8 em 8 horas, por 7 dias\./.test(await p.textContent('#rx-prev')));
  if (out) { await p.locator('#rx-form').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(out, 'v35-receita-form.png') }); }
  await p.click('#rx-ok'); await p.waitForTimeout(250);

  await escolher('dipirona', 'amb:dipirona-500-comp');
  await p.fill('#rx-qtd', '1'); await p.selectOption('#rx-iv', 'se dor ou febre'); await p.fill('#rx-qt', '1 caixa'); await p.fill('#rx-instr', 'no máximo 4 vezes ao dia'); await p.waitForTimeout(150);
  await p.click('#rx-ok'); await p.waitForTimeout(250);
  await escolher('losartana', 'amb:losartana-50');
  await p.fill('#rx-qtd', '1'); await p.selectOption('#rx-iv', '1 vez ao dia'); await p.check('#rx-cont'); await p.fill('#rx-qt', '30 comprimidos'); await p.waitForTimeout(150);
  ok('Uso contínuo desliga a duração', await p.isDisabled('#rx-dur') && /uso contínuo/.test(await p.textContent('#rx-prev')));
  await p.click('#rx-ok'); await p.waitForTimeout(250);
  await escolher('sertralina', 'amb:sertralina-50');
  await p.fill('#rx-qtd', '1'); await p.selectOption('#rx-iv', '1 vez ao dia, pela manhã'); await p.fill('#rx-dur', '30'); await p.waitForTimeout(150);
  ok('Sertralina: quantidade 30 comprimidos', (await val('#rx-qt')) === '30 comprimidos');
  await p.click('#rx-ok'); await p.waitForTimeout(250);
  await escolher('clonazepam', 'amb:clonazepam-2');
  ok('Clonazepam avisa sobre a Notificação de Receita B', /Notificação de Receita B/.test(await p.textContent('#rx-form')));
  await p.fill('#rx-qtd', '1'); await p.selectOption('#rx-iv', '1 vez ao dia, à noite'); await p.fill('#rx-dur', '30'); await p.click('#rx-ok'); await p.waitForTimeout(250);

  ok('5 itens na receita', (await p.$$('.rx-i')).length === 5);
  const badges = await p.textContent('#rx-itens');
  ok('Marcas de controle nos itens', /Antimicrobiano · 2 vias/.test(badges) && /Controle especial/.test(badges) && /Notificação B/.test(badges));
  const docs = await p.textContent('.rx-docs-res');
  ok('Resumo dos documentos exigidos', /Receita simples · 2/.test(docs) && /Receita de antimicrobiano · 1/.test(docs) && /Controle Especial · 1/.test(docs) && /Notificação de Receita · 1/.test(docs), docs);
  ok('Texto para o paciente agrupado por uso', /^Receita\nDra\. Teste da Silva · CRM 12345\/SC\n\nUSO ORAL\n1\. Amoxicilina 500 mg cápsula — 21 cápsulas\n   Tomar 1 cápsula/.test(await p.textContent('#tp-txt')));
  await p.evaluate(() => { document.querySelector('.rx-pac').open = true; });
  await p.click('[data-rx-al="penicilinas"]'); await p.waitForTimeout(200);
  ok('Alergia a penicilina pega a amoxicilina de consultório', /Alergia[\s\S]*Amoxicilina/.test(await p.textContent('#rx-val')) && (await p.$$('.rx-i.bad')).length === 1);
  await p.click('[data-rx-al="penicilinas"]'); await p.waitForTimeout(150);

  // modelo
  await p.click('.rx-mod summary');
  await p.click('#rx-msalvar'); await p.fill('#ask-in', 'Teste ambulatorial'); await p.click('#ask-ok'); await p.waitForTimeout(200);
  ok('Modelo salvo', /Teste ambulatorial/.test(await p.textContent('#rx-mod')));
  if (out) { await p.locator('#rx-itens').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(out, 'v35-receita-itens.png') }); }

  // impressão
  await p.click('#rx-gerar'); await p.waitForTimeout(700);
  await p.fill('#rc-nome', 'Paciente Exemplo'); await p.fill('#rc-end', 'Rua A, 10'); await p.waitForTimeout(200);
  const folhas = await p.$$('.rc-folha');
  ok('Folhas: simples (1) + antimicrobiano (2 vias) + controle especial (2 vias)', folhas.length === 5, String(folhas.length));
  const rc = await p.textContent('#rc-docs');
  ok('Cabeçalho com nome, especialidade e CRM', /Dra\. Teste da Silva/.test(rc) && /Clínica médica · CRM 12345\/SC/.test(rc));
  ok('Vias e identificação do comprador no controle especial', /1ª via — retida na farmácia/.test(rc) && /Identificação do comprador/.test(rc) && /Endereço: Rua A, 10/.test(rc));
  ok('Clonazepam fora da impressão, com aviso', /Não incluídos \(Notificação de Receita\): Clonazepam/.test(await p.textContent('#app')) && !(await p.evaluate(() => [...document.querySelectorAll('.rc-folha')].some(f => /Clonazepam/.test(f.textContent)))));
  ok('Data por extenso com a cidade', /Joinville, \d+ de [a-zç]+ de \d{4}/.test(rc));
  ok('Sem estouro de largura', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
  if (out) await p.screenshot({ path: path.join(out, 'v35-receita-tela.png'), fullPage: false });
  await p.emulateMedia({ media: 'print' });
  ok('Na impressão só aparecem as folhas', await p.evaluate(() => getComputedStyle(document.querySelector('.rc-ctrl')).display === 'none' && getComputedStyle(document.querySelector('.topbar')).display === 'none'));
  if (out) await p.pdf({ path: path.join(out, 'receita-exemplo.pdf'), format: 'A4' });
  await p.emulateMedia({ media: 'screen' });
  await p.goto(base + '#/prescricao'); await p.waitForTimeout(600);
  ok('Sair da impressão tira o modo de impressão', !(await p.evaluate(() => document.body.classList.contains('rc-imprimir'))));
  ok('Paciente não fica salvo', !(await p.evaluate(() => JSON.stringify(localStorage).includes('Paciente Exemplo'))));

  // recentes e modelo
  await p.click('#rx-limpar'); await p.click('#ask-ok'); await p.waitForTimeout(250);
  ok('Usados recentemente aparecem', (await p.$$('[data-rx-rec]')).length >= 5);
  await escolher('amoxi', 'amb:amoxicilina-500');
  ok('Reabrir um medicamento traz a última posologia', /última posologia/.test(await p.textContent('#rx-form')) && (await val('#rx-dur')) === '7');
  await p.click('#rx-cancel');
  await p.evaluate(() => { document.querySelector('.rx-mod').open = true; }); await p.click('[data-rx-mu="0"]'); await p.waitForTimeout(250);
  ok('Aplicar modelo traz os 5 itens', (await p.$$('.rx-i')).length === 5);

  // modo hospitalar continua funcionando
  await p.check('input[name=rx-modo][value=hospitalar]', { force: true }); await p.waitForTimeout(200);
  ok('Modo hospitalar esconde os dados do prescritor e o botão de imprimir', await p.$eval('#rx-presc', e => e.hidden) && !(await p.$('#rx-gerar')));

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
