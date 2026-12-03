// Programa de indicação com o servidor .NET real: admin cria parceiro e códigos, cliente entra pelo link e resgata, parceiro vê o painel.
// Uso: suba o servidor com Admin__Emails=dono@e2e.com Admin__ExigirEmailConfirmado=false Assinatura__PrecoMensal=29.90
//      e rode com BASE=http://localhost:5080/enfermagem/
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:5080/enfermagem/', out = process.env.SHOTS || '';
  const origem = new URL(base).origin, t = Date.now();
  const b = await chromium.launch();
  const res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : '')), errs = [];
  async function contexto(largura) {
    const ctx = await b.newContext({ viewport: { width: largura || 390, height: 844 } });
    await ctx.addInitScript(() => localStorage.setItem('enfcalc.aceite', 'true'));
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    return p;
  }
  const shot = async (p, n) => { if (out) await p.screenshot({ path: path.join(out, n + '.png'), fullPage: false }); };
  // cadastro pela API (o cookie de sessão vale para a página); recarrega para o app ler a conta
  const cadastrar = async (p, nome, email) => { const r = await p.request.post(origem + '/api/conta/cadastrar', { headers: { 'X-EnfCalc': '1' }, data: { nome, email, senha: 'senhaforte1', aceite: true } }); await p.reload(); await p.waitForTimeout(800); return r; };
  const codigo = 'JU' + String(t).slice(-6);

  // parceira cria a conta
  const par = await contexto();
  await par.goto(base + '#/'); await par.waitForTimeout(800);
  ok('Parceira cria conta', (await cadastrar(par, 'Júlia Parceira', 'julia' + t + '@e2e.com')).ok());

  // administrador
  const adm = await contexto(1280);
  await adm.goto(base + '#/'); await adm.waitForTimeout(800);
  const r0 = await cadastrar(adm, 'Dono Plantonista', 'dono@e2e.com');
  if (!r0.ok()) { await adm.request.post(origem + '/api/conta/entrar', { headers: { 'X-EnfCalc': '1' }, data: { email: 'dono@e2e.com', senha: 'senhaforte1' } }); await adm.reload(); await adm.waitForTimeout(800); }
  await adm.goto(base + '#/conta'); await adm.waitForTimeout(1200);
  ok('Minha conta mostra Administração', /Administração/.test(await adm.textContent('#app')));
  await adm.goto(base + '#/admin/parceiros'); await adm.waitForTimeout(1000);
  await adm.fill('#pa-cod', codigo.toLowerCase()); await adm.fill('#pa-email', 'julia' + t + '@e2e.com');
  await adm.fill('#pa-com', '30'); await adm.fill('#pa-desc', '10'); await adm.fill('#pa-pix', 'julia' + t + '@e2e.com');
  await adm.click('#pa-ok'); await adm.waitForTimeout(1500);
  await adm.waitForFunction(c => (document.getElementById('pa-lista') || {}).textContent.includes(c), codigo, { timeout: 5000 }).catch(() => {});
  ok('Admin cadastra parceiro', /salvo/.test(await adm.textContent('#pa-msg')) && (await adm.textContent('#pa-lista')).includes(codigo));
  await shot(adm, 'v27-admin-parceiros');
  await adm.fill('#pa-cod', 'OUTRO' + String(t).slice(-4)); await adm.fill('#pa-email', 'naoexiste' + t + '@e2e.com'); await adm.click('#pa-ok'); await adm.waitForTimeout(800);
  ok('Parceiro sem conta é recusado', /criar a conta/.test(await adm.textContent('#pa-msg')));

  await adm.goto(base + '#/admin/acessos'); await adm.waitForTimeout(1000);
  await adm.fill('#vc-qtd', '2'); await adm.fill('#vc-dias', '15'); await adm.fill('#vc-desc', 'Teste e2e'); await adm.click('#vc-ok'); await adm.waitForTimeout(1200);
  const vouchers = (await adm.inputValue('#vc-txt')).split('\n');
  ok('Admin gera códigos de acesso', vouchers.length === 2 && vouchers.every(v => /^ENF-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(v)), vouchers.join(' '));
  await adm.fill('#lb-email', 'convidada' + t + '@e2e.com'); await adm.fill('#lb-dias', '0'); await adm.fill('#lb-mot', 'influenciadora'); await adm.click('#lb-ok'); await adm.waitForTimeout(1000);
  await adm.waitForFunction(e => (document.getElementById('lb-lista') || {}).textContent.includes(e), 'convidada' + t, { timeout: 5000 }).catch(() => {});
  ok('Admin libera acesso sem prazo', /sem prazo/.test(await adm.textContent('#lb-msg')) && (await adm.textContent('#lb-lista')).includes('convidada' + t));
  await shot(adm, 'v27-admin-acessos');
  await adm.goto(base + '#/admin/resumo'); await adm.waitForTimeout(1000);
  ok('Resumo do admin', /Parceiros ativos/.test(await adm.textContent('#adm')));

  // cliente chega pelo link de indicação
  const cli = await contexto();
  await cli.goto(base + '?ref=' + codigo.toLowerCase() + '#/'); await cli.waitForTimeout(1000);
  ok('Link guarda o código e limpa a URL', (await cli.evaluate(() => JSON.parse(localStorage.getItem('enfcalc.ref')).codigo)) === codigo && !(await cli.evaluate(() => location.search)));
  await cli.goto(base + '#/conta/criar'); await cli.waitForTimeout(500);
  ok('Cadastro mostra a indicação', (await cli.textContent('.ind-chip')).includes(codigo));
  await cli.fill('#ct-nome', 'Ana Cliente'); await cli.fill('#ct-email', 'ana' + t + '@e2e.com'); await cli.fill('#ct-senha', 'senhaforte1');
  await cli.check('#ct-aceite'); await cli.click('#ct-ok'); await cli.waitForTimeout(1500);
  const eu = await cli.evaluate(() => JSON.parse(localStorage.getItem('enfcalc.conta')));
  ok('Conta ligada ao parceiro com desconto', eu.indicacao === codigo && eu.desconto === 10, JSON.stringify({ i: eu.indicacao, d: eu.desconto }));
  ok('Minha conta mostra o código aplicado', /Indicação: \S+ · 10% de desconto/.test(await cli.textContent('#app')));
  await cli.goto(base + '#/conta/assinar'); await cli.waitForTimeout(600);
  ok('Assinar mostra preço com desconto', /26,91/.test(await cli.textContent('.pw')), (await cli.textContent('.pw h2')));
  await cli.goto(base + '#/conta'); await cli.waitForTimeout(500);
  await cli.fill('#cd-cod', vouchers[0].toLowerCase()); await cli.click('#cd-ok'); await cli.waitForTimeout(1800);
  ok('Código de acesso libera o Premium', /15 dias/.test(await cli.textContent('#app .alert.ok')) && /Premium/.test(await cli.textContent('.ct-card')));
  await shot(cli, 'v27-codigo');
  await cli.goto(base + '#/ciencia'); await cli.waitForTimeout(500);
  ok('Premium liberado de verdade', !(await cli.$('.pw')));
  await cli.goto(base + '#/conta'); await cli.waitForTimeout(400);
  await cli.fill('#cd-cod', vouchers[0]); await cli.click('#cd-ok'); await cli.waitForTimeout(1000);
  ok('Mesmo código não vale duas vezes', /já usou/.test(await cli.textContent('#cd-msg')));
  await cli.goto(base + '#/admin'); await cli.waitForTimeout(600);
  ok('Cliente comum não vê a administração', /restrito/.test(await cli.textContent('#app')));
  ok('API de admin recusa cliente', (await cli.request.get(origem + '/api/admin/resumo')).status() === 403);

  // painel da parceira
  await par.goto(base + '#/conta'); await par.waitForTimeout(1500);
  ok('Parceira vê o atalho do programa', /Programa de indicação/.test(await par.textContent('#app')));
  await par.goto(base + '#/indicacao'); await par.waitForTimeout(1200);
  ok('Painel da parceira: código, link e indicado', (await par.textContent('.ind-cod')) === codigo && (await par.inputValue('#in-link')).endsWith('?ref=' + codigo) && /an\*\*\*@e2e\.com/.test(await par.textContent('#app')));
  ok('Painel mostra regras com desconto', /26,91/.test(await par.textContent('.ind-regras')));
  await shot(par, 'v27-indicacao');
  ok('Sem estouro de largura', !(await par.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));

  // visitante sem programa
  await cli.goto(base + '#/indicacao'); await cli.waitForTimeout(1000);
  ok('Quem não é parceiro vê o convite', /ainda não participa/.test(await cli.textContent('#app')));

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
