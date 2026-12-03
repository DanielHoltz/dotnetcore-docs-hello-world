# Publicação na Google Play e na App Store (com assinatura pelo app)

## Como fica a venda em cada canal

| Onde a pessoa usa | Como ela assina | Quem cobra | Taxa aproximada |
|---|---|---|---|
| **Site / PWA** (navegador) | Tela **Assinar**: Pix, cartão ou boleto pelo **Asaas**; ou link da Hotmart/Kiwify | Asaas / Hotmart / Kiwify | taxa do meio de pagamento |
| **App Android** (Google Play) | Tela **Assinar** com os planos da **Google Play** (Play Billing) | Google | 15% em assinaturas |
| **App iPhone** (App Store) | Tela **Assinar** com os planos da **App Store** (compra no app) | Apple | 15% (Small Business Program, até US$ 1 milhão/ano) |

A **conta é a mesma em todos os lugares**. Quem assina no site entra no app e já tem o Premium, e quem assina no app também tem acesso no site.

Isso é permitido pelas regras das lojas: é um serviço multiplataforma com login. O que **não** é permitido dentro dos apps das lojas é oferecer, ou fazer propaganda de, outro jeito de pagar.

Por isso o app nativo esconde automaticamente:
- o pagamento pelo Asaas;
- os links da Hotmart/Kiwify e os textos "Comprou na Hotmart…";
- o campo **"Tenho um código"**. A Apple proíbe liberar conteúdo com códigos próprios; os códigos continuam valendo no site.

O app nativo mostra:
- os planos da loja, com o preço que a loja informa;
- o botão **Restaurar compras**;
- o texto de renovação automática;
- o link para gerenciar a assinatura na loja.

### Pagamento alternativo no Brasil

**Apple:** desde 2026 a Apple permite, no Brasil, pagamento alternativo e link para o site. Mesmo assim cobra comissão (cerca de 15% no link externo), proíbe o link para menores de 18 anos, e essas compras não aparecem em "Assinaturas" do iPhone.

**Google:** a Google tem programas de faturamento alternativo, mas a situação para o Brasil precisa ser conferida no Play Console.

**Recomendação:** para um desenvolvedor pequeno, a economia é quase nenhuma e o trabalho é maior. Use o sistema de cada loja e deixe Pix e boleto para o site.

## ⚠️ Antes de tudo: exigências para apps de saúde

1. **Conta de organização (CNPJ) nas duas lojas.**
   - A Google Play exige conta de *organização* para apps de saúde/medicina.
   - A Apple (diretriz 5.1.1(ix)) pede que apps de saúde sejam enviados por uma pessoa jurídica que preste o serviço, não por pessoa física.
   - Você vai precisar do **D-U-N-S** da empresa: é gratuito e a Apple orienta como pedir.
2. **Calculadoras de dose na App Store (diretriz 1.4.2).** A Apple só aceita calculadoras de dose de medicamentos que venham de:
   - fabricante;
   - hospital;
   - universidade;
   - plano de saúde;
   - farmácia ou outra entidade aprovada;
   - ou que tenham aprovação de um órgão regulador (FDA ou equivalente).

   **Este é o maior risco de reprovação no iPhone.** Caminhos possíveis:
   - publicar pela conta de uma instituição parceira (hospital, universidade, faculdade de enfermagem);
   - obter o enquadramento na Anvisa (ver `regulatorio-e-lgpd.md`);
   - se for preciso, publicar no iPhone uma versão sem as calculadoras de dose.
3. **Declarações de saúde.**
   - Na Google Play, preencha o formulário *Health apps* (Conteúdo do app).
   - Se o app não for dispositivo médico regulado, a descrição precisa dizer que ele **não é dispositivo médico e não diagnostica nem trata**.
   - A ficha deve deixar claro que é ferramenta de **apoio** para profissionais.
4. **Validação clínica** registrada pelo conselho editorial antes do envio.

## Peças que já estão prontas no repositório

**App nativo (`app-nativo/`):**
- Projeto Capacitor (Android e iOS), com os arquivos do app **dentro do pacote**: abre offline e não é "só um site".
- O comando `preparar.js` copia o app de `wwwroot/enfermagem` e grava o `js/config-app.js` com:
  - o endereço do servidor;
  - as chaves públicas do RevenueCat.
- `CapacitorHttp` e `CapacitorCookies` estão ligados: o login funciona com o servidor oficial (cookie seguro).

**App web:**
- `wwwroot/enfermagem/js/loja.js`: compra, restauração e lista de planos via **RevenueCat**. O RevenueCat valida os recibos da Google e da Apple em um só lugar.

**Servidor:**
- `POST /api/webhooks/revenuecat`: compra, renovação, cancelamento, reembolso e falha de cobrança atualizam o Premium da conta.
- `POST /api/conta/loja/sincronizar`: logo depois da compra, consulta o RevenueCat e libera na hora.

**Testes:**
- `tests/servidor/LojasTests.cs`;
- `tests/e2e/loja.js`: simula o app nativo no navegador.

## Passo a passo

### 1. RevenueCat (gratuito até um faturamento mensal; confira os planos no site)
1. Crie o projeto **Plantonista** e adicione os dois apps:
   - Android: pacote `br.com.plantonista.app`;
   - iOS: bundle `br.com.plantonista.app`.
   - Troque o id em `app-nativo/capacitor.config.json` se quiser outro. Ele não muda depois de publicado.
2. Crie o **entitlement** `premium`.
3. Cadastre os produtos (iguais aos das lojas, passo 2) e ligue-os ao `premium`:
   - `plantonista_premium_mensal`;
   - `plantonista_premium_anual`.
4. Crie uma **offering** padrão com os pacotes Mensal e Anual.
5. Configure o **webhook**:
   - URL: `https://SEU-DOMINIO/api/webhooks/revenuecat`;
   - cabeçalho Authorization: um valor longo e aleatório.
6. Copie as chaves e coloque cada uma no lugar certo:

| Chave | Onde vai |
|---|---|
| Chave **secreta** (API v1) | Servidor: `RevenueCat__ApiKeySecreta` |
| Valor do cabeçalho Authorization do webhook | Servidor: `RevenueCat__WebhookAuth` (o mesmo valor do passo 5) |
| Chaves **públicas** (`goog_…` e `appl_…`) | Variáveis do `preparar.js` |

### 2. Lojas
**Google Play Console** (conta de organização, taxa única):
1. Crie o app.
2. Em **Monetização → Assinaturas**, crie `plantonista_premium_mensal` e `plantonista_premium_anual`.
3. Crie uma *service account* e conecte no RevenueCat. O RevenueCat explica o passo a passo.
4. Use a faixa de **teste interno** e os testadores de licença.

**App Store Connect** (Apple Developer de organização, anual):
1. Aceite o contrato **Paid Apps** e preencha os dados bancários e fiscais.
2. Crie um grupo de assinaturas com os dois produtos.
3. Gere a chave de compras no app e conecte no RevenueCat.
4. Use testadores *Sandbox*.

**Preço:** nas lojas você pode cobrar um pouco mais que no site para compensar a taxa. É permitido, desde que o app não mostre o preço do site.

### 3. Gerar os apps
É preciso Android Studio para o Android e um **Mac com Xcode** para o iPhone.

```bash
cd app-nativo
npm install
export ENFCALC_API_BASE=https://SEU-DOMINIO RC_ANDROID_KEY=goog_xxx RC_IOS_KEY=appl_xxx
npm run android    # prepara, sincroniza e abre no Android Studio → Build → Generate Signed Bundle (.aab)
npm run ios        # prepara, sincroniza e abre no Xcode → ative a capability "In-App Purchase" → Archive
```

- **Ícones e tela de abertura:** use `npx @capacitor/assets generate` a partir de `wwwroot/enfermagem/icons/icon-512.png`.
- **Guarde a chave de assinatura do Android** (keystore) em local seguro. Sem ela não dá para atualizar o app.

### 4. Ficha da loja
- **Categoria:** Medicina.
- **Descrição:** ferramenta de apoio para profissionais de enfermagem, com aviso de que não substitui protocolo institucional nem prescrição.
- **Capturas de tela:** use as de `wwwroot/enfermagem/screenshots/`. Gere novas no app nativo.
- **Privacidade:**
  - **Segurança dos dados** (Google) e **Rótulos de privacidade** (Apple): declare nome, e-mail e histórico de compras. Diga que **não há rastreamento** e que os dados de pacientes ficam só no aparelho.
  - **Política de privacidade:** a URL pública é obrigatória. Use `politica-de-privacidade.md`, atualizada com as lojas e o RevenueCat.
- **Exclusão de conta:** já existe no app (Minha conta → Excluir). A Google pede também um link web para isso.
- **Conta de demonstração para a revisão:** crie uma conta e libere o Premium em **Administração → Acessos** (sem prazo). Informe e-mail e senha nas notas de revisão.

## Configuração do servidor (variáveis novas)

| Variável | Para quê |
|---|---|
| `RevenueCat__ApiKeySecreta` | Consultar a assinatura logo após a compra no app. |
| `RevenueCat__WebhookAuth` | Valor exato do cabeçalho Authorization do webhook. |
| `RevenueCat__Entitlement` | Padrão `premium`. |
| `RevenueCat__AceitarSandbox` | `true` só durante os testes das lojas; em produção, `false`. |

## Limites e cuidados
- **Programa de indicação:** a comissão e o desconto de parceiros valem só para as assinaturas feitas no site (Asaas). Nas lojas, use as ofertas e os códigos promocionais da própria Google/Apple.
- **Ainda não gerado aqui:** os apps não foram compilados neste ambiente (o SDK do Android e o Xcode não estão disponíveis). O fluxo de compra foi testado simulando o app no navegador.
- **Primeira versão:** faça a primeira em teste interno ou TestFlight. Confira no aparelho de verdade o login, a compra, a restauração e o cancelamento.
- **Bordas da tela:** o Android 15+ usa a tela inteira (edge-to-edge). Confira se a barra do topo e a barra de navegação não ficam por baixo dos ícones do sistema.
