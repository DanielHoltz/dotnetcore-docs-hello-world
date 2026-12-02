// Conta e assinatura com o servidor .NET real: área paga bloqueada, cadastro, compra na Hotmart liberando o premium, sair.
// Uso: suba o servidor (ver README) e rode com BASE=http://localhost:5080/enfermagem/ HOTTOK=<hottok do servidor>
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:5080/enfermagem/', out = process.env.SHOTS || '', hottok = process.env.HOTTOK || 'hottok-e2e';
  const origem = new URL(base).origin;
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('enfcalc.aceite', 'true'));
  const res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  const shot = async (n) => { if (out) await p.screenshot({ path: path.join(out, n + '.png') }); };
  const email = 'enf' + Date.now() + '@teste.com';

  await p.goto(base + '#/'); await p.waitForTimeout(1500);
  ok('Servidor de contas detectado (sai do modo demonstração)', await p.evaluate(() => !window.Conta.modoDemo()));
  ok('Tela inicial mostra “Entrar”', /Entrar/.test(await p.textContent('.conta-chip')));
  await p.goto(base + '#/ciencia'); await p.waitForTimeout(500);
  ok('Base científica bloqueada para visitante', !!(await p.$('.pw')) && /Hotmart, Kiwify ou Eduzz/.test(await p.textContent('.pw')));
  await shot('v25-paywall');
  await p.goto(base + '#/pcr'); await p.waitForTimeout(400);
  ok('Modo PCR continua livre', !(await p.$('.pw')));
  await p.goto(base + '#/codigo/sepse'); await p.waitForTimeout(400);
  ok('Códigos de emergência continuam livres', !(await p.$('.pw')));
  await p.goto(base + '#/calc/gotejamento'); await p.waitForTimeout(400);
  ok('Calculadora básica (gotejamento) livre', !(await p.$('.pw')));
  for (const h of ['#/droga/noradrenalina', '#/calc/pam', '#/sri', '#/uti', '#/aplicacao', '#/protocolo/sepse', '#/infusao/noradrenalina']) {
    await p.goto(base + h); await p.waitForTimeout(350);
    ok('Premium bloqueado: ' + h, !!(await p.$('.pw')));
  }
  await p.goto(base + '#/calculadoras'); await p.waitForTimeout(500);
  const trav = await p.$$('.card.travado, .tile.travado'), livres = await p.$$('#app a.card:not(.travado)');
  ok('Lista de calculadoras como vitrine, com cadeado nas pagas', trav.length > 20 && livres.length >= 3, trav.length + ' travadas / ' + livres.length + ' livres');
  await shot('v26-vitrine');

  // cadastro
  await p.goto(base + '#/conta/criar'); await p.waitForTimeout(400);
  await p.fill('#ct-nome', 'Enfermeira Teste'); await p.fill('#ct-email', email); await p.fill('#ct-senha', 'senhaforte1');
  await p.click('#ct-ok'); await p.waitForTimeout(500);
  ok('Exige aceite dos termos', /aceite os termos/.test(await p.textContent('#ct-msg')));
  await p.check('#ct-aceite'); await p.click('#ct-ok'); await p.waitForTimeout(1200);
  ok('Conta criada e aberta, plano gratuito', (await p.evaluate(() => location.hash)) === '#/conta' && /Gratuito/.test(await p.textContent('.ct-card')));
  await shot('v25-conta');
  ok('Senha não fica no aparelho', await p.evaluate(() => !JSON.stringify(localStorage).includes('senhaforte1')));
  await p.goto(base + '#/ciencia'); await p.waitForTimeout(400);
  ok('Conta gratuita continua bloqueada, com botão de assinar', /Assinar agora/.test(await p.textContent('.pw')));

  // compra na Hotmart com o mesmo e-mail → webhook → premium
  const r = await p.request.post(origem + '/api/webhooks/hotmart', { headers: { 'X-HOTMART-HOTTOK': hottok }, data: { event: 'PURCHASE_APPROVED', data: { buyer: { email }, purchase: { transaction: 'E2E' + Date.now() }, subscription: { subscriber: { code: 'S' + Date.now() } } } } });
  ok('Webhook da Hotmart aceito', r.ok(), String(r.status()));
  await p.goto(base + '#/conta'); await p.waitForTimeout(400);
  await p.click('#ct-atual'); await p.waitForTimeout(1200);
  ok('Após a compra: Premium via Hotmart', /Premium/.test(await p.textContent('.ct-card')) && /Hotmart/.test(await p.textContent('#app')));
  await p.goto(base + '#/ciencia'); await p.waitForTimeout(600);
  ok('Base científica liberada', !(await p.$('.pw')) && (await p.$$('.ci-card')).length > 10);
  await p.goto(base + '#/sim/quiz'); await p.waitForTimeout(500);
  ok('Simulação liberada', !(await p.$('.pw')) && await p.$eval('body', b => b.classList.contains('modo-sim')));

  // sair e entrar de novo
  await p.goto(base + '#/conta'); await p.waitForTimeout(400);
  await p.click('#ct-sair'); await p.waitForTimeout(800);
  await p.goto(base + '#/ciencia'); await p.waitForTimeout(400);
  ok('Depois de sair, volta a bloquear', !!(await p.$('.pw')));
  await p.goto(base + '#/conta/entrar'); await p.waitForTimeout(300);
  await p.fill('#ct-email', email); await p.fill('#ct-senha', 'errada123'); await p.click('#ct-ok'); await p.waitForTimeout(800);
  ok('Senha errada é recusada', /incorretos/.test(await p.textContent('#ct-msg')));
  await p.fill('#ct-senha', 'senhaforte1'); await p.click('#ct-ok'); await p.waitForTimeout(1200);
  ok('Entrar de novo devolve o Premium', /Premium/.test(await p.textContent('.ct-card')));
  ok('Sem estouro de largura', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
