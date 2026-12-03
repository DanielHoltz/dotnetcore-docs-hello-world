/*
 * Plantonista — prática de administração de medicamentos: vias, 9 certos, agulhas e cateteres, conversões
 * e a ferramenta “Posso triturar / dar por sonda?”, que classifica cada apresentação pelo texto da forma
 * farmacêutica registrada na Anvisa. Orientações gerais — confirmar sempre na bula e com a farmácia.
 */
(function (root) {
  'use strict';

  var FONTES = ['Potter PA, Perry AG. Fundamentos de Enfermagem. 9ª ed. Elsevier.', 'Brasil. Ministério da Saúde. Manual de Normas e Procedimentos para Vacinação, 2014.',
    'Brasil. MS/Anvisa. Protocolo de segurança na prescrição, uso e administração de medicamentos, 2013.', 'Infusion Nurses Society. Infusion Therapy Standards of Practice, 9ª ed., 2024.',
    'Boullata JI et al. ASPEN Safe Practices for Enteral Nutrition Therapy. JPEN 2017;41:15-103.', 'ISMP. Oral Dosage Forms That Should Not Be Crushed (lista atualizada).'];

  // [id, ícone, via, locais, agulha/dispositivo, ângulo, volume, cuidados[], pop]
  var VIAS = [
    ['im', '🎯', 'Intramuscular (IM)', 'Ventroglútea (preferencial), vasto lateral da coxa (preferencial em lactentes), deltoide (pequenos volumes); dorsoglútea deve ser evitada', '25×7, 30×7 ou 25×8 no adulto, conforme o panículo; 20×5,5 a 25×7 na criança', '90°', 'Adulto: deltoide até ~2 mL; ventroglútea e vasto lateral até ~4 mL', ['Técnica em Z para irritantes e oleosos', 'Comprimir sem massagear', 'Rodiziar sítios e registrar'], 'im'],
    ['sc', '💧', 'Subcutânea (SC)', 'Abdome (fora de 5 cm do umbigo), face posterior do braço, face anterolateral da coxa, região glútea superior', '13×4,5 ou 13×3,8; canetas com agulhas de 4–6 mm', '90° (agulhas curtas); 45° se pouco tecido com agulha mais longa', 'Em geral até ~1 mL por aplicação (hipodermóclise é exceção, em infusão)', ['Prega cutânea quando indicada', 'Não aspirar; não massagear (heparinas)', 'Rodízio dentro da mesma região (insulina)'], 'sc'],
    ['id', '🧪', 'Intradérmica (ID)', 'Face anterior do antebraço; inserção inferior do deltoide direito (BCG)', 'Seringa de 1 mL com agulha 13×3,8 ou 13×4,5', '10–15°, bisel para cima', 'Pequenos volumes (geralmente 0,1 mL; máximo ~0,5 mL)', ['Formar pápula', 'Não massagear nem cobrir', 'Não aspirar'], 'id'],
    ['ev', '🫀', 'Endovenosa (EV)', 'Acesso periférico (antebraço, dorso da mão) ou central', 'Seringa e flush de SF 0,9% (seringa de 10 mL em cateteres); equipo ou bomba', '—', 'Bolus, infusão intermitente ou contínua conforme bula', ['Checar permeabilidade antes e depois', 'Compatibilidade em Y', 'Bomba para alta vigilância'], 'ev'],
    ['vo', '💊', 'Oral e sublingual', 'Boca; sublingual sob a língua; bucal entre gengiva e bochecha', 'Copo-medida, seringa oral', '—', 'Conforme a forma farmacêutica', ['Paciente sentado e capaz de deglutir', 'Sublingual: não engolir nem mastigar', 'Não deixar o medicamento à beira do leito'], 'vo'],
    ['sonda', '🧷', 'Por sonda enteral', 'Sonda nasoenteral, nasogástrica, gastrostomia, jejunostomia', 'Seringa enteral/oral (nunca seringa de uso EV)', '—', 'Lavar com água antes, entre e após cada medicamento', ['Preferir formas líquidas', 'Nunca triturar liberação modificada', 'Um medicamento por vez, sem misturar à dieta'], 'med-sonda'],
    ['inal', '🌬️', 'Inalatória', 'Vias aéreas — spray dosimetrado com espaçador, nebulização, pó seco', 'Espaçador (com máscara na criança pequena), nebulizador', '—', 'Conforme prescrição', ['Agitar o spray', 'Enxaguar a boca após corticoide', 'Limpar e secar o espaçador/nebulizador'], 'inal'],
    ['topica', '👁️', 'Oftálmica, otológica e nasal', 'Saco conjuntival, conduto auditivo, narinas', 'Frasco conta-gotas, bisnaga', '—', 'Gotas conforme prescrição', ['Não encostar o frasco no olho', 'Intervalo de ~5 min entre colírios', 'Pomada oftálmica por último'], 'topicas'],
    ['retal', '🩺', 'Retal', 'Reto — supositório, enema', 'Luva e lubrificante hidrossolúvel', '—', 'Conforme prescrição', ['Posição de Sims (lateral esquerda)', 'Ultrapassar o esfíncter anal interno', 'Pedir para reter'], 'retal'],
    ['transd', '🩹', 'Transdérmica', 'Pele íntegra, limpa, seca e sem pelos (tórax, braço, dorso)', 'Adesivo', '—', '1 adesivo por vez, salvo prescrição', ['Retirar o anterior antes', 'Anotar data e hora no adesivo', 'Evitar calor sobre o adesivo'], 'transd']
  ];

  var CERTOS = [['Paciente certo', 'Dois identificadores (nome completo + data de nascimento ou registro); nunca o leito.'], ['Medicamento certo', 'Conferir nome, concentração e forma com a prescrição; atenção a nomes parecidos.'],
    ['Via certa', 'A via prescrita e compatível com a forma farmacêutica.'], ['Hora certa', 'Respeitar o aprazamento; atrasos de antimicrobianos reduzem a eficácia.'], ['Dose certa', 'Conferir cálculo e unidade (mg, mcg, UI, mL); dupla checagem em alta vigilância.'],
    ['Registro certo', 'Registrar logo após administrar: horário, via, sítio e intercorrências.'], ['Orientação correta', 'Explicar ao paciente o que vai receber e para quê; esclarecer dúvidas.'],
    ['Forma certa', 'A forma farmacêutica adequada à via e às condições do paciente (ex.: sonda).'], ['Resposta certa', 'Avaliar o efeito esperado e reações adversas após a administração.']];

  // agulhas: [comprimento×calibre, uso]
  var AGULHAS = [['40×12', 'Aspirar e preparar medicamentos'], ['30×8 / 30×7', 'IM no adulto (panículo maior)'], ['25×8 / 25×7', 'IM no adulto'], ['25×6 / 20×5,5', 'IM em crianças'], ['13×4,5 / 13×3,8', 'SC e ID']];
  // cateteres periféricos (cores padronizadas pela ISO 10555-5)
  var CATETERES = [['14G', 'laranja', '#f97316', 'Trauma e reposição rápida de grandes volumes'], ['16G', 'cinza', '#9ca3af', 'Trauma, cirurgia de grande porte, transfusão rápida'], ['18G', 'verde', '#22c55e', 'Transfusão, cirurgia, contraste'],
    ['20G', 'rosa', '#ec4899', 'Uso geral no adulto, maioria das infusões'], ['22G', 'azul', '#3b82f6', 'Veias frágeis, idosos, crianças'], ['24G', 'amarelo', '#eab308', 'Neonatos, lactentes, veias muito finas'], ['26G', 'violeta', '#8b5cf6', 'Neonatos']];
  var CONVERSOES = [['1 mL', '20 gotas = 60 microgotas'], ['1 gota', '3 microgotas'], ['1 g', '1.000 mg'], ['1 mg', '1.000 mcg'], ['1 L', '1.000 mL'], ['Solução a X%', 'X g em 100 mL (ex.: SG 5% = 5 g/100 mL)'],
    ['Diluição 1:1.000', '1 g em 1.000 mL = 1 mg/mL (ex.: adrenalina ampola)'], ['Diluição 1:10.000', '0,1 mg/mL'], ['mcg/kg/min → mL/h', 'dose × peso × 60 ÷ concentração (mcg/mL)'], ['Insulina U-100', '100 UI/mL (1 UI = 0,01 mL)']];

  // ----- “Posso triturar / dar por sonda?” -----
  // nível: 'sim' (em geral pode), 'atencao' (verificar), 'nao' (não triturar/não usar na sonda), 'outra' (outra via)
  var REGRAS = [
    [/transd[ée]rm|adesivo|\bADES\b/i, 'outra', 'Via transdérmica.'],
    [/injet|para dilui|\bINJ\b|infus|\bIV\b|\bIM\b|\bSC\b|liofiliz|ampola|frasco-ampola|bolsa|seringa/i, 'outra', 'Forma injetável — não é para sonda.'],
    [/col[íi]rio|\bOFT\b|oft[áa]lm|otol|\bNAS\b|nasal|inala|aeross|spray|\bSPR\b|creme|\bCREM\b|\bPAST\b|pasta|\bCR\b|\bDERM\b|pomada|\bgel\b(?!\s*(dura|mole))|vaginal|\bVAG\b|\bOCU\b|\bCOLUT\b|colut[óo]rio|supos|retal|xampu|capilar|lo[çc][ãa]o|t[óo]pic|esmalte|shampoo/i, 'outra', 'Forma de uso local/tópico ou inalatório.'],
    [/lib(\.|era[çc][ãa]o)\s*(prolongada|retardada|controlada|modificada|estendida)|\b(retard|xr|sr|lp)\b/i, 'nao', 'Liberação modificada: triturar libera a dose toda de uma vez (risco de toxicidade) ou destrói o mecanismo.'],
    [/gastrorresist|revestimento ent[ée]rico|ent[ée]rico/i, 'nao', 'Gastrorresistente: o revestimento protege o fármaco do ácido (ou o estômago do fármaco); triturar anula a proteção.'],
    [/sublingual|\bbucal\b|orodispers/i, 'atencao', 'Formulado para absorção na boca: não é a via ideal pela sonda — confirmar alternativa com a farmácia.'],
    [/c[áa]psula\s*(gel\s*)?mole|c[áa]psula gelatinosa mole/i, 'atencao', 'Cápsula mole (conteúdo líquido): extração é imprecisa — preferir outra forma; confirmar com a farmácia.'],
    [/c[áa]psula/i, 'sim', 'Cápsula dura: em geral pode-se abrir e dispersar o conteúdo em água (se não houver microgrânulos de liberação modificada).'],
    [/efervescente|\bEFEV\b|\bEFERV\b/i, 'sim', 'Dissolver completamente em água antes de administrar.'],
    [/dispers[íi]vel|mastig[áa]vel/i, 'sim', 'Pode ser disperso/triturado e diluído em água.'],
    [/solu[çc][ãa]o oral|xarope|suspens[ãa]o oral|gotas|elixir|p[óo] para suspens[ãa]o|granulado|\bSOL\b|\bSUS\b/i, 'sim', 'Forma líquida: preferida pela sonda (atenção a sorbitol e osmolaridade — diluir se necessário).'],
    [/comprimido revestido|drágea|\bCOM REV\b/i, 'atencao', 'Revestido (filme): muitos podem ser triturados, mas o revestimento pode proteger da luz, do sabor ou da mucosa — confirmar.'],
    [/comprimido|\bCOM\b/i, 'sim', 'Comprimido simples: triturar até pó fino e dispersar em água, separadamente dos demais.']
  ];
  function classificar(texto) {
    var t = String(texto || '');
    for (var i = 0; i < REGRAS.length; i++) if (REGRAS[i][0].test(t)) return { nivel: REGRAS[i][1], motivo: REGRAS[i][2] };
    return { nivel: 'atencao', motivo: 'Forma não identificada — confirmar com a farmácia.' };
  }
  var RISCO_ATC = /^(L01|L02|G03|H02AB)/; // antineoplásicos, hormônios sexuais/moduladores, glicocorticoides sistêmicos (teratogenicidade/risco ocupacional em parte)
  function analisar(aps, atc) {
    var itens = (aps || []).map(function (a) { var c = classificar(a); return { ap: a, nivel: c.nivel, motivo: c.motivo }; });
    var orais = itens.filter(function (i) { return i.nivel !== 'outra'; });
    var resumo = !orais.length ? 'outra' : orais.some(function (i) { return i.nivel === 'sim'; }) ? 'sim' : orais.some(function (i) { return i.nivel === 'atencao'; }) ? 'atencao' : 'nao';
    var risco = /^(L01|L02)/.test(atc || '') ? 'Antineoplásico/hormonioterapia: não triturar em ambiente aberto — risco ocupacional; preferir forma líquida ou preparo pela farmácia com EPI.' : '';
    return { itens: itens, resumo: resumo, risco: risco };
  }


  // Indicações das infusões contínuas (SSC 2021; diretrizes AHA/SBC; bulas; PADIS 2018; ADA) — resumo para enfermagem
  var INFUSAO_IND = {
    noradrenalina: { ind: ['Choque séptico (vasopressor de 1ª escolha)', 'Choque distributivo/vasoplégico', 'Hipotensão que persiste após reposição volêmica'], evitar: ['Hipovolemia não corrigida (repor volume junto)'], enf: ['Via exclusiva, preferir central; vigiar extravasamento', 'Titular pela PAM-alvo (em geral ≥ 65 mmHg)', 'Pressão arterial invasiva quando possível'] },
    adrenalina: { ind: ['Anafilaxia sem resposta à adrenalina IM', 'Choque refratário (2º vasopressor)', 'Bradicardia sintomática refratária à atropina'], evitar: ['Taquiarritmias'], enf: ['Eleva lactato e glicemia — interpretar com cautela', 'Monitor contínuo (arritmias)'] },
    dobutamina: { ind: ['Baixo débito / choque cardiogênico com PA adequada', 'Hipoperfusão persistente na sepse com disfunção miocárdica'], evitar: ['Hipotensão não corrigida (pode vasodilatar)', 'Cardiomiopatia hipertrófica obstrutiva'], enf: ['Monitorar FC e arritmias', 'Associar vasopressor se PA cair'] },
    dopamina: { ind: ['Bradicardia sintomática (alternativa à adrenalina)', 'Hipotensão em casos selecionados'], evitar: ['Taquiarritmias', 'No choque séptico a noradrenalina é preferida'], enf: ['Via exclusiva; vigiar extravasamento', 'Monitor contínuo'] },
    nitroprussiato: { ind: ['Emergência hipertensiva', 'Dissecção de aorta (associado a betabloqueador)', 'Edema agudo de pulmão hipertensivo'], evitar: ['Insuficiência renal ou hepática grave em uso prolongado (cianeto/tiocianato)', 'Gestação; hipertensão intracraniana'], enf: ['Proteger da luz (solução e equipo)', 'PA contínua; queda brusca é perigosa', 'Descartar solução azul, verde ou vermelho-escura'] },
    nitroglicerina: { ind: ['Síndrome coronariana com dor persistente ou HAS', 'Edema agudo de pulmão'], evitar: ['PAS < 90 mmHg; infarto de ventrículo direito', 'Uso recente de inibidor da fosfodiesterase-5'], enf: ['Equipo e frasco sem PVC (adsorção)', 'Cefaleia é comum; monitorar PA'] },
    vasopressina: { ind: ['Adjunto à noradrenalina no choque séptico (poupadora de catecolamina)', 'Choque vasoplégico'], evitar: ['Isquemia mesentérica ou periférica'], enf: ['Usualmente em dose fixa, não titulada como catecolamina', 'Vigiar perfusão de extremidades'] },
    amiodarona: { ind: ['FA/flutter com resposta ventricular rápida (controle ou cardioversão química)', 'TV com pulso estável'], evitar: ['Bradicardia, BAV avançado sem marca-passo', 'QT longo'], enf: ['Flebite frequente em veia periférica', 'Monitor contínuo; ECG para QT', 'Equipo sem PVC em infusões longas'] },
    midazolam: { ind: ['Sedação contínua quando é necessária sedação profunda', 'Estado de mal epiléptico'], evitar: ['Preferir sedação leve sempre que possível (delirium)', 'Acumula em idosos, obesos e insuficiência renal/hepática'], enf: ['Avaliar RASS e CAM-ICU', 'Despertar diário conforme protocolo'] },
    fentanil: { ind: ['Analgesia contínua do paciente ventilado (analgesia primeiro)', 'Dor intensa em UTI'], evitar: ['Hipotensão grave'], enf: ['Avaliar dor com BPS/CPOT', 'Prevenir constipação', 'Rigidez torácica em bolus rápido'] },
    propofol: { ind: ['Sedação de curta duração e despertar rápido', 'Estado de mal epiléptico refratário'], evitar: ['Hipotensão ou choque', 'Doses altas por tempo prolongado (síndrome de infusão do propofol)'], enf: ['Técnica asséptica; trocar frasco e equipo conforme a bula', 'Contar as calorias lipídicas; triglicerídeos'] },
    dexmedetomidina: { ind: ['Sedação leve e cooperativa', 'Delirium agitado; facilitar o desmame'], evitar: ['Bradicardia ou BAV', 'Sedação profunda ou uso com bloqueador neuromuscular'], enf: ['Monitorar FC e PA', 'Paciente desperta com estímulo: é o efeito esperado'] },
    insulina: { ind: ['Cetoacidose e estado hiperglicêmico hiperosmolar', 'Hiperglicemia persistente no paciente crítico (> 180 mg/dL)'], evitar: ['K⁺ < 3,3 mEq/L na cetoacidose: repor antes'], enf: ['Glicemia capilar horária', 'Potássio seriado', 'Dupla checagem (alta vigilância)'] },
    heparina: { ind: ['Tromboembolismo venoso (TVP/TEP)', 'Síndrome coronariana aguda', 'Anticoagulação plena quando HBPM não é adequada'], evitar: ['Sangramento ativo', 'Plaquetopenia/trombocitopenia induzida por heparina'], enf: ['TTPa ou anti-Xa conforme protocolo', 'Plaquetas seriadas', 'Dupla checagem (alta vigilância)'] },
    ocitocina: { ind: ['Indução e condução do trabalho de parto', 'Prevenção e tratamento da hemorragia pós-parto'], evitar: ['Hiperestimulação uterina; sofrimento fetal'], enf: ['Monitorar contrações e BCF', 'Bomba de infusão; balanço hídrico em doses altas'] }
  };

  var api = { INFUSAO_IND: INFUSAO_IND, FONTES: FONTES, VIAS: VIAS, CERTOS: CERTOS, AGULHAS: AGULHAS, CATETERES: CATETERES, CONVERSOES: CONVERSOES, classificar: classificar, analisar: analisar, RISCO_ATC: RISCO_ATC };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Pratica = api;
})(this);
