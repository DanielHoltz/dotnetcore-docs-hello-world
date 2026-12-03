# Programa de indicação, liberação de acesso e códigos de acesso

Este guia explica como funciona o programa de parceiros do Plantonista e como operar o painel do administrador.

## Visão geral

| Recurso | Para quê | Onde |
|---|---|---|
| **Código de parceiro** (ex.: `JULIA10`) | A pessoa divulga o app. Quem assina pelo código ganha desconto. O parceiro ganha um percentual de cada mensalidade. | Administração → Parceiros |
| **Painel do parceiro** | O parceiro vê o código, o link, os indicados, as comissões e o saldo. | App → Minha conta → Programa de indicação (`#/indicacao`) |
| **Liberar acesso** | Dar Premium a um e-mail por X dias ou sem prazo (cortesia, influenciador, banca, parceria). | Administração → Acessos |
| **Códigos de acesso** (`ENF-XXXX-XXXX`) | Lotes de códigos que liberam X dias de Premium (eventos, sorteios, turmas, parceiros). | Administração → Acessos |

## Como o parceiro entra no programa

1. O parceiro cria uma conta comum no Plantonista.
2. Em **Administração → Parceiros**, você cadastra:
   - o código: 3 a 20 letras, números ou hífen (não pode começar com `ENF-`);
   - o e-mail da conta;
   - a comissão (%);
   - o desconto ao cliente (%);
   - os meses com comissão: 0 = enquanto o indicado pagar;
   - a chave Pix;
   - opcionalmente, o Wallet ID do Asaas.
3. O parceiro passa a ver **Programa de indicação** em Minha conta, com:
   - o link `https://SEU-DOMINIO/enfermagem/?ref=CODIGO`;
   - um botão de WhatsApp e o botão de copiar.

Você pode editar a comissão, o desconto e o Pix depois, ou pausar o código. O código em si não muda. Para trocar o código, crie outro parceiro.

## Como o cliente usa o código

- **Pelo link:** o app guarda o código por 60 dias. No cadastro aparece "Indicação: CODIGO", e a conta fica ligada ao parceiro.
- **Digitando:** em Minha conta → **Tenho um código**, ou no campo "Código de indicação" da tela Assinar.

**Regras:**
- Vale o primeiro código usado; ele não muda depois.
- Ninguém usa o próprio código.
- Só vale para quem ainda não tem assinatura pelo Asaas.

**Desconto:** a mensalidade da assinatura no Asaas é criada já com o desconto, e o desconto vale para todas as cobranças daquela assinatura.

## Comissões

**Quando nasce:** cada pagamento confirmado no Asaas (`PAYMENT_CONFIRMED`/`PAYMENT_RECEIVED`) de um cliente indicado gera uma comissão. Os dois eventos do mesmo pagamento contam uma vez só.

**Base de cálculo:**
- Padrão: valor **líquido**, já sem a tarifa do Asaas.
- Para usar o valor bruto, defina `Indicacao__BaseComissao=bruto`.

**Prazo de liberação:**
- A comissão fica "A liberar" por **30 dias**, que é o prazo de reembolso e chargeback.
- Depois disso, vira "Disponível".
- O prazo muda com `Indicacao__DiasLiberacao`.

**Reembolso ou chargeback:**
- Antes do pagamento ao parceiro: a comissão daquela mensalidade é cancelada.
- Depois do pagamento: é lançado um desconto (valor negativo) no próximo pagamento.

**Pagamento manual por Pix** (padrão):
1. Uma vez por mês, abra **Administração → Comissões** e baixe a planilha CSV, que já traz a chave Pix.
2. Faça o Pix do valor "Disponível" de cada parceiro.
3. Em **Parceiros**, toque em **Marcar como pago**.

**Split automático pelo Asaas** (opcional):
- Ative com `Indicacao__SplitAsaas=true` e cadastre o Wallet ID do parceiro (ele precisa ter conta no Asaas).
- As novas assinaturas são criadas com split: o Asaas repassa o percentual direto ao parceiro, e o painel mostra "Via Asaas".
- No split, o percentual incide sobre o valor líquido e vale enquanto a assinatura existir; o limite de meses não se aplica.
- Teste no sandbox antes de ativar.

**Hotmart e Kiwify:** use o programa de afiliados das próprias plataformas. O código do Plantonista vale para as assinaturas feitas no app (Asaas).

## Liberar acesso e códigos de acesso

- **Liberar acesso:**
  - Informe o e-mail e os dias (0 = sem prazo).
  - Vale para a conta com aquele e-mail, criada antes ou depois.
  - **Revogar** remove apenas o que foi liberado manualmente ou por código. Assinaturas pagas não são afetadas.
- **Códigos de acesso:** gere de 1 a 200 por vez e defina:
  - os dias de Premium;
  - os usos por código (1 = individual; mais de 1 = código coletivo, por exemplo para uma turma);
  - uma data limite opcional.
- Cada pessoa usa o mesmo código só uma vez. Um código desativado deixa de funcionar para novos resgates.

## Quem é administrador

O administrador é definido em `Admin__Emails`: um ou mais e-mails, separados por vírgula. Para ativar:

1. Crie a conta com esse e-mail.
2. Use **"Esqueci a senha"** uma vez. O link recebido confirma que o e-mail é seu, e só então o painel **Administração** aparece em Minha conta.

A chave `Admin__Chave` continua valendo para chamadas por `curl` (cabeçalho `X-Admin-Chave`).

## Configuração (variáveis de ambiente)

| Variável | Padrão | Para quê |
|---|---|---|
| `Admin__Emails` | — | E-mails de administrador. |
| `Indicacao__ComissaoPadrao` | 30 | Comissão sugerida para novos parceiros (%). |
| `Indicacao__DescontoPadrao` | 10 | Desconto sugerido ao cliente (%). |
| `Indicacao__DiasLiberacao` | 30 | Dias até a comissão ficar disponível. |
| `Indicacao__BaseComissao` | liquido | `liquido` ou `bruto`. |
| `Indicacao__SplitAsaas` | false | Split automático para parceiros com Wallet ID. |

> **Banco de dados:** o schema é criado na primeira execução. Um banco criado antes desta versão não ganha as tabelas novas sozinho. Como ainda não há produção, basta apagar o arquivo `.db` de teste. Antes de abrir as vendas, adote migrations do EF Core.

## Privacidade (LGPD)

- O parceiro vê só os e-mails **mascarados** (ex.: `an***@gmail.com`), a data e os valores, nunca o nome completo, o CPF ou o e-mail inteiro.
- Os dados do parceiro guardados no banco são nome, chave Pix e Wallet ID. Inclua o programa de indicação na política de privacidade.

## Minuta de regulamento para parceiros (revisar com advogado e contador)

1. **Adesão:** o parceiro é convidado pelo Plantonista e recebe um código pessoal e intransferível.
2. **Comissão:**
   - O parceiro recebe o percentual combinado sobre o valor líquido de cada mensalidade efetivamente paga por clientes que usaram seu código, pelo período combinado.
   - Não há comissão sobre pagamentos estornados, reembolsados ou contestados.
3. **Pagamento:**
   - A comissão fica disponível 30 dias após o pagamento do cliente e é paga mensalmente por Pix, a partir de um valor mínimo a definir.
   - O parceiro é responsável pelos tributos sobre o que recebe. Pode ser exigida nota fiscal (MEI) ou RPA.
4. **Divulgação proibida:**
   - spam;
   - anúncios com a marca Plantonista sem autorização;
   - promessas falsas;
   - uso do app como substituto de prescrição ou de protocolo institucional;
   - autoindicação ou cadastros falsos.
5. **Suspensão:** o Plantonista pode pausar o código e reter comissões em caso de fraude ou violação destas regras.
6. **Alterações:** percentuais e regras podem mudar com aviso prévio de 30 dias. As comissões já geradas são mantidas.
7. **Dados:** o parceiro não recebe dados pessoais dos clientes, apenas indicadores mascarados.

## Limites atuais

- **Autoindicação:** é impedida pela conta. Se o parceiro usar outro e-mail, a fraude só aparece na auditoria manual. Fique atento a padrões estranhos, como muitos cadastros sem pagamento ou reembolsos.
- **Confirmação de e-mail:** os clientes ainda não confirmam o e-mail no cadastro. Isso já afetava as assinaturas e é recomendado antes da venda.
