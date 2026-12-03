# Publicar o servidor do Plantonista

Este guia coloca no ar o servidor de contas e assinaturas, junto com o app web, num endereço próprio com HTTPS.

## Hospedagem escolhida: Render

**Por que o Render:**
- Lê o repositório do GitHub e publica sozinho a cada atualização. O arquivo `render.yaml` já deixa tudo configurado.
- Oferece banco PostgreSQL gerenciado, com backup automático nos planos pagos.
- Dá HTTPS grátis, inclusive no seu domínio.
- Não exige servidor para administrar.

**Pontos de atenção:**
- **Região:** o Render não tem região no Brasil. A mais próxima é Virginia (EUA), com resposta de ~0,1 s a mais, o que não é perceptível no app.
- **LGPD:** isso é transferência internacional de dados (LGPD, art. 33). Precisa constar na política de privacidade.
- **Pagamento:** em dólar, com cartão de crédito internacional.

## Quanto custa

| Item | Plano | Custo |
|---|---|---|
| Servidor (Render Web Service) | Starter (0,5 CPU, 512 MB) | US$ 7/mês |
| Banco PostgreSQL (Render) | Basic-256mb | US$ 6/mês + disco (~US$ 0,30 por GB/mês; 1 GB é suficiente no início) |
| E-mail (Brevo) | Gratuito, até 300 e-mails/dia | R$ 0 |
| Domínio `.com.br` (registro.br) | anual | ~R$ 40/ano |
| **Total** | | **~US$ 13,30/mês (cerca de R$ 75–85, conforme o dólar) + domínio** |

> Preços consultados em dezembro/2026. Confira em render.com/pricing antes de contratar.
>
> **Quando crescer:** o próximo passo é o banco Basic-1gb (~US$ 19/mês) e o servidor Standard (US$ 25/mês). Isso só deve ser necessário com milhares de usuários ativos.

## O que você precisa criar

| # | O quê | Onde | Para quê |
|---|---|---|---|
| 1 | Conta no **Render** (entrar com o GitHub) | render.com | Hospedar servidor e banco |
| 2 | **Domínio** (ex.: `plantonista.com.br`) | registro.br | Endereço oficial do app |
| 3 | Conta no **Brevo** e domínio verificado nele | brevo.com | Enviar "Esqueci a senha" e "Confirme seu e-mail" |
| 4 | Contas de pagamento (Hotmart, Kiwify, Asaas, RevenueCat) | painel de cada uma | Liberar o Premium automaticamente. Pode ficar para depois do servidor estar no ar. |

**Você não precisa me passar nenhuma senha ou chave.** Elas são digitadas por você direto no painel do Render, ficam só lá como variáveis de ambiente e nunca vão para o repositório.

Só me diga:
- o domínio escolhido;
- o endereço que o Render gerar (ex.: `plantonista.onrender.com`), para eu configurar o app nativo.

## Passo a passo

### 1. Publicar no Render (uns 15 minutos)

1. Em render.com, clique em **New → Blueprint**.
2. Escolha o repositório `dotnetcore-docs-hello-world` e o branch com o código mais recente (hoje: `claude/nurse-app-development-8iz78k`).
   - O Render lê o `render.yaml` e mostra o que vai criar: o serviço `plantonista` e o banco `plantonista-db`.
3. Preencha os campos pedidos:

| Campo | O que colocar |
|---|---|
| `App__UrlBase` | Por enquanto, `https://plantonista.onrender.com`. Troque depois do passo 3. |
| `Admin__Emails` | Seu e-mail. Ele ganha o painel **Administração** depois de confirmado. |
| `Email__Usuario` | Login SMTP do Brevo (passo 2). Pode deixar em branco e preencher depois. |
| `Email__Senha` | Chave SMTP do Brevo (passo 2). Pode deixar em branco e preencher depois. |
| `Email__Remetente` | Ex.: `nao-responda@seudominio.com.br` |

4. Clique em **Apply**. A primeira publicação leva uns 5–10 minutos.
5. Teste abrindo `https://plantonista.onrender.com/saude`. Deve aparecer `{"ok":true}`, o que confirma servidor e banco funcionando.
6. Abra `https://plantonista.onrender.com/`. O app abre.

### 2. E-mail (Brevo)

1. Crie a conta em brevo.com.
2. Em **Senders, Domains & Dedicated IPs → Domains**, adicione seu domínio.
3. Copie os registros DNS que o Brevo mostrar (DKIM, SPF e DMARC) e cadastre no registro.br, em **DNS**.
   - Sem isso, os e-mails caem no spam.
4. Em **SMTP & API → SMTP**, gere uma chave SMTP.
5. No Render, em **plantonista → Environment**, preencha:
   - `Email__Usuario`: o login que aparece no Brevo;
   - `Email__Senha`: a chave gerada;
   - `Email__Remetente`.
6. Salve. O Render reinicia sozinho.
7. Teste no app: **Minha conta → Esqueci a senha**.

### 3. Domínio próprio

1. No Render, em **plantonista → Settings → Custom Domains**, adicione `app.seudominio.com.br`.
2. No registro.br, crie o registro **CNAME** `app` apontando para o endereço que o Render indicar.
3. Aguarde o HTTPS ficar verde no Render (minutos a algumas horas).
4. Troque `App__UrlBase` para `https://app.seudominio.com.br`.

### 4. Sua conta de administrador

1. No app, crie a conta com o e-mail que você colocou em `Admin__Emails`.
2. Use **Esqueci a senha** uma vez para confirmar o e-mail.
   - O painel de administração só abre com o e-mail confirmado.
3. O menu **Administração** aparece em **Minha conta**.

### 5. Pagamentos (quando for abrir as vendas)

1. Em **Environment**, adicione as variáveis de `contas-e-assinaturas.md`: Hotmart, Kiwify, Asaas, RevenueCat e `Assinatura__PrecoMensal`.
2. Cadastre os webhooks em cada plataforma com o seu domínio (tabela "Endereços para cadastrar nas plataformas").
3. Faça uma venda de teste em cada plataforma e confira o status em **Minha conta**.

### 6. App nativo (Android/iOS)

Gere o app apontando para o servidor:

```bash
ENFCALC_API_BASE=https://app.seudominio.com.br node app-nativo/preparar.js
```

Veja `publicacao-nas-lojas.md`.

## O que o servidor já faz para rodar em produção

- **Banco:**
  - Aceita a conexão do Render no formato `postgres://…` e escolhe o PostgreSQL sozinho.
  - As tabelas são criadas na primeira execução.
- **Sessões:** as chaves que protegem as sessões ficam guardadas no banco. Um novo deploy não desconecta ninguém nem invalida links de "Esqueci a senha".
- **Proxy da hospedagem:**
  - O servidor entende que está atrás do proxy: HTTPS correto e cookies seguros.
  - O limite de tentativas de login conta por IP real do usuário.
- **Verificação de saúde:** `/saude` (o Render usa para saber se o app está no ar).
- **Contêiner:** roda sem privilégios de administrador (usuário `app`).

## Cuidados

- **Backup:**
  - O Render faz backup automático do banco nos planos pagos; confira o período de retenção no painel (**plantonista-db → Recovery**).
  - Uma vez por mês, baixe um backup manual (**Export**) e guarde fora do Render.
- **Nunca** coloque chaves, senhas ou tokens no repositório, em print ou em conversa. Só no painel do Render.
- **Mudanças no banco:** hoje as tabelas são criadas só quando o banco está vazio (`EnsureCreated`). Antes da primeira mudança de tabela com o app já em uso, é preciso adotar migrations do EF Core. Eu faço isso quando chegar a hora.
- **Gratuito:** o plano free do Render "dorme" após 15 minutos parado, e o banco free expira em 30 dias. Não use em produção.

## Alternativas

| Opção | Custo aproximado | Quando faz sentido |
|---|---|---|
| Railway | US$ 5/mês + uso (~US$ 10–20) | Parecido com o Render; também usa o `Dockerfile.linux` |
| Azure App Service B1 + PostgreSQL Flexible | ~US$ 13 + ~US$ 15/mês | Tem região em São Paulo (dados no Brasil) |
| VPS no Brasil (com Coolify ou Docker) | R$ 30–60/mês | Mais barato, mas você administra servidor, atualizações e backup |

Para qualquer uma, a configuração é a mesma:
- variáveis de ambiente de `contas-e-assinaturas.md`;
- `ConnectionStrings__EnfCalc` com a URL do PostgreSQL;
- `/saude` como verificação.
