/*
 * Plantonista — Simulação e treino: casos clínicos interativos e quizzes por área.
 * Conteúdo próprio, escrito a partir das diretrizes citadas em cada item (fonte). Material de ESTUDO:
 * não substitui protocolos institucionais nem a prescrição. Revisar com o conselho editorial antes de uso formal.
 *
 * QUIZ[area] = { fonte, q: [[pergunta, [opções], índiceCorreto, explicação]] }
 * CASOS = [{ id, area, nome, icon, resumo, fonte, link, sinais, etapas: [{ texto, sinais?, pergunta, opcoes: [[texto, correta, comentário]] }], pontos }]
 */
(function (root) {
  'use strict';

  var AREAS = [
    ['emergencia', '🚨', 'Emergência e PCR', '#ef4444'], ['uti', '🫁', 'UTI e ventilação', '#0ea5e9'], ['clinica', '🩺', 'Clínica e enfermaria', '#14b8a6'],
    ['pediatria', '🧸', 'Pediatria', '#f59e0b'], ['obstetricia', '🤰', 'Obstetrícia', '#ec4899'], ['feridas', '🩹', 'Feridas e queimaduras', '#f97316'],
    ['infeccao', '🦠', 'Controle de infecção', '#22c55e'], ['seguranca', '🛡️', 'Segurança do paciente', '#6366f1'], ['farmaco', '💊', 'Farmacologia e cálculo', '#a855f7'],
    ['neuro', '🧠', 'Neurológico e escalas', '#06b6d4']
  ];

  var QUIZ = {
    emergencia: { fonte: 'AHA — Diretrizes de RCP e ACE 2020 (atualizações 2023).', q: [
      ['Frequência das compressões torácicas no adulto:', ['60–80/min', '100–120/min', '130–150/min', 'O mais rápido possível, sem limite'], 1, 'AHA: 100 a 120 compressões por minuto, com retorno total do tórax.'],
      ['Profundidade das compressões no adulto:', ['2–3 cm', '3–4 cm', '5–6 cm', '7–8 cm'], 2, 'Pelo menos 5 cm, sem passar de 6 cm.'],
      ['Relação compressão:ventilação no adulto sem via aérea avançada:', ['15:2', '30:2', '5:1', '30:1'], 1, 'Adulto, 1 ou 2 socorristas: 30:2.'],
      ['Quais ritmos de PCR são chocáveis?', ['Assistolia e AESP', 'FV e TV sem pulso', 'Bradicardia sinusal', 'Todos'], 1, 'Fibrilação ventricular e taquicardia ventricular sem pulso.'],
      ['Adrenalina na PCR do adulto:', ['1 mg EV/IO a cada 3–5 min', '0,5 mg IM uma vez', '10 mg EV em bolus único', '1 mg a cada 15 min'], 0, '1 mg EV/IO, repetido a cada 3–5 minutos.'],
      ['Com via aérea avançada instalada, a ventilação na RCP do adulto é:', ['30:2 com pausas', '1 ventilação a cada 6 s, com compressões contínuas', '1 ventilação a cada 2 s', 'Não ventilar'], 1, 'Cerca de 10 ventilações/min, sem interromper as compressões.']
    ] },
    uti: { fonte: 'ARDSNet 2000; Definição de Berlim 2012; Diretrizes Brasileiras de Ventilação Mecânica (AMIB/SBPT 2013); PADIS 2018.', q: [
      ['Volume corrente protetor na SDRA:', ['10–12 mL/kg do peso real', '6 mL/kg do peso predito (4–8)', '3 mL/kg do peso real', '15 mL/kg do peso predito'], 1, 'Ventilação protetora: 6 mL/kg de peso predito pela altura e sexo.'],
      ['Pressão de platô alvo na ventilação protetora:', ['≤ 30 cmH₂O', '≤ 45 cmH₂O', '≥ 35 cmH₂O', 'Não importa'], 0, 'Manter platô ≤ 30 cmH₂O (e driving pressure idealmente ≤ 15).'],
      ['P/F = 150 com PEEP ≥ 5 cmH₂O, na definição de Berlim, é SDRA:', ['Leve', 'Moderada', 'Grave', 'Não é SDRA'], 1, 'Leve 200–300; moderada 100–200; grave ≤ 100.'],
      ['Elevação da cabeceira para prevenir PAV:', ['0°', '10–15°', '30–45°', '90° sempre'], 2, 'Cabeceira entre 30° e 45°, salvo contraindicação.'],
      ['Pressão do balonete (cuff) do tubo traqueal geralmente recomendada:', ['5–10 cmH₂O', '20–30 cmH₂O', '40–50 cmH₂O', 'Quanto maior, melhor'], 1, 'Faixa de 20–30 cmH₂O: evita microaspiração e isquemia da mucosa.'],
      ['Para a maioria dos pacientes em ventilação, as diretrizes preferem:', ['Sedação profunda de rotina', 'Sedação leve com analgesia primeiro', 'Bloqueador neuromuscular contínuo para todos', 'Nenhuma analgesia'], 1, 'PADIS 2018: analgesia primeiro e sedação leve (RASS-alvo próximo de 0 a −2).']
    ] },
    clinica: { fonte: 'MS — Guia para uso de hemocomponentes (2015); ASPEN; INS 2021 (terapia infusional); MS — Hipodermóclise (INCA).', q: [
      ['Padrão-ouro para confirmar a posição da sonda nasoenteral antes da dieta:', ['Ausculta com ar', 'Radiografia', 'Aspirar e olhar a cor', 'Perguntar ao paciente'], 1, 'A ausculta não é confiável; a radiografia confirma a posição antes do primeiro uso.'],
      ['Durante a transfusão, febre e calafrios. Primeira conduta:', ['Acelerar para terminar logo', 'Interromper, manter acesso com SF 0,9%, checar sinais vitais e comunicar', 'Dar antitérmico e seguir', 'Trocar o equipo e continuar'], 1, 'Toda suspeita de reação transfusional começa interrompendo a transfusão e mantendo o acesso.'],
      ['Sinais de flebite no cateter periférico (dor, eritema, calor, cordão):', ['Lavar com SF e manter', 'Remover o cateter e avaliar/registrar', 'Aplicar pomada e manter', 'Aumentar a vazão'], 1, 'Cateter com flebite deve ser removido; registrar o grau e puncionar outro sítio.'],
      ['A hipodermóclise NÃO é indicada para:', ['Hidratação leve a moderada', 'Paciente em cuidados paliativos', 'Reposição rápida de volume no choque', 'Alguns medicamentos compatíveis'], 2, 'A via subcutânea tem absorção lenta; não serve para emergências de volume.'],
      ['A escala de Bristol avalia:', ['Dor', 'Forma e consistência das fezes', 'Risco de queda', 'Nível de consciência'], 1, 'Sete tipos, de fezes endurecidas a líquidas.'],
      ['No balanço hídrico, entra como “entrada”:', ['Diurese', 'Drenos', 'Soros, dieta e medicamentos diluídos', 'Vômitos'], 2, 'Entradas: tudo o que é infundido ou ingerido; saídas: diurese, drenos, vômitos, evacuações.']
    ] },
    pediatria: { fonte: 'AHA PALS 2020; Holliday & Segar (1957); MS — Manejo do paciente com diarreia; SBP.', q: [
      ['Manutenção hídrica diária (Holliday-Segar) para 15 kg:', ['1.000 mL', '1.250 mL', '1.500 mL', '750 mL'], 1, '100 mL/kg até 10 kg (1.000) + 50 mL/kg de 10 a 20 kg (5 × 50 = 250).'],
      ['RCP pediátrica com 2 socorristas — relação compressão:ventilação:', ['30:2', '15:2', '5:1', '3:1'], 1, 'Criança e lactente com 2 socorristas: 15:2 (com 1 socorrista: 30:2).'],
      ['Profundidade da compressão no lactente:', ['1 cm', 'Cerca de 4 cm (1/3 do tórax)', '6 cm', '8 cm'], 1, 'Pelo menos 1/3 do diâmetro anteroposterior: ~4 cm no lactente, ~5 cm na criança.'],
      ['O Apgar é avaliado:', ['Só ao nascer', 'No 1º e no 5º minuto', 'Na 1ª hora', 'No 10º dia'], 1, 'Repetir a cada 5 min até 20 min se o escore for < 7.'],
      ['Principal agente da bronquiolite viral aguda:', ['Vírus sincicial respiratório', 'Streptococcus pneumoniae', 'Rotavírus', 'Influenza B'], 0, 'O VSR é o agente mais frequente.'],
      ['Desidratação grave (letargia, olhos muito fundos, prega muito lenta) — plano do MS:', ['Plano A', 'Plano B', 'Plano C (hidratação venosa)', 'Só observar'], 2, 'Plano C: reidratação endovenosa imediata.']
    ] },
    obstetricia: { fonte: 'MS — Manual de Gestação de Alto Risco (2022); OMS — Prevenção e tratamento da HPP (2012/2017); FEBRASGO.', q: [
      ['Pela regra de Naegele, a DPP é:', ['DUM + 7 dias − 3 meses', 'DUM + 14 dias + 9 meses', 'DUM − 7 dias + 3 meses', 'DUM + 40 dias'], 0, 'Some 7 dias e subtraia 3 meses (ou some 9) à data da última menstruação.'],
      ['Antídoto da intoxicação por sulfato de magnésio:', ['Naloxona', 'Gluconato de cálcio 10% EV lento', 'Flumazenil', 'Bicarbonato'], 1, 'Gluconato de cálcio 10%, 10 mL EV lento.'],
      ['Durante o sulfato de magnésio, monitorar:', ['Só a temperatura', 'Reflexo patelar, FR e diurese', 'Só a glicemia', 'Peso diário'], 1, 'Reflexo abolido, FR baixa ou oligúria indicam risco de intoxicação.'],
      ['Uterotônico de escolha na prevenção da HPP após o nascimento:', ['Ocitocina 10 UI IM', 'Misoprostol de rotina para todas', 'Metilergometrina na hipertensa', 'Nenhum'], 0, 'OMS: ocitocina 10 UI IM/EV logo após o nascimento.'],
      ['Ácido tranexâmico na HPP deve ser iniciado:', ['Após 24 h', 'Em até 3 h do parto', 'Só se o fibrinogênio for normal', 'Nunca'], 1, '1 g EV em até 3 horas do parto (estudo WOMAN / OMS 2017).'],
      ['Pré-eclâmpsia:', ['PA ≥ 140/90 antes de 20 semanas', 'PA ≥ 140/90 após 20 semanas + proteinúria ou lesão de órgão-alvo', 'Só edema', 'Qualquer cefaleia'], 1, 'Hipertensão após 20 semanas com proteinúria ou sinais de gravidade.']
    ] },
    feridas: { fonte: 'NPIAP 2016/2019 — classificação de lesão por pressão; Braden; ATLS/ABA — queimaduras.', q: [
      ['Lesão por pressão estágio 2:', ['Pele íntegra com eritema que não embranquece', 'Perda parcial da espessura com exposição da derme', 'Perda total com gordura visível', 'Exposição de osso'], 1, 'Leito rosa/vermelho, úmido; pode ser bolha íntegra ou rompida. Sem tecido adiposo visível.'],
      ['Gordura visível, sem fáscia, músculo ou osso:', ['Estágio 1', 'Estágio 2', 'Estágio 3', 'Estágio 4'], 2, 'Estágio 3: perda total da espessura da pele.'],
      ['Base coberta por esfacelo ou escara que impede ver a profundidade:', ['Estágio 1', 'Não classificável', 'Estágio 2', 'Lesão tissular profunda'], 1, 'Só é possível estadiar após remover o tecido que cobre a base.'],
      ['Área roxa/marrom persistente, que não embranquece, em pele íntegra:', ['Lesão tissular profunda', 'Estágio 1', 'Dermatite', 'Estágio 4'], 0, 'Sugere dano em tecidos profundos por pressão/cisalhamento.'],
      ['Na escala de Braden:', ['Quanto maior o escore, maior o risco', 'Quanto menor o escore, maior o risco', 'Só avalia nutrição', 'Não avalia umidade'], 1, 'Seis subescalas; escores baixos indicam maior risco.'],
      ['Primeiro cuidado local em queimadura térmica recente:', ['Gelo direto', 'Pasta de dente', 'Resfriar com água corrente em temperatura ambiente', 'Furar as bolhas'], 2, 'Água corrente (não gelada) interrompe a queimadura; evitar hipotermia em grandes áreas.']
    ] },
    infeccao: { fonte: 'CDC — Isolation Precautions (2007, atualizações); Anvisa — Medidas de prevenção de IRAS; OMS — Higiene das mãos.', q: [
      ['Tuberculose pulmonar bacilífera suspeita:', ['Precaução de contato', 'Gotículas — máscara cirúrgica', 'Aerossóis — respirador N95/PFF2 e quarto privativo', 'Só padrão'], 2, 'Aerossóis: N95/PFF2 e quarto privativo (idealmente com pressão negativa).'],
      ['Influenza:', ['Gotículas — máscara cirúrgica', 'Aerossóis sempre', 'Nenhuma', 'Só luvas'], 0, 'Gotículas; em procedimentos que geram aerossol, usar N95/PFF2.'],
      ['Clostridioides difficile — higiene das mãos:', ['Só álcool gel', 'Água e sabão (o álcool não elimina esporos)', 'Não precisa', 'Clorexidina alcoólica'], 1, 'Contato + água e sabão; limpeza do ambiente com esporicida.'],
      ['Paciente colonizado por KPC ou MRSA:', ['Precaução de contato — avental e luvas', 'Aerossóis', 'Gotículas', 'Isolamento reverso'], 0, 'Contato, com equipamentos de uso exclusivo quando possível.'],
      ['Qual NÃO é um dos 5 momentos de higiene das mãos (OMS)?', ['Antes de tocar o paciente', 'Antes de procedimento limpo/asséptico', 'Após tocar superfícies próximas ao paciente', 'Antes de entrar no posto de enfermagem'], 3, 'Os 5 momentos: antes do contato, antes de procedimento asséptico, após risco de fluidos, após contato, após superfícies próximas.'],
      ['Varicela:', ['Só contato', 'Aerossóis + contato', 'Gotículas', 'Nenhuma'], 1, 'Aerossóis e contato até todas as lesões virarem crostas.']
    ] },
    seguranca: { fonte: 'MS/Anvisa — Protocolos básicos de segurança do paciente (2013); OMS — Cirurgia Segura; ISMP Brasil.', q: [
      ['Identificação do paciente antes de medicar:', ['Número do leito', 'Pelo menos dois identificadores (ex.: nome completo e data de nascimento)', 'Só o primeiro nome', 'Diagnóstico'], 1, 'Nunca usar o número do leito ou do quarto como identificador.'],
      ['Medicamentos de alta vigilância (ex.: KCl concentrado, insulina, heparina):', ['Dispensam conferência', 'Exigem dupla checagem independente', 'Podem ficar em qualquer lugar', 'São sempre orais'], 1, 'ISMP: barreiras como dupla checagem, armazenamento separado e rótulos de alerta.'],
      ['KCl 19,1% EV:', ['Pode ser feito em bolus lento', 'Nunca em bolus: sempre diluído e em bomba', 'Pode ser diluído em 10 mL e feito direto', 'É usado IM'], 1, 'Bolus de potássio concentrado pode causar parada cardíaca.'],
      ['Checklist de cirurgia segura da OMS tem 3 momentos:', ['Antes da indução, antes da incisão e antes de sair da sala', 'Só na alta', 'Só antes da incisão', 'No pós-operatório tardio'], 0, 'Sign in, time out e sign out.'],
      ['Após um erro de medicação sem dano:', ['Não registrar', 'Cuidar do paciente, comunicar e notificar ao núcleo de segurança', 'Punir quem errou', 'Esperar alguém perceber'], 1, 'Notificar para aprender e corrigir o processo — cultura justa, não punitiva.'],
      ['Prevenção de quedas — alto risco:', ['Grades abaixadas e luz apagada', 'Medidas universais + intervenções do risco (grades, campainha ao alcance, calçado, acompanhamento)', 'Nenhuma medida', 'Contenção mecânica de rotina'], 1, 'Avaliar o risco (ex.: Morse) e aplicar o pacote de prevenção.']
    ] },
    farmaco: { fonte: 'Cálculos de enfermagem: fórmulas padrão de gotejamento, regra de três e infusão contínua. Concentrações de exemplo: confira o padrão da sua instituição.', q: [
      ['500 mL em 8 h, equipo macrogotas (20 gotas/mL). Gotas/min:', ['≈ 10', '≈ 21', '≈ 42', '≈ 63'], 1, 'Gotas/min = volume ÷ (horas × 3) = 500 ÷ 24 ≈ 20,8 → 21.'],
      ['300 mL em 6 h, equipo microgotas. Microgotas/min:', ['50', '100', '17', '300'], 0, 'Microgotas/min = volume ÷ horas = 300 ÷ 6 = 50 (igual a mL/h).'],
      ['Dipirona 500 mg/mL; prescrito 1 g. Volume:', ['0,5 mL', '1 mL', '2 mL', '5 mL'], 2, '1.000 mg ÷ 500 mg/mL = 2 mL.'],
      ['Insulina U-100; prescrito 10 UI. Volume:', ['1 mL', '0,1 mL', '0,01 mL', '10 mL'], 1, 'U-100 = 100 UI/mL → 10 UI = 0,1 mL (use seringa de insulina).'],
      ['Heparina 5.000 UI/mL; prescrito 2.500 UI SC. Volume:', ['0,25 mL', '0,5 mL', '1 mL', '2,5 mL'], 1, '2.500 ÷ 5.000 = 0,5 mL.'],
      ['Noradrenalina 16 mcg/mL (ex.: 4 mg em 250 mL), 80 kg, 0,1 mcg/kg/min. Vazão:', ['15 mL/h', '30 mL/h', '48 mL/h', '8 mL/h'], 1, '0,1 × 80 = 8 mcg/min × 60 = 480 mcg/h ÷ 16 = 30 mL/h.']
    ] },
    neuro: { fonte: 'Teasdale & Jennett; Glasgow (atualização 2014); RASS (Sessler 2002); qSOFA (Sepsis-3, 2016); NEWS2 (RCP 2017).', q: [
      ['Pontuação máxima e mínima da Escala de Glasgow:', ['0 a 15', '3 a 15', '1 a 10', '3 a 12'], 1, 'Ocular 1–4, verbal 1–5, motora 1–6.'],
      ['Flexão anormal (decorticação) na resposta motora vale:', ['5', '4', '3', '2'], 2, '6 obedece, 5 localiza, 4 retirada, 3 flexão anormal, 2 extensão, 1 nenhuma.'],
      ['Glasgow ≤ 8 sugere:', ['Alta', 'Necessidade de proteger a via aérea', 'Apenas observação', 'Sedação extra'], 1, 'Classicamente indica avaliar via aérea definitiva.'],
      ['RASS 0 significa:', ['Combativo', 'Alerta e calmo', 'Sedação profunda', 'Não despertável'], 1, 'Escala de +4 (combativo) a −5 (não despertável).'],
      ['Critérios do qSOFA:', ['FC > 90, T > 38, leucócitos', 'FR ≥ 22, alteração mental, PAS ≤ 100', 'Lactato, PAM, diurese', 'SpO₂, FiO₂, PEEP'], 1, '2 ou mais pontos: maior risco de desfecho ruim na suspeita de infecção.'],
      ['NEWS2 ≥ 7:', ['Risco baixo', 'Risco médio', 'Risco alto — resposta de emergência', 'Sem significado'], 2, 'NEWS2 ≥ 7: avaliação de emergência pela equipe de resposta rápida.']
    ] }
  };

  var CASOS = [
    { id: 'sepse', area: 'emergencia', nome: 'Febre e confusão no PS', icon: '🦠', resumo: 'Reconhecer a sepse e aplicar o pacote da 1ª hora',
      fonte: 'Surviving Sepsis Campaign 2021; ILAS — protocolo gerenciado de sepse.', link: '#/protocolo/sepse',
      sinais: { FC: 118, PA: '86/50', FR: 26, SpO2: 93, T: '38,9' },
      etapas: [
        { texto: 'Mulher, 68 anos, disúria há 3 dias. Chega febril, sonolenta e taquipneica.', pergunta: 'Qual a principal suspeita e o primeiro passo?', opcoes: [
          ['Suspeitar de sepse e acionar o protocolo (triagem positiva)', true, 'qSOFA ≥ 2 (FR ≥ 22, alteração mental, PAS ≤ 100). A hora zero começa no reconhecimento.'],
          ['Aguardar a urocultura para decidir', false, 'Esperar exames atrasa o tratamento; cada hora sem antibiótico aumenta a mortalidade.'],
          ['Dar antitérmico e reavaliar em 4 horas', false, 'Febre com hipotensão e confusão exige ação imediata.']] },
        { texto: 'Protocolo aberto.', pergunta: 'O que compõe o pacote da 1ª hora?', opcoes: [
          ['Lactato, hemoculturas antes do antibiótico, antibiótico de amplo espectro e cristaloide 30 mL/kg se hipotensão ou lactato ≥ 4', true, 'Pacote da 1ª hora da SSC.'],
          ['Antibiótico só após o resultado das hemoculturas', false, 'Colher culturas antes, mas sem atrasar o antibiótico.'],
          ['Somente cristaloide e observação', false, 'Antibiótico precoce é o pilar do tratamento.']] },
        { texto: 'Após 30 mL/kg de cristaloide, a PA segue baixa.', sinais: { FC: 112, PA: '82/48', PAM: 59, FR: 24, SpO2: 94 }, pergunta: 'PAM < 65 mmHg após o volume. Próximo passo?', opcoes: [
          ['Iniciar noradrenalina com meta de PAM ≥ 65 mmHg', true, 'Vasopressor de 1ª escolha. Pode começar em veia periférica calibrosa, com vigilância, enquanto se obtém acesso central.'],
          ['Dopamina como primeira escolha', false, 'Noradrenalina é preferida; dopamina causa mais arritmias.'],
          ['Repetir 30 mL/kg sem reavaliar', false, 'Mais volume só com reavaliação da responsividade.']] }
      ], pontos: ['Reconhecer cedo e marcar a hora zero.', 'Culturas antes do antibiótico — sem atrasá-lo.', 'Noradrenalina se PAM < 65 mmHg após volume.'] },

    { id: 'avc', area: 'emergencia', nome: 'Déficit neurológico súbito', icon: '🧠', resumo: 'Código AVC, janela e pressão para trombólise',
      fonte: 'AHA/ASA 2019 — manejo precoce do AVC isquêmico agudo.', link: '#/protocolo/avc',
      sinais: { FC: 88, PA: '178/96', FR: 18, SpO2: 96, Glic: 112 },
      etapas: [
        { texto: 'Homem, 62 anos: desvio de rima e fraqueza no braço direito há 50 minutos.', pergunta: 'Primeira conduta:', opcoes: [
          ['Acionar o código AVC, registrar o último momento visto bem e checar a glicemia capilar', true, 'Hipoglicemia imita AVC; o horário define a janela terapêutica.'],
          ['Dar AAS imediatamente', false, 'Antiagregante só após a imagem excluir hemorragia.'],
          ['Baixar a PA para 120/80 rapidamente', false, 'Redução agressiva pode piorar a área de penumbra.']] },
        { texto: 'Glicemia normal. Equipe acionada.', pergunta: 'Exame prioritário:', opcoes: [
          ['Tomografia de crânio sem contraste o mais rápido possível', true, 'Exclui hemorragia; meta porta-agulha ≤ 60 minutos.'],
          ['Punção lombar', false, 'Não faz parte da avaliação inicial do AVC isquêmico.'],
          ['Aguardar a ressonância do dia seguinte', false, 'Tempo é cérebro.']] },
        { texto: 'TC sem sangramento, 1 h 40 min do início.', pergunta: 'Para trombólise, a PA deve estar:', opcoes: [
          ['< 185/110 mmHg antes e ≤ 180/105 nas 24 h seguintes', true, 'Controle pressórico obrigatório para reduzir sangramento.'],
          ['< 120/80 mmHg', false, 'Não é a meta para elegibilidade.'],
          ['A PA não interfere', false, 'PA acima do limite contraindica a trombólise até ser controlada.']] }
      ], pontos: ['Último momento visto bem define a janela (até 4,5 h para trombólise EV).', 'Glicemia capilar sempre.', 'PA < 185/110 antes do trombolítico.'] },

    { id: 'iam', area: 'emergencia', nome: 'Dor torácica', icon: '❤️', resumo: 'ECG em 10 minutos e reperfusão',
      fonte: 'AHA/ACC — IAM com supra de ST; Diretriz da SBC sobre IAM com supradesnível de ST.', link: '#/protocolo/sca',
      sinais: { FC: 96, PA: '150/90', FR: 20, SpO2: 97 },
      etapas: [
        { texto: 'Homem, 55 anos, dor em aperto no peito há 40 min, com sudorese.', pergunta: 'Prioridade:', opcoes: [
          ['ECG de 12 derivações em até 10 minutos da chegada', true, 'Define rapidamente se há supra de ST.'],
          ['Aguardar a troponina', false, 'Na suspeita de IAM com supra, o ECG decide — não a troponina.'],
          ['Radiografia de tórax primeiro', false, 'Não deve atrasar o ECG.']] },
        { texto: 'ECG: supra de ST em parede inferior. SpO₂ 97%.', pergunta: 'Sobre o oxigênio:', opcoes: [
          ['Não é rotina; oferecer se SpO₂ < 90%', true, 'Oxigênio desnecessário não traz benefício.'],
          ['15 L/min para todos', false, 'Hiperóxia não melhora desfechos.'],
          ['Intubar', false, 'Sem indicação.']] },
        { texto: 'Prescrito nitrato sublingual.', pergunta: 'Antes do nitrato, verificar:', opcoes: [
          ['PA, uso recente de inibidor da PDE-5 e suspeita de infarto de ventrículo direito', true, 'Infarto inferior pode acometer o VD: nitrato pode causar hipotensão grave.'],
          ['Nada — é sempre seguro', false, 'Há contraindicações importantes.'],
          ['Só a glicemia', false, 'Não é o principal.']] },
        { texto: 'Hospital com hemodinâmica.', pergunta: 'Meta de tempo para angioplastia primária:', opcoes: [
          ['Porta-balão ≤ 90 minutos', true, 'Quanto antes a reperfusão, menor a área de necrose.'],
          ['Até 6 horas', false, 'Muito acima da meta.'],
          ['No dia seguinte', false, 'Inaceitável.']] }
      ], pontos: ['ECG em 10 minutos.', 'O₂ só se SpO₂ < 90%.', 'Porta-balão ≤ 90 min.'] },

    { id: 'pcr-fv', area: 'emergencia', nome: 'PCR em fibrilação ventricular', icon: '⚡', resumo: 'Choque, RCP de qualidade, drogas e causas reversíveis',
      fonte: 'AHA — Diretrizes de RCP e ACE 2020.', link: '#/pcr',
      sinais: { Ritmo: 'FV', PA: '—', SpO2: '—' },
      etapas: [
        { texto: 'Paciente não responde, sem respiração normal e sem pulso. Monitor: FV.', pergunta: 'Primeira ação:', opcoes: [
          ['Desfibrilar o mais rápido possível e retomar a RCP por 2 minutos', true, 'Choque precoce é o que mais aumenta a sobrevida na FV.'],
          ['Adrenalina antes do choque', false, 'No ritmo chocável, o choque vem primeiro.'],
          ['Checar pulso por 30 segundos', false, 'Checagem de pulso ≤ 10 s.']] },
        { texto: 'RCP em andamento.', pergunta: 'RCP de qualidade no adulto:', opcoes: [
          ['100–120/min, 5–6 cm, retorno total do tórax e mínimo de interrupções', true, 'Trocar o compressor a cada 2 minutos.'],
          ['80/min e 3 cm', false, 'Abaixo do recomendado.'],
          ['140/min e 7 cm', false, 'Acima do recomendado.']] },
        { texto: 'Após o 2º choque, FV persiste.', pergunta: 'Medicamento:', opcoes: [
          ['Adrenalina 1 mg EV/IO, repetir a cada 3–5 min', true, 'Na FV/TVsp, após o 2º choque.'],
          ['Atropina 1 mg', false, 'Não é usada na PCR.'],
          ['Adenosina 6 mg', false, 'Indicada na taquicardia supraventricular com pulso.']] },
        { texto: 'Após o 3º choque, FV persiste.', pergunta: 'Antiarrítmico:', opcoes: [
          ['Amiodarona 300 mg EV/IO em bolus (2ª dose 150 mg) — ou lidocaína', true, 'Para FV/TVsp refratária.'],
          ['Amiodarona 150 mg em 10 min como 1ª dose', false, 'Esse esquema é da taquicardia com pulso.'],
          ['Nenhum', false, 'Antiarrítmico é indicado na FV refratária.']] },
        { texto: 'Equipe organizada.', pergunta: 'O que mais procurar?', opcoes: [
          ['Causas reversíveis: 5H (hipóxia, hipovolemia, H⁺, hipo/hipercalemia, hipotermia) e 5T (tensão no tórax, tamponamento, toxinas, trombose pulmonar e coronária)', true, 'Tratar a causa é essencial para o retorno da circulação.'],
          ['Só esperar a adrenalina agir', false, 'Buscar ativamente a causa.'],
          ['Parar a RCP para colher exames', false, 'Minimizar interrupções.']] }
      ], pontos: ['FV/TVsp: choque primeiro.', 'Adrenalina após o 2º choque; amiodarona 300 mg após o 3º.', '5H e 5T.'] },

    { id: 'anafilaxia', area: 'emergencia', nome: 'Reação durante a infusão', icon: '🐝', resumo: 'Adrenalina IM é a primeira droga',
      fonte: 'World Allergy Organization 2020; Resuscitation Council UK 2021.', link: '#/protocolo/anafilaxia',
      sinais: { FC: 128, PA: '78/40', FR: 28, SpO2: 89 },
      etapas: [
        { texto: 'Minutos após iniciar um antibiótico EV: urticária, sibilância e hipotensão.', pergunta: 'Primeira conduta:', opcoes: [
          ['Interromper a infusão e aplicar adrenalina IM (1 mg/mL): 0,01 mg/kg, até 0,5 mg no adulto, na face anterolateral da coxa', true, 'Adrenalina IM é o tratamento de 1ª linha.'],
          ['Anti-histamínico EV como primeira droga', false, 'Alivia a pele, mas não trata o choque nem o broncoespasmo.'],
          ['Corticoide e observar', false, 'Corticoide não age a tempo.']] },
        { texto: 'Adrenalina aplicada.', pergunta: 'Posição e suporte:', opcoes: [
          ['Deitar com pernas elevadas (sentado se muita dispneia), O₂, acesso calibroso e cristaloide', true, 'Ficar em pé pode precipitar colapso.'],
          ['Colocar em pé para avaliar', false, 'Risco de parada.'],
          ['Restringir líquidos', false, 'Há vasodilatação e extravasamento capilar.']] },
        { texto: 'Após 5 minutos, ainda hipotenso.', pergunta: 'Próximo passo:', opcoes: [
          ['Repetir a adrenalina IM (intervalo de 5 min) e chamar ajuda para adrenalina EV contínua se refratário', true, 'Doses repetidas são comuns.'],
          ['Esperar o corticoide agir', false, 'Atraso perigoso.'],
          ['Dar mais anti-histamínico', false, 'Não reverte o choque.']] }
      ], pontos: ['Adrenalina IM primeiro.', 'Posição deitada, O₂ e volume.', 'Repetir a cada 5 min se necessário.'] },

    { id: 'hipoglicemia', area: 'clinica', nome: 'Sudorese e confusão na enfermaria', icon: '🍬', resumo: 'Regra dos 15 e via segura',
      fonte: 'ADA — Standards of Care in Diabetes 2024; Sociedade Brasileira de Diabetes.', link: '#/protocolo/hipoglicemia',
      sinais: { FC: 104, PA: '130/80', Glic: 42 },
      etapas: [
        { texto: 'Paciente com diabetes em uso de insulina, sudoreico, confuso, mas consegue engolir. Glicemia 42 mg/dL.', pergunta: 'Conduta:', opcoes: [
          ['15 g de carboidrato de absorção rápida por via oral e nova glicemia em 15 minutos', true, 'Regra dos 15; repetir se continuar < 70 mg/dL.'],
          ['Aplicar insulina regular', false, 'Agravaria a hipoglicemia.'],
          ['Aguardar a próxima refeição', false, 'Risco de convulsão e coma.']] },
        { texto: 'E se ele não conseguisse engolir com segurança?', pergunta: 'Conduta:', opcoes: [
          ['Glicose hipertônica EV (ou glucagon se sem acesso), conforme protocolo — nada pela boca', true, 'Rebaixamento = risco de aspiração.'],
          ['Água com açúcar pela boca mesmo rebaixado', false, 'Risco de aspiração.'],
          ['Esperar acordar', false, 'Hipoglicemia grave é emergência.']] },
        { texto: 'Em 15 minutos: glicemia 88 mg/dL, lúcido.', sinais: { FC: 86, PA: '128/78', Glic: 88 }, pergunta: 'Depois disso:', opcoes: [
          ['Oferecer lanche/refeição e investigar a causa (dose de insulina, jejum, função renal)', true, 'Evita recorrência.'],
          ['Liberar sem orientação', false, 'A hipoglicemia pode voltar.'],
          ['Suspender toda a insulina sem avaliação', false, 'Ajuste deve ser avaliado com a equipe.']] }
      ], pontos: ['< 70 mg/dL: tratar.', 'Consciente: 15 g VO e reavaliar em 15 min.', 'Rebaixado: EV ou glucagon, nada VO.'] },

    { id: 'eclampsia', area: 'obstetricia', nome: 'Convulsão na gestante', icon: '🤰', resumo: 'Sulfato de magnésio e vigilância da toxicidade',
      fonte: 'MS — Manual de Gestação de Alto Risco (2022); FEBRASGO.', link: '#/protocolo/pre-eclampsia',
      sinais: { FC: 110, PA: '172/114', FR: 20, SpO2: 95 },
      etapas: [
        { texto: 'Gestante, 34 semanas, com cefaleia e escotomas, convulsiona.', pergunta: 'Primeiro:', opcoes: [
          ['Proteger, decúbito lateral esquerdo, aspirar vias aéreas, O₂ e acesso venoso', true, 'Evita aspiração e trauma; melhora o retorno venoso.'],
          ['Conter em decúbito dorsal', false, 'Risco de aspiração e compressão da veia cava.'],
          ['Diazepam como primeira escolha', false, 'A escolha é o sulfato de magnésio.']] },
        { texto: 'Convulsão cessou.', pergunta: 'Medicamento de escolha:', opcoes: [
          ['Sulfato de magnésio (ataque e manutenção pelo esquema de Zuspan ou Pritchard)', true, 'Previne e trata a eclâmpsia.'],
          ['Fenitoína', false, 'Inferior ao magnésio.'],
          ['Hidralazina', false, 'É anti-hipertensivo, não anticonvulsivante.']] },
        { texto: 'Magnésio em infusão.', pergunta: 'Monitorar:', opcoes: [
          ['Reflexo patelar, frequência respiratória e diurese', true, 'Sinais precoces de intoxicação.'],
          ['Só a temperatura', false, 'Insuficiente.'],
          ['Nada', false, 'Risco de depressão respiratória.']] },
        { texto: 'Reflexo patelar abolido e FR 10 irpm.', sinais: { FC: 92, PA: '150/100', FR: 10, SpO2: 92 }, pergunta: 'Conduta:', opcoes: [
          ['Suspender o magnésio e administrar gluconato de cálcio 10% EV lento', true, 'Antídoto; dar suporte ventilatório se necessário.'],
          ['Aumentar a dose', false, 'Agravaria a intoxicação.'],
          ['Manter e observar', false, 'Risco de parada respiratória.']] }
      ], pontos: ['Sulfato de magnésio é a droga de escolha.', 'Reflexo, FR e diurese a cada avaliação.', 'Gluconato de cálcio é o antídoto.'] },

    { id: 'desidratacao', area: 'pediatria', nome: 'Diarreia na criança', icon: '🧸', resumo: 'Classificar a desidratação e escolher o plano',
      fonte: 'MS — Manejo do paciente com diarreia; Holliday & Segar (1957).', link: '#/protocolo/desidratacao-ped',
      sinais: { FC: 168, FR: 40, T: '37,8', TEC: '> 3 s' },
      etapas: [
        { texto: 'Criança de 2 anos (12 kg), diarreia há 3 dias, letárgica, olhos muito fundos, bebe mal; prega desaparece muito lentamente.', pergunta: 'Classificação:', opcoes: [
          ['Desidratação grave — Plano C', true, 'Letargia, incapacidade de beber e prega muito lenta indicam gravidade.'],
          ['Sem desidratação — Plano A', false, 'Há sinais claros de desidratação.'],
          ['Alguma desidratação — Plano B', false, 'Os sinais de gravidade levam ao Plano C.']] },
        { texto: 'Classificada como grave.', pergunta: 'Conduta:', opcoes: [
          ['Hidratação venosa imediata (Plano C) com reavaliação frequente', true, 'Reavaliar e passar à via oral assim que possível.'],
          ['Soro de reidratação oral em casa', false, 'Inadequado para desidratação grave.'],
          ['Antidiarreico', false, 'Não indicado em crianças.']] },
        { texto: 'Reidratada.', pergunta: 'Manutenção diária (Holliday-Segar) para 12 kg:', opcoes: [
          ['1.100 mL/dia', true, '100 mL/kg até 10 kg (1.000) + 50 mL/kg × 2 kg (100).'],
          ['1.200 mL/dia', false, 'Seria 100 mL/kg para todo o peso.'],
          ['600 mL/dia', false, 'Insuficiente.']] }
      ], pontos: ['Sinais de gravidade → Plano C.', 'Reavaliar com frequência.', 'Holliday-Segar: 100 / 50 / 20 mL/kg.'] },

    { id: 'hiperk', area: 'uti', nome: 'Potássio 7,1 com ECG alterado', icon: '⚡', resumo: 'Estabilizar, deslocar e remover',
      fonte: 'UK Kidney Association — Treatment of acute hyperkalaemia in adults (2020); AHA 2020.', link: '#/protocolo/hiperk',
      sinais: { FC: 52, PA: '110/70', 'K⁺': '7,1' },
      etapas: [
        { texto: 'Paciente renal crônico, K⁺ 7,1 mEq/L; ECG com ondas T apiculadas e bradicardia.', pergunta: 'Primeiro medicamento:', opcoes: [
          ['Gluconato de cálcio EV — estabiliza a membrana do miocárdio', true, 'Age em minutos, mas não baixa o potássio.'],
          ['Furosemida', false, 'Não é a primeira medida com alteração no ECG.'],
          ['Cloreto de potássio', false, 'Pioraria.']] },
        { texto: 'Cálcio administrado, monitor contínuo.', pergunta: 'Para deslocar o K⁺ para dentro da célula:', opcoes: [
          ['Insulina regular com glicose (± beta-2 agonista inalatório), com glicemias de controle', true, 'Risco de hipoglicemia nas horas seguintes.'],
          ['Repetir cálcio de hora em hora', false, 'O cálcio não reduz o potássio.'],
          ['Restringir água', false, 'Sem efeito no potássio.']] },
        { texto: 'K⁺ em queda.', pergunta: 'Para remover o potássio do organismo:', opcoes: [
          ['Diurético de alça (se houver diurese), agentes de troca ou hemodiálise', true, 'Diálise se refratário ou anúrico.'],
          ['Nada — já está resolvido', false, 'O efeito da insulina é temporário.'],
          ['Suplementar potássio', false, 'Contraindicado.']] }
      ], pontos: ['Cálcio protege o coração.', 'Insulina + glicose desloca o K⁺.', 'Remover: diurético, troca ou diálise.'] },

    { id: 'vm-sdra', area: 'uti', nome: 'Ventilando a SDRA', icon: '🫁', resumo: 'Volume protetor, platô e DOPE',
      fonte: 'ARDSNet 2000; Diretrizes Brasileiras de Ventilação Mecânica (AMIB/SBPT 2013).', link: '#/assistente-vm',
      sinais: { FC: 104, PA: '118/70', SpO2: 88, FiO2: '80%' },
      etapas: [
        { texto: 'Homem, 1,70 m, intubado por SDRA. Peso predito ≈ 66 kg.', pergunta: 'Volume corrente inicial:', opcoes: [
          ['≈ 400 mL (6 mL/kg do peso predito)', true, '50 + 0,91 × (170 − 152,4) ≈ 66 kg × 6 ≈ 396 mL.'],
          ['≈ 700 mL (10 mL/kg do peso real)', false, 'Volume alto causa lesão pulmonar.'],
          ['≈ 250 mL', false, 'Abaixo de 4 mL/kg sem necessidade.']] },
        { texto: 'Pressão de platô medida: 33 cmH₂O.', pergunta: 'Conduta:', opcoes: [
          ['Reduzir o VT (até 4 mL/kg) para manter platô ≤ 30 cmH₂O', true, 'Ajustar a FR para compensar a PaCO₂.'],
          ['Aumentar o VT', false, 'Aumentaria a lesão.'],
          ['Não fazer nada', false, 'Platô acima do alvo.']] },
        { texto: 'Alarme de pressão alta e queda súbita da SpO₂.', sinais: { FC: 132, PA: '92/60', SpO2: 78, FiO2: '80%' }, pergunta: 'Raciocínio:', opcoes: [
          ['DOPE: Deslocamento, Obstrução, Pneumotórax, Equipamento — ventilar manualmente com O₂ 100% enquanto investiga', true, 'Desconectar do ventilador e ventilar com bolsa ajuda a separar paciente de equipamento.'],
          ['Silenciar o alarme', false, 'Nunca ignore alarme com queda de SpO₂.'],
          ['Aumentar a sedação e aguardar', false, 'Pode haver obstrução ou pneumotórax.']] },
        { texto: 'Estabilizado.', pergunta: 'Prevenção de PAV:', opcoes: [
          ['Cabeceira 30–45°, higiene oral, cuff 20–30 cmH₂O e avaliação diária de sedação/extubação', true, 'Medidas do bundle.'],
          ['Trocar o circuito todo dia', false, 'Não recomendado de rotina.'],
          ['Cabeceira a 0°', false, 'Aumenta a aspiração.']] }
      ], pontos: ['6 mL/kg do peso predito.', 'Platô ≤ 30 cmH₂O.', 'DOPE na piora súbita.'] },

    { id: 'queimado', area: 'feridas', nome: 'Queimadura por chama', icon: '🔥', resumo: 'ABCDE e reposição pela fórmula de Parkland',
      fonte: 'ATLS; American Burn Association; MS — Cartilha para tratamento de emergência das queimaduras (2012).', link: '#/queimados',
      sinais: { FC: 122, PA: '110/70', FR: 24, SpO2: 94 },
      etapas: [
        { texto: 'Adulto de 70 kg, queimadura por chama em 30% da superfície corporal (2º e 3º graus).', pergunta: 'Primeira prioridade:', opcoes: [
          ['Avaliação ABCDE com atenção à via aérea (face queimada, rouquidão, fuligem)', true, 'Lesão inalatória pode obstruir a via aérea em horas.'],
          ['Aplicar pomada e esperar', false, 'Não é prioridade.'],
          ['Romper as bolhas', false, 'Não é conduta inicial.']] },
        { texto: 'Via aérea pérvia, acesso venoso calibroso obtido.', pergunta: 'Volume em 24 h (Parkland: 4 mL × kg × %SCQ):', opcoes: [
          ['8.400 mL', true, '4 × 70 × 30 = 8.400 mL de Ringer lactato.'],
          ['4.200 mL', false, 'É a metade (só as primeiras 8 h).'],
          ['2.100 mL', false, 'Subestimado.']] },
        { texto: 'Cálculo feito.', pergunta: 'Como distribuir:', opcoes: [
          ['Metade nas primeiras 8 h a partir da hora da queimadura; o restante em 16 h, ajustando pela diurese (≈ 0,5 mL/kg/h no adulto)', true, 'A fórmula é ponto de partida; a diurese guia.'],
          ['Igual nas 24 h', false, 'A perda é maior nas primeiras horas.'],
          ['Tudo na 1ª hora', false, 'Risco de sobrecarga.']] }
      ], pontos: ['Via aérea primeiro.', 'Parkland = 4 mL × kg × %SCQ.', 'Metade em 8 h; guiar pela diurese.'] },

    { id: 'kcl', area: 'seguranca', nome: 'Prescrição de potássio concentrado', icon: '🛡️', resumo: 'Alta vigilância, certos da medicação e notificação',
      fonte: 'ISMP Brasil — medicamentos potencialmente perigosos; MS/Anvisa — Protocolo de segurança na prescrição, uso e administração de medicamentos (2013).', link: '#/protocolo/seguranca-paciente',
      sinais: { FC: 78, PA: '124/76', 'K⁺': '2,9' },
      etapas: [
        { texto: 'Prescrição: KCl 19,1% EV para hipocalemia.', pergunta: 'Preparo e administração:', opcoes: [
          ['Sempre diluído e em bomba de infusão, nunca em bolus; conferir concentração máxima e via (periférica/central) no protocolo', true, 'Bolus de potássio concentrado pode causar parada cardíaca.'],
          ['Bolus lento em 1 minuto', false, 'Nunca em bolus.'],
          ['Diluir em 10 mL de água e aplicar direto', false, 'Proibido.']] },
        { texto: 'Solução pronta.', pergunta: 'Antes de administrar:', opcoes: [
          ['Conferir os certos (paciente com 2 identificadores, medicamento, dose, via, hora, velocidade…) com dupla checagem independente', true, 'Barreira essencial para alta vigilância.'],
          ['Conferir só o número do leito', false, 'Leito não identifica paciente.'],
          ['Não é preciso conferir', false, 'Alta vigilância exige dupla checagem.']] },
        { texto: 'Outro plantão percebeu velocidade errada, sem dano ao paciente.', pergunta: 'O que fazer:', opcoes: [
          ['Corrigir, avaliar o paciente, comunicar e notificar o incidente ao núcleo de segurança', true, 'Notificação serve para aprender e corrigir o processo.'],
          ['Não registrar porque não houve dano', false, 'Quase-erros e incidentes sem dano também devem ser notificados.'],
          ['Procurar culpados', false, 'Cultura justa, não punitiva.']] }
      ], pontos: ['KCl concentrado: nunca em bolus.', 'Dupla checagem em alta vigilância.', 'Notificar sempre.'] }
  ];

  // ---- conteúdo ampliado: +6 questões por área ----
  var QUIZ_MAIS = {
    emergencia: { fonte: 'PHTLS/ATLS — XABCDE; AHA 2020 — cuidados pós-PCR.', q: [
      ['Bradicardia sintomática com hipotensão — 1ª droga:', ['Adenosina 6 mg', 'Atropina 1 mg EV, repetir a cada 3–5 min (máx. 3 mg)', 'Amiodarona 300 mg', 'Adrenalina 1 mg em bolus'], 1, 'Se não responder: marca-passo transcutâneo ou adrenalina/dopamina em infusão.'],
      ['Taquicardia com pulso e instabilidade (hipotensão, alteração mental, choque):', ['Observar', 'Cardioversão elétrica sincronizada', 'Desfibrilação não sincronizada sempre', 'Só manobra vagal'], 1, 'Instabilidade com pulso: cardioversão sincronizada.'],
      ['TSV estável sem resposta à manobra vagal:', ['Adenosina 6 mg EV rápida seguida de flush de SF (2ª dose 12 mg)', 'Adenosina diluída em 100 mL em 30 min', 'Atropina', 'Desfibrilar'], 0, 'A adenosina tem meia-vida de segundos: bolus rápido em veia calibrosa.'],
      ['No XABCDE do trauma, o “X” significa:', ['Raio X', 'Controle de hemorragia externa exsanguinante', 'Exposição', 'Xilocaína'], 1, 'Sangramento grave mata antes da obstrução de via aérea: compressão direta ou torniquete.'],
      ['Depressão respiratória por opioide:', ['Flumazenil', 'Naloxona, com suporte ventilatório', 'Atropina', 'Bicarbonato'], 1, 'Ventilar e administrar naloxona; observar por re-sedação (ação curta).'],
      ['Após o retorno da circulação (RCE), alvo de SpO₂:', ['70–80%', '92–98%', '100% sempre', 'Não monitorar'], 1, 'Evitar hipóxia e hiperóxia.']
    ] },
    uti: { fonte: 'Amato 2015 (driving pressure); Yang & Tobin 1991; SSC 2021; Anvisa 2017 (IRAS); PROSEVA 2013.', q: [
      ['Driving pressure é:', ['PEEP − platô', 'Platô − PEEP', 'Pico − platô', 'VT × FR'], 1, 'Alvo geralmente ≤ 15 cmH₂O.'],
      ['No teste de respiração espontânea, o IRRS (FR ÷ VT em litros) sugere sucesso quando:', ['> 150', '< 105', '= 200', 'Não se usa'], 1, 'Índice de respiração rápida e superficial < 105.'],
      ['A CAM-ICU avalia:', ['Dor', 'Delirium', 'Sedação', 'Força muscular'], 1, 'Início agudo/flutuação, desatenção, pensamento desorganizado e nível de consciência alterado.'],
      ['Meta inicial de PAM no choque séptico:', ['≥ 50 mmHg', '≥ 65 mmHg', '≥ 90 mmHg', '≥ 110 mmHg'], 1, 'SSC 2021: PAM ≥ 65 mmHg.'],
      ['Faz parte do bundle de inserção do cateter venoso central:', ['Barreira máxima estéril e clorexidina alcoólica', 'Trocar o cateter a cada 3 dias', 'Antibiótico profilático', 'Preferir a veia femoral'], 0, 'Higiene das mãos, barreira máxima, clorexidina, evitar femoral e rever a necessidade todo dia.'],
      ['Posição prona na SDRA moderada a grave (P/F < 150):', ['Sessões curtas de 1 h', 'Sessões prolongadas (≥ 12–16 h por dia)', 'Só em pacientes acordados', 'Contraindicada'], 1, 'PROSEVA: prona precoce e prolongada reduziu mortalidade.']
    ] },
    clinica: { fonte: 'Anvisa — prevenção de ITU associada a cateter (2017); Diretrizes Brasileiras de Hipertensão (2020); ADA 2024.', q: [
      ['Bolsa coletora da sonda vesical de demora:', ['Sobre o leito', 'Sempre abaixo do nível da bexiga e sem tocar o chão', 'Pendurada acima da cabeça', 'Pode ficar no chão'], 1, 'Evita refluxo de urina e contaminação.'],
      ['Largura do manguito para medir a PA:', ['Cerca de 40% da circunferência do braço', '10%', 'Qualquer manguito adulto', '80%'], 0, 'Manguito inadequado gera erro: pequeno superestima, grande subestima.'],
      ['Durante dieta enteral, a cabeceira deve ficar:', ['0°', '30–45°', '90° só durante a infusão e 0° depois', 'Não importa'], 1, 'Reduz refluxo e broncoaspiração.'],
      ['Coleta de hemoculturas:', ['Após a 1ª dose de antibiótico', 'Antes do antibiótico, com antissepsia e punções em sítios diferentes', 'Do cateter já instalado sempre', 'Um único frasco basta'], 1, 'Pelo menos 2 pares, antes do antibiótico.'],
      ['Glicemia de jejum normal no adulto:', ['< 70 mg/dL', '70–99 mg/dL', '100–125 mg/dL', '≥ 126 mg/dL'], 1, '100–125: glicemia de jejum alterada; ≥ 126 (confirmada): diabetes.'],
      ['Na escala numérica, dor 8:', ['Leve', 'Moderada', 'Intensa', 'Ausente'], 2, 'Classificação usual: 1–3 leve, 4–6 moderada, 7–10 intensa.']
    ] },
    pediatria: { fonte: 'SBP — Reanimação do recém-nascido ≥ 34 semanas (2022); AAP — Bronquiolite (2014); MS — Diarreia.', q: [
      ['RN não respira ou FC < 100 bpm após os passos iniciais:', ['Aguardar 5 minutos', 'Iniciar ventilação com pressão positiva no 1º minuto (“minuto de ouro”)', 'Compressões imediatas', 'Adrenalina IM'], 1, 'A ventilação é o procedimento mais importante na reanimação neonatal.'],
      ['Relação compressão:ventilação na reanimação neonatal:', ['30:2', '15:2', '3:1', '5:1'], 2, '90 compressões e 30 ventilações por minuto.'],
      ['Plano A (sem desidratação) — orientação do SRO em casa:', ['Só se tiver febre', 'Após cada evacuação líquida, mantendo a alimentação habitual', 'Suspender o aleitamento', 'Uma vez ao dia'], 1, 'Manter aleitamento e alimentação; retornar se sinais de alerta.'],
      ['Lactente < 3 meses com temperatura ≥ 38 °C:', ['Antitérmico e casa', 'Avaliação médica imediata', 'Banho frio', 'Esperar 72 h'], 1, 'Risco maior de infecção bacteriana grave.'],
      ['A escala FLACC avalia dor por:', ['Autorrelato numérico', 'Face, pernas, atividade, choro e consolabilidade', 'Sinais vitais apenas', 'Desenhos de rostos'], 1, 'Útil em crianças pequenas ou que não verbalizam.'],
      ['Tosse ladrante e estridor em criança com quadro viral sugerem:', ['Bronquiolite', 'Crupe viral (laringotraqueíte)', 'Asma', 'Pneumonia lobar'], 1, 'Tratamento com corticoide (dexametasona) e, se grave, adrenalina inalatória.']
    ] },
    obstetricia: { fonte: 'MS — Gestação de Alto Risco (2022); OPAS — Zero morte materna por hemorragia (2018); FEBRASGO; MS — Sífilis (PCDT).', q: [
      ['O índice de Bishop avalia:', ['Vitalidade fetal', 'Condições do colo uterino para indução', 'Risco de HPP', 'Apgar'], 1, 'Dilatação, apagamento, altura da apresentação, consistência e posição do colo.'],
      ['Causa mais frequente de hemorragia pós-parto:', ['Atonia uterina', 'Coagulopatia', 'Rotura uterina', 'Inversão uterina'], 0, 'Os “4 Ts”: tônus, trauma, tecido e trombina — tônus é o mais comum.'],
      ['Imunoglobulina anti-D é indicada:', ['Em toda gestante', 'À puérpera Rh negativo, Coombs indireto negativo, com RN Rh positivo, até 72 h', 'Ao RN Rh negativo', 'Só se Coombs positivo'], 1, 'Previne a aloimunização materna.'],
      ['Gestante no 3º trimestre com hipotensão ao deitar de costas:', ['Elevar a cabeceira a 90°', 'Decúbito lateral esquerdo (descompressão aortocava)', 'Trendelenburg', 'Manter em decúbito dorsal'], 1, 'O útero comprime a veia cava e reduz o retorno venoso.'],
      ['Tratamento de escolha da sífilis na gestação:', ['Azitromicina', 'Penicilina benzatina', 'Ceftriaxona sempre', 'Doxiciclina'], 1, 'Única que trata o feto; tratar também a parceria.'],
      ['Batimentos cardíacos fetais normais:', ['60–100 bpm', '110–160 bpm', '160–200 bpm', '> 200 bpm'], 1, 'Fora da faixa: avaliar vitalidade fetal.']
    ] },
    feridas: { fonte: 'NPIAP 2019; MS — Cartilha de queimaduras (2012); IWGDF 2023 (pé diabético); diretrizes de úlcera venosa (terapia compressiva).', q: [
      ['Lesão por pressão estágio 1:', ['Bolha', 'Pele íntegra com eritema que não embranquece', 'Cratera com gordura', 'Escara preta'], 1, 'Na pele escura, avaliar calor, edema e mudança de consistência.'],
      ['Estágio 4:', ['Exposição de fáscia, músculo, tendão, cartilagem ou osso', 'Só eritema', 'Bolha íntegra', 'Perda parcial'], 0, 'Perda total da pele e do tecido com estruturas expostas.'],
      ['Base do tratamento da úlcera venosa:', ['Terapia compressiva (após excluir doença arterial pelo ITB)', 'Repouso absoluto sem compressão', 'Antibiótico oral sempre', 'Calor local'], 0, 'O índice tornozelo-braquial orienta se a compressão é segura.'],
      ['Orientação para o pé diabético:', ['Andar descalço em casa', 'Inspeção diária dos pés, secar entre os dedos e calçado adequado', 'Escaldar os pés', 'Cortar calos em casa'], 1, 'Neuropatia reduz a sensibilidade: lesões passam despercebidas.'],
      ['Regra dos nove (adulto) — cada membro superior:', ['4,5%', '9%', '18%', '1%'], 1, 'Cabeça 9, cada MS 9, tronco anterior 18, posterior 18, cada MI 18, períneo 1.'],
      ['Queimadura com bolhas, leito rosado e muita dor:', ['1º grau', '2º grau superficial', '3º grau', '4º grau'], 1, 'O 3º grau é esbranquiçado/acastanhado, seco e indolor.']
    ] },
    infeccao: { fonte: 'OMS/Anvisa — higiene das mãos; MS — PCDT de Profilaxia Pós-Exposição (2021); NR-32; CDC — sequência de EPI.', q: [
      ['Fricção das mãos com preparação alcoólica deve durar:', ['5 s', '20–30 s', '2 min', '5 min'], 1, 'Com água e sabão: 40–60 s.'],
      ['Sarampo:', ['Gotículas', 'Aerossóis', 'Contato apenas', 'Padrão'], 1, 'N95/PFF2 e quarto privativo.'],
      ['Meningite meningocócica suspeita:', ['Aerossóis por 14 dias', 'Gotículas até 24 h de antibiótico eficaz', 'Nenhuma', 'Contato'], 1, 'Máscara cirúrgica a menos de 1 m do paciente.'],
      ['Descarte de perfurocortantes:', ['Reencapar e jogar no lixo comum', 'Caixa rígida, sem reencapar, até a linha de enchimento', 'Saco branco', 'Qualquer recipiente'], 1, 'Reencapar é uma das maiores causas de acidente.'],
      ['Após picada de agulha usada:', ['Espremer e aplicar álcool', 'Lavar com água e sabão e buscar avaliação imediata (PEP idealmente em até 2 h, máximo 72 h)', 'Esperar o fim do plantão', 'Aplicar hipoclorito'], 1, 'Avaliar o paciente-fonte com testes rápidos e notificar.'],
      ['Ordem de colocação dos EPIs (CDC):', ['Luvas, avental, máscara, óculos', 'Avental, máscara/respirador, óculos/protetor facial, luvas', 'Óculos, luvas, avental', 'Qualquer ordem'], 1, 'As luvas por último, sobre o punho do avental.']
    ] },
    seguranca: { fonte: 'ISMP Brasil — abreviaturas perigosas e LASA; OMS — metas internacionais; MS/Anvisa (2013); Joint Commission.', q: [
      ['Escrever “10 U” de insulina é perigoso porque:', ['U é ilegível para farmácia', '“U” pode ser lido como zero (100)', 'Não é perigoso', 'Deve ser “10 UI/mL”'], 1, 'Escrever “unidades” por extenso.'],
      ['Ordem verbal ou resultado crítico por telefone:', ['Anotar depois', 'Escrever e ler de volta para confirmação', 'Só memorizar', 'Pedir a outro colega'], 1, 'Técnica de leitura de confirmação (read-back).'],
      ['Medicamentos com nomes ou embalagens parecidos (LASA):', ['Guardar juntos', 'Letras maiúsculas diferenciadas e armazenamento separado', 'Usar só o nome comercial', 'Não há medida'], 1, 'Ex.: DOPamina × DOBUTamina.'],
      ['Paciente alérgico a dipirona:', ['Avisar verbalmente', 'Pulseira de alerta e registro em prontuário e prescrição', 'Não registrar', 'Só no prontuário físico'], 1, 'A informação precisa estar visível em todos os pontos do cuidado.'],
      ['Primeira meta internacional de segurança do paciente:', ['Higiene das mãos', 'Identificar o paciente corretamente', 'Cirurgia segura', 'Reduzir quedas'], 1, 'Base para todas as outras metas.'],
      ['SBAR significa:', ['Sinais, Balanço, Alergias, Riscos', 'Situação, Breve histórico, Avaliação e Recomendação', 'Sedação, Bloqueio, Analgesia, Resgate', 'Só uma sigla'], 1, 'Estrutura a passagem de plantão e a comunicação com o médico.']
    ] },
    farmaco: { fonte: 'Cálculos de enfermagem (regra de três, concentração, transformação de soro). Concentrações de exemplo — confira o padrão da instituição e a prescrição.', q: [
      ['Ceftriaxona 1 g reconstituída em 10 mL; prescrito 750 mg. Volume:', ['5 mL', '7,5 mL', '0,75 mL', '75 mL'], 1, '1.000 mg —10 mL; 750 mg — x → 7,5 mL.'],
      ['1.000 mL em 24 h na bomba de infusão:', ['24 mL/h', '≈ 41,7 mL/h', '100 mL/h', '≈ 14 mL/h'], 1, '1.000 ÷ 24 = 41,7 mL/h.'],
      ['Criança de 20 kg, prescrição de 15 mg/kg/dose. Dose:', ['150 mg', '300 mg', '30 mg', '3 g'], 1, '15 × 20 = 300 mg.'],
      ['Quantos gramas de glicose há em 500 mL de SG 5%?', ['5 g', '25 g', '50 g', '250 g'], 1, '5% = 5 g em 100 mL → 25 g em 500 mL.'],
      ['Dobutamina 1.000 mcg/mL (ex.: 250 mg em 250 mL), 70 kg, 5 mcg/kg/min:', ['21 mL/h', '35 mL/h', '2,1 mL/h', '5 mL/h'], 0, '5 × 70 = 350 mcg/min × 60 = 21.000 mcg/h ÷ 1.000 = 21 mL/h.'],
      ['Transformar SG 5% 500 mL em SG 10% usando glicose 50%:', ['Acrescentar 50 mL sem retirar nada', 'Retirar ≈ 56 mL do frasco e repor ≈ 56 mL de glicose 50%', 'Retirar 250 mL', 'Impossível'], 1, 'Faltam 25 g; cada mL trocado ganha 0,45 g (0,5 − 0,05): 25 ÷ 0,45 ≈ 55,6 mL.']
    ] },
    neuro: { fonte: 'Escala de Cincinnati; NIHSS; American Epilepsy Society (2016); Brain Trauma Foundation (2016); Glasgow-P (Brennan 2018).', q: [
      ['A escala de Cincinnati avalia:', ['Dor, febre, rigidez', 'Queda facial, fraqueza nos braços e fala alterada', 'Pupilas e reflexos', 'Glicemia'], 1, 'Um item alterado já sugere AVC — acionar o código.'],
      ['TCE com rebaixamento e anisocoria nova:', ['Sinal tranquilizador', 'Possível herniação — comunicar imediatamente', 'Efeito de colírio sempre', 'Normal após TCE'], 1, 'Emergência neurocirúrgica.'],
      ['A NIHSS mede:', ['Risco de queda', 'Gravidade do déficit no AVC (0 a 42)', 'Sedação', 'Dor'], 1, 'Usada para indicar e acompanhar a trombólise.'],
      ['Durante uma crise convulsiva:', ['Colocar algo na boca para não “enrolar a língua”', 'Proteger a cabeça, lateralizar, afastar objetos e cronometrar', 'Conter os movimentos', 'Dar água'], 1, 'Nunca introduzir objetos na boca.'],
      ['Crise que dura ≥ 5 minutos:', ['Esperar 30 minutos', 'Tratar como estado de mal: benzodiazepínico conforme protocolo', 'Só oxigênio', 'Dar fenitoína VO'], 1, 'AES 2016: 1ª linha benzodiazepínico (midazolam IM, lorazepam ou diazepam EV).'],
      ['Glasgow-P:', ['Soma a reatividade pupilar', 'Subtrai de 0 a 2 pontos pela reatividade pupilar', 'Substitui a resposta motora', 'Só para crianças'], 1, 'Nenhuma pupila reage: −2; uma não reage: −1.']
    ] }
  };
  Object.keys(QUIZ_MAIS).forEach(function (k) { QUIZ[k].q = QUIZ[k].q.concat(QUIZ_MAIS[k].q); QUIZ[k].fonte += ' ' + QUIZ_MAIS[k].fonte; });

  // ---- conteúdo ampliado: mais casos, cobrindo todas as áreas ----
  CASOS = CASOS.concat([
    { id: 'trauma', area: 'emergencia', nome: 'Politrauma com sangramento', icon: '🚑', resumo: 'XABCDE, torniquete e choque hemorrágico',
      fonte: 'ATLS 10ª ed.; PHTLS 9ª ed.; CRASH-2 (ácido tranexâmico).', link: '#/protocolo/trauma-xabcde',
      sinais: { FC: 132, PA: '84/52', FR: 28, SpO2: 92 },
      etapas: [
        { texto: 'Motociclista, 28 anos, sangramento em jato na coxa esquerda, pálido e agitado.', pergunta: 'Primeira ação:', opcoes: [
          ['Controlar a hemorragia exsanguinante (compressão direta; torniquete se não controlar)', true, 'O “X” vem antes do A no XABCDE.'],
          ['Avaliar as pupilas', false, 'Ele pode morrer de sangramento antes.'],
          ['Radiografia da coxa', false, 'Primeiro estabilizar.']] },
        { texto: 'Sangramento controlado com torniquete (horário anotado).', pergunta: 'Na via aérea (A):', opcoes: [
          ['Abrir/avaliar a via aérea com restrição de movimento da coluna cervical', true, 'Trauma de alta energia: proteger a coluna.'],
          ['Hiperestender o pescoço', false, 'Risco de lesão medular.'],
          ['Pular para o C', false, 'A sequência importa.']] },
        { texto: 'Sinais de choque hemorrágico.', pergunta: 'Reposição:', opcoes: [
          ['Dois acessos calibrosos, cristaloide aquecido de forma limitada, hemocomponentes precoces e ácido tranexâmico em até 3 h', true, 'Evitar hemodiluição e hipotermia; acionar protocolo de transfusão maciça se indicado.'],
          ['Vários litros de soro frio até normalizar a PA', false, 'Piora coagulopatia e hipotermia.'],
          ['Vasopressor como primeira medida', false, 'O problema é volume — sangue.']] }
      ], pontos: ['X: hemorragia exsanguinante primeiro.', 'Coluna protegida no A.', 'Sangue precoce, aquecer e ácido tranexâmico em até 3 h.'] },

    { id: 'delirium', area: 'uti', nome: 'Agitação no 3º dia de UTI', icon: '🌀', resumo: 'RASS, CAM-ICU e manejo do delirium',
      fonte: 'SCCM — PADIS 2018; Ely et al. (CAM-ICU).', link: '#/protocolo/delirium',
      sinais: { FC: 112, PA: '150/88', FR: 26, SpO2: 94 },
      etapas: [
        { texto: 'Paciente de 74 anos, pós-operatório, puxa o cateter, desorientado, flutuando ao longo do dia. RASS +2.', pergunta: 'Para confirmar delirium:', opcoes: [
          ['Aplicar a CAM-ICU', true, 'Avalia início agudo/flutuação, desatenção, pensamento desorganizado e consciência.'],
          ['Aplicar a escala de Braden', false, 'Avalia risco de lesão por pressão.'],
          ['Não é preciso avaliar', false, 'Delirium é subdiagnosticado sem ferramenta.']] },
        { texto: 'CAM-ICU positiva.', pergunta: 'Primeira abordagem:', opcoes: [
          ['Buscar causas (dor, hipóxia, distúrbios metabólicos, infecção, retenção urinária, abstinência, medicamentos) e medidas não farmacológicas', true, 'Orientação, sono, óculos e aparelho auditivo, mobilização precoce, família.'],
          ['Contenção mecânica de rotina', false, 'Último recurso, com prescrição e reavaliação.'],
          ['Sedação profunda', false, 'Associada a pior desfecho.']] },
        { texto: 'Médico avalia medicação.', pergunta: 'Sobre benzodiazepínicos no delirium:', opcoes: [
          ['Evitar (exceto abstinência de álcool/benzodiazepínico)', true, 'Podem precipitar e prolongar o delirium.'],
          ['São a 1ª escolha', false, 'Não são.'],
          ['Dobrar a dose do midazolam', false, 'Pioraria.']] }
      ], pontos: ['CAM-ICU para diagnosticar.', 'Tratar a causa + medidas não farmacológicas.', 'Evitar benzodiazepínicos.'] },

    { id: 'transfusao', area: 'clinica', nome: 'Reação durante a transfusão', icon: '🩸', resumo: 'Interromper, conferir e notificar',
      fonte: 'MS — Guia para uso de hemocomponentes (2015); Anvisa — Marco conceitual de hemovigilância.', link: '#/protocolo/reacao-transfusional',
      sinais: { FC: 124, PA: '90/56', FR: 24, T: '38,6' },
      etapas: [
        { texto: '10 minutos após iniciar concentrado de hemácias: febre, calafrios, dor lombar e hipotensão.', pergunta: 'Primeira conduta:', opcoes: [
          ['Interromper a transfusão, manter acesso com SF 0,9% em outro equipo, verificar sinais vitais e chamar o médico', true, 'Reações graves aparecem nos primeiros minutos.'],
          ['Diminuir a velocidade e continuar', false, 'Pode ser reação hemolítica aguda.'],
          ['Antitérmico e continuar', false, 'Mascara a gravidade.']] },
        { texto: 'Transfusão interrompida.', pergunta: 'O que conferir imediatamente:', opcoes: [
          ['Identificação do paciente × rótulo da bolsa (ABO/Rh, nome, registro)', true, 'Incompatibilidade ABO por erro de identificação é a causa mais grave.'],
          ['Só a validade da bolsa', false, 'Insuficiente.'],
          ['Nada — descartar a bolsa', false, 'A bolsa deve ser enviada para análise.']] },
        { texto: 'Paciente estabilizado.', pergunta: 'Encaminhamento:', opcoes: [
          ['Enviar bolsa, equipo e amostras à agência transfusional, registrar e notificar (hemovigilância)', true, 'Permite investigar a causa.'],
          ['Descartar tudo no lixo infectante', false, 'Impede a investigação.'],
          ['Não registrar', false, 'Notificação é obrigatória.']] }
      ], pontos: ['Interromper e manter acesso.', 'Conferir identificação × bolsa.', 'Notificar e enviar o material.'] },

    { id: 'cad', area: 'clinica', nome: 'Hiperglicemia com respiração rápida', icon: '🍭', resumo: 'Cetoacidose: volume, potássio e insulina',
      fonte: 'ADA — Hyperglycemic crises in adults (2009; consenso 2024).', link: '#/protocolo/cad',
      sinais: { FC: 120, PA: '100/60', FR: 30, Glic: 480 },
      etapas: [
        { texto: 'Jovem com DM1, vômitos, dor abdominal, hálito cetônico e respiração de Kussmaul. Gasometria com acidose metabólica.', pergunta: 'Primeira prioridade:', opcoes: [
          ['Hidratação venosa com SF 0,9%', true, 'A desidratação é intensa; volume vem antes da insulina.'],
          ['Insulina em bolus antes de qualquer exame', false, 'Sem conhecer o potássio, insulina pode causar hipocalemia grave.'],
          ['Bicarbonato de rotina', false, 'Reservado a acidose muito grave.']] },
        { texto: 'Exames: K⁺ 3,0 mEq/L.', sinais: { FC: 112, PA: '108/66', FR: 28, Glic: 450, 'K⁺': '3,0' }, pergunta: 'Antes de iniciar insulina:', opcoes: [
          ['Repor potássio (K⁺ < 3,3) antes da insulina', true, 'A insulina leva o potássio para dentro da célula.'],
          ['Iniciar insulina e ignorar o K⁺', false, 'Risco de arritmia.'],
          ['Dar furosemida', false, 'Pioraria a hipocalemia.']] },
        { texto: 'Insulina regular EV contínua iniciada.', pergunta: 'Monitorização:', opcoes: [
          ['Glicemia capilar horária e eletrólitos seriados; acrescentar glicose ao soro quando a glicemia chegar perto de 200–250 mg/dL', true, 'Mantém a insulina até resolver a cetose, sem hipoglicemia.'],
          ['Suspender a insulina quando a glicemia normalizar', false, 'A cetoacidose ainda pode estar ativa.'],
          ['Glicemia a cada 12 h', false, 'Muito espaçado.']] }
      ], pontos: ['Volume primeiro.', 'K⁺ < 3,3: repor antes da insulina.', 'Glicose ao soro perto de 200–250 mg/dL.'] },

    { id: 'bronquiolite', area: 'pediatria', nome: 'Lactente com sibilos', icon: '🍼', resumo: 'Bronquiolite: suporte e sinais de alerta',
      fonte: 'AAP — Clinical Practice Guideline: Bronchiolitis (2014); SBP.', link: '#/protocolo/bronquiolite',
      sinais: { FC: 172, FR: 64, SpO2: 89, T: '37,9' },
      etapas: [
        { texto: 'Lactente de 4 meses, coriza há 3 dias, tosse, sibilos, tiragem subcostal, mamando pouco.', pergunta: 'Prioridade:', opcoes: [
          ['Oxigênio para manter a SpO₂ ≥ 90–92% e aspiração nasal', true, 'Desobstruir o nariz melhora muito o esforço e a mamada.'],
          ['Nebulização com salbutamol de rotina', false, 'Sem benefício comprovado de rotina.'],
          ['Alta com xarope', false, 'Hipoxemia exige internação/observação.']] },
        { texto: 'Internado.', pergunta: 'Tratamento:', opcoes: [
          ['Suporte: oxigênio, hidratação (oral/enteral ou EV), aspiração e decúbito elevado', true, 'É uma doença viral autolimitada.'],
          ['Corticoide sistêmico de rotina', false, 'Não recomendado.'],
          ['Antibiótico de rotina', false, 'Só se infecção bacteriana associada.']] },
        { texto: 'Planejando a alta.', pergunta: 'Sinais de alerta para orientar a família:', opcoes: [
          ['Pausas na respiração (apneia), recusa alimentar, piora do esforço ou arroxeamento', true, 'Retornar imediatamente.'],
          ['Coriza clara', false, 'Esperado.'],
          ['Tosse leve', false, 'Pode durar semanas.']] }
      ], pontos: ['Suporte é o tratamento.', 'Broncodilatador e corticoide não são rotina.', 'Orientar sinais de alerta.'] },

    { id: 'hpp', area: 'obstetricia', nome: 'Sangramento após o parto', icon: '🩸', resumo: 'Hemorragia pós-parto: tônus, índice de choque e tranexâmico',
      fonte: 'OMS — HPP (2012/2017); OPAS/MS — Zero morte materna por hemorragia (2018).', link: '#/protocolo/hpp',
      sinais: { FC: 120, PA: '90/60', FR: 22, SpO2: 96 },
      etapas: [
        { texto: '30 minutos após parto vaginal, sangramento abundante; útero amolecido acima da cicatriz umbilical.', pergunta: 'Conduta inicial:', opcoes: [
          ['Pedir ajuda, massagem uterina, dois acessos calibrosos e uterotônico (ocitocina)', true, 'Atonia é a causa mais comum: tratar o tônus.'],
          ['Aguardar o útero contrair sozinho', false, 'HPP mata em poucas horas.'],
          ['Só curativo perineal', false, 'Não trata a causa.']] },
        { texto: 'FC 120, PAS 90.', pergunta: 'Índice de choque (FC ÷ PAS):', opcoes: [
          ['1,33 — alerta (≥ 0,9), considerar transfusão', true, 'O índice de choque detecta perda grave antes da queda da PA.'],
          ['0,75 — normal', false, '120 ÷ 90 = 1,33.'],
          ['Não se aplica a gestantes', false, 'É usado em obstetrícia (≥ 0,9 = alerta).']] },
        { texto: 'Sangramento continua.', pergunta: 'Medicamento a associar:', opcoes: [
          ['Ácido tranexâmico 1 g EV em até 3 h do parto', true, 'Reduz morte por sangramento (estudo WOMAN).'],
          ['Ácido tranexâmico após 24 h', false, 'Benefício só nas primeiras horas.'],
          ['Heparina', false, 'Contraindicado.']] }
      ], pontos: ['Tônus primeiro: massagem + ocitocina.', 'Índice de choque ≥ 0,9 = alerta.', 'Tranexâmico em até 3 h.'] },

    { id: 'lpp', area: 'feridas', nome: 'Lesão na região sacral', icon: '🩹', resumo: 'Estadiar, prevenir e tratar',
      fonte: 'NPIAP/EPUAP/PPPIA — Guia de prevenção e tratamento de lesões por pressão (2019).', link: '#/protocolo/lesao-pressao',
      sinais: { T: '36,8', 'Braden': 11 },
      etapas: [
        { texto: 'Idosa acamada, lesão sacral com perda total da pele, gordura visível, sem osso ou músculo expostos.', pergunta: 'Classificação:', opcoes: [
          ['Lesão por pressão estágio 3', true, 'Perda total da espessura da pele, gordura visível.'],
          ['Estágio 2', false, 'No estágio 2 não há gordura visível.'],
          ['Estágio 4', false, 'Exigiria fáscia, músculo, tendão ou osso expostos.']] },
        { texto: 'Braden 11 (alto risco).', pergunta: 'Prevenção de novas lesões:', opcoes: [
          ['Reposicionamento programado, superfície de redistribuição de pressão, manejo da umidade e da nutrição', true, 'Pacote de prevenção individualizado.'],
          ['Massagear as áreas avermelhadas', false, 'A massagem não é recomendada: pode lesar tecidos frágeis.'],
          ['Usar boia (rodinha) sob o sacro', false, 'Concentra a pressão ao redor.']] },
        { texto: 'Curativo.', pergunta: 'Conduta local:', opcoes: [
          ['Limpar com SF, escolher cobertura conforme leito e exsudato, proteger a pele ao redor e registrar a evolução (ex.: PUSH)', true, 'Reavaliar a cada troca.'],
          ['Deixar a lesão exposta e seca', false, 'Meio úmido favorece a cicatrização.'],
          ['Aplicar substâncias caseiras', false, 'Sem evidência.']] }
      ], pontos: ['Gordura visível = estágio 3.', 'Não massagear proeminências.', 'Registrar a evolução.'] },

    { id: 'tb', area: 'infeccao', nome: 'Tosse há 3 semanas na enfermaria', icon: '😷', resumo: 'Precaução por aerossóis e confirmação',
      fonte: 'MS — Manual de recomendações para o controle da tuberculose (2019); CDC — Isolation Precautions.', link: '#/antimicrobianos',
      sinais: { FC: 98, FR: 20, SpO2: 95, T: '37,9' },
      etapas: [
        { texto: 'Paciente internado por outra causa refere tosse há 3 semanas, febre vespertina e emagrecimento.', pergunta: 'Medida imediata:', opcoes: [
          ['Precaução por aerossóis: quarto privativo com porta fechada e respirador N95/PFF2 para a equipe', true, 'Suspeita de tuberculose pulmonar.'],
          ['Máscara cirúrgica na equipe', false, 'Não protege contra aerossóis.'],
          ['Nenhuma até confirmar', false, 'O isolamento começa na suspeita.']] },
        { texto: 'Precisa ir à radiologia.', pergunta: 'No transporte:', opcoes: [
          ['Paciente com máscara cirúrgica; profissional com N95/PFF2', true, 'A máscara cirúrgica no paciente retém as partículas na fonte.'],
          ['Paciente com N95 com válvula', false, 'A válvula libera o ar exalado.'],
          ['Sem máscara', false, 'Expõe outras pessoas.']] },
        { texto: 'Investigação.', pergunta: 'Próximo passo:', opcoes: [
          ['Coletar escarro para teste rápido molecular/baciloscopia e notificar o caso confirmado', true, 'Notificação compulsória.'],
          ['Suspender o isolamento após a 1ª dose de tuberculostático', false, 'Manter até critérios de suspensão.'],
          ['Coletar só hemocultura', false, 'Não diagnostica TB pulmonar.']] }
      ], pontos: ['Isolar na suspeita.', 'N95 na equipe, máscara cirúrgica no paciente.', 'Escarro e notificação.'] },

    { id: 'acidente-bio', area: 'infeccao', nome: 'Picada de agulha', icon: '💉', resumo: 'Cuidados imediatos e profilaxia pós-exposição',
      fonte: 'MS — PCDT de Profilaxia Pós-Exposição de risco ao HIV, IST e hepatites virais (2021); NR-32.', link: '#/protocolos',
      sinais: { Hora: '02:15' },
      etapas: [
        { texto: 'Ao descartar uma agulha usada, você se fura no dedo.', pergunta: 'Primeiro:', opcoes: [
          ['Lavar com água e sabão, sem espremer nem usar substâncias cáusticas', true, 'Espremer pode aumentar o dano ao tecido.'],
          ['Espremer e passar álcool', false, 'Não recomendado.'],
          ['Ignorar se não sangrou', false, 'Toda exposição deve ser avaliada.']] },
        { texto: 'Local lavado.', pergunta: 'Em seguida:', opcoes: [
          ['Comunicar e buscar atendimento imediato para avaliar PEP (idealmente em até 2 h, máximo 72 h); testar o paciente-fonte com testes rápidos', true, 'Quanto antes a profilaxia, maior a eficácia.'],
          ['Procurar atendimento no fim da semana', false, 'Pode passar da janela de 72 h.'],
          ['Tomar antibiótico por conta própria', false, 'PEP é antirretroviral e exige avaliação.']] },
        { texto: 'Atendido.', pergunta: 'Registro:', opcoes: [
          ['Notificar o acidente de trabalho (CAT e SINAN) e fazer o seguimento sorológico', true, 'Direito do trabalhador e vigilância.'],
          ['Não registrar', false, 'Perde direitos e o seguimento.'],
          ['Só contar ao colega', false, 'Insuficiente.']] }
      ], pontos: ['Água e sabão, sem espremer.', 'PEP o quanto antes (até 72 h).', 'Notificar.'] },

    { id: 'estado-mal', area: 'neuro', nome: 'Crise que não para', icon: '⚡', resumo: 'Estado de mal epiléptico: tempo e linhas de tratamento',
      fonte: 'American Epilepsy Society — Guideline on convulsive status epilepticus (2016).', link: '#/protocolo/convulsao',
      sinais: { FC: 128, PA: '160/90', SpO2: 90, Glic: 98 },
      etapas: [
        { texto: 'Paciente em crise tônico-clônica no corredor.', pergunta: 'Durante a crise:', opcoes: [
          ['Proteger a cabeça, lateralizar, não colocar nada na boca, O₂ e cronometrar', true, 'O tempo define a conduta.'],
          ['Segurar os braços com força', false, 'Pode causar lesões.'],
          ['Colocar uma cânula de Guedel forçando a boca', false, 'Risco de trauma.']] },
        { texto: 'A crise já dura 5 minutos. Glicemia 98.', pergunta: 'Conduta:', opcoes: [
          ['Benzodiazepínico de 1ª linha conforme protocolo (midazolam IM, lorazepam ou diazepam EV)', true, '≥ 5 min = estado de mal; tratar já.'],
          ['Esperar 30 minutos', false, 'Quanto mais tempo, mais difícil controlar.'],
          ['Fenitoína VO', false, 'Via e momento inadequados.']] },
        { texto: 'Persiste após 2 doses de benzodiazepínico.', pergunta: 'Próximo passo:', opcoes: [
          ['Droga de 2ª linha EV (fenitoína/fosfenitoína, ácido valproico ou levetiracetam) e preparar via aérea', true, 'Acionar equipe; considerar UTI.'],
          ['Terceira, quarta e quinta dose de benzodiazepínico', false, 'Aumenta a depressão respiratória.'],
          ['Aguardar', false, 'Risco de lesão neuronal.']] }
      ], pontos: ['Cronometrar desde o início.', '≥ 5 min: benzodiazepínico.', 'Refratário: 2ª linha e via aérea.'] },

    { id: 'tce', area: 'neuro', nome: 'Queda de moto com TCE', icon: '🧠', resumo: 'Glasgow, pupilas e prevenção de lesão secundária',
      fonte: 'ATLS 10ª ed.; Brain Trauma Foundation (2016).', link: '#/protocolo/tce',
      sinais: { FC: 64, PA: '168/90', FR: 14, SpO2: 95 },
      etapas: [
        { texto: 'Abre os olhos à dor, fala palavras inapropriadas e localiza a dor.', pergunta: 'Glasgow:', opcoes: [
          ['10 — TCE moderado', true, 'Ocular 2 + verbal 3 + motora 5 = 10; 9–12 = moderado.'],
          ['13 — TCE leve', false, 'Abrir os olhos só à dor vale 2, palavras inapropriadas 3 e localizar a dor 5.'],
          ['7 — TCE grave', false, 'Localizar a dor vale 5 na resposta motora — reveja a pontuação.']] },
        { texto: 'Uma hora depois: Glasgow 7, pupila direita dilatada, PA 180/90 e FC 56.', sinais: { FC: 56, PA: '180/90', FR: 10, SpO2: 93 }, pergunta: 'Interpretação e conduta:', opcoes: [
          ['Sinais de hipertensão intracraniana/herniação — comunicar já, preparar via aérea, cabeceira 30°, evitar hipóxia e hipotensão', true, 'Hipertensão, bradicardia e alteração respiratória (Cushing) com anisocoria.'],
          ['Melhora clínica', false, 'Queda do Glasgow é piora.'],
          ['Dar anti-hipertensivo e observar', false, 'A PA alta é resposta à hipertensão intracraniana.']] },
        { texto: 'Intubado e estável.', pergunta: 'Para evitar lesão cerebral secundária:', opcoes: [
          ['Evitar hipotensão e hipóxia, manter cabeça alinhada e normocapnia, controlar febre e glicemia', true, 'Um único episódio de hipotensão piora o prognóstico.'],
          ['Hiperventilar por longos períodos', false, 'Só como medida de resgate breve.'],
          ['Cabeceira a 0°', false, 'Prejudica a drenagem venosa.']] }
      ], pontos: ['Glasgow e pupilas seriados.', 'Queda ≥ 2 pontos ou anisocoria = emergência.', 'Sem hipotensão, sem hipóxia.'] },

    { id: 'dva-bomba', area: 'farmaco', nome: 'Programando a noradrenalina', icon: '🫀', resumo: 'Concentração, vazão e cuidados de alta vigilância',
      fonte: 'Cálculo padrão de infusão contínua; ISMP Brasil — medicamentos potencialmente perigosos. Concentração de exemplo — confira a da instituição.', link: '#/infusao',
      sinais: { FC: 108, PA: '80/48', PAM: 59 },
      etapas: [
        { texto: 'Solução preparada: 4 mg de noradrenalina em 250 mL.', pergunta: 'Concentração:', opcoes: [
          ['16 mcg/mL', true, '4.000 mcg ÷ 250 mL = 16 mcg/mL.'],
          ['4 mcg/mL', false, 'Faltou converter mg em mcg.'],
          ['160 mcg/mL', false, 'Erro de vírgula.']] },
        { texto: 'Prescrição: 0,2 mcg/kg/min; paciente de 75 kg.', pergunta: 'Vazão na bomba:', opcoes: [
          ['≈ 56,3 mL/h', true, '0,2 × 75 = 15 mcg/min × 60 = 900 mcg/h ÷ 16 = 56,25 mL/h.'],
          ['≈ 5,6 mL/h', false, 'Erro de uma casa decimal — subdose grave.'],
          ['≈ 28 mL/h', false, 'Metade da dose.']] },
        { texto: 'Bomba programada.', pergunta: 'Cuidados:', opcoes: [
          ['Via exclusiva (preferir central), dupla checagem, não fazer bolus pela mesma via, vigiar o sítio e a PA', true, 'Extravasamento causa necrose; bolus acidental causa crise hipertensiva.'],
          ['Correr junto com outras medicações em Y', false, 'Flushes de outras drogas dão bolus de noradrenalina.'],
          ['Infundir por gravidade', false, 'Exige bomba de infusão.']] }
      ], pontos: ['mg → mcg antes de dividir.', 'mcg/kg/min × kg × 60 ÷ concentração = mL/h.', 'Via exclusiva e dupla checagem.'] },

    { id: 'dose-ped', area: 'farmaco', nome: 'Dose de antibiótico em pediatria', icon: '⚖️', resumo: 'mg/kg/dia, dose por horário e volume da suspensão',
      fonte: 'Cálculo padrão de dose por peso. Prescrição e apresentação de exemplo — confira a prescrição e a bula.', link: '#/calc/dose-peso',
      sinais: { Peso: '18 kg' },
      etapas: [
        { texto: 'Criança de 18 kg; prescrição: amoxicilina 50 mg/kg/dia, de 8/8 h.', pergunta: 'Dose por horário:', opcoes: [
          ['300 mg', true, '50 × 18 = 900 mg/dia ÷ 3 = 300 mg.'],
          ['900 mg', false, 'Essa é a dose do dia inteiro.'],
          ['150 mg', false, 'Dividiu por 6.']] },
        { texto: 'Suspensão disponível: 250 mg/5 mL.', pergunta: 'Volume por dose:', opcoes: [
          ['6 mL', true, '300 ÷ 250 × 5 = 6 mL.'],
          ['3 mL', false, 'Confira a regra de três.'],
          ['12 mL', false, 'Dobro da dose.']] },
        { texto: 'Antes de administrar.', pergunta: 'O que conferir:', opcoes: [
          ['Peso atualizado, dose máxima, unidade (mg × mL) e usar seringa dosadora', true, 'Erros de dose em pediatria são comuns e graves.'],
          ['Usar colher de sopa', false, 'Medida imprecisa.'],
          ['Nada', false, 'Dupla conferência evita erro de 10×.']] }
      ], pontos: ['mg/kg/dia ÷ número de doses.', 'Regra de três para o volume.', 'Seringa dosadora e peso atualizado.'] },

    { id: 'queda', area: 'seguranca', nome: 'Paciente no chão', icon: '🛏️', resumo: 'Avaliar, comunicar, notificar e prevenir',
      fonte: 'MS/Anvisa — Protocolo de prevenção de quedas (2013); Escala de Morse.', link: '#/protocolo/quedas',
      sinais: { FC: 92, PA: '142/84', Glic: 64 },
      etapas: [
        { texto: 'Idoso encontrado no chão ao lado do leito, consciente, queixando dor no quadril.', pergunta: 'Primeiro:', opcoes: [
          ['Avaliar antes de mover: consciência, sinais vitais, glicemia, dor, deformidades e possível trauma de crânio', true, 'Glicemia de 64: hipoglicemia pode ter causado a queda.'],
          ['Levantar rapidamente para o leito', false, 'Risco de agravar fratura.'],
          ['Pedir que levante sozinho', false, 'Inseguro.']] },
        { texto: 'Mobilizado com segurança, médico avaliou.', pergunta: 'Registro:', opcoes: [
          ['Registrar em prontuário e notificar o evento ao núcleo de segurança do paciente', true, 'Para analisar causas e prevenir novas quedas.'],
          ['Não registrar porque não houve fratura', false, 'Toda queda deve ser notificada.'],
          ['Só avisar a família', false, 'Insuficiente.']] },
        { texto: 'Plano de cuidado.', pergunta: 'Prevenção:', opcoes: [
          ['Reavaliar o risco (Morse), revisar medicamentos, campainha ao alcance, grades conforme protocolo, calçado e acompanhamento', true, 'Pacote individualizado.'],
          ['Contenção mecânica de rotina', false, 'Aumenta o risco de lesão e delirium.'],
          ['Nada muda', false, 'Rever o plano é obrigatório.']] }
      ], pontos: ['Avaliar antes de mover.', 'Notificar sempre.', 'Reavaliar o risco e o plano.'] }
  ]);

  // embaralha uma lista (Fisher-Yates) com função de sorteio opcional (testável)
  function embaralhar(lista, rnd) {
    var a = lista.slice(), r = rnd || Math.random;
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  // nota de 0 a 100 e conceito
  function nota(acertos, total) {
    var n = total ? Math.round(acertos / total * 100) : 0;
    return { pct: n, conceito: n >= 90 ? 'Excelente' : n >= 70 ? 'Bom' : n >= 50 ? 'Regular' : 'Revisar o tema' };
  }
  function conteudoDaArea(area) {
    return { quiz: QUIZ[area] || null, casos: CASOS.filter(function (c) { return c.area === area; }) };
  }

  var api = { AREAS: AREAS, QUIZ: QUIZ, CASOS: CASOS, embaralhar: embaralhar, nota: nota, conteudoDaArea: conteudoDaArea };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Simulacao = api;
})(this);
