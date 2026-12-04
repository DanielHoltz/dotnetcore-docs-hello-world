/*
 * Plantonista — governança editorial do conteúdo.
 * CONSELHO: preencher SOMENTE com profissionais que de fato revisaram e autorizaram a publicação do nome e do registro.
 * Revisões por item continuam em revisoes.js (REVISOES), com nome, registro e data.
 * CONTATO: e-mail ou link de formulário para receber relatos de erro (deixe vazio para só copiar/compartilhar o relato).
 */
(function (root) {
  'use strict';
  var EDITORIAL = {
    versao: '2026.12.33',
    data: '2026-12-03',
    contato: '',
    conselho: [
      // { nome: 'Nome completo', funcao: 'Farmacêutico clínico', registro: 'CRF-UF 00000', area: 'Fichas de medicamentos', desde: 'AAAA-MM-DD' }
    ],
    funcoesPrevistas: ['Farmacêutico(a) clínico(a) — fichas, diluições, compatibilidade e antimicrobianos', 'Enfermeiro(a) — POPs, Processo de Enfermagem, escalas e protocolos assistenciais',
      'Médico(a) intensivista/emergencista — PCR, protocolos de emergência e doses de alta vigilância', 'Enfermeiro(a) ou médico(a) da CCIH — guia de antimicrobianos e precauções'],
    processo: ['Cada ficha, protocolo e escala recebe um revisor responsável, que confere o conteúdo com a bula brasileira (Anvisa) e as diretrizes citadas.',
      'Correções são registradas no histórico com data e versão do conteúdo.', 'Relatos de erro enviados pelo app são triados pelo conselho; erros de dose têm prioridade máxima e são corrigidos e comunicados.',
      'Revisão completa periódica (sugestão: anual) e sempre que uma diretriz de referência for atualizada.'],
    historico: [
      ['2026-12-04', '2026.12.33', 'Visual mais leve e clínico no celular e no computador: topo e menu lateral claros, painel inicial sem grade. Ilustrações animadas discretas: soro gotejando até o cateter no início (toque abre o gotejamento), ECG em Protocolos, gotas em Cálculos, pulmão respirando na UTI e checklist no Plantão. Nas calculadoras de gotejamento e tempo de infusão, a câmara pinga no ritmo calculado.'],
      ['2026-12-03', '2026.12.32', 'Urgências por sistema (choque, via aérea, cardiovascular, neurológico, metabólico, intoxicações, obstetrícia, pediatria), com filtro. Novo guia de trombólise no AVC isquêmico, IAM com supra e TEP de alto risco (dose pelo peso, contraindicações, cuidados; AHA/ASA 2019, ESO 2023, ESC 2017/2019/2023). Novo protocolo: cirrose — complicações agudas (AASLD 2021, EASL 2018, Baveno VII). Central de diluições (drogas e soluções, com solução personalizada) e modelos de texto: evoluções por cenário, encaminhamento com resumo clínico e Meus modelos em pastas.'],
      ['2026-12-03', '2026.12.31', 'Início reorganizado: chave Adulto/Pediatria (as telas de PCR, intubação, cardioversão e urgências abrem no modo escolhido), abas Conteúdo e Meu plantão e categorias em grade ou lista. Novos: conversores de unidades (mEq/mmol/mg por massa molar, gotejamento, concentrações, temperatura, pressão e exames laboratoriais), busca na CID-10 (tabela oficial do DATASUS, revisão 2008, funciona sem internet) e minha escala de plantões (calendário, padrões 12x36/24x48/24x72, horas do mês e exportação para a agenda).'],
      ['2026-12-03', '2026.12.30', 'Novo guia de cardioversão elétrica sincronizada: energia inicial por ritmo (adulto e pediatria, AHA 2020 e atualização de 2023) e checklist da equipe antes, durante e depois do choque, com horários e texto para o prontuário. Passagem de plantão por local: pacientes agrupados por setor, lista de pendências por paciente, copiar todos do local e PDF da passagem.'],
      ['2026-12-03', '2026.12.29', 'Novas páginas Por profissão: Nutrição (Lei 8.234/1991, CFN) e Atendimento pré-hospitalar (Portarias 2.048/2002 e 1.010/2012, CFM 2.110/2014). Nova escala NRS-2002 (risco nutricional) e novas calculadoras: gasto energético e proteína (Mifflin-St Jeor, Harris-Benedict, ASPEN/SCCM 2016), dieta enteral (volume e vazão), peso ideal e ajustado, perda de peso não intencional (Blackburn 1977), triagem START de múltiplas vítimas e escore de trauma revisado (RTS).'],
      ['2026-12-03', '2026.12.28', 'Um usuário só: o app não pergunta mais a área e todo o conteúdo fica aberto a qualquer profissional. A tela inicial é a mesma para todos, com a seção Por profissão (Enfermagem, Medicina, Farmácia, Fisioterapia e Estudante). O formato do texto pronto passa a ser lembrado no aparelho.'],
      ['2026-12-03', '2026.12.27', 'Nova área Fisioterapia: página própria com base legal (Decreto-Lei 938/1969, COFFITO), atalhos de ventilação, desmame, oxigenoterapia, mobilidade na UTI, funcionalidade, quedas, reabilitação cardiopulmonar e domicílio. Novas escalas MRC (força muscular) e IMS (mobilidade na UTI) e novas calculadoras: mecânica respiratória, índice de Tobin, PImáx/PEmáx previstas (Neder 1999), teste de caminhada de 6 minutos (Enright & Sherrill 1998), Timed Up and Go e frequência cardíaca de treino (Karvonen).'],
      ['2026-12-03', '2026.12.26', 'Documentos do prescritor: solicitação de exames (65 exames por grupo, outros digitados, indicação clínica, CID só com autorização, modelos), atestado de afastamento e declarações de comparecimento e de acompanhante, todos com cabeçalho do prescritor e PDF. Histórico opcional por paciente, só no aparelho e com consentimento (LGPD): repetir receitas e reabrir exames e atestados; apagar tudo a qualquer momento.'],
      ['2026-12-03', '2026.12.25', 'Receituário para consultório, pronto atendimento e alta: 70 medicamentos de uso ambulatorial (nome, concentração e forma, sem posologia sugerida), posologia montada por campos com quantidade total calculada, separação automática em receita simples, de antimicrobiano (RDC 471/2021) e de controle especial (Portaria 344/1998), aviso para Notificação de Receita A/B, impressão em PDF com cabeçalho do prescritor, modelos de prescrição, medicamentos usados recentemente e texto para enviar ao paciente. Medicamentos também agrupados por classe terapêutica.'],
      ['2026-12-03', '2026.12.24', 'Medicina e Farmácia: prescrição e validação (montar a prescrição e conferir alergia, duplicidade, interações, incompatibilidades, função renal, via exclusiva, alta vigilância e antídotos, com texto pronto por área); ajuste renal de doses com Cockcroft-Gault e estágio KDIGO; lista de alta vigilância com antídotos; novos escores HEART, TIMI, PERC, ABCD² e Centor-McIsaac; botão “Adicionar à prescrição” no preparo e na infusão contínua.'],
      ['2026-12-03', '2026.12.23', 'Checklist rápido do choque (reconhecer, estabilizar, tipo provável, tratar e reavaliar, com horários e registro); calculadora de reposição de potássio (KCl EV) com limites de concentração e velocidade por acesso; texto pronto em todas as calculadoras e no preparo para o paciente. Correção: KCl 19,1% = 2,56 mEq/mL (25,6 mEq por ampola) na ficha, como na tabela de eletrólitos.'],
      ['2026-12-03', '2026.12.22', 'Texto pronto para copiar na infusão contínua, no formato da área: Prescrição sugerida (Medicina), Resumo do preparo e da administração (Enfermagem), Resumo para validação farmacêutica (Farmácia) e Resumo do cálculo (Estudo).'],
      ['2026-12-03', '2026.12.21', 'Perfis por área: Enfermagem (enfermeiros, técnicos e auxiliares), Medicina, Farmácia e Estudante. Escolha no primeiro acesso, tela inicial personalizada e página “Para você” com o conteúdo, o checklist de início do plantão, a legislação e o estudo de cada área.'],
      ['2026-12-03', '2026.12.20', 'Novo nome: Plantonista (antes EnfCalc). Assinatura dentro dos apps da Google Play e da App Store.'],
      ['2026-12-02', '2026.12.19', 'Programa de indicação: códigos de parceiro com comissão e desconto, liberação de acesso e códigos de acesso.'],
      ['2026-12-02', '2026.12.18', 'Plano gratuito básico (emergência, 3 calculadoras e Glasgow); demais conteúdos no Premium, com cadeado na vitrine.'],
      ['2026-12-02', '2026.12.17', 'Contas e assinaturas: cadastro e login, plano gratuito/premium, Hotmart, Kiwify e Asaas, importação de clientes existentes e exclusão de conta (LGPD).'],
      ['2026-12-02', '2026.12.16', 'Indicações: intubação com “quando intubar”, preditores LEMON, cenário clínico com sugestão de drogas, indicações/cautelas/início/duração por droga, plano A-B-C-D e pós-intubação; indicações e cuidados das 15 infusões contínuas; “Quando acionar” em 34 protocolos. Pendente de revisão do conselho editorial.'],
      ['2026-12-02', '2026.12.15', 'Intubação (SRI) e assistente de ventilação: lidocaína como pré-tratamento opcional (1,5 mg/kg), com indicação, alerta de evidência fraca e contraindicações.'],
      ['2026-12-01', '2026.12.14', 'Fichas: bloco de conservação após o preparo (luz, refrigeração, uso imediato e prazos) e lista de estabilidade na Central de aplicação. Conferência com as bulas da Anvisa ainda pendente.'],
      ['2026-12-01', '2026.12.13', 'Prática: central de aplicação de medicamentos (10 vias, 9 certos, “Posso triturar?” pelas apresentações da Anvisa, agulhas, cateteres e conversões), aba “Como aplicar” em todas as fichas e 18 POPs novos (32 no total). Pendente de revisão do conselho editorial.'],
      ['2026-12-01', '2026.12.12', 'Modo prova com tempo e nota por área, calendário de estudo, baralhos de medicamentos, escalas e protocolos, resumo de trilha para PDF e backup completo do estudo.'],
      ['2026-12-01', '2026.12.11', 'Estudo: 7 trilhas guiadas, flashcards com revisão espaçada (4 baralhos), caderno de anotações, sequência de dias de estudo e ajuste do tamanho do texto.'],
      ['2026-12-01', '2026.12.10', 'Novo layout para celular, tablet e computador; EnfCalc como plataforma de prática, informação e estudo, com pilares na tela inicial e destaques do dia.'],
      ['2026-12-01', '2026.12.9', 'Base científica ampliada: 36 temas (nova área materno-infantil e qualidade/segurança) e 49 fórmulas interativas. Pendente de revisão do conselho editorial.'],
      ['2026-12-01', '2026.12.8', 'Base técnico-científica: 20 temas de fisiologia, fisiopatologia e farmacologia com o porquê de cada cuidado e referências, 27 fórmulas clínicas interativas e glossário de 61 siglas. Pendente de revisão do conselho editorial.'],
      ['2026-12-01', '2026.12.7', 'Simulação ampliada: 26 casos clínicos (todas as áreas com casos) e 120 questões de quiz (12 por área), com explicação e fonte. Material de estudo — pendente de revisão do conselho editorial.'],
      ['2026-12-01', '2026.12.6', 'Simulação e treino como área separada com menu próprio: simuladores, 12 casos clínicos interativos, quiz de 10 áreas (60 questões com explicação e fonte), progresso por área. Material de estudo — pendente de revisão do conselho editorial.'],
      ['2026-12-01', '2026.12.5', 'Simuladores e treino separados das ferramentas do plantão: área própria de Simulação e treino com visual e faixa de identificação; UTI, emergência, tela inicial e menu só com ferramentas para o paciente real.'],
      ['2026-12-01', '2026.12.4', 'Menu lateral com todas as seções e filtro; aba Favoritos com estrela em qualquer tela, ordem personalizada e sugestões de urgência; botão de emergência personalizável (até 10 ações, ordem, destaque e ocultar).'],
      ['2026-12-01', '2026.12.3', 'Foco em urgência e emergência: abertura e carregamentos com traçado de ECG animado, QRS nas trocas de tela, transições por direção, botão de emergência flutuante com 8 atalhos e faixa de códigos na tela inicial.'],
      ['2026-12-01', '2026.12.2', 'Assistente de ventilação com VNI (CPAP/BiPAP) e cateter nasal de alto fluxo: primeira escolha por condição, parâmetros iniciais, titulação, contraindicações, desmame, índice ROX e escore HACOR; nova condição edema agudo de pulmão.'],
      ['2026-12-01', '2026.12.1', 'Aba UTI com os simuladores e o assistente de ventilação inicial: parâmetros por condição clínica e peso predito, doses e vazões de sedação/analgesia/bloqueio e alertas das combinações.'],
      ['2026-12-01', '2026.12.0', 'Central de cuidados críticos: simulador de ventilação mecânica, códigos de emergência cronometrados (Sepse, AVC, IAM, Trauma), monitor cardíaco com 14 ritmos, interpretação de gasometria, mapa de queimados e modo treino.'],
      ['2026-11-18', '2026.11.2', 'Processo de Enfermagem, POPs, valores laboratoriais, ECG básico, calculadoras especializadas, pacote institucional, relato de erro e página de governança.'],
      ['2026-11-18', '2026.11.1', 'Guia de antibióticos por infecção e resistência; correções da revisão técnica de software (22 itens).'],
      ['2026-11-18', '2026.11.0', 'Modo PCR guiado; 21 escalas; 18 protocolos; 46 fichas resumidas conferidas em bulas FDA/DailyMed e Manual MSD; perfis de 182 classes.']
    ]
  };
  var api = { EDITORIAL: EDITORIAL };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Editorial = api;
})(this);
