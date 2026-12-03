# Contas e assinaturas do Plantonista

Este guia explica como o login e as assinaturas funcionam e o que configurar para começar a vender.

## Como funciona

- **Contas** ficam no servidor ASP.NET Core deste repositório (ASP.NET Core Identity).
  - A senha é guardada só como *hash*, nunca em texto.
  - O login usa cookie `HttpOnly`, `Secure` e `SameSite=Strict`.
  - Há bloqueio após 5 tentativas erradas e limite de requisições por IP.
- **O acesso premium fica ligado ao e-mail da compra.** Quando um aviso de venda (webhook) chega, o servidor registra a assinatura para aquele e-mail. Quem cria a conta com o mesmo e-mail recebe o acesso, antes ou depois da compra.
  - Assim funciona a "migração" de quem comprou na Hotmart, Kiwify ou Eduzz: não há senha antiga para levar. A pessoa cria a conta (ou usa "Esqueci a senha") com o e-mail da compra.
- **Grátis (plano bem básico, para estimular a assinatura):** Modo PCR, PCR pediátrica, códigos de emergência (Sepse, AVC, IAM, Trauma), 3 calculadoras (gotejamento, regra de três, conversão) e a Escala de Glasgow. As listas (calculadoras, bulário, protocolos, escalas, POPs) continuam visíveis como vitrine, com cadeado nos itens pagos.
- **Premium:** todo o resto — bulário completo com fichas, todas as calculadoras e infusões, intubação, UTI e ventilação, protocolos, escalas, POPs, aplicação de medicamentos, plantão (agenda, SBAR, atendimento, maletas), Base técnico-científica e Simulação e treino. A lista fica em `wwwroot/enfermagem/js/conta.js` (`GRATIS` e `GRATIS_ITENS`) e pode ser ajustada em um só lugar.
- **Sem servidor de contas** (GitHub Pages, demonstração, testes), o app roda em **modo demonstração**, com tudo liberado.
- **Offline:** vale o último status verificado por até 14 dias, dentro da validade da assinatura mais 3 dias de carência.

## Programa de indicação e liberação de acesso

Códigos de parceiro com comissão e desconto, painel do parceiro, liberação de acesso por e-mail e códigos de acesso `ENF-XXXX-XXXX`: veja [programa-de-indicacao.md](programa-de-indicacao.md).

## Status da assinatura

| Status | Significado | Acesso |
|---|---|---|
| `ativa` | pagamento confirmado | até a data de validade (+ 3 dias de carência); sem data = vitalício |
| `atrasada` | cobrança em atraso | até a validade + carência |
| `encerrando` | renovação cancelada | até o fim do período já pago |
| `cancelada` | reembolso ou chargeback | bloqueado na hora |

## Configuração (variáveis de ambiente — nunca coloque segredos no repositório)

| Variável | Para quê |
|---|---|
| `ConnectionStrings__EnfCalc` | Banco. SQLite por padrão (`Data Source=enfcalc.db`). Em produção, PostgreSQL. |
| `Banco__Provedor` | `postgres` para usar PostgreSQL. |
| `App__UrlBase` | Endereço público do app, para o link de redefinição de senha (ex.: `https://app.enfcalc.com.br`). |
| `Email__Host`, `Email__Porta`, `Email__Usuario`, `Email__Senha`, `Email__Remetente` | SMTP para o e-mail de "Esqueci a senha". **Sem isso a redefinição não chega ao cliente.** |
| `Hotmart__Hottok` | Hottok da conta Hotmart (valida o webhook). |
| `Hotmart__LinkCompra` | Link da página de vendas (aparece na tela "Assinar"). |
| `Kiwify__Token` | Token do webhook da Kiwify (valida a assinatura HMAC). |
| `Kiwify__LinkCompra` | Link do checkout Kiwify. |
| `Asaas__ApiKey` | Chave da API do Asaas (assinatura direta no app). |
| `Asaas__Url` | `https://api.asaas.com/v3/` em produção; o padrão é o sandbox. |
| `Asaas__WebhookToken` | Token cadastrado no webhook do Asaas. |
| `Assinatura__PrecoMensal` | Preço mensal (ex.: `29.90`). Sem preço, a assinatura direta fica desligada. |
| `Assinatura__DiasPadrao` | Dias de acesso por ciclo quando o provedor não informa a próxima cobrança (padrão 31). |
| `Admin__Chave` | Chave longa e aleatória para importar clientes por planilha. |
| `RevenueCat__ApiKeySecreta`, `RevenueCat__WebhookAuth` | Assinatura dentro dos apps da Google Play e da App Store (ver `publicacao-nas-lojas.md`). |
| `Admin__Emails` | E-mails de administrador (painel **Administração** no app, após confirmar o e-mail pelo “Esqueci a senha”). |

## Endereços para cadastrar nas plataformas

| Plataforma | URL do webhook | Eventos |
|---|---|---|
| Hotmart (webhook 2.0) | `https://SEU-DOMINIO/api/webhooks/hotmart` | compra aprovada/completa, atrasada, cancelada, reembolsada, chargeback, protesto, cancelamento de assinatura |
| Kiwify | `https://SEU-DOMINIO/api/webhooks/kiwify` | compra aprovada, reembolso, chargeback, assinatura renovada/atrasada/cancelada |
| RevenueCat (Google Play e App Store) | `https://SEU-DOMINIO/api/webhooks/revenuecat` | todos (o servidor usa compra, renovação, cancelamento, reembolso, falha de cobrança e expiração) |
| Asaas | `https://SEU-DOMINIO/api/webhooks/asaas` | `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`, `PAYMENT_REFUNDED`, `PAYMENT_CHARGEBACK_REQUESTED`, `SUBSCRIPTION_DELETED`, `SUBSCRIPTION_INACTIVATED` |

Ao ligar cada webhook, faça uma venda de teste e confira se o status aparece em "Minha conta". Nomes de eventos e campos podem mudar; confira no painel de cada plataforma.

## Importar quem já comprou (Hotmart/Kiwify/Eduzz)

1. Exporte a lista de compradores ativos da plataforma.
2. Monte um CSV com o cabeçalho `email,nome,provedor,referencia,validoAte`.
   - `provedor`: `hotmart`, `kiwify`, `eduzz` ou `manual`.
   - `validoAte`: data no formato `AAAA-MM-DD`; vazio = sem prazo.
3. Envie a planilha para o servidor:

```bash
curl -X POST https://SEU-DOMINIO/api/admin/importar \
  -H "X-Admin-Chave: $ADMIN_CHAVE" -H "X-EnfCalc: 1" \
  --data-binary @clientes.csv
```

A resposta informa quantos foram importados e quais linhas têm erro. Depois, avise os clientes para criarem a conta no Plantonista com o e-mail da compra.

> **Eduzz:** por enquanto, só por importação de planilha. O webhook automático pode ser adicionado no mesmo padrão dos outros.

## Hospedagem recomendada

Passo a passo, custos e o que criar: **`publicar-servidor.md`** (Render + PostgreSQL + Brevo, já configurado em `render.yaml`).

| Variável extra | Para quê |
|---|---|
| `PORT` | Porta informada pela hospedagem (Render, Railway e Fly definem sozinhos). Sem ela, a porta é a 8080 do `Dockerfile.linux`. |
| `Proxy__Ativo` | `true` (padrão fora do ambiente de desenvolvimento): usa o IP e o HTTPS informados pelo proxy da hospedagem. Use `false` só se o servidor ficar exposto direto na internet. |
| `Proxy__Saltos` | Quantos proxies confiáveis ficam na frente do app (padrão 1). |

## LGPD

- **Dados guardados:** nome, e-mail, data do aceite dos termos e status da assinatura. O CPF é enviado ao Asaas na assinatura direta e não fica no banco do Plantonista.
- **Exclusão:** o titular exclui a própria conta em "Minha conta" (exige a senha).
- **Antes de abrir as vendas:**
  - publicar a política de privacidade e os termos de uso definitivos;
  - indicar o encarregado (DPO);
  - revisar com um advogado (há minutas em `docs/`).

## Limite atual (próxima etapa)

O bloqueio das áreas premium acontece **no app**. Quem tiver conhecimento técnico consegue abrir esses arquivos sem assinar.

Para proteção completa, a próxima etapa é o servidor entregar o conteúdo premium só para quem tem assinatura ativa. Isso inclui:
- os arquivos de conteúdo da Base científica, da Simulação e do Estudo;
- o cache offline desses arquivos depois do login.

## Testes

- `cd tests/servidor && dotnet test` — regras, webhooks, API, indicação e códigos de acesso (27 testes).
- `npm test` — regras de acesso no app.
- `node tests/e2e/conta.js` — fluxo completo no navegador com o servidor rodando (`BASE` e `HOTTOK`).
- `node tests/e2e/loja.js` — assinatura pela Google Play/App Store simulando o app nativo (servidor com `RevenueCat__WebhookAuth="Bearer rc-e2e" RevenueCat__AceitarSandbox=true`).
- `node tests/e2e/indicacao.js` — admin, parceiro, link de indicação e códigos de acesso (servidor com `Admin__Emails=dono@e2e.com Admin__ExigirEmailConfirmado=false Assinatura__PrecoMensal=29.90`).
