// Assinatura pela loja (Google Play / App Store) simulando o app nativo no navegador:
// um Capacitor falso com o plugin do RevenueCat; a "compra" dispara o webhook do RevenueCat no servidor .NET real.
// Uso: servidor com RevenueCat__WebhookAuth="Bearer rc-e2e" RevenueCat__AceitarSandbox=true; BASE=http://localhost:5080/enfermagem/
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:5080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), errs = [], res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));
  async function app(plataforma, cancelar) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(([plat, canc]) => {
      localStorage.setItem('enfcalc.aceite', 'true');
      window.ENFCALC = { apiBase: '', revenueCatAndroid: 'goog_teste', revenueCatIos: 'appl_teste' };
      const plugin = {
        configure: async (o) => { window.__rc = o.appUserID; },
        logIn: async (o) => { window.__rc = o.appUserID; },
        logOut: async () => {},
        getOfferings: async () => ({ current: { availablePackages: [
          { identifier: '$rc_monthly', packageType: 'MONTHLY', product: { title: 'Plantonista Premium mensal', description: '', priceString: 'R$ 29,90' } },
          { identifier: '$rc_annual', packageType: 'ANNUAL', product: { title: 'Plantonista Premium anual', description: '', priceString: 'R$ 249,90' } }] } }),
        purchasePackage: async () => {
          if (canc) { const e = new Error('Purchase was cancelled.'); e.code = '1'; e.userCancelled = true; throw e; }
          await fetch('/api/webhooks/revenuecat', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer rc-e2e' },
            body: JSON.stringify({ event: { type: 'INITIAL_PURCHASE', app_user_id: window.__rc, store: plat === 'ios' ? 'APP_STORE' : 'PLAY_STORE', environment: 'SANDBOX', expiration_at_ms: Date.now() + 30 * 864e5, entitlement_ids: ['premium'] } }) });
          return { customerInfo: {} };
        },
        restorePurchases: async () => ({ customerInfo: {} })
      };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => plat, registerPlugin: () => plugin };
    }, [plataforma, !!cancelar]);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    return p;
  }
  const shot = async (p, n) => { if (out) await p.screenshot({ path: path.join(out, n + '.png') }); };
  const t = Date.now();

  const p = await app('android');
  await p.goto(base + '#/ciencia'); await p.waitForTimeout(1200);
  ok('Paywall no app nativo não cita Hotmart/Kiwify', !!(await p.$('.pw')) && !/Hotmart|Kiwify|Eduzz/.test(await p.textContent('#app')));
  ok('Sem service worker no app nativo', await p.evaluate(() => navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then(r => r.length === 0) : true));
  await p.goto(base + '#/conta/criar'); await p.waitForTimeout(400);
  await p.fill('#ct-nome', 'Bia Loja'); await p.fill('#ct-email', 'bia' + t + '@e2e.com'); await p.fill('#ct-senha', 'senhaforte1');
  await p.check('#ct-aceite'); await p.click('#ct-ok'); await p.waitForTimeout(1500);
  ok('Minha conta no app nativo sem campo de código', !(await p.$('#cd-cod')));
  await p.goto(base + '#/conta/assinar'); await p.waitForTimeout(1000);
  const botoes = await p.$$('.lj-btn');
  ok('Assinar mostra os planos da loja', botoes.length === 2 && /R\$ 29,90/.test(await p.textContent('.lj-prod')) && /por ano/.test(await p.textContent('.lj-prod')));
  ok('Sem pagamento por fora da loja (Asaas/Hotmart)', !(await p.$('#ct-cpf')) && !/Hotmart|Kiwify|Pix/.test(await p.textContent('#app')));
  ok('Texto de renovação automática e Restaurar compras', /renovação automática/.test(await p.textContent('.lj-legal')) && !!(await p.$('#lj-rest')));
  await shot(p, 'v28-loja');
  await botoes[0].click(); await p.waitForTimeout(3000);
  ok('Compra libera o Premium e volta para a conta', (await p.evaluate(() => location.hash)) === '#/conta' && /Premium/.test(await p.textContent('.ct-card')), await p.evaluate(() => location.hash));
  ok('Mostra Google Play e link para gerenciar', /via Google Play/.test(await p.textContent('#app')) && !!(await p.$('a[href="https://play.google.com/store/account/subscriptions"]')));
  await shot(p, 'v28-loja-premium');
  await p.goto(base + '#/ciencia'); await p.waitForTimeout(500);
  ok('Base científica liberada após a compra', !(await p.$('.pw')));

  // iOS: compra cancelada pelo usuário não mostra erro
  const q = await app('ios', true);
  await q.goto(base + '#/conta/criar'); await q.waitForTimeout(800);
  await q.fill('#ct-nome', 'Caio iOS'); await q.fill('#ct-email', 'caio' + t + '@e2e.com'); await q.fill('#ct-senha', 'senhaforte1');
  await q.check('#ct-aceite'); await q.click('#ct-ok'); await q.waitForTimeout(1500);
  await q.goto(base + '#/conta/assinar'); await q.waitForTimeout(1000);
  ok('iOS cita a App Store', /App Store/.test(await q.textContent('.lj-legal')));
  await q.click('.lj-btn'); await q.waitForTimeout(800);
  ok('Compra cancelada não mostra erro e continua gratuito', !(await q.$('#ct-msg .alert.bad')) && (await q.evaluate(() => location.hash)) === '#/conta/assinar');
  ok('Sem estouro de largura', !(await q.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));

  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
