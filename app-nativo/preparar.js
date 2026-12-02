// Prepara a pasta www/ do app nativo a partir do PWA (wwwroot/enfermagem) e grava a configuração do app.
// Variáveis de ambiente:
//   ENFCALC_API_BASE    endereço do servidor oficial, ex.: https://app.enfcalc.com.br  (obrigatório para contas e assinatura)
//   RC_ANDROID_KEY      chave PÚBLICA do RevenueCat para Android (goog_...)
//   RC_IOS_KEY          chave PÚBLICA do RevenueCat para iOS (appl_...)
// As chaves públicas do RevenueCat são feitas para ir dentro do app; a chave SECRETA fica só no servidor.
'use strict';
const fs = require('fs');
const path = require('path');

const origem = path.join(__dirname, '..', 'wwwroot', 'enfermagem');
const destino = path.join(__dirname, 'www');
const api = (process.env.ENFCALC_API_BASE || '').trim().replace(/\/+$/, '');
if (api && !/^https:\/\//.test(api)) { console.error('ENFCALC_API_BASE precisa começar com https://'); process.exit(1); }

fs.rmSync(destino, { recursive: true, force: true });
fs.cpSync(origem, destino, { recursive: true, filter: (f) => !/[\\/](screenshots)([\\/]|$)/.test(f) });
fs.rmSync(path.join(destino, 'sw.js'), { force: true }); // no app nativo os arquivos já estão no pacote

const config = { apiBase: api, revenueCatAndroid: process.env.RC_ANDROID_KEY || '', revenueCatIos: process.env.RC_IOS_KEY || '' };
fs.writeFileSync(path.join(destino, 'js', 'config-app.js'), '// gerado por app-nativo/preparar.js\nwindow.ENFCALC = ' + JSON.stringify(config, null, 2) + ';\n');

const idx = path.join(destino, 'index.html');
let html = fs.readFileSync(idx, 'utf8');
const ancora = '<script defer src="js/conta.js"></script>';
if (!html.includes(ancora)) { console.error('index.html mudou: não achei o script conta.js'); process.exit(1); }
html = html.replace(ancora, '<script defer src="js/config-app.js"></script>\n  ' + ancora);
fs.writeFileSync(idx, html);

console.log('www/ pronto.', api ? 'Servidor: ' + api : 'ATENÇÃO: sem ENFCALC_API_BASE o app abre em modo demonstração (tudo liberado).');
if (!config.revenueCatAndroid && !config.revenueCatIos) console.log('ATENÇÃO: sem chaves do RevenueCat a tela Assinar mostra "disponível em breve".');
