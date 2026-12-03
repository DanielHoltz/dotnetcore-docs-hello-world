/*
 * Plantonista — perfis por área profissional (Enfermagem, Medicina, Farmácia, Fisioterapia, Nutrição, Atendimento pré-hospitalar e Estudante).
 * O app tem um usuário só e todo o conteúdo é aberto a qualquer profissional: cada área é
 * uma página de atalhos (#/perfil/<id>) com o conteúdo do app mais usado por aquela profissão. Os textos são próprios do Plantonista;
 * os atalhos apontam para conteúdos que já têm fonte e revisão própria.
 * Estrutura: { id, nome, curto, icon, cor, desc, sub, rotuloTexto, legal: [[norma, resumo]],
 *              qa: [[href, ícone, título, classe?]], grupos: [{ t, ic, itens: [[href, ícone, título, descrição]] }],
 *              rotina: [itens do início do plantão], modulos: [ids], trilhas: [ids], quiz: [áreas] }
 */
(function (root) {
  'use strict';

  var PERFIS = [
    {
      id: 'enfermagem', nome: 'Enfermagem', curto: 'Enfermagem', icon: '🩺', cor: '#0f766e',
      desc: 'Para enfermeiros, técnicos e auxiliares: preparo e administração, Processo de Enfermagem, segurança do paciente, procedimentos e gestão do plantão.',
      sub: 'Preparo, administração, procedimentos, Processo de Enfermagem e segurança do paciente — em um só lugar.',
      rotuloTexto: 'Resumo do preparo e da administração',
      legal: [
        ['Lei nº 7.498/1986, art. 11', 'Atividades privativas do enfermeiro, como a consulta e a prescrição da assistência de enfermagem e os cuidados de maior complexidade técnica.'],
        ['Lei nº 7.498/1986, arts. 12 e 13', 'Atividades do técnico e do auxiliar de enfermagem na assistência e na participação do planejamento do cuidado.'],
        ['Lei nº 7.498/1986, art. 15', 'Em instituições de saúde, técnicos e auxiliares atuam sob orientação e supervisão do enfermeiro.'],
        ['Decreto nº 94.406/1987', 'Regulamenta a Lei do Exercício Profissional da Enfermagem.'],
        ['Resolução COFEN nº 736/2024', 'Processo de Enfermagem em 5 etapas, registrado no prontuário.']
      ],
      qa: [['#/calc/gotejamento', '💧', 'Gotejamento'], ['#/pcr', '🚨', 'PCR', 'qa-red'], ['#/aplicacao', '💉', 'Aplicação'], ['#/processo-enfermagem', '🧾', 'Processo de Enf.']],
      grupos: [
        { t: 'Preparo e administração', ic: '💉', itens: [
          ['#/aplicacao', '💉', 'Aplicação de medicamentos', 'Como preparar e aplicar, por via'],
          ['#/aplicacao/certos', '✅', 'Checklist dos certos', 'Conferência antes de administrar'],
          ['#/calc/gotejamento', '💧', 'Gotejamento', 'Gotas e microgotas por minuto'],
          ['#/calc/vazao-bomba', '⚙️', 'Vazão da bomba', 'Volume e tempo → mL/h'],
          ['#/calc/reconstituicao', '🧪', 'Reconstituição e diluição', 'Quanto aspirar do frasco'],
          ['#/calc/dose', '🧮', 'Regra de três (dose)', 'Dose prescrita → volume'],
          ['#/calc/transformacao-soro', '🧴', 'Transformação de soro', 'Ajustar a concentração da solução'],
          ['#/aplicacao/sonda', '🧷', 'Posso triturar?', 'Medicamentos por sonda']] },
        { t: 'Processo de Enfermagem e gestão', ic: '🧾', itens: [
          ['#/processo-enfermagem', '🧾', 'Processo de Enfermagem', 'Focos de cuidado, metas e prescrição de enfermagem prontas para o prontuário'],
          ['#/escala/fugulin', '📋', 'Classificação de pacientes (Fugulin)', 'Grau de dependência para organizar a equipe'],
          ['#/turno', '🩺', 'Painel do plantão', 'Agenda de medicações, pacientes e maletas'],
          ['#/plantao', '🗓️', 'Agenda de medicações', 'Horários por leito com alertas'],
          ['#/sbar', '📝', 'Passagem de plantão (SBAR)', 'Roteiro estruturado para não esquecer nada'],
          ['#/instituicao', '🏥', 'Minha instituição', 'Protocolos locais, contatos e padrões da unidade']] },
        { t: 'Segurança do paciente', ic: '🛡️', itens: [
          ['#/protocolo/seguranca-paciente', '🛡️', 'Metas de segurança do paciente', 'Identificação, comunicação, medicação, cirurgia, quedas e lesão por pressão'],
          ['#/escala/morse', '📋', 'Risco de queda (Morse)', 'Avaliação e medidas de prevenção'],
          ['#/escala/braden', '📋', 'Risco de lesão por pressão (Braden)', 'Avaliação da pele e prevenção'],
          ['#/protocolo/quedas', '📑', 'Prevenção de quedas', 'Conduta da equipe'],
          ['#/protocolo/lesao-pressao', '🩹', 'Lesão por pressão', 'Prevenção, classificação e curativo']] },
        { t: 'Sinais vitais e avaliação', ic: '📊', itens: [
          ['#/escala/news2', '📊', 'NEWS2', 'Detecção precoce de piora clínica'],
          ['#/escala/dor', '📋', 'Escala de dor', 'Avaliar e registrar a dor'],
          ['#/escala/flebite', '📋', 'Flebite', 'Avaliação do acesso venoso'],
          ['#/calc/balanco', '⚖️', 'Balanço hídrico', 'Entradas e saídas do plantão'],
          ['#/calc/debito-urinario', '🚻', 'Débito urinário', 'mL/kg/h']] },
        { t: 'Alta vigilância e terapia infusional', ic: '🫀', itens: [
          ['#/infusao', '🫀', 'Infusão contínua', 'Vasoativos, sedação, insulina e heparina: dose ↔ mL/h'],
          ['#/calc/reposicao-k', '🔋', 'Reposição de potássio (KCl EV)', 'mL de KCl, concentração e velocidade com limites do acesso'],
          ['#/compatibilidade', '🔗', 'Interações e compatibilidade em Y', 'Checar medicamentos que correm juntos'],
          ['#/protocolo/hemotransfusao', '🩸', 'Hemotransfusão', 'Checagem, sinais vitais e reações'],
          ['#/protocolo/extravasamento', '⚠️', 'Extravasamento', 'O que fazer quando o medicamento sai da veia'],
          ['#/hipodermoclise', '💧', 'Hipodermóclise', 'Hidratação e medicamentos por via subcutânea']] },
        { t: 'Procedimentos (POPs)', ic: '📘', itens: [
          ['#/pop/maos', '📘', 'Higiene das mãos', 'Os momentos e a técnica'],
          ['#/pop/avp', '📘', 'Acesso venoso periférico', 'Punção, fixação e cuidados'],
          ['#/pop/im', '📘', 'Injeção intramuscular', 'Locais, volumes e técnica'],
          ['#/pop/sc', '📘', 'Injeção subcutânea', 'Técnica e rodízio de locais'],
          ['#/pop/glicemia', '📘', 'Glicemia capilar', 'Passo a passo e registro'],
          ['#/pop/pressao', '📘', 'Pressão arterial', 'Técnica de aferição'],
          ['#/pop/o2', '📘', 'Oxigenoterapia', 'Dispositivos e cuidados'],
          ['#/pop/decubito', '📘', 'Mudança de decúbito', 'Posicionamento e prevenção de lesão'],
          ['#/pop/svd', '📘', 'Sondagem vesical de demora', 'Material, passo a passo e cuidados'],
          ['#/pop/sne', '📘', 'Sonda nasoenteral', 'Passagem e confirmação do posicionamento'],
          ['#/pop/cvc', '📘', 'Cuidados com cateter central', 'Curativo, manutenção e prevenção de infecção'],
          ['#/pop/hemotrans', '📘', 'Instalação de hemocomponente', 'Conferência à beira-leito']] },
        { t: 'Paciente grave e emergência', ic: '🚨', itens: [
          ['#/choque', '🩸', 'Choque — checklist rápido', 'Reconhecer, estabilizar, tipo, tratar e reavaliar'],
          ['#/cardioversao', '⚡', 'Cardioversão elétrica', 'Energia por ritmo e checklist da equipe'],
          ['#/codigos', '⏱️', 'Códigos de emergência', 'Sepse, AVC, IAM e Trauma cronometrados'],
          ['#/emergencia', '🚑', 'Central de emergência', 'PCR, códigos e antídotos'],
          ['#/uti', '🏥', 'UTI', 'Ventilação, sedação, vasoativos e escalas do paciente crítico'],
          ['#/gasometria', '🧪', 'Gasometria', 'Interpretação passo a passo'],
          ['#/maletas', '🧰', 'Maletas', 'Itens e validade']] }
      ],
      rotina: [
        'Receber a passagem de plantão de forma estruturada (SBAR) e identificar os pacientes mais graves.',
        'Conferir a prescrição e o aprazamento antes de preparar qualquer medicamento.',
        'Aplicar o checklist dos certos e fazer dupla checagem nos medicamentos de alta vigilância.',
        'Verificar sinais vitais nos horários e comunicar alterações (piora clínica, dor, sinais de alerta).',
        'Conferir acessos venosos, sondas, drenos e curativos; checar carrinho de emergência e validade das maletas.',
        'Reavaliar riscos (queda, lesão por pressão) e manter o plano de cuidados atualizado.',
        'Registrar no prontuário o que foi feito e repassar as pendências ao fim do plantão.'
      ],
      modulos: ['clinica', 'uti', 'emergencia', 'feridas', 'domiciliar', 'pediatria', 'obstetricia', 'ubs'],
      trilhas: ['farmaco', 'critico', 'integral'], quiz: ['seguranca', 'farmaco', 'infeccao']
    },
    {
      id: 'medicina', nome: 'Medicina', curto: 'Medicina', icon: '🥼', cor: '#7c3aed',
      desc: 'Emergência, paciente crítico, escores de decisão clínica, distúrbios hidroeletrolíticos e terapêutica.',
      sub: 'Doses, infusões, escores, protocolos e emergência para o seu plantão — em um só lugar.',
      rotuloTexto: 'Prescrição sugerida',
      legal: [
        ['Lei nº 12.842/2013', 'Dispõe sobre o exercício da Medicina e as atividades privativas do médico, incluindo a prescrição.'],
        ['Código de Ética Médica (Res. CFM nº 2.217/2018)', 'A decisão terapêutica é do médico; ferramentas de apoio não substituem o julgamento clínico.']
      ],
      qa: [['#/pcr', '🚨', 'PCR', 'qa-red'], ['#/infusao', '🫀', 'Vasoativos'], ['#/prescricao', '📝', 'Prescrição'], ['#/escalas', '📋', 'Escores']],
      grupos: [
        { t: 'Emergência e via aérea', ic: '🚨', itens: [
          ['#/choque', '🩸', 'Choque — checklist rápido', 'Tipo provável, metas e registro com horários'],
          ['#/cardioversao', '⚡', 'Cardioversão elétrica', 'Energia por ritmo e checklist antes do choque'],
          ['#/sri', '💉', 'Intubação — sequência rápida', 'Passo a passo, medicamentos e ventilação inicial'],
          ['#/codigos', '⏱️', 'Códigos de emergência', 'Sepse, AVC, IAM e Trauma cronometrados'],
          ['#/protocolo/sca', '❤️', 'Síndrome coronariana aguda', 'Conduta inicial'],
          ['#/protocolo/avc', '🧠', 'AVC agudo', 'Janela, avaliação e conduta'],
          ['#/protocolo/sepse', '🦠', 'Sepse', 'Pacote da primeira hora'],
          ['#/protocolo/anafilaxia', '⚠️', 'Anafilaxia', 'Reconhecimento e tratamento'],
          ['#/emergencia-ped', '👶', 'Emergência pediátrica', 'Doses e materiais por peso']] },
        { t: 'Paciente crítico', ic: '🫁', itens: [
          ['#/infusao', '🫀', 'Vasoativos e sedação', 'Dose ↔ mL/h com predefinições'],
          ['#/assistente-vm', '🫁', 'Assistente de ventilação', 'Parâmetros iniciais de VM, VNI e alto fluxo'],
          ['#/gasometria', '🧪', 'Gasometria', 'Distúrbio primário, compensação e ânion gap'],
          ['#/calc/relacao-pf', '🫁', 'Relação PaO₂/FiO₂', 'Oxigenação e SDRA'],
          ['#/calc/peso-predito', '📐', 'Peso predito', 'Volume corrente protetor'],
          ['#/escala/sofa', '📋', 'SOFA', 'Disfunção orgânica'],
          ['#/escala/rass', '📋', 'RASS', 'Nível de sedação']] },
        { t: 'Escores de decisão clínica', ic: '📋', itens: [
          ['#/escala/heart', '📋', 'HEART', 'Dor torácica no pronto-socorro'],
          ['#/escala/timi', '📋', 'TIMI (AI/IAMSSST)', 'Risco na síndrome coronariana sem supra'],
          ['#/escala/perc', '📋', 'PERC', 'Afastar TEP na baixa probabilidade'],
          ['#/escala/abcd2', '📋', 'ABCD²', 'Risco de AVC após AIT'],
          ['#/escala/centor', '📋', 'Centor-McIsaac', 'Faringoamigdalite estreptocócica'],
          ['#/escala/curb65', '📋', 'CURB-65', 'Gravidade da pneumonia'],
          ['#/escala/wells-tep', '📋', 'Wells (TEP)', 'Probabilidade clínica de embolia pulmonar'],
          ['#/escala/wells-tvp', '📋', 'Wells (TVP)', 'Probabilidade clínica de trombose venosa'],
          ['#/escala/cha2ds2vasc', '📋', 'CHA₂DS₂-VASc', 'Risco de AVC na fibrilação atrial'],
          ['#/escala/hasbled', '📋', 'HAS-BLED', 'Risco de sangramento com anticoagulação'],
          ['#/escala/nihss', '📋', 'NIHSS', 'Gravidade do AVC'],
          ['#/escala/child-pugh', '📋', 'Child-Pugh', 'Gravidade da doença hepática'],
          ['#/escala/padua', '📋', 'Pádua', 'Risco de TEV no paciente clínico']] },
        { t: 'Eletrólitos, ácido-base e rim', ic: '⚖️', itens: [
          ['#/calc/clearance', '🫘', 'Clearance de creatinina', 'Função renal e ajuste de dose'],
          ['#/calc/sodio-corrigido', '🧂', 'Sódio corrigido', 'Correção pela glicemia'],
          ['#/calc/adrogue', '🧂', 'Adrogué-Madias', 'Variação esperada do sódio por litro'],
          ['#/calc/anion-gap', '🧪', 'Ânion gap', 'Acidose metabólica'],
          ['#/calc/osmolalidade', '🧪', 'Osmolalidade', 'Calculada e gap osmolar'],
          ['#/protocolo/hipona', '📑', 'Hiponatremia', 'Avaliação e correção segura'],
          ['#/calc/reposicao-k', '🔋', 'Reposição de potássio (KCl EV)', 'Concentração e velocidade com limites do acesso'],
          ['#/protocolo/hiperk', '📑', 'Hipercalemia', 'Estabilização e tratamento'],
          ['#/protocolo/cad', '📑', 'Cetoacidose diabética', 'Hidratação, insulina e potássio']] },
        { t: 'Terapêutica e exames', ic: '💊', itens: [
          ['#/prescricao', '🧾', 'Receita e prescrição', 'Receita de consultório e alta para imprimir, modelos e checagem de segurança'],
          ['#/ajuste-renal', '🫘', 'Ajuste renal de doses', 'ClCr e medicamentos que pedem ajuste'],
          ['#/exames', '🧪', 'Pedido de exames', 'Solicitação para imprimir, com modelos'],
          ['#/atestado', '📄', 'Atestado e declarações', 'Afastamento, comparecimento e acompanhante'],
          ['#/historico-receitas', '🗂️', 'Histórico de documentos', 'Repetir receitas por paciente (opcional)'],
          ['#/drogas', '💊', 'Bulário', 'Doses, apresentações, ajustes e interações'],
          ['#/antimicrobianos', '🦠', 'Antibióticos e resistência', 'Sítio + bactéria + antibiograma'],
          ['#/compatibilidade', '🔗', 'Interações e compatibilidade', 'Checar a prescrição em conjunto'],
          ['#/calc/corticoides', '💊', 'Equivalência de corticoides', 'Conversão entre corticoides'],
          ['#/laboratorio', '🧪', 'Valores laboratoriais', 'Referências e interpretação'],
          ['#/ecg', '📈', 'ECG', 'Leitura sistemática e ritmos']] }
      ],
      rotina: [
        'Receber a passagem de plantão e ver primeiro os pacientes instáveis ou com piora (NEWS2).',
        'Revisar e reconciliar a prescrição: doses, ajuste renal, interações e medicamentos suspensos.',
        'Conferir exames pendentes, culturas e o dia de tratamento dos antimicrobianos.',
        'Verificar profilaxias indicadas (TEV, lesão de mucosa gástrica) e metas de cada paciente.',
        'Alinhar o plano com a enfermagem e deixar a conduta clara no prontuário.',
        'Registrar pendências e plano para a próxima equipe.'
      ],
      modulos: ['emergencia', 'uti', 'clinica', 'pediatria', 'obstetricia', 'ubs', 'domiciliar', 'feridas'],
      trilhas: ['critico', 'metabolico', 'emergencia'], quiz: ['uti', 'emergencia', 'neuro']
    },
    {
      id: 'farmacia', nome: 'Farmácia', curto: 'Farmácia', icon: '⚗️', cor: '#c2410c',
      desc: 'Validação da prescrição, interações, estabilidade, vias de administração, ajuste de dose e farmacovigilância.',
      sub: 'Validação, interações, estabilidade, diluição e ajuste de dose — em um só lugar.',
      rotuloTexto: 'Resumo para validação farmacêutica',
      legal: [
        ['Lei nº 13.021/2014', 'Dispõe sobre o exercício e a fiscalização das atividades farmacêuticas.'],
        ['Resolução CFF nº 585/2013', 'Atribuições clínicas do farmacêutico, como a revisão da farmacoterapia e o acompanhamento do paciente.']
      ],
      qa: [['#/prescricao', '📝', 'Validar'], ['#/compatibilidade', '🔗', 'Interações'], ['#/ajuste-renal', '🫘', 'Ajuste renal'], ['#/alta-vigilancia', '🔴', 'Alta vigilância']],
      grupos: [
        { t: 'Validação da prescrição', ic: '✅', itens: [
          ['#/prescricao', '📝', 'Validar uma prescrição', 'Triagem: alergia, duplicidade, interações, rim, via exclusiva'],
          ['#/ajuste-renal', '🫘', 'Ajuste renal de doses', 'ClCr (Cockcroft-Gault) e lista de ajustes'],
          ['#/drogas', '💊', 'Bulário', 'Doses, apresentações, diluição e interações'],
          ['#/classes', '🧭', 'Classes terapêuticas', 'Mecanismo, efeitos adversos e alertas por classe'],
          ['#/compatibilidade', '🔗', 'Interações e compatibilidade em Y', 'Checar a prescrição inteira'],
          ['#/calc/clearance', '🫘', 'Clearance de creatinina', 'Função renal para ajuste de dose'],
          ['#/calc/dose-peso', '⚖️', 'Dose por peso', 'mg/kg → dose e volume'],
          ['#/calc/dose-m2', '📐', 'Dose por superfície corporal', 'mg/m²'],
          ['#/calc/carboplatina', '🧪', 'Carboplatina (Calvert)', 'Dose pela AUC e função renal'],
          ['#/antimicrobianos', '🦠', 'Antibióticos e resistência', 'Antibiograma e opções ativas']] },
        { t: 'Preparo, estabilidade e vias', ic: '🧪', itens: [
          ['#/aplicacao/conserv', '🗓️', 'Estabilidade e proteção da luz', 'Conservação após reconstituição e diluição'],
          ['#/calc/reconstituicao', '🧪', 'Reconstituição e diluição', 'Concentração final e volume'],
          ['#/calc/penicilina', '💉', 'Penicilina cristalina', 'Diluição em unidades'],
          ['#/aplicacao/sonda', '🧷', 'Posso triturar?', 'Medicamentos por sonda'],
          ['#/hipodermoclise', '💧', 'Hipodermóclise', 'Medicamentos compatíveis com a via subcutânea'],
          ['#/aplicacao', '💉', 'Aplicação de medicamentos', 'Orientações de administração por via']] },
        { t: 'Nutrição e eletrólitos', ic: '🧴', itens: [
          ['#/calc/kcal-np', '🍽️', 'Calorias da nutrição parenteral', 'Glicose, lipídios e aminoácidos'],
          ['#/calc/vig', '🍬', 'Velocidade de infusão de glicose', 'mg/kg/min'],
          ['#/calc/eletrolitos', '🧂', 'Eletrólitos', 'mEq ↔ mL das ampolas'],
          ['#/calc/reposicao-k', '🔋', 'Reposição de potássio (KCl EV)', 'Concentração e velocidade com limites do acesso'],
          ['#/calc/osmolalidade', '🧪', 'Osmolalidade', 'Calculada e gap osmolar'],
          ['#/protocolo/nutricao-enteral', '📑', 'Nutrição enteral', 'Administração e cuidados']] },
        { t: 'Segurança e farmacovigilância', ic: '🛡️', itens: [
          ['#/alta-vigilancia', '🔴', 'Medicamentos de alta vigilância', 'Lista, antídotos e barreiras de segurança'],
          ['#/protocolo/seguranca-paciente', '🛡️', 'Segurança do paciente', 'Metas, incluindo a segurança na medicação'],
          ['#/aplicacao/certos', '✅', 'Checklist dos certos', 'Barreiras contra erro de medicação'],
          ['#/protocolo/extravasamento', '⚠️', 'Extravasamento', 'Conduta e antídotos'],
          ['#/maletas', '🧰', 'Maletas e validade', 'Carrinho de emergência e kits'],
          ['#/scanner', '📷', 'Ler código de barras', 'Identificar o medicamento pela caixa'],
          ['#/revisao', '📚', 'Referências e revisão', 'Fontes, bulas e ficha de conferência']] }
      ],
      rotina: [
        'Priorizar a validação das prescrições de medicamentos de alta vigilância e de pacientes críticos.',
        'Conferir dose, via, diluição, interações e compatibilidade em Y.',
        'Ajustar a dose pela função renal ou hepática quando necessário e orientar a equipe.',
        'Checar estabilidade, conservação e validade dos preparos e das maletas.',
        'Conferir antimicrobianos: indicação, dia de tratamento e resultado de culturas.',
        'Registrar as intervenções farmacêuticas e notificar eventos adversos.'
      ],
      modulos: ['uti', 'clinica', 'emergencia', 'pediatria', 'domiciliar', 'obstetricia', 'feridas', 'ubs'],
      trilhas: ['farmaco', 'metabolico', 'critico'], quiz: ['farmaco', 'infeccao', 'seguranca']
    },
    {
      id: 'fisioterapia', nome: 'Fisioterapia', curto: 'Fisioterapia', icon: '🏃', cor: '#15803d',
      desc: 'Ventilação mecânica e desmame, oxigenoterapia, força e mobilidade na UTI, funcionalidade, quedas, reabilitação cardiopulmonar e atendimento domiciliar.',
      sub: 'Ventilação, desmame, mobilização precoce e avaliação funcional — em um só lugar.',
      rotuloTexto: 'Resumo da avaliação',
      legal: [
        ['Decreto-Lei nº 938/1969', 'Reconhece a profissão de fisioterapeuta e define como atividade privativa executar métodos e técnicas fisioterápicos.'],
        ['Lei nº 6.316/1975', 'Cria o COFFITO e os CREFITOs, que fiscalizam o exercício profissional.'],
        ['Resolução COFFITO nº 424/2013', 'Código de Ética e Deontologia da Fisioterapia.'],
        ['Resolução COFFITO nº 402/2011', 'Especialidade de Fisioterapia em Terapia Intensiva e suas competências, incluindo o manejo da ventilação mecânica.'],
        ['RDC Anvisa nº 7/2010', 'Requisitos mínimos de UTI, com fisioterapeuta na equipe multiprofissional.']
      ],
      qa: [['#/assistente-vm', '🫁', 'Ventilação'], ['#/calc/tobin', '⏱️', 'Desmame'], ['#/escala/mrc', '💪', 'Força (MRC)'], ['#/escala/ims', '🚶', 'Mobilidade']],
      grupos: [
        { t: 'Ventilação mecânica e desmame', ic: '🫁', itens: [
          ['#/assistente-vm', '🫁', 'Assistente de ventilação', 'Parâmetros iniciais de VM, VNI e alto fluxo'],
          ['#/calc/peso-predito', '📐', 'Peso predito', 'Volume corrente protetor (6–8 mL/kg)'],
          ['#/calc/mecanica-resp', '📈', 'Mecânica respiratória', 'Complacência, pressão de distensão e resistência'],
          ['#/calc/tobin', '⏱️', 'Índice de Tobin', 'Preditor de sucesso no desmame'],
          ['#/calc/pimax', '💨', 'PImáx e PEmáx previstas', 'Força muscular respiratória'],
          ['#/gasometria', '🧪', 'Gasometria', 'Distúrbio primário e compensação'],
          ['#/calc/relacao-pf', '🫁', 'Relação PaO₂/FiO₂', 'Oxigenação e SDRA'],
          ['#/protocolo/pav', '🦠', 'Prevenção de pneumonia associada à VM', 'Pacote de medidas'],
          ['#/ventilador', '🖥️', 'Simulador de ventilador', 'Treine modos e alarmes']] },
        { t: 'Oxigenoterapia e vias aéreas', ic: '💨', itens: [
          ['#/calc/oxigenio', '💨', 'Duração do cilindro de O₂', 'Autonomia para transporte'],
          ['#/protocolo/irpa', '🫁', 'Insuficiência respiratória aguda', 'Reconhecimento e suporte inicial'],
          ['#/protocolo/dpoc', '🫁', 'DPOC exacerbada', 'Broncodilatador, O₂ controlado e VNI'],
          ['#/protocolo/asma', '🫁', 'Crise asmática', 'Gravidade e tratamento'],
          ['#/pop/aspiracao', '🧴', 'Aspiração de vias aéreas', 'Passo a passo'],
          ['#/pop/tqt', '🩺', 'Cuidados com traqueostomia', 'Passo a passo'],
          ['#/pop/inal', '🌬️', 'Inalação e nebulização', 'Passo a passo']] },
        { t: 'Força e mobilidade na UTI', ic: '💪', itens: [
          ['#/escala/mrc', '💪', 'MRC — força muscular', 'Fraqueza adquirida na UTI (soma < 48)'],
          ['#/escala/ims', '🚶', 'IMS — mobilidade na UTI', 'Maior nível de mobilidade do dia'],
          ['#/escala/rass', '📋', 'RASS', 'Sedação antes de mobilizar'],
          ['#/escala/cam-icu', '🧠', 'CAM-ICU', 'Delirium'],
          ['#/pop/decubito', '🛏️', 'Mudança de decúbito', 'Posicionamento e prevenção de lesões'],
          ['#/escala/braden', '🩹', 'Braden', 'Risco de lesão por pressão']] },
        { t: 'Funcionalidade, equilíbrio e quedas', ic: '🧍', itens: [
          ['#/calc/tug', '🪑', 'Timed Up and Go', 'Mobilidade e risco de quedas'],
          ['#/escala/barthel', '🧍', 'Índice de Barthel', 'Independência nas atividades diárias'],
          ['#/escala/katz', '🧍', 'Katz', 'Atividades básicas de vida diária'],
          ['#/escala/morse', '⚠️', 'Escala de Morse', 'Risco de quedas no hospital'],
          ['#/escala/downton', '⚠️', 'Downton', 'Risco de quedas'],
          ['#/protocolo/quedas', '🛡️', 'Prevenção de quedas', 'Medidas por nível de risco'],
          ['#/escala/rankin', '🧠', 'Rankin modificada', 'Incapacidade após AVC']] },
        { t: 'Reabilitação cardiopulmonar', ic: '❤️', itens: [
          ['#/calc/tc6', '🚶', 'Teste de caminhada de 6 minutos', 'Distância prevista e % atingida'],
          ['#/calc/karvonen', '❤️', 'Frequência cardíaca de treino', 'Fórmula de Karvonen'],
          ['#/escala/news2', '📋', 'NEWS2', 'Sinais de piora antes e depois do exercício'],
          ['#/calc/imc', '⚖️', 'IMC', 'Índice de massa corporal'],
          ['#/protocolo/tev-profilaxia', '🦵', 'Profilaxia de TEV', 'Risco e medidas mecânicas']] },
        { t: 'Atendimento domiciliar', ic: '🏠', itens: [
          ['#/modulo/domiciliar', '🏠', 'Módulo domiciliar', 'Conteúdo organizado para o domicílio'],
          ['#/escala/karnofsky', '📋', 'Karnofsky', 'Capacidade funcional'],
          ['#/pop/o2', '💨', 'Oxigenoterapia', 'Passo a passo'],
          ['#/protocolo/paliativo-sintomas', '🤲', 'Cuidados paliativos — sintomas', 'Dispneia, dor e conforto']] }
      ],
      rotina: [
        'Receber a passagem de plantão: quem está em ventilação, em desmame, em VNI ou com piora respiratória.',
        'Checar sedação (RASS), delirium e estabilidade hemodinâmica antes de mobilizar.',
        'Ajustar a ventilação em conjunto com a equipe: volume protetor, platô, pressão de distensão e PEEP.',
        'Avaliar quem está apto ao teste de respiração espontânea e registrar o resultado.',
        'Progredir a mobilização precoce e registrar o maior nível de mobilidade do dia (IMS).',
        'Conferir pressão do balonete, posicionamento e cabeceira elevada (prevenção de PAV).',
        'Registrar evolução, metas e pendências para a próxima equipe.'
      ],
      modulos: ['uti', 'domiciliar', 'clinica', 'emergencia', 'pediatria', 'ubs', 'feridas', 'obstetricia'],
      trilhas: ['critico', 'integral', 'neuro'], quiz: ['uti', 'neuro', 'seguranca']
    },
    {
      id: 'nutricao', nome: 'Nutrição', curto: 'Nutrição', icon: '🥗', cor: '#65a30d',
      desc: 'Triagem de risco nutricional, gasto energético e proteína, terapia enteral e parenteral, peso de referência e condições clínicas.',
      sub: 'Triagem, necessidades, dieta enteral e parenteral — em um só lugar.',
      rotuloTexto: 'Resumo do cálculo nutricional',
      legal: [
        ['Lei nº 8.234/1991', 'Regulamenta a profissão de nutricionista e define as atividades privativas, como a assistência dietoterápica hospitalar e a prescrição dietética.'],
        ['Resolução CFN nº 599/2018', 'Código de Ética e de Conduta do Nutricionista.'],
        ['Resolução CFN nº 600/2018', 'Áreas de atuação do nutricionista e parâmetros numéricos de referência por área.'],
        ['RDC Anvisa nº 503/2021', 'Requisitos mínimos da Terapia de Nutrição Enteral, com equipe multiprofissional de terapia nutricional.']
      ],
      qa: [['#/escala/nrs2002', '📋', 'NRS-2002'], ['#/calc/gasto-energetico', '🔥', 'Gasto energético'], ['#/calc/dieta-enteral', '🧃', 'Dieta enteral'], ['#/calc/imc', '📏', 'IMC']],
      grupos: [
        { t: 'Triagem e avaliação', ic: '📋', itens: [
          ['#/escala/nrs2002', '📋', 'NRS-2002', 'Risco nutricional no paciente internado'],
          ['#/calc/perda-peso', '📉', 'Perda de peso não intencional', 'Percentual e gravidade pelo período'],
          ['#/calc/imc', '📏', 'IMC e superfície corporal', 'Classificação do estado nutricional'],
          ['#/calc/peso-ajustado', '⚖️', 'Peso ideal e ajustado', 'Peso de referência para os cálculos'],
          ['#/laboratorio', '🧪', 'Valores laboratoriais', 'Albumina, eletrólitos e função renal']] },
        { t: 'Necessidades', ic: '🔥', itens: [
          ['#/calc/gasto-energetico', '🔥', 'Gasto energético e proteína', 'Mifflin-St Jeor, Harris-Benedict e kcal/kg'],
          ['#/calc/kcal-np', '💧', 'Calorias da nutrição parenteral', 'Glicose, aminoácidos e lipídios'],
          ['#/calc/holliday', '🍼', 'Hidratação de manutenção', 'Holliday-Segar (pediatria)']] },
        { t: 'Terapia nutricional enteral', ic: '🧃', itens: [
          ['#/calc/dieta-enteral', '🧃', 'Dieta enteral: volume e vazão', 'Da meta calórica ao mL/h'],
          ['#/protocolo/nutricao-enteral', '📑', 'Nutrição enteral', 'Cuidados, complicações e segurança'],
          ['#/pop/sne', '🧷', 'Sonda nasoenteral', 'Passagem e confirmação da posição'],
          ['#/pop/med-sonda', '💊', 'Medicamentos por sonda', 'Preparo e administração'],
          ['#/aplicacao/sonda', '🧷', 'Posso triturar?', 'Formas que não podem ser trituradas']] },
        { t: 'Condições clínicas', ic: '🩺', itens: [
          ['#/protocolo/hiperglicemia-hosp', '🩸', 'Hiperglicemia hospitalar', 'Metas e manejo'],
          ['#/protocolo/hipoglicemia', '🍬', 'Hipoglicemia', 'Reconhecimento e correção'],
          ['#/calc/clearance', '🫘', 'Clearance de creatinina', 'Função renal'],
          ['#/calc/calcio-corrigido', '🦴', 'Cálcio corrigido', 'Pela albumina'],
          ['#/protocolo/desidratacao-ped', '👶', 'Desidratação na criança', 'Avaliação e reidratação']] }
      ],
      rotina: [
        'Fazer a triagem nutricional dos pacientes admitidos nas últimas 24–48 h (NRS-2002).',
        'Rever quem está em jejum, com dieta suspensa ou abaixo da meta, e o motivo.',
        'Conferir a terapia enteral: fórmula, volume, vazão, pausas e tolerância (distensão, vômitos, diarreia).',
        'Acompanhar glicemia, eletrólitos e função renal de quem está em terapia nutricional.',
        'Registrar peso, ingestão e evolução; ajustar a meta com a equipe multiprofissional.',
        'Orientar o paciente e a família, especialmente na alta com dieta enteral domiciliar.'
      ],
      modulos: ['clinica', 'uti', 'domiciliar', 'pediatria', 'obstetricia', 'ubs', 'feridas', 'emergencia'],
      trilhas: ['metabolico', 'critico', 'integral'], quiz: ['clinica', 'uti', 'pediatria']
    },
    {
      id: 'aph', nome: 'Atendimento pré-hospitalar', curto: 'Pré-hospitalar', icon: '🚑', cor: '#dc2626',
      desc: 'Socorristas, SAMU e resgate: avaliação primária, PCR, trauma, múltiplas vítimas, emergências clínicas, obstétricas e pediátricas e transporte.',
      sub: 'Avaliação primária, trauma, PCR e múltiplas vítimas — em um só lugar.',
      rotuloTexto: 'Resumo do atendimento',
      legal: [
        ['Portaria GM/MS nº 2.048/2002', 'Regulamento técnico dos sistemas de urgência e emergência, incluindo o atendimento pré-hospitalar móvel e as atribuições das equipes.'],
        ['Portaria GM/MS nº 1.010/2012', 'Diretrizes do SAMU 192 e de suas centrais de regulação.'],
        ['Resolução CFM nº 2.110/2014', 'Funcionamento dos serviços pré-hospitalares móveis de urgência e emergência e regulação médica.'],
        ['Na prática', 'Cada profissional atua dentro das atribuições da sua formação e do protocolo do serviço, sob regulação médica.']
      ],
      qa: [['#/pcr', '🚨', 'PCR', 'qa-red'], ['#/protocolo/trauma-xabcde', '🚑', 'XABCDE'], ['#/calc/start', '🏷️', 'START'], ['#/escala/glasgow', '🧠', 'Glasgow']],
      grupos: [
        { t: 'Avaliação primária e PCR', ic: '🚨', itens: [
          ['#/protocolo/trauma-xabcde', '🚑', 'Avaliação primária XABCDE', 'Hemorragia, via aérea, respiração, circulação e neurológico'],
          ['#/pcr', '🚨', 'Modo PCR', 'Ciclos, ritmos e medicações cronometrados'],
          ['#/protocolo/pcr-ped', '👶', 'PCR pediátrica', 'Doses por peso'],
          ['#/escala/glasgow', '🧠', 'Escala de Glasgow', 'Nível de consciência'],
          ['#/codigos', '⏱️', 'Códigos de emergência', 'Sepse, AVC, IAM e Trauma cronometrados']] },
        { t: 'Trauma', ic: '🩹', itens: [
          ['#/calc/rts', '🩹', 'Escore de trauma revisado', 'Gravidade e destino'],
          ['#/protocolo/tce', '🧠', 'Traumatismo cranioencefálico', 'Avaliação e cuidados'],
          ['#/choque', '🩸', 'Choque — checklist rápido', 'Tipo provável e metas'],
          ['#/calc/indice-choque', '🩸', 'Índice de choque', 'FC ÷ PAS'],
          ['#/queimados', '🔥', 'Queimados', 'Regra dos nove e Parkland'],
          ['#/protocolo/afogamento', '🌊', 'Afogamento', 'Classificação e conduta'],
          ['#/protocolo/peconhentos', '🐍', 'Animais peçonhentos', 'Primeiros cuidados e soro']] },
        { t: 'Múltiplas vítimas', ic: '🏷️', itens: [
          ['#/calc/start', '🏷️', 'Triagem START', 'Prioridade por cores em menos de 1 minuto']] },
        { t: 'Emergências clínicas', ic: '❤️', itens: [
          ['#/protocolo/sca', '❤️', 'Síndrome coronariana aguda', 'Conduta inicial'],
          ['#/cardioversao', '⚡', 'Cardioversão elétrica', 'Energia por ritmo e checklist'],
          ['#/escala/cincinnati', '🧠', 'Escala de Cincinnati', 'Reconhecer AVC'],
          ['#/protocolo/avc', '🧠', 'AVC agudo', 'Janela e destino'],
          ['#/protocolo/convulsao', '⚡', 'Crise convulsiva', 'Proteção e tratamento'],
          ['#/protocolo/hipoglicemia', '🍬', 'Hipoglicemia', 'Correção'],
          ['#/protocolo/anafilaxia', '⚠️', 'Anafilaxia', 'Adrenalina IM'],
          ['#/protocolo/intox', '☠️', 'Intoxicação', 'Abordagem inicial']] },
        { t: 'Obstetrícia e pediatria', ic: '🤰', itens: [
          ['#/emergencia-ped', '👶', 'Emergência pediátrica', 'Doses e materiais por peso'],
          ['#/protocolo/reanimacao-neonatal', '👶', 'Reanimação neonatal', 'Primeiros minutos'],
          ['#/protocolo/hpp', '🩸', 'Hemorragia pós-parto', 'Medidas imediatas'],
          ['#/protocolo/pre-eclampsia', '🤰', 'Pré-eclâmpsia e eclâmpsia', 'Sulfato de magnésio']] },
        { t: 'Via aérea, oxigênio e transporte', ic: '🫁', itens: [
          ['#/sri', '💉', 'Intubação — sequência rápida', 'Passo a passo e medicamentos'],
          ['#/assistente-vm', '🫁', 'Ventilação inicial', 'Parâmetros para o transporte'],
          ['#/calc/oxigenio', '💨', 'Duração do cilindro de O₂', 'Autonomia para o transporte'],
          ['#/pop/o2', '💨', 'Oxigenoterapia', 'Dispositivos e cuidados']] }
      ],
      rotina: [
        'Conferir a viatura: oxigênio (autonomia dos cilindros), aspirador, monitor/DEA, bolsa-válvula-máscara e materiais de via aérea.',
        'Conferir medicamentos, validade e lacres conforme o protocolo do serviço.',
        'Revisar o protocolo de segurança da cena e os EPIs.',
        'Testar rádio/telefone e a comunicação com a regulação.',
        'Combinar as funções da equipe para PCR e trauma.',
        'Ao fim de cada atendimento: registrar, repor material e limpar a viatura.'
      ],
      modulos: ['emergencia', 'pediatria', 'obstetricia', 'uti', 'clinica', 'ubs', 'domiciliar', 'feridas'],
      trilhas: ['emergencia', 'critico'], quiz: ['emergencia', 'pediatria', 'obstetricia']
    },
    {
      id: 'estudante', nome: 'Estudante da saúde', curto: 'Estudante', icon: '🎓', cor: '#0284c7',
      desc: 'Base científica, trilhas de estudo, casos clínicos, quiz, flashcards e treinos de cálculo.',
      sub: 'Teoria, casos, quiz e treino de cálculo para o estágio e as provas — em um só lugar.',
      rotuloTexto: 'Resumo do cálculo',
      legal: [
        ['Lei nº 11.788/2008', 'Estágio de estudantes: atividades acompanhadas por professor orientador e supervisor da parte concedente.'],
        ['No estágio', 'Procedimentos e administração de medicamentos só com a supervisão do preceptor ou professor.']
      ],
      qa: [['#/ciencia/trilhas', '🧭', 'Trilhas'], ['#/sim/quiz', '❓', 'Quiz'], ['#/sim/casos', '🩺', 'Casos'], ['#/treino/calculo', '🧮', 'Treino']],
      grupos: [
        { t: 'Comece por aqui', ic: '🧭', itens: [
          ['#/ciencia/trilhas', '🧭', 'Trilhas de estudo', 'Sequências guiadas de temas, casos e quiz'],
          ['#/ciencia', '🔬', 'Base científica', 'Fisiologia, fisiopatologia e o porquê do cuidado'],
          ['#/ciencia/formulas', '🧮', 'Fórmulas interativas', 'Entenda cada fórmula calculando'],
          ['#/ciencia/glossario', '🔤', 'Glossário', 'Siglas e termos técnicos'],
          ['#/ciencia/caderno', '📝', 'Meu caderno', 'Suas anotações de estudo']] },
        { t: 'Pratique', ic: '🎯', itens: [
          ['#/sim/casos', '🩺', 'Casos clínicos', 'Decisões passo a passo com explicação'],
          ['#/sim/quiz', '❓', 'Quiz por área', 'Questões comentadas'],
          ['#/sim/flash', '🃏', 'Flashcards', 'Revisão espaçada'],
          ['#/sim/prova', '📝', 'Modo prova', 'Simulado com tempo'],
          ['#/sim/simuladores', '🖥️', 'Simuladores', 'Monitor e ventilador para treinar']] },
        { t: 'Treinos rápidos', ic: '⏱️', itens: [
          ['#/treino/calculo', '🧮', 'Treino de cálculo', 'Gotejamento, diluição e dose'],
          ['#/treino/gaso', '🧪', 'Treino de gasometria', 'Interprete exemplos'],
          ['#/treino/ritmo', '📈', 'Treino de ritmos', 'Reconheça os ritmos do ECG']] },
        { t: 'Base para o estágio', ic: '🏥', itens: [
          ['#/pops', '📘', 'POPs', 'Procedimentos passo a passo'],
          ['#/aplicacao/certos', '✅', 'Checklist dos certos', 'Segurança na administração'],
          ['#/processo-enfermagem', '🧾', 'Processo de Enfermagem', 'Como montar um plano de cuidados'],
          ['#/escalas', '📋', 'Escalas clínicas', 'Como aplicar e interpretar'],
          ['#/calc/gotejamento', '💧', 'Gotejamento', 'O cálculo mais cobrado no estágio']] }
      ],
      rotina: [
        'Revise o tema do dia antes do estágio (5 minutos bastam).',
        'Apresente-se ao preceptor e combine o que você pode fazer sob supervisão.',
        'Antes de qualquer procedimento, revise o POP e confira o material.',
        'Nunca administre medicamento sem a conferência do preceptor.',
        'Anote dúvidas e casos interessantes no seu caderno (sem dados que identifiquem o paciente).',
        'Ao final do dia, faça um quiz curto da área em que você estagiou.'
      ],
      modulos: ['clinica', 'emergencia', 'uti', 'pediatria', 'obstetricia', 'ubs', 'feridas', 'domiciliar'],
      trilhas: ['emergencia', 'farmaco', 'critico', 'metabolico', 'materno', 'integral', 'neuro'], quiz: ['farmaco', 'emergencia', 'seguranca', 'clinica']
    }
  ];

  var FONTES = [
    'Lei nº 7.498/1986 e Decreto nº 94.406/1987 — exercício profissional da Enfermagem.',
    'Resolução COFEN nº 736/2024 — Processo de Enfermagem.',
    'Lei nº 12.842/2013 — exercício da Medicina.',
    'Lei nº 13.021/2014 e Resolução CFF nº 585/2013 — atividades e atribuições clínicas do farmacêutico.',
    'Decreto-Lei nº 938/1969, Lei nº 6.316/1975 e Resolução COFFITO nº 424/2013 — exercício profissional e ética da Fisioterapia.',
    'Lei nº 8.234/1991 e Resoluções CFN nº 599/2018 e 600/2018 — exercício profissional e ética da Nutrição.',
    'Portarias GM/MS nº 2.048/2002 e 1.010/2012 e Resolução CFM nº 2.110/2014 — atendimento pré-hospitalar e SAMU 192.',
    'Lei nº 11.788/2008 — estágio de estudantes.',
    'Programa Nacional de Segurança do Paciente (Portaria MS nº 529/2013) e RDC Anvisa nº 36/2013.'
  ];

  // perfis antigos (por cargo) → área atual
  var ANTIGOS = { enfermeiro: 'enfermagem', tecnico: 'enfermagem', auxiliar: 'enfermagem', medico: 'medicina', farmaceutico: 'farmacia', fisioterapeuta: 'fisioterapia', nutricionista: 'nutricao', socorrista: 'aph' };
  function normalizar(id) { return ANTIGOS[id] || id; }
  function porId(id) { id = normalizar(id); for (var i = 0; i < PERFIS.length; i++) if (PERFIS[i].id === id) return PERFIS[i]; return null; }
  function valido(id) { return !!porId(id); }
  /** Ordena os módulos pela preferência do perfil (os que não estão na lista vão para o fim, na ordem original). */
  function ordenarModulos(mods, id) {
    var p = porId(id); if (!p) return mods.slice();
    return mods.slice().sort(function (a, b) {
      var ia = p.modulos.indexOf(a.id), ib = p.modulos.indexOf(b.id);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  }
  /** Todos os atalhos do perfil, sem repetir o mesmo endereço. */
  function atalhos(id) {
    var p = porId(id), vistos = {}, out = [];
    if (!p) return out;
    p.grupos.forEach(function (g) { g.itens.forEach(function (it) { if (!vistos[it[0]]) { vistos[it[0]] = 1; out.push(it); } }); });
    return out;
  }
  /** Destaques para a tela inicial: o primeiro item de cada grupo e depois os seguintes, até n. */
  function destaques(id, n) {
    var p = porId(id), out = [], vistos = {}, r = 0, max = 0;
    if (!p) return out;
    p.grupos.forEach(function (g) { max = Math.max(max, g.itens.length); });
    for (r = 0; r < max && out.length < n; r++) p.grupos.forEach(function (g) { var it = g.itens[r]; if (it && out.length < n && !vistos[it[0]]) { vistos[it[0]] = 1; out.push(it); } });
    return out;
  }

  var api = { PERFIS: PERFIS, normalizar: normalizar, FONTES: FONTES, porId: porId, valido: valido, ordenarModulos: ordenarModulos, atalhos: atalhos, destaques: destaques };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Profissao = api;
})(this);
