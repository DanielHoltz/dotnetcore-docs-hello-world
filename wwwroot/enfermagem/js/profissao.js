/*
 * Plantonista — perfis profissionais (área de atuação de quem usa o app).
 * Escolhido no primeiro acesso e trocável a qualquer momento; fica só no aparelho.
 * Cada perfil reorganiza a tela inicial e tem uma página "Para você" com o conteúdo
 * do app mais usado por aquela profissão. Os textos são próprios do Plantonista;
 * os atalhos apontam para conteúdos que já têm fonte e revisão própria.
 * Estrutura: { id, nome, curto, icon, cor, desc, sub, rotuloTexto, legal: [[norma, resumo]],
 *              qa: [[href, ícone, título, classe?]], grupos: [{ t, ic, itens: [[href, ícone, título, descrição]] }],
 *              rotina: [itens do início do plantão], modulos: [ids], trilhas: [ids], quiz: [áreas] }
 */
(function (root) {
  'use strict';

  var PERFIS = [
    {
      id: 'enfermeiro', nome: 'Enfermeiro(a)', curto: 'Enfermagem', icon: '🩺', cor: '#0f766e',
      desc: 'Processo de Enfermagem, gestão do cuidado, supervisão da equipe e procedimentos de maior complexidade.',
      sub: 'Processo de Enfermagem, segurança do paciente, alta vigilância e gestão do plantão — em um só lugar.',
      rotuloTexto: 'Resumo do preparo e da administração',
      legal: [
        ['Lei nº 7.498/1986, art. 11', 'Atividades privativas do enfermeiro, como a consulta e a prescrição da assistência de enfermagem e os cuidados de maior complexidade técnica.'],
        ['Decreto nº 94.406/1987', 'Regulamenta a Lei do Exercício Profissional da Enfermagem.'],
        ['Resolução COFEN nº 736/2024', 'Processo de Enfermagem em 5 etapas, registrado no prontuário.']
      ],
      qa: [['#/processo-enfermagem', '🧾', 'Processo de Enf.'], ['#/pcr', '🚨', 'PCR', 'qa-red'], ['#/infusao', '🫀', 'Infusões'], ['#/sbar', '📝', 'SBAR']],
      grupos: [
        { t: 'Processo de Enfermagem e gestão', ic: '🧾', itens: [
          ['#/processo-enfermagem', '🧾', 'Processo de Enfermagem', 'Focos de cuidado, metas e prescrição de enfermagem prontas para o prontuário'],
          ['#/escala/fugulin', '📋', 'Classificação de pacientes (Fugulin)', 'Grau de dependência para organizar a equipe'],
          ['#/turno', '🩺', 'Painel do plantão', 'Agenda de medicações, pacientes e maletas'],
          ['#/sbar', '📝', 'Passagem de plantão (SBAR)', 'Roteiro estruturado para não esquecer nada'],
          ['#/instituicao', '🏥', 'Minha instituição', 'Protocolos locais, contatos e padrões da unidade']] },
        { t: 'Segurança do paciente', ic: '🛡️', itens: [
          ['#/protocolo/seguranca-paciente', '🛡️', 'Metas de segurança do paciente', 'Identificação, comunicação, medicação, cirurgia, quedas e lesão por pressão'],
          ['#/aplicacao/certos', '✅', 'Checklist dos certos', 'Conferência antes de administrar'],
          ['#/escala/morse', '📋', 'Risco de queda (Morse)', 'Avaliação e medidas de prevenção'],
          ['#/escala/braden', '📋', 'Risco de lesão por pressão (Braden)', 'Avaliação da pele e prevenção'],
          ['#/protocolo/quedas', '📑', 'Prevenção de quedas', 'Conduta da equipe'],
          ['#/protocolo/lesao-pressao', '🩹', 'Lesão por pressão', 'Prevenção, classificação e curativo']] },
        { t: 'Alta vigilância e terapia infusional', ic: '💉', itens: [
          ['#/infusao', '🫀', 'Infusão contínua', 'Vasoativos, sedação, insulina e heparina: dose ↔ mL/h'],
          ['#/calc/vazao-bomba', '⚙️', 'Vazão da bomba', 'Volume e tempo → mL/h'],
          ['#/compatibilidade', '🔗', 'Interações e compatibilidade em Y', 'Checar medicamentos que correm juntos'],
          ['#/protocolo/hemotransfusao', '🩸', 'Hemotransfusão', 'Checagem, sinais vitais e reações'],
          ['#/protocolo/extravasamento', '⚠️', 'Extravasamento', 'O que fazer quando o medicamento sai da veia'],
          ['#/hipodermoclise', '💧', 'Hipodermóclise', 'Hidratação e medicamentos por via subcutânea']] },
        { t: 'Procedimentos de maior complexidade', ic: '📘', itens: [
          ['#/pop/svd', '📘', 'Sondagem vesical de demora', 'Material, passo a passo e cuidados'],
          ['#/pop/sne', '📘', 'Sonda nasoenteral', 'Passagem e confirmação do posicionamento'],
          ['#/pop/cvc', '📘', 'Cuidados com cateter central', 'Curativo, manutenção e prevenção de infecção'],
          ['#/pop/gaso', '📘', 'Coleta de gasometria arterial', 'Passo a passo e cuidados'],
          ['#/pop/hemotrans', '📘', 'Instalação de hemocomponente', 'Conferência à beira-leito']] },
        { t: 'Paciente grave', ic: '🚨', itens: [
          ['#/escala/news2', '📊', 'NEWS2', 'Detecção precoce de piora clínica'],
          ['#/codigos', '⏱️', 'Códigos de emergência', 'Sepse, AVC, IAM e Trauma cronometrados'],
          ['#/uti', '🏥', 'UTI', 'Ventilação, sedação, vasoativos e escalas do paciente crítico'],
          ['#/gasometria', '🧪', 'Gasometria', 'Interpretação passo a passo']] }
      ],
      rotina: [
        'Receber a passagem de plantão de forma estruturada (SBAR) e priorizar os pacientes mais graves.',
        'Conferir a escala da equipe e distribuir os pacientes conforme o grau de dependência.',
        'Revisar prescrições, aprazamento e medicamentos de alta vigilância com dupla checagem.',
        'Checar carrinho de emergência, materiais e validade das maletas da unidade.',
        'Reavaliar riscos (queda, lesão por pressão, piora clínica) e atualizar o plano de cuidados.',
        'Registrar o Processo de Enfermagem no prontuário e repassar pendências ao fim do plantão.'
      ],
      modulos: ['clinica', 'uti', 'emergencia', 'feridas', 'domiciliar', 'pediatria', 'obstetricia', 'ubs'],
      trilhas: ['critico', 'integral', 'farmaco'], quiz: ['seguranca', 'infeccao', 'uti']
    },
    {
      id: 'tecnico', nome: 'Técnico(a) de enfermagem', curto: 'Técnico', icon: '💉', cor: '#2563eb',
      desc: 'Preparo e administração de medicamentos, sinais vitais, procedimentos e registro, sob supervisão do enfermeiro.',
      sub: 'Preparo, administração, gotejamento, procedimentos e registro do plantão — em um só lugar.',
      rotuloTexto: 'Resumo do preparo e da administração',
      legal: [
        ['Lei nº 7.498/1986, art. 12', 'Atividades do técnico de enfermagem: assistência de nível médio e participação no planejamento do cuidado.'],
        ['Lei nº 7.498/1986, art. 15', 'Em instituições de saúde, técnicos e auxiliares atuam sob orientação e supervisão do enfermeiro.'],
        ['Decreto nº 94.406/1987', 'Regulamenta a Lei do Exercício Profissional da Enfermagem.']
      ],
      qa: [['#/calc/gotejamento', '💧', 'Gotejamento'], ['#/pcr', '🚨', 'PCR', 'qa-red'], ['#/aplicacao', '💉', 'Aplicação'], ['#/plantao', '🗓️', 'Agenda']],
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
        { t: 'Sinais vitais e avaliação', ic: '📊', itens: [
          ['#/escala/dor', '📋', 'Escala de dor', 'Avaliar e registrar a dor'],
          ['#/escala/news2', '📊', 'NEWS2', 'Sinais de piora: quando chamar o enfermeiro'],
          ['#/escala/flebite', '📋', 'Flebite', 'Avaliação do acesso venoso'],
          ['#/calc/balanco', '⚖️', 'Balanço hídrico', 'Entradas e saídas do plantão'],
          ['#/calc/debito-urinario', '🚻', 'Débito urinário', 'mL/kg/h']] },
        { t: 'Procedimentos do dia a dia', ic: '📘', itens: [
          ['#/pop/maos', '📘', 'Higiene das mãos', 'Os momentos e a técnica'],
          ['#/pop/avp', '📘', 'Acesso venoso periférico', 'Punção, fixação e cuidados'],
          ['#/pop/im', '📘', 'Injeção intramuscular', 'Locais, volumes e técnica'],
          ['#/pop/sc', '📘', 'Injeção subcutânea', 'Técnica e rodízio de locais'],
          ['#/pop/glicemia', '📘', 'Glicemia capilar', 'Passo a passo e registro'],
          ['#/pop/pressao', '📘', 'Pressão arterial', 'Técnica de aferição'],
          ['#/pop/o2', '📘', 'Oxigenoterapia', 'Dispositivos e cuidados'],
          ['#/pop/decubito', '📘', 'Mudança de decúbito', 'Posicionamento e prevenção de lesão']] },
        { t: 'Plantão e registro', ic: '🗓️', itens: [
          ['#/plantao', '🗓️', 'Agenda de medicações', 'Horários por leito com alertas'],
          ['#/sbar', '📝', 'Passagem de plantão (SBAR)', 'Roteiro para passar e receber'],
          ['#/maletas', '🧰', 'Maletas', 'Itens e validade'],
          ['#/emergencia', '🚑', 'Central de emergência', 'PCR, códigos e antídotos']] }
      ],
      rotina: [
        'Receber a passagem de plantão e conferir quais pacientes estão sob seus cuidados.',
        'Conferir a prescrição e o aprazamento antes de preparar qualquer medicamento.',
        'Aplicar o checklist dos certos e pedir dupla checagem nos medicamentos de alta vigilância.',
        'Verificar sinais vitais nos horários e comunicar ao enfermeiro qualquer alteração.',
        'Conferir acessos venosos, sondas, drenos e curativos do seu paciente.',
        'Registrar no prontuário o que foi feito e o que ficou pendente.'
      ],
      modulos: ['clinica', 'emergencia', 'uti', 'domiciliar', 'feridas', 'pediatria', 'obstetricia', 'ubs'],
      trilhas: ['farmaco', 'emergencia', 'integral'], quiz: ['farmaco', 'seguranca', 'emergencia']
    },
    {
      id: 'medico', nome: 'Médico(a)', curto: 'Medicina', icon: '🥼', cor: '#7c3aed',
      desc: 'Emergência, paciente crítico, escores de decisão clínica, distúrbios hidroeletrolíticos e terapêutica.',
      sub: 'Doses, infusões, escores, protocolos e emergência para o seu plantão — em um só lugar.',
      rotuloTexto: 'Prescrição sugerida',
      legal: [
        ['Lei nº 12.842/2013', 'Dispõe sobre o exercício da Medicina e as atividades privativas do médico, incluindo a prescrição.'],
        ['Código de Ética Médica (Res. CFM nº 2.217/2018)', 'A decisão terapêutica é do médico; ferramentas de apoio não substituem o julgamento clínico.']
      ],
      qa: [['#/pcr', '🚨', 'PCR', 'qa-red'], ['#/infusao', '🫀', 'Vasoativos'], ['#/sri', '💉', 'Intubação'], ['#/escalas', '📋', 'Escores']],
      grupos: [
        { t: 'Emergência e via aérea', ic: '🚨', itens: [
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
          ['#/protocolo/hiperk', '📑', 'Hipercalemia', 'Estabilização e tratamento'],
          ['#/protocolo/cad', '📑', 'Cetoacidose diabética', 'Hidratação, insulina e potássio']] },
        { t: 'Terapêutica e exames', ic: '💊', itens: [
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
      id: 'farmaceutico', nome: 'Farmacêutico(a)', curto: 'Farmácia', icon: '⚗️', cor: '#c2410c',
      desc: 'Validação da prescrição, interações, estabilidade, vias de administração, ajuste de dose e farmacovigilância.',
      sub: 'Validação, interações, estabilidade, diluição e ajuste de dose — em um só lugar.',
      rotuloTexto: 'Resumo para validação farmacêutica',
      legal: [
        ['Lei nº 13.021/2014', 'Dispõe sobre o exercício e a fiscalização das atividades farmacêuticas.'],
        ['Resolução CFF nº 585/2013', 'Atribuições clínicas do farmacêutico, como a revisão da farmacoterapia e o acompanhamento do paciente.']
      ],
      qa: [['#/drogas', '💊', 'Bulário'], ['#/compatibilidade', '🔗', 'Interações'], ['#/aplicacao/conserv', '🗓️', 'Estabilidade'], ['#/calc/clearance', '🫘', 'Clearance']],
      grupos: [
        { t: 'Validação da prescrição', ic: '✅', itens: [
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
          ['#/calc/osmolalidade', '🧪', 'Osmolalidade', 'Calculada e gap osmolar'],
          ['#/protocolo/nutricao-enteral', '📑', 'Nutrição enteral', 'Administração e cuidados']] },
        { t: 'Segurança e farmacovigilância', ic: '🛡️', itens: [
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
      id: 'estudante', nome: 'Estudante da saúde', curto: 'Estudante', icon: '🎓', cor: '#0284c7',
      desc: 'Base científica, trilhas de estudo, casos clínicos, quiz, flashcards e treinos de cálculo.',
      sub: 'Teoria, casos, quiz e treino de cálculo para o estágio e as provas — em um só lugar.',
      rotuloTexto: 'Resumo do preparo e da administração',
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
    'Lei nº 11.788/2008 — estágio de estudantes.',
    'Programa Nacional de Segurança do Paciente (Portaria MS nº 529/2013) e RDC Anvisa nº 36/2013.'
  ];

  function porId(id) { for (var i = 0; i < PERFIS.length; i++) if (PERFIS[i].id === id) return PERFIS[i]; return null; }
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

  var api = { PERFIS: PERFIS, FONTES: FONTES, porId: porId, valido: valido, ordenarModulos: ordenarModulos, atalhos: atalhos, destaques: destaques };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Profissao = api;
})(this);
