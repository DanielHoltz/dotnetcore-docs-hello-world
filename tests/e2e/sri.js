// Sequência rápida de intubação: lidocaína como pré-tratamento opcional e no assistente de ventilação
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:8080/enfermagem/', out = process.env.SHOTS || '';
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('enfcalc.aceite', 'true'));
  const res = [], ok = (n, c, x) => res.push((c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''));

  await p.goto(base + '#/sri'); await p.waitForTimeout(600);
  await p.fill('#sri-p', '70'); await p.waitForTimeout(200);
  ok('Opção de lidocaína no pré-tratamento, desmarcada por padrão', !!(await p.$('input[name=sg-lido][value=lidocaina]')) && await p.isChecked('input[name=sg-lido][value=""]'));
  ok('Sem lidocaína, a sequência não a inclui', !/Lidocaína/.test(await p.textContent('#sri-seq')));
  await p.click('label:has(input[name=sg-lido][value=lidocaina]) span'); await p.waitForTimeout(300);
  const esc = await p.textContent('#sri-esc');
  ok('Dose de 1,5 mg/kg = 105 mg = 5,3 mL para 70 kg', /105 mg/.test(esc) && /5,3 mL/.test(esc) && /não é rotina/.test(esc));
  ok('Lidocaína entra na sequência antes do indutor', /Lidocaína 105 mg/.test(await p.textContent('#sri-seq')));
  if (out) { await p.evaluate(() => document.querySelector('input[name=sg-lido]').closest('.sec').scrollIntoView()); await p.screenshot({ path: path.join(out, 'v23-sri-lido.png') }); }
  ok('Sem estouro de largura', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));

  await p.goto(base + '#/assistente-vm'); await p.waitForTimeout(500);
  await p.fill('#avm-alt', '170'); await p.fill('#avm-peso', '70');
  await p.click('[data-med=lidocaina]'); await p.waitForTimeout(300);
  const o = await p.textContent('#avm-out');
  ok('Assistente de ventilação aceita lidocaína com bolus e alertas', /Lidocaína/.test(o) && /Bolus/.test(o) && /Não é sedativo/.test(o));

  // indicações na SRI: quando intubar, cenário clínico, indicações por droga e plano de falha
  await p.goto(base + '#/sri'); await p.waitForTimeout(600);
  const app = await p.textContent('#app');
  ok('Seção “Quando intubar” e preditores LEMON', /Quando intubar/.test(app) && /LEMON/.test(app));
  ok('Plano A-B-C-D se a intubação falhar', (await p.$$('.sri-plano > div')).length === 4 && /cricotireoidostomia/.test(app));
  ok('Cada droga escolhida mostra indicações, cautelas, início e duração', (await p.$$('#sri-esc .sri-info')).length >= 3 && /Início/.test(await p.textContent('#sri-esc')));
  await p.click('[data-cen=asma]'); await p.waitForTimeout(200);
  ok('Cenário “broncoespasmo” sugere cetamina e explica', /Cetamina/.test(await p.textContent('.sri-cen-box')) && /auto-PEEP/.test(await p.textContent('.sri-cen-box')));
  await p.click('#sri-aplicar'); await p.waitForTimeout(300);
  ok('Aplicar a sugestão marca cetamina, lidocaína e rocurônio', await p.isChecked('input[name=sg-ind][value=cetamina]') && await p.isChecked('input[name=sg-lido][value=lidocaina]') && await p.isChecked('input[name=sg-bnm][value=rocuronio]'));
  await p.click('[data-cen=hiperk]'); await p.waitForTimeout(200);
  ok('Hipercalemia: alerta de succinilcolina contraindicada', /CONTRAINDICADA/.test(await p.textContent('.sri-cen-box')));
  if (out) { await p.evaluate(() => document.getElementById('sri-cen').scrollIntoView()); await p.screenshot({ path: path.join(out, 'v24-sri-cenario.png') }); }
  ok('Sem estouro de largura (SRI completa)', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));

  // infusões e protocolos
  await p.goto(base + '#/infusao/noradrenalina'); await p.waitForTimeout(500);
  ok('Infusão mostra indicações e cuidados da droga', /Choque séptico/.test(await p.textContent('#i-ind')) && /Enfermagem/.test(await p.textContent('#i-ind')));
  await p.selectOption('#i-preset', 'dexmedetomidina'); await p.waitForTimeout(200);
  ok('Indicações mudam com a droga', /Sedação leve/.test(await p.textContent('#i-ind')));
  await p.goto(base + '#/protocolo/taquicardia'); await p.waitForTimeout(400);
  ok('Protocolo ganhou “Quando acionar”', /Quando acionar/.test(await p.textContent('#app')) && /cardioversão sincronizada/.test(await p.textContent('#app')));
  console.log(res.join('\n')); console.log('erros de página:', errs);
  await b.close();
  if (res.some(r => r.startsWith('❌')) || errs.length) process.exitCode = 1;
})();
