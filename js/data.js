/*
 * Plantonista — base de dados clínica.
 * ATENÇÃO: conteúdo de referência educacional. Sempre confira bula,
 * protocolo institucional e prescrição médica. Revisão periódica obrigatória.
 */
(function (root) {
  'use strict';

  // conc: apresentação usada na calculadora da ficha (qtd em vol mL)
  // infusao: id do preset de infusão contínua relacionado
  var DRUGS = [
    { id: 'aciclovir', nome: 'Aciclovir', classe: 'Antiviral',
      apresentacao: 'Frasco-ampola 250 mg (pó liofilizado)',
      reconstituicao: '250 mg em 10 mL de água destilada (25 mg/mL).',
      diluicao: 'SF 0,9% ou SG 5%, 100 mL (concentração final ≤ 7 mg/mL).',
      administracao: 'EV em no mínimo 60 min. Não administrar em bolus nem IM.',
      estabilidade: '12 h em temperatura ambiente após diluição. Não refrigerar (precipita).',
      obs: 'Manter hidratação adequada (risco de nefrotoxicidade/cristalúria). Irritante: risco de flebite.',
      conc: { qtd: 250, u: 'mg', vol: 10 } },

    { id: 'adenosina', nome: 'Adenosina', classe: 'Antiarrítmico',
      apresentacao: 'Ampola 6 mg/2 mL (3 mg/mL)',
      reconstituicao: 'Não necessita.',
      diluicao: 'Não diluir.',
      administracao: 'EV em bolus RÁPIDO (1–2 s) em acesso calibroso e proximal, seguido imediatamente de flush de 20 mL de SF com elevação do membro. Dose usual adulto: 6 mg, se necessário 12 mg.',
      estabilidade: 'Não refrigerar (cristaliza).',
      obs: 'Paciente monitorizado. Pode causar assistolia transitória, rubor, dispneia e dor torácica.',
      conc: { qtd: 6, u: 'mg', vol: 2 } },

    { id: 'amicacina', nome: 'Amicacina', classe: 'Antibiótico (aminoglicosídeo)',
      apresentacao: 'Ampola 500 mg/2 mL (250 mg/mL); também 100 mg/2 mL',
      reconstituicao: 'Solução pronta.',
      diluicao: 'SF 0,9% ou SG 5%, 100–200 mL.',
      administracao: 'EV em 30–60 min. Também IM.',
      estabilidade: '24 h em temperatura ambiente após diluição.',
      obs: 'Concentração usual ≤ 5 mg/mL. Nefro e ototóxica: monitorar função renal e diurese. Dose máx. 15 mg/kg/dia (adulto). Não misturar com betalactâmicos no mesmo frasco.',
      conc: { qtd: 500, u: 'mg', vol: 2 } },

    { id: 'amiodarona', nome: 'Amiodarona', classe: 'Antiarrítmico',
      apresentacao: 'Ampola 150 mg/3 mL (50 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'SOMENTE SG 5%. Ataque: 150 mg em 100 mL. Manutenção: 900 mg (6 amp) em 500 mL (1,8 mg/mL).',
      administracao: 'Ataque em 10–30 min. Manutenção: 1 mg/min por 6 h, depois 0,5 mg/min por 18 h. PCR (FV/TVSP): 300 mg EV em bolus, 2ª dose 150 mg.',
      estabilidade: '24 h após diluição em SG 5%. Infusões > 2 h: SG 5% e equipo/frasco SEM PVC (liberação de DEHP).',
      obs: 'Periférico por > 1 h: não exceder 2 mg/mL (flebite); preferir acesso central. Monitorar FC, PA e QT.',
      conc: { qtd: 150, u: 'mg', vol: 3 }, infusao: 'amiodarona' },

    { id: 'ampicilina', nome: 'Ampicilina', classe: 'Antibiótico (penicilina)',
      apresentacao: 'Frasco-ampola 500 mg e 1 g (pó)',
      reconstituicao: '1 g em 5–10 mL de água destilada.',
      diluicao: 'SF 0,9%, 50–100 mL; concentração 2–30 mg/mL (menos estável em SG 5%).',
      administracao: 'EV direto lento (3–5 min) ou infusão em 15–30 min.',
      estabilidade: 'Administrar logo após o preparo; em SF até 8 h em temperatura ambiente.',
      obs: 'Perguntar sobre alergia a penicilinas.',
      conc: { qtd: 1000, u: 'mg', vol: 10 } },

    { id: 'ampi-sulbactam', nome: 'Ampicilina + Sulbactam', classe: 'Antibiótico (penicilina + inibidor)',
      apresentacao: 'Frasco-ampola 3 g (2 g + 1 g) e 1,5 g',
      reconstituicao: '3 g em 6,4 mL de água destilada (volume final ≈ 8 mL; 375 mg/mL).',
      diluicao: 'SF 0,9%, 50–100 mL.',
      administracao: 'EV em 15–30 min (ou EV direto lento ≥ 3 min).',
      estabilidade: 'Em SF: 8 h em temperatura ambiente.',
      obs: 'Perguntar sobre alergia a penicilinas.',
      conc: { qtd: 3000, u: 'mg', vol: 8 } },

    { id: 'bicarbonato', nome: 'Bicarbonato de sódio 8,4%', classe: 'Alcalinizante / eletrólito',
      apresentacao: 'Ampola 10 mL e frasco 250 mL — 1 mEq/mL',
      reconstituicao: 'Não necessita.',
      diluicao: 'Pode ser usado puro ou diluído em SG 5%/AD conforme prescrição.',
      administracao: 'EV lento ou em infusão conforme prescrição.',
      estabilidade: 'Usar imediatamente.',
      obs: 'Vesicante (8,4% ≈ 2000 mOsm/L). Incompatível com cálcio (precipita) e inativa catecolaminas (dobutamina, dopamina, noradrenalina) — lavar o acesso antes e depois.',
      conc: { qtd: 1, u: 'mEq', vol: 1 } },

    { id: 'cefalotina', nome: 'Cefalotina', classe: 'Antibiótico (cefalosporina 1ª geração)',
      apresentacao: 'Frasco-ampola 1 g (pó)',
      reconstituicao: '1 g em 10 mL de água destilada.',
      diluicao: 'SF 0,9% ou SG 5%, 50–100 mL.',
      administracao: 'EV direto lento (3–5 min) ou infusão em 30 min.',
      estabilidade: '12 h em temperatura ambiente; 96 h refrigerado. IM: 5 mL de AD.',
      obs: 'Risco de flebite.',
      conc: { qtd: 1000, u: 'mg', vol: 10 } },

    { id: 'cefazolina', nome: 'Cefazolina', classe: 'Antibiótico (cefalosporina 1ª geração)',
      apresentacao: 'Frasco-ampola 1 g (pó)',
      reconstituicao: '1 g em 10 mL de água destilada.',
      diluicao: 'SF 0,9% ou SG 5%, 50–100 mL.',
      administracao: 'EV direto lento (3–5 min) ou infusão em 30 min. Profilaxia cirúrgica: até 60 min antes da incisão.',
      estabilidade: 'Reconstituída: 24 h em temperatura ambiente / 96 h refrigerada. Diluída em 100 mL: 12 h em temperatura ambiente / 24 h refrigerada. Proteger da luz.',
      obs: '',
      conc: { qtd: 1000, u: 'mg', vol: 10 } },

    { id: 'cefepima', nome: 'Cefepima', classe: 'Antibiótico (cefalosporina 4ª geração)',
      apresentacao: 'Frasco-ampola 1 g e 2 g (pó)',
      reconstituicao: '1 g em 10 mL de água destilada.',
      diluicao: 'SF 0,9%, SG 5% ou Ringer lactato, 50–100 mL (concentração máx. 40 mg/mL).',
      administracao: 'EV em 30 min, ou EV direto em 3–5 min.',
      estabilidade: 'Reconstituído: 24 h em temperatura ambiente / 7 dias refrigerado. Diluído: 12 h em temperatura ambiente / 5 dias refrigerado.',
      obs: 'Ajustar dose na insuficiência renal (neurotoxicidade).',
      conc: { qtd: 1000, u: 'mg', vol: 10 } },

    { id: 'ceftriaxona', nome: 'Ceftriaxona', classe: 'Antibiótico (cefalosporina 3ª geração)',
      apresentacao: 'Frasco-ampola 500 mg e 1 g (pó)',
      reconstituicao: 'EV: 1 g em 10 mL de água destilada. IM: 1 g em 3,5 mL de lidocaína 1% (apresentação IM).',
      diluicao: 'SF 0,9% ou SG 5%, 50–100 mL.',
      administracao: 'EV em 30 min ou EV direto lento (2–4 min).',
      estabilidade: '6 h em temperatura ambiente; 24 h refrigerado.',
      obs: 'INCOMPATÍVEL com soluções que contenham cálcio (Ringer lactato/Hartmann, gluconato de cálcio, nutrição parenteral) — risco de precipitação. Não diluir no mesmo frasco com outros antimicrobianos (vancomicina, aminoglicosídeos, fluconazol). Solução com lidocaína NUNCA por via EV.',
      conc: { qtd: 1000, u: 'mg', vol: 10 } },

    { id: 'ciprofloxacino', nome: 'Ciprofloxacino', classe: 'Antibiótico (quinolona)',
      apresentacao: 'Bolsa 200 mg/100 mL e 400 mg/200 mL (2 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Pronto para uso.',
      administracao: 'EV em no mínimo 60 min (infusão lenta reduz flebite). Não adicionar outros medicamentos à bolsa.',
      estabilidade: 'Proteger da luz. Não refrigerar.',
      obs: 'Pode prolongar QT.',
      conc: { qtd: 200, u: 'mg', vol: 100 } },

    { id: 'clindamicina', nome: 'Clindamicina', classe: 'Antibiótico (lincosamida)',
      apresentacao: 'Ampola 600 mg/4 mL (150 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'SF 0,9% ou SG 5%, 50–100 mL (≤ 18 mg/mL).',
      administracao: 'EV em 20–60 min (máx. 30 mg/min). NUNCA em bolus (risco de parada cardíaca).',
      estabilidade: '24 h em temperatura ambiente.',
      obs: '',
      conc: { qtd: 600, u: 'mg', vol: 4 } },

    { id: 'cloreto-potassio', nome: 'Cloreto de potássio 19,1%', classe: 'Eletrólito — ALTA VIGILÂNCIA',
      apresentacao: 'Ampola 10 mL — 2,56 mEq/mL (25,6 mEq por ampola)',
      reconstituicao: 'Não necessita.',
      diluicao: 'SEMPRE diluído em SF 0,9% ou SG 5%. Acesso periférico: até 10 mEq em 100 mL (HSL/São Camilo); concentrações maiores somente em CVC/PICC.',
      administracao: 'Infusão em bomba. Periférico: máx. 10 mEq/h. Central com monitorização cardíaca: até 20–40 mEq/h conforme protocolo (bula: até 20 mEq/h).',
      estabilidade: 'Homogeneizar bem após adicionar ao soro.',
      obs: 'NUNCA administrar EV direto nem usar como diluente (risco de parada cardíaca). Vesicante. Dupla checagem. Armazenamento segregado.',
      conc: { qtd: 25.6, u: 'mEq', vol: 10 } },

    { id: 'dexametasona', nome: 'Dexametasona', classe: 'Corticosteroide',
      apresentacao: 'Ampola 4 mg/mL (2,5 mL = 10 mg)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Pode ser diluída em SF 0,9% ou SG 5%.',
      administracao: 'EV direto lento (1–5 min) ou infusão. Também IM.',
      estabilidade: '24 h após diluição.',
      obs: 'Monitorar glicemia.',
      conc: { qtd: 4, u: 'mg', vol: 1 } },

    { id: 'diazepam', nome: 'Diazepam', classe: 'Benzodiazepínico',
      apresentacao: 'Ampola 10 mg/2 mL (5 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Preferir NÃO diluir (precipita). Não misturar com outras drogas.',
      administracao: 'EV direto lento: 0,5–1 mL/min (2,5–5 mg/min) em veia calibrosa; se necessário, pelo injetor do equipo o mais próximo possível da veia.',
      estabilidade: 'Proteger da luz.',
      obs: 'Risco de depressão respiratória. IM tem absorção errática.',
      conc: { qtd: 10, u: 'mg', vol: 2 } },

    { id: 'dipirona', nome: 'Dipirona', classe: 'Analgésico / antitérmico',
      apresentacao: 'Ampola 1 g/2 mL (500 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'AD ou SF 0,9% 10–20 mL (EV lento) ou SF 0,9%/SG 5%/Ringer lactato 100 mL.',
      administracao: 'EV lento: não exceder 1 mL/min (500 mg/min). Infusão em 100 mL: 15–30 min.',
      estabilidade: 'Usar logo após o preparo.',
      obs: 'Não misturar com outros injetáveis. Paciente deitado durante a aplicação. Evitar via parenteral em hipotensão/instabilidade hemodinâmica; doses únicas > 1 g exigem avaliação. Risco de agranulocitose. Verificar alergia.',
      conc: { qtd: 500, u: 'mg', vol: 1 } },

    { id: 'fenitoina', nome: 'Fenitoína', classe: 'Anticonvulsivante',
      apresentacao: 'Ampola 250 mg/5 mL (50 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'SOMENTE SF 0,9% (precipita em SG). Concentração final 1–10 mg/mL.',
      administracao: 'Máx. 50 mg/min em adultos (25–50 mg/min em situações de risco; 1–3 mg/kg/min em neonatos/crianças). Usar filtro de linha 0,22 µm quando disponível. Lavar o acesso com SF antes e depois.',
      estabilidade: 'Administrar em até 1 h após diluição.',
      obs: 'Vesicante (síndrome da luva púrpura). Monitorar FC/PA/ECG durante a infusão.',
      conc: { qtd: 250, u: 'mg', vol: 5 } },

    { id: 'furosemida', nome: 'Furosemida', classe: 'Diurético de alça',
      apresentacao: 'Ampola 20 mg/2 mL (10 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Pode ser usada sem diluir ou diluída em SF 0,9%.',
      administracao: 'EV direto lento (1–2 min). Máx. 4 mg/min (insuficiência renal grave: 2,5 mg/min). Diluição opcional em SF/SG 5%/Ringer a 1–2 mg/mL.',
      estabilidade: 'Proteger da luz.',
      obs: 'Ototoxicidade em infusão rápida. Monitorar diurese, PA e potássio.',
      conc: { qtd: 20, u: 'mg', vol: 2 } },

    { id: 'gentamicina', nome: 'Gentamicina', classe: 'Antibiótico (aminoglicosídeo)',
      apresentacao: 'Ampola 80 mg/2 mL (40 mg/mL); também 20, 40, 160, 280 mg',
      reconstituicao: 'Solução pronta.',
      diluicao: 'SF 0,9% ou SG 5%, 50–200 mL (usual: 100 mL).',
      administracao: 'EV em 30–60 min (alguns protocolos: até 120 min). Também IM.',
      estabilidade: '24 h em temperatura ambiente.',
      obs: 'Nefro e ototóxica. Não misturar com betalactâmicos.',
      conc: { qtd: 80, u: 'mg', vol: 2 } },

    { id: 'gluconato-calcio', nome: 'Gluconato de cálcio 10%', classe: 'Eletrólito',
      apresentacao: 'Ampola 10 mL (100 mg/mL; 0,46 mEq/mL)',
      reconstituicao: 'Não necessita.',
      diluicao: 'SF 0,9% ou SG 5% (ex.: 10–20 mL em 100 mL).',
      administracao: 'EV lento (máx. 200 mg/min; ≥ 5–10 min no bolus) ou infusão; monitorização cardíaca. Nunca IM/SC (vesicante).',
      estabilidade: '24 h após diluição.',
      obs: 'Incompatível com bicarbonato, fosfatos e ceftriaxona. Irritante: risco de necrose em extravasamento.',
      conc: { qtd: 1000, u: 'mg', vol: 10 } },

    { id: 'heparina', nome: 'Heparina sódica', classe: 'Anticoagulante — ALTA VIGILÂNCIA',
      apresentacao: 'Frasco 5.000 UI/mL (5 mL = 25.000 UI); ampola SC 5.000 UI/0,25 mL',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Infusão contínua usual: 25.000 UI (5 mL) + 245 mL SF 0,9% = 250 mL (100 UI/mL).',
      administracao: 'SC (profilaxia) ou EV contínua em bomba (equipo sem PVC) conforme nomograma (TTPa).',
      estabilidade: '24 h após diluição.',
      obs: 'Dupla checagem. Atenção às diferentes concentrações. Monitorar sangramentos e plaquetas. Antídoto: protamina.',
      conc: { qtd: 5000, u: 'UI', vol: 1 }, infusao: 'heparina' },

    { id: 'hidrocortisona', nome: 'Hidrocortisona', classe: 'Corticosteroide',
      apresentacao: 'Frasco-ampola 100 mg e 500 mg (pó)',
      reconstituicao: '100 mg em 2 mL do diluente (ou AD); 500 mg em 4 mL.',
      diluicao: 'Opcional: SF 0,9% ou SG 5%, 100 mL.',
      administracao: 'EV direto lento (30 s a 1 min para 100 mg) ou infusão em 20–30 min.',
      estabilidade: 'Usar logo após o preparo.',
      obs: 'Monitorar glicemia.',
      conc: { qtd: 100, u: 'mg', vol: 2 } },

    { id: 'insulina-regular', nome: 'Insulina regular', classe: 'Hipoglicemiante — ALTA VIGILÂNCIA',
      apresentacao: 'Frasco 100 UI/mL (10 mL)',
      reconstituicao: 'Não necessita.',
      diluicao: 'Infusão contínua usual: 100 UI (1 mL) + 99 mL SF 0,9% = 100 mL (1 UI/mL).',
      administracao: 'SC com seringa de insulina (U-100) ou EV contínua em bomba (somente insulina regular é EV).',
      estabilidade: 'Solução 1 UI/mL: até 24 h. Saturar o equipo (desprezar 20–50 mL) por adsorção ao plástico; preferir sistema sem PVC.',
      obs: 'Dupla checagem. Monitorar glicemia capilar de 1/1 h na infusão contínua e potássio.',
      conc: { qtd: 100, u: 'UI', vol: 1 }, infusao: 'insulina' },

    { id: 'meropenem', nome: 'Meropenem', classe: 'Antibiótico (carbapenêmico)',
      apresentacao: 'Frasco-ampola 500 mg e 1 g (pó)',
      reconstituicao: '1 g em 20 mL de água destilada (50 mg/mL).',
      diluicao: 'SF 0,9% (mais estável) ou SG 5%, 50–100 mL.',
      administracao: 'EV direto (3–5 min) ou infusão em 15–30 min. Infusão estendida em 3 h, se prescrita.',
      estabilidade: 'Reconstituído (50 mg/mL) ou em SF: 3 h em temperatura ambiente / 15–16 h refrigerado. Em SG 5%: usar imediatamente. Alguns fabricantes orientam uso imediato.',
      obs: 'Diminui níveis de ácido valproico.',
      conc: { qtd: 1000, u: 'mg', vol: 20 } },

    { id: 'metoclopramida', nome: 'Metoclopramida', classe: 'Antiemético / procinético',
      apresentacao: 'Ampola 10 mg/2 mL (5 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Até 10 mg: pode ser feita sem diluir. Doses maiores: diluir em 50 mL de SF 0,9%.',
      administracao: 'EV direto lento em no mínimo 3 min; doses maiores em infusão de 15–30 min. Também IM.',
      estabilidade: '24 h após diluição. Proteger da luz.',
      obs: 'Risco de reações extrapiramidais.',
      conc: { qtd: 10, u: 'mg', vol: 2 } },

    { id: 'metronidazol', nome: 'Metronidazol', classe: 'Antimicrobiano',
      apresentacao: 'Bolsa 500 mg/100 mL (5 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Pronto para uso.',
      administracao: 'EV em no mínimo 20 min; padrão HSL: 60 min (risco de flebite).',
      estabilidade: 'Não refrigerar. Proteger da luz.',
      obs: 'Orientar não ingerir álcool.',
      conc: { qtd: 500, u: 'mg', vol: 100 } },

    { id: 'midazolam', nome: 'Midazolam', classe: 'Benzodiazepínico — ALTA VIGILÂNCIA',
      apresentacao: 'Ampolas 5 mg/mL (3 mL = 15 mg; 10 mL = 50 mg) e 1 mg/mL (5 mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Infusão contínua usual: 150 mg (30 mL de 5 mg/mL) + 120 mL SF 0,9% = 150 mL (1 mg/mL).',
      administracao: 'EV direto lento ou infusão contínua em bomba. Também IM.',
      estabilidade: '24 h após diluição.',
      obs: 'Risco de depressão respiratória. Atenção às diferentes concentrações. Antídoto: flumazenil.',
      conc: { qtd: 5, u: 'mg', vol: 1 }, infusao: 'midazolam' },

    { id: 'morfina', nome: 'Morfina', classe: 'Opioide — ALTA VIGILÂNCIA',
      apresentacao: 'Ampola 10 mg/mL (1 mL); também 2 mg/2 mL e 1 mg/mL',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Diluir com AD ou SF 0,9% para 1–2 mg/mL (ex.: 1 mL de 10 mg/mL + 9 mL = 1 mg/mL).',
      administracao: 'EV lento (ex.: 15 mg em ≥ 3 min; doses usuais em 4–5 min). Também SC/IM.',
      estabilidade: '24 h após diluição.',
      obs: 'Avaliar FR, sedação e dor. Antídoto: naloxona.',
      conc: { qtd: 10, u: 'mg', vol: 1 } },

    { id: 'nitroglicerina', nome: 'Nitroglicerina', classe: 'Vasodilatador',
      apresentacao: 'Ampola 50 mg/10 mL (5 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: '50 mg em SG 5% ou SF 0,9% até 250 mL (200 mcg/mL). Frasco de vidro e equipo sem PVC.',
      administracao: 'Infusão contínua em bomba, titulada em mcg/min.',
      estabilidade: '24–48 h.',
      obs: 'Monitorar PA. Contraindicada com inibidores da fosfodiesterase-5.',
      conc: { qtd: 50, u: 'mg', vol: 10 }, infusao: 'nitroglicerina' },

    { id: 'nitroprussiato', nome: 'Nitroprussiato de sódio', classe: 'Vasodilatador — ALTA VIGILÂNCIA',
      apresentacao: 'Ampola 50 mg/2 mL',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Dissolver o frasco em 2 mL de SG 5% e diluir em 250 mL de SG 5% (200 mcg/mL).',
      administracao: 'Infusão contínua em bomba; PA invasiva recomendada. Envolver frasco E equipo no envelope fotoprotetor.',
      estabilidade: 'FOTOSSENSÍVEL. Reconstituído: 4 h; solução para infusão: até 24 h protegida da luz (alguns fabricantes: uso imediato).',
      obs: 'Desprezar se a solução ficar azul, verde ou vermelho-escura. Risco de intoxicação por cianeto/tiocianato.',
      conc: { qtd: 50, u: 'mg', vol: 2 }, infusao: 'nitroprussiato' },

    { id: 'noradrenalina', nome: 'Noradrenalina', classe: 'Vasopressor — ALTA VIGILÂNCIA',
      apresentacao: 'Ampola 4 mg/4 mL (confira se a apresentação é expressa em base ou em sal)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'SG 5% (preferencial) ou SF 0,9%. Ex.: 16 mg (4 amp) + 234 mL = 250 mL (64 mcg/mL).',
      administracao: 'Infusão contínua em bomba, preferencialmente em acesso central.',
      estabilidade: '24 h. Proteger da luz.',
      obs: 'Vesicante: em extravasamento, interromper e seguir protocolo (fentolamina). Monitorar PA (ideal invasiva).',
      conc: { qtd: 4, u: 'mg', vol: 4 }, infusao: 'noradrenalina' },

    { id: 'omeprazol', nome: 'Omeprazol', classe: 'Inibidor da bomba de prótons',
      apresentacao: 'Frasco-ampola 40 mg + diluente 10 mL',
      reconstituicao: '40 mg com 10 mL do diluente próprio (4 mg/mL).',
      diluicao: 'Opcional: SF 0,9% ou SG 5%, 100 mL.',
      administracao: 'EV lento em no mínimo 2,5 min (máx. 4 mL/min) ou infusão em 20–30 min.',
      estabilidade: 'Reconstituído: usar em até 4 h. Diluído em SF: infusão pode durar até 12 h; em SG 5%: 6 h.',
      obs: '',
      conc: { qtd: 40, u: 'mg', vol: 10 } },

    { id: 'ondansetrona', nome: 'Ondansetrona', classe: 'Antiemético',
      apresentacao: 'Ampola 8 mg/4 mL (2 mg/mL) e 4 mg/2 mL',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Até 8 mg: pode ser feita sem diluir. Acima de 8 mg: diluir em 50–100 mL de SF 0,9% ou SG 5%.',
      administracao: 'Até 8 mg: EV direto lento em 2–5 min. Acima de 8 mg: infusão em ~15 min. Também IM.',
      estabilidade: '48 h em temperatura ambiente (< 25 °C) após diluição.',
      obs: 'Pode prolongar QT.',
      conc: { qtd: 8, u: 'mg', vol: 4 } },

    { id: 'oxacilina', nome: 'Oxacilina', classe: 'Antibiótico (penicilina)',
      apresentacao: 'Frasco-ampola 500 mg (pó)',
      reconstituicao: '500 mg em 5 mL de AD (100 mg/mL) ou 10 mL (50 mg/mL), conforme protocolo — ajuste a apresentação na maleta.',
      diluicao: 'SF 0,9% ou SG 5%, 50–100 mL.',
      administracao: 'EV em 15–30 min (ou EV direto lento em 10 min).',
      estabilidade: 'Reconstituída: até 72 h em temperatura ambiente; diluída em SF: até 24 h (HUGG). Confira o fabricante.',
      obs: 'Risco de flebite. Perguntar sobre alergia a penicilinas.',
      conc: { qtd: 500, u: 'mg', vol: 5 } },

    { id: 'ocitocina', nome: 'Ocitocina', classe: 'Uterotônico — ALTA VIGILÂNCIA',
      apresentacao: 'Ampola 5 UI/mL',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Indução/condução: 5 UI em 500 mL de SG 5% ou SF 0,9% (10 mUI/mL).',
      administracao: 'Infusão em bomba: início usual 2 mUI/min (= 12 mL/h na solução 10 mUI/mL), aumentos a cada 15–30 min conforme protocolo; máx. em geral 32 mUI/min. Pós-parto conforme prescrição.',
      estabilidade: '24 h após diluição. Refrigerar a ampola (2–8 °C).',
      obs: 'Monitorar dinâmica uterina e BCF (risco de taquissistolia).',
      conc: { qtd: 5, u: 'UI', vol: 1 }, infusao: 'ocitocina' },

    { id: 'penicilina-cristalina', nome: 'Penicilina G cristalina', classe: 'Antibiótico (penicilina)',
      apresentacao: 'Frasco-ampola 5.000.000 UI (pó)',
      reconstituicao: 'Depende do fabricante: ex. 8 mL de AD → volume final ~10 mL (500.000 UI/mL); Aricilina: 2 mL de AD por milhão de UI (10 mL → ~12 mL). Ajuste na calculadora/maleta.',
      diluicao: 'SF 0,9% ou SG 5%, 50–100 mL.',
      administracao: 'EV em 30–60 min.',
      estabilidade: 'Reconstituído/diluído: 24 h em temperatura ambiente ou refrigerado (HSL — Aricilina); confira o fabricante.',
      obs: 'Use a calculadora "Penicilina cristalina" para o volume a aspirar. Perguntar sobre alergia.',
      conc: { qtd: 5000000, u: 'UI', vol: 10 } },

    { id: 'pipe-tazo', nome: 'Piperacilina + Tazobactam', classe: 'Antibiótico (penicilina + inibidor)',
      apresentacao: 'Frasco-ampola 4,5 g (4 g + 0,5 g) e 2,25 g',
      reconstituicao: '4,5 g em 20 mL de AD, SF 0,9% ou SG 5% → volume final ≈ 23 mL (≈ 196 mg/mL).',
      diluicao: 'SF 0,9% ou SG 5%, 50–150 mL.',
      administracao: 'EV em 30 min; infusão estendida em 4 h, se prescrita.',
      estabilidade: '24 h em temperatura ambiente; 48 h refrigerado.',
      obs: 'Ringer lactato: compatível apenas na formulação com EDTA (ex.: Tazocin); nas demais, não usar. Não misturar com aminoglicosídeos (inativação) nem diluir só em bicarbonato.',
      conc: { qtd: 4500, u: 'mg', vol: 23 } },

    { id: 'sulfato-magnesio', nome: 'Sulfato de magnésio 50%', classe: 'Eletrólito / anticonvulsivante — ALTA VIGILÂNCIA',
      apresentacao: 'Ampola 10 mL (500 mg/mL; 4 mEq/mL). Também 10% (100 mg/mL)',
      reconstituicao: 'Não necessita.',
      diluicao: 'Sempre diluir. Ex.: pré-eclâmpsia (Zuspan) ataque 4 g = 8 mL de 50% + 12 mL AD, EV em 15–20 min; manutenção 1 g/h (ex.: 10 mL a 50% + 490 mL SG 5% = 1 g/100 mL a 100 mL/h).',
      administracao: 'Infusão em bomba conforme protocolo. Manutenção: 1 g/h (até 2 g/h conforme protocolo do MS/serviço). A concentração final varia entre serviços.',
      estabilidade: '24 h após diluição.',
      obs: 'Monitorar reflexo patelar, FR (≥ 16 irpm) e diurese (≥ 25 mL/h). Antídoto: gluconato de cálcio 10%.',
      conc: { qtd: 5000, u: 'mg', vol: 10 } },

    { id: 'tramadol', nome: 'Tramadol', classe: 'Opioide',
      apresentacao: 'Ampola 100 mg/2 mL (50 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'SF 0,9% ou SG 5%, 100 mL.',
      administracao: 'Infusão em 20–30 min (ou EV direto lento em 2–3 min).',
      estabilidade: '24 h após diluição.',
      obs: 'Incompatível na mistura com diclofenaco, indometacina, diazepam, midazolam e nitroglicerina (bula). Náusea e vômitos frequentes. Reduz limiar convulsivo.',
      conc: { qtd: 100, u: 'mg', vol: 2 } },

    { id: 'vancomicina', nome: 'Vancomicina', classe: 'Antibiótico (glicopeptídeo)',
      apresentacao: 'Frasco-ampola 500 mg e 1 g (pó)',
      reconstituicao: '500 mg em 10 mL de AD (50 mg/mL); 1 g em 20 mL.',
      diluicao: 'SF 0,9% ou SG 5% com concentração final ≤ 5 mg/mL (500 mg em ≥ 100 mL; 1 g em ≥ 200 mL). Restrição hídrica: até 10 mg/mL, conforme bula.',
      administracao: 'EV em no mínimo 60 min (máx. 10 mg/min).',
      estabilidade: 'Diluída: 24 h em temperatura ambiente; refrigerada 96 h a 14 dias conforme fabricante.',
      obs: 'Infusão rápida causa "síndrome do homem vermelho". Nefrotóxica: vancocinemia conforme protocolo. Vesicante.',
      conc: { qtd: 500, u: 'mg', vol: 10 } }
,

    { id: 'adrenalina', nome: 'Adrenalina (epinefrina)', classe: 'Vasopressor — ALTA VIGILÂNCIA',
      apresentacao: 'Ampola 1 mg/mL (1 mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'PCR: sem diluição. Infusão contínua: ex.: 4 mg em 250 mL de SG 5% (16 mcg/mL).',
      administracao: 'PCR: 1 mg EV/IO a cada 3–5 min, seguido de flush de 20 mL de SF e elevação do membro. Anafilaxia: 0,5 mg IM (0,01 mg/kg; máx. 0,5 mg) no vasto lateral da coxa.',
      estabilidade: 'Proteger da luz. Infusão: 24 h.',
      obs: 'Não confundir mg com mL em diluições pediátricas. Vesicante em infusão periférica.',
      conc: { qtd: 1, u: 'mg', vol: 1 }, infusao: 'adrenalina' },

    { id: 'atropina', nome: 'Atropina', classe: 'Anticolinérgico',
      apresentacao: 'Ampola 0,25 mg/mL (1 mL); também 0,5 mg/mL',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Não necessita.',
      administracao: 'Bradicardia sintomática (adulto, AHA 2020): 1 mg EV em bolus a cada 3–5 min, máx. 3 mg (protocolos antigos: 0,5 mg). Confira a concentração da ampola disponível.',
      estabilidade: 'Temperatura ambiente.',
      obs: 'Paciente monitorizado. Doses < 0,5 mg podem causar bradicardia paradoxal. Antídoto em intoxicação por organofosforados (doses maiores).',
      conc: { qtd: 0.25, u: 'mg', vol: 1 } },

    { id: 'ertapenem', nome: 'Ertapenem', classe: 'Antibiótico (carbapenêmico)',
      apresentacao: 'Frasco-ampola 1 g (pó)',
      reconstituicao: 'EV: 1 g em 10 mL de AD ou SF 0,9%. IM: 1 g em 3,2 mL de lidocaína 1% sem vasoconstritor.',
      diluicao: 'SOMENTE SF 0,9%, 50 mL. NÃO diluir em soluções com glicose.',
      administracao: 'EV em 30 min, 1 vez ao dia (muito usado em atendimento domiciliar). IM profunda, se prescrito.',
      estabilidade: 'Diluído: 6 h em temperatura ambiente; 24 h refrigerado (usar em até 4 h após retirar da geladeira).',
      obs: 'Concentração máx. 20 mg/mL. Solução IM (com lidocaína): usar em até 1 h e NUNCA por via EV. Ajustar dose se ClCr ≤ 30 mL/min.',
      conc: { qtd: 1000, u: 'mg', vol: 10 } },

    { id: 'fentanil', nome: 'Fentanil', classe: 'Opioide — ALTA VIGILÂNCIA',
      apresentacao: 'Ampola 50 mcg/mL (2 mL, 5 mL e 10 mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Bolus: pode ser diluído em SF 0,9%. Infusão contínua: ex.: 20 mL (1.000 mcg) + 80 mL SF 0,9% = 100 mL (10 mcg/mL).',
      administracao: 'EV lento (1–2 min) ou infusão contínua em bomba.',
      estabilidade: 'Diluído em SF 0,9%: 24 h; em SG 5%: 6 h (temperatura ambiente). Proteger da luz.',
      obs: 'Pode ser infundido puro (50 mcg/mL) em bomba. Bolus rápido pode causar rigidez torácica. Monitorar FR e sedação. Antídoto: naloxona.',
      conc: { qtd: 50, u: 'mcg', vol: 1 }, infusao: 'fentanil' },

    { id: 'flumazenil', nome: 'Flumazenil', classe: 'Antídoto de benzodiazepínicos',
      apresentacao: 'Ampola 0,5 mg/5 mL (0,1 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Pode ser usado puro ou diluído em SF 0,9% / SG 5%.',
      administracao: 'EV: 0,2 mg em 15 s; se necessário, 0,1 mg a cada 60 s até máx. 1 mg.',
      estabilidade: 'Diluído: 24 h.',
      obs: 'Meia-vida curta: risco de ressedação. Pode desencadear convulsões em usuários crônicos de benzodiazepínicos.',
      conc: { qtd: 0.5, u: 'mg', vol: 5 } },

    { id: 'glicose-50', nome: 'Glicose 50%', classe: 'Hipertônico / correção de hipoglicemia',
      apresentacao: 'Ampola 10 mL (500 mg/mL = 5 g por ampola)',
      reconstituicao: 'Não necessita.',
      diluicao: 'Hipoglicemia: em geral sem diluição, em veia calibrosa. Também usada na transformação de soro.',
      administracao: 'Hipoglicemia (adulto): 25–50 mL (12,5–25 g) EV lento; repetir glicemia capilar em 15 min.',
      estabilidade: 'Uso imediato.',
      obs: 'Hiperosmolar: risco de flebite e necrose em extravasamento. Veja a calculadora "Transformação de soro".',
      conc: { qtd: 5000, u: 'mg', vol: 10 } },

    { id: 'naloxona', nome: 'Naloxona', classe: 'Antídoto de opioides',
      apresentacao: 'Ampola 0,4 mg/mL (1 mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Para titulação: 1 mL (0,4 mg) + 9 mL SF 0,9% = 10 mL (0,04 mg/mL).',
      administracao: 'EV: 0,04–0,4 mg, repetir a cada 2–3 min conforme resposta. Também IM/SC.',
      estabilidade: 'Diluída: 24 h.',
      obs: 'Meia-vida menor que a de muitos opioides: risco de renarcotização. Pode desencadear abstinência aguda.',
      conc: { qtd: 0.4, u: 'mg', vol: 1 } }
,

    // ---------- Ampliação da biblioteca (conferida com fontes — ver revisoes.js) ----------
    { id: 'azitromicina-ev', nome: 'Azitromicina (EV)', classe: 'Antibiótico (macrolídeo)',
      apresentacao: 'Frasco-ampola 500 mg (pó)',
      reconstituicao: '500 mg em 4,8 mL de AD (100 mg/mL); agitar até dissolver.',
      diluicao: '250 mL (2 mg/mL) ou 500 mL (1 mg/mL) de SF 0,9%, Ringer lactato ou SG 5% com NaCl.',
      administracao: 'Infusão: 2 mg/mL em 1 h; 1 mg/mL em 3 h. NUNCA em bolus nem IM.',
      estabilidade: 'Reconstituída: 24 h em temperatura ambiente. Diluída: 24 h em temperatura ambiente / 7 dias refrigerada (alguns fabricantes: uso imediato).',
      obs: 'Pode prolongar QT.',
      conc: { qtd: 500, u: 'mg', vol: 5 } },

    { id: 'bromoprida', nome: 'Bromoprida', classe: 'Antiemético / procinético',
      apresentacao: 'Ampola 10 mg/2 mL (5 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'EV: diluir em SF 0,9% ou SG 5%.',
      administracao: 'EV lenta em no mínimo 3 min (injeção rápida causa agitação/ansiedade transitórias seguidas de sonolência). Também IM.',
      estabilidade: 'Diluída: até 24 h em temperatura ambiente. Dose única — descartar sobras.',
      obs: 'Risco de reações extrapiramidais (sobretudo crianças e jovens). Não associar com metoclopramida.',
      conc: { qtd: 10, u: 'mg', vol: 2 } },

    { id: 'cefoxitina', nome: 'Cefoxitina', classe: 'Antibiótico (cefalosporina 2ª geração)',
      apresentacao: 'Frasco-ampola 1 g (pó)',
      reconstituicao: '1 g em 10 mL de AD.',
      diluicao: 'SF 0,9%, SG 5% ou Ringer lactato, 50–100 mL (concentração máx. 40 mg/mL).',
      administracao: 'Infusão em 30 min (ou EV direto lento em 3–5 min).',
      estabilidade: '24 h em temperatura ambiente / 48 h refrigerada.',
      obs: 'Muito usada em profilaxia cirúrgica.',
      conc: { qtd: 1000, u: 'mg', vol: 10 } },

    { id: 'ceftazidima', nome: 'Ceftazidima', classe: 'Antibiótico (cefalosporina 3ª geração — antipseudomonas)',
      apresentacao: 'Frasco-ampola 1 g e 2 g (pó)',
      reconstituicao: '1 g em 10 mL de AD. Libera CO₂ ao dissolver: aguardar a solução clarear antes de aspirar. IM: lidocaína 0,5–1% ou AD.',
      diluicao: 'SF 0,9% ou SG 5%, 50–100 mL.',
      administracao: 'Infusão em 30 min ou EV direto em 3–5 min. Também IM.',
      estabilidade: 'Reconstituída: até 18 h em temperatura ambiente / 7 dias refrigerada (HUGG). Fotossensível.',
      obs: '',
      conc: { qtd: 1000, u: 'mg', vol: 10 } },

    { id: 'cefuroxima', nome: 'Cefuroxima', classe: 'Antibiótico (cefalosporina 2ª geração)',
      apresentacao: 'Frasco-ampola 750 mg (pó)',
      reconstituicao: 'EV: 750 mg em 6 mL (HSL) a 10 mL (São Camilo) de AD — ajuste o volume final na maleta.',
      diluicao: 'SF 0,9%, SG 5%, SG 10% ou Ringer lactato, 50–100 mL.',
      administracao: 'EV direto em 3–5 min ou infusão em 15–30 min. Também IM.',
      estabilidade: '24 h em temperatura ambiente / 48 h refrigerada. Proteger da luz.',
      obs: '',
      conc: { qtd: 750, u: 'mg', vol: 6 } },

    { id: 'cetoprofeno-ev', nome: 'Cetoprofeno (EV)', classe: 'Anti-inflamatório (AINE)',
      apresentacao: 'Frasco-ampola 100 mg (pó liofilizado)',
      reconstituicao: 'Dissolver conforme o fabricante.',
      diluicao: 'Diluir em 100–150 mL de SF 0,9% ou SG 5%.',
      administracao: 'Infusão EV lenta (em geral 20–30 min).',
      estabilidade: 'Usar imediatamente após o preparo.',
      obs: 'Máx. 300 mg/dia por até 48 h (EV). Contraindicado em crianças, úlcera péptica ativa/hemorrágica e insuficiência renal grave. Não associar com outro AINE.',
      conc: { qtd: 100, u: 'mg', vol: 100 } },

    { id: 'dobutamina', nome: 'Dobutamina', classe: 'Inotrópico — ALTA VIGILÂNCIA',
      apresentacao: 'Ampola 250 mg/20 mL (12,5 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: '250 mg (20 mL) + 230 mL de SF 0,9% ou SG 5% = 250 mL (1 mg/mL).',
      administracao: 'Infusão contínua em bomba (2–20 mcg/kg/min).',
      estabilidade: 'Diluída: 24 h em temperatura ambiente; não congelar (cristaliza). Leve tom rosado não indica perda de potência.',
      obs: 'Inativada por soluções alcalinas (bicarbonato). Monitorar FC, PA e arritmias.',
      conc: { qtd: 250, u: 'mg', vol: 20 }, infusao: 'dobutamina' },

    { id: 'dopamina', nome: 'Dopamina', classe: 'Vasopressor / inotrópico — ALTA VIGILÂNCIA',
      apresentacao: 'Ampola 50 mg/10 mL (5 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: '5 ampolas (250 mg) + 200 mL de SG 5% = 250 mL (1 mg/mL).',
      administracao: 'Infusão contínua em bomba, preferencialmente em acesso central.',
      estabilidade: '24 h. Desprezar se a solução escurecer.',
      obs: 'Vesicante: em extravasamento, interromper e seguir protocolo (fentolamina). Inativada por bicarbonato.',
      conc: { qtd: 50, u: 'mg', vol: 10 }, infusao: 'dopamina' },

    { id: 'enoxaparina', nome: 'Enoxaparina', classe: 'Anticoagulante (heparina de baixo peso molecular) — ALTA VIGILÂNCIA',
      apresentacao: 'Seringas preenchidas 20, 40, 60, 80 e 100 mg (100 mg/mL)',
      reconstituicao: 'Pronta para uso.',
      diluicao: 'Não diluir (uso SC).',
      administracao: 'SC na região anterolateral do abdômen, alternando os lados a cada dose. NÃO expelir a bolha de ar (retirar só o excesso quando a dose for menor que a seringa). Não friccionar o local.',
      estabilidade: 'Temperatura ambiente.',
      obs: 'Profilaxia: 40 mg 1x/dia (ClCr < 30: 20 mg/dia). Tratamento: 1 mg/kg a cada 12 h ou 1,5 mg/kg 1x/dia (ClCr < 30: 1 mg/kg 1x/dia). Monitorar plaquetas, sangramentos e anti-Xa quando indicado.',
      conc: { qtd: 100, u: 'mg', vol: 1 } },

    { id: 'escopolamina', nome: 'Escopolamina (butilbrometo)', classe: 'Antiespasmódico',
      apresentacao: 'Ampola 20 mg/mL (1 mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Pode ser feita sem diluir; padrão HSL/InCor: diluir em 20 mL de SF 0,9%.',
      administracao: 'EV lenta em 2–3 min. Também IM ou SC.',
      estabilidade: 'Usar logo após o preparo.',
      obs: 'Máx. EV adulto: 100 mg/dia. Cautela em glaucoma, retenção urinária e taquiarritmias. Pode causar taquicardia e boca seca.',
      conc: { qtd: 20, u: 'mg', vol: 1 } },

    { id: 'fitomenadiona', nome: 'Fitomenadiona (vitamina K1)', classe: 'Vitamina / antídoto de anticoagulantes cumarínicos',
      apresentacao: 'Ampola 10 mg/mL (1 mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'EV direto: diluir em 10 mL de SF 0,9% ou SG 5%. Infusão: 50–100 mL.',
      administracao: 'Preferir IM/SC/VO. EV somente se inevitável: lento, sem exceder 1 mg/min, com monitorização (anafilaxia possível já na 1ª dose).',
      estabilidade: 'Proteger da luz; usar logo após diluir.',
      obs: 'Antídoto da varfarina. Recém-nascido: profilaxia conforme protocolo neonatal (IM).',
      conc: { qtd: 10, u: 'mg', vol: 1 } },

    { id: 'fluconazol', nome: 'Fluconazol (EV)', classe: 'Antifúngico (azólico)',
      apresentacao: 'Bolsa 2 mg/mL (200 mg/100 mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Pronto para uso.',
      administracao: 'Infusão EV; velocidade máx. ~200 mg/h (10 mL/min), conforme fabricante.',
      estabilidade: 'Não congelar.',
      obs: 'Inibidor enzimático: aumenta níveis de midazolam, fentanil e fenitoína. Pode prolongar QT.',
      conc: { qtd: 200, u: 'mg', vol: 100 } },

    { id: 'haloperidol', nome: 'Haloperidol', classe: 'Antipsicótico',
      apresentacao: 'Ampola 5 mg/mL (1 mL). Decanoato 50 mg/mL: SOMENTE IM',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Não necessita.',
      administracao: 'IM. Uso EV é off-label e exige monitorização contínua de ECG (risco de QT longo/torsades).',
      estabilidade: 'Proteger da luz.',
      obs: 'Decanoato (depósito) NUNCA EV. Reações extrapiramidais. Prolonga QT.',
      conc: { qtd: 5, u: 'mg', vol: 1 } },

    { id: 'hidralazina', nome: 'Hidralazina', classe: 'Anti-hipertensivo (vasodilatador)',
      apresentacao: 'Ampola 20 mg/mL (1 mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: '1 mL (20 mg) + 19 mL de AD = 20 mL (1 mg/mL).',
      administracao: 'Crise hipertensiva na gestação: 5 mg (5 mL da solução 1 mg/mL) EV lento em 1–2 min; repetir a cada 15–20 min conforme PA (máx. 20 mg em bolus).',
      estabilidade: 'Usar logo após diluir.',
      obs: 'Meta usual: PAS 140–155 e PAD 90–100 mmHg. Monitorar PA a cada 5 min e BCF. Risco de hipotensão.',
      conc: { qtd: 20, u: 'mg', vol: 1 } },

    { id: 'imipenem', nome: 'Imipenem + cilastatina', classe: 'Antibiótico (carbapenêmico)',
      apresentacao: 'Frasco-ampola 500 mg (pó)',
      reconstituicao: 'Suspender o pó com parte do diluente da bolsa e transferir para a bolsa (a suspensão concentrada não é para injeção direta).',
      diluicao: 'SF 0,9% ou SG 5%, 100 mL (500 mg/100 mL).',
      administracao: '500 mg em 20–30 min; 1 g em 40–60 min.',
      estabilidade: 'Usar logo após o preparo (estabilidade curta; ver fabricante).',
      obs: 'Risco de convulsões (doses altas, insuficiência renal, SNC). Ajustar dose pela função renal.',
      conc: { qtd: 500, u: 'mg', vol: 100 } },

    { id: 'levofloxacino', nome: 'Levofloxacino (EV)', classe: 'Antibiótico (quinolona)',
      apresentacao: 'Bolsa 5 mg/mL (500 mg/100 mL; 750 mg/150 mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Pronto para uso.',
      administracao: 'Infusão: mín. 60 min (250–500 mg) ou 90 min (750 mg). Nunca em bolus.',
      estabilidade: 'Não misturar com outros medicamentos nem infundir na mesma linha (lavar o equipo antes e depois).',
      obs: 'Pode prolongar QT. Risco de tendinopatia.',
      conc: { qtd: 500, u: 'mg', vol: 100 } },

    { id: 'linezolida', nome: 'Linezolida (EV)', classe: 'Antibiótico (oxazolidinona)',
      apresentacao: 'Bolsa 2 mg/mL (600 mg/300 mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Pronto para uso.',
      administracao: 'Infusão em 30–120 min.',
      estabilidade: 'Manter na embalagem até o uso.',
      obs: 'Risco de síndrome serotoninérgica com outros serotoninérgicos; mielossupressão em uso > 2 semanas.',
      conc: { qtd: 600, u: 'mg', vol: 300 } },

    { id: 'pantoprazol', nome: 'Pantoprazol', classe: 'Inibidor da bomba de prótons',
      apresentacao: 'Frasco-ampola 40 mg + diluente 10 mL',
      reconstituicao: 'SOMENTE com o diluente próprio (10 mL) → 4 mg/mL.',
      diluicao: 'Infusão: diluir conforme fabricante (ex.: 100 mL de SF 0,9%).',
      administracao: 'EV direto em no mínimo 2 min ou infusão em 15 min.',
      estabilidade: 'Reconstituído: usar em até 4 h (refrigerado, protegido da luz).',
      obs: 'Não misturar com outros injetáveis.',
      conc: { qtd: 40, u: 'mg', vol: 10 } },

    { id: 'paracetamol-ev', nome: 'Paracetamol (EV)', classe: 'Analgésico / antitérmico',
      apresentacao: 'Frasco/bolsa 10 mg/mL (500 mg/50 mL e 1 g/100 mL)',
      reconstituicao: 'Pronto para uso.',
      diluicao: 'Pronto para uso; não adicionar outros medicamentos.',
      administracao: 'Infusão EV em 15 min.',
      estabilidade: 'Usar logo após abrir.',
      obs: 'Dose máxima diária considera TODAS as vias e produtos com paracetamol (risco hepático). ≥ 50 kg: 1 g a cada 6 h (máx. 4 g/dia); 33–50 kg: 15 mg/kg (máx. 3 g/dia).',
      conc: { qtd: 1000, u: 'mg', vol: 100 } },

    { id: 'penicilina-benzatina', nome: 'Penicilina G benzatina', classe: 'Antibiótico (penicilina) — somente IM',
      apresentacao: 'Frasco-ampola 1.200.000 UI (pó ou suspensão, conforme fabricante)',
      reconstituicao: 'Pó: 4 mL de água para injetáveis (Nota Informativa MS 4/2018) ou o diluente próprio até volume final de 4 mL; agitar vigorosamente até suspensão homogênea.',
      diluicao: 'Não diluir.',
      administracao: 'SOMENTE intramuscular profunda (ventroglútea ou dorsoglútea; máx. 4 mL por local). NUNCA EV. Aspirar antes; injeção lenta e contínua (evita obstruir a agulha).',
      estabilidade: 'Usar logo após reconstituir.',
      obs: 'Sífilis recente: 2.400.000 UI dose única (1.200.000 UI em cada glúteo). Latente tardia/terciária: 2.400.000 UI/semana por 3 semanas. Neurossífilis: NÃO usar benzatina. Observar o paciente por 30 min (anafilaxia) com adrenalina disponível.',
      conc: { qtd: 1200000, u: 'UI', vol: 4 } },

    { id: 'propofol', nome: 'Propofol', classe: 'Sedativo-hipnótico — ALTA VIGILÂNCIA',
      apresentacao: 'Emulsão 10 mg/mL (1%) e 20 mg/mL (2%)',
      reconstituicao: 'Agitar antes de usar.',
      diluicao: 'Preferir puro. Se diluir: somente SG 5%, concentração ≥ 2 mg/mL.',
      administracao: 'Bolus EV ou infusão contínua em bomba.',
      estabilidade: 'Puro: trocar frasco e equipo a cada 12 h. Diluído: usar em até 6 h (HSL). Técnica asséptica rigorosa (emulsão lipídica favorece crescimento bacteriano).',
      obs: 'Hipotensão e depressão respiratória; dor à injeção.',
      conc: { qtd: 10, u: 'mg', vol: 1 }, infusao: 'propofol' },

    { id: 'sacarato-ferro', nome: 'Sacarato de hidróxido férrico (ferro EV)', classe: 'Antianêmico',
      apresentacao: 'Ampola 100 mg de ferro/5 mL (20 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'SOMENTE SF 0,9%: 100 mg em até 100 mL (fabricante); HSL: cada 1 mL em até 20 mL de SF.',
      administracao: 'Infusão: 100 mg em no mínimo 15 min. Dose-teste na 1ª aplicação conforme fabricante/protocolo. Nunca IM.',
      estabilidade: 'Usar logo após diluir.',
      obs: 'Observar hipersensibilidade durante e 30 min após a infusão. Extravasamento mancha a pele.',
      conc: { qtd: 100, u: 'mg', vol: 5 } },

    { id: 'smx-tmp', nome: 'Sulfametoxazol + trimetoprima (EV)', classe: 'Antibiótico (sulfonamida)',
      apresentacao: 'Ampola 5 mL (400 mg SMX + 80 mg TMP) — dose expressa em TMP',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Cada ampola em 125 mL de SG 5% (preferencial) ou SF 0,9%; restrição hídrica: 75 mL.',
      administracao: 'Infusão em 60–90 min.',
      estabilidade: 'Diluída em SG 5%: ~6 h em temperatura ambiente; não refrigerar.',
      obs: 'Perguntar sobre alergia a sulfas. Risco de hipercalemia e mielossupressão.',
      conc: { qtd: 80, u: 'mg', vol: 5 } },

    { id: 'teicoplanina', nome: 'Teicoplanina', classe: 'Antibiótico (glicopeptídeo)',
      apresentacao: 'Frasco-ampola 200 mg e 400 mg (pó)',
      reconstituicao: '400 mg: adicionar lentamente 3 mL de AD e rolar o frasco entre as mãos SEM AGITAR (evitar espuma).',
      diluicao: 'EV direto ou diluir em 20–200 mL de SF 0,9%, SG 5% ou Ringer lactato.',
      administracao: 'EV direto em 3–5 min ou infusão em 30 min. Também IM (muito usada em atendimento domiciliar).',
      estabilidade: 'Preferir uso imediato (HSL: 24 h refrigerada).',
      obs: 'Ataque: 400 mg (≈ 6 mg/kg) a cada 12 h por 3 doses; manutenção 400 mg 1x/dia EV ou IM (> 85 kg: 6 mg/kg). Infecções graves: até 10–12 mg/kg conforme protocolo. A partir do 4º dia ajustar se ClCr < 60.',
      conc: { qtd: 400, u: 'mg', vol: 3 } },

    { id: 'tenoxicam', nome: 'Tenoxicam', classe: 'Anti-inflamatório (AINE)',
      apresentacao: 'Frasco-ampola 20 mg e 40 mg (pó) + diluente 2 mL',
      reconstituicao: 'Adicionar todo o diluente (2 mL de AD) e usar imediatamente.',
      diluicao: 'Não é recomendado para infusão.',
      administracao: 'EV direto lento ou IM.',
      estabilidade: 'Usar imediatamente após reconstituir.',
      obs: 'AINE: risco de sangramento gastrointestinal e lesão renal; evitar em úlcera, insuficiência renal e gestação. Não associar com outro AINE.',
      conc: { qtd: 20, u: 'mg', vol: 2 } },

    { id: 'tranexamico', nome: 'Ácido tranexâmico', classe: 'Antifibrinolítico',
      apresentacao: 'Ampola 250 mg/5 mL (50 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Pode ser diluído em SF 0,9%, SG 5% ou Ringer.',
      administracao: 'EV lenta: 1 mL/min (máx. 50 mg/min). SOMENTE EV — nunca intratecal/epidural.',
      estabilidade: 'Usar logo após o preparo.',
      obs: 'Ajustar dose na insuficiência renal. Contraindicado em trombose ativa.',
      conc: { qtd: 250, u: 'mg', vol: 5 } },

    { id: 'vasopressina', nome: 'Vasopressina', classe: 'Vasopressor — ALTA VIGILÂNCIA',
      apresentacao: 'Ampola 20 UI/mL (1 mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: '20 UI em 100 mL (0,2 UI/mL) ou em 200 mL de SF 0,9% (0,1 UI/mL — São Camilo).',
      administracao: 'Infusão contínua em bomba; choque: 0,01–0,04 UI/min (dose fixa, não titular como catecolamina).',
      estabilidade: 'Conforme fabricante (ampola sob refrigeração).',
      obs: 'Monitorar perfusão periférica, diurese e sódio.',
      conc: { qtd: 20, u: 'UI', vol: 1 }, infusao: 'vasopressina' }
,

    // ---------- Sequência rápida de intubação ----------
    { id: 'cetamina', nome: 'Cetamina (escetamina/cetamina)', classe: 'Anestésico dissociativo',
      apresentacao: 'Frasco 500 mg/10 mL (50 mg/mL); confira se é cetamina racêmica ou escetamina (doses diferentes)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Indução: sem diluir. Analgesia/sedação: diluir conforme protocolo (ex.: 10 mg/mL).',
      administracao: 'EV em cerca de 1 min (bolus muito rápido pode causar apneia). Também IM.',
      estabilidade: 'Usar logo após aspirar/diluir.',
      obs: 'Mantém drive respiratório e PA; broncodilatadora. Reação de emergência (alucinações), hipersalivação, aumento de PA e FC. Substância controlada.',
      conc: { qtd: 500, u: 'mg', vol: 10 } },

    { id: 'etomidato', nome: 'Etomidato', classe: 'Hipnótico (indutor anestésico)',
      apresentacao: 'Ampola 20 mg/10 mL (2 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Não diluir.',
      administracao: 'EV em 30–60 s, somente para indução (não usar em infusão contínua).',
      estabilidade: 'Usar logo após aspirar.',
      obs: 'Estabilidade hemodinâmica. Mioclonias, dor à injeção, náuseas; supressão adrenal transitória (cautela no choque séptico).',
      conc: { qtd: 20, u: 'mg', vol: 10 } },

    { id: 'rocuronio', nome: 'Rocurônio', classe: 'Bloqueador neuromuscular — ALTA VIGILÂNCIA',
      apresentacao: 'Ampola 50 mg/5 mL (10 mg/mL)',
      reconstituicao: 'Solução pronta.',
      diluicao: 'Não diluir no bolus.',
      administracao: 'EV em bolus, sempre após sedação adequada. Início em ~60 s; duração de 30–60 min.',
      estabilidade: 'Armazenar sob refrigeração (2–8 °C); fora da geladeira, validade reduzida conforme fabricante.',
      obs: 'Paralisa a respiração: usar só com equipe e material de via aérea prontos. Armazenamento segregado e identificado. Reversor: sugamadex.',
      conc: { qtd: 50, u: 'mg', vol: 5 } },

    { id: 'succinilcolina', nome: 'Succinilcolina (suxametônio)', classe: 'Bloqueador neuromuscular despolarizante — ALTA VIGILÂNCIA',
      apresentacao: 'Frasco-ampola 100 mg e 500 mg (pó)',
      reconstituicao: '100 mg em 5 mL de AD (20 mg/mL) ou 10 mL (10 mg/mL).',
      diluicao: 'Não diluir no bolus.',
      administracao: 'EV em bolus após o indutor. Início em 30–60 s (fasciculações); duração de 5–10 min.',
      estabilidade: 'Usar logo após reconstituir; frasco sob refrigeração conforme fabricante.',
      obs: 'CONTRAINDICADA: hipercalemia, queimadura ou trauma por esmagamento após 24–72 h, rabdomiólise, doença neuromuscular, imobilização prolongada, história pessoal/familiar de hipertermia maligna. Pode causar bradicardia (crianças, 2ª dose).',
      conc: { qtd: 100, u: 'mg', vol: 5 } }
  ];

  // Presets para infusão contínua (bomba)
  var INFUSIONS = [
    { id: 'noradrenalina', nome: 'Noradrenalina', qtd: 16, u: 'mg', vol: 250,
      solucao: '4 amp (4 mg/4 mL) + 234 mL SG 5%', doseUnit: 'mcg/kg/min', faixa: [0.01, 2], dose: 0.1 },
    { id: 'adrenalina', nome: 'Adrenalina', qtd: 4, u: 'mg', vol: 250,
      solucao: '4 amp (1 mg/mL) + 246 mL SG 5%', doseUnit: 'mcg/kg/min', faixa: [0.01, 0.5], dose: 0.05 },
    { id: 'dobutamina', nome: 'Dobutamina', qtd: 250, u: 'mg', vol: 250,
      solucao: '1 amp (250 mg/20 mL) + 230 mL SF 0,9% ou SG 5%', doseUnit: 'mcg/kg/min', faixa: [2, 20], dose: 5 },
    { id: 'dopamina', nome: 'Dopamina', qtd: 250, u: 'mg', vol: 250,
      solucao: '5 amp (50 mg/10 mL) + 200 mL SF 0,9% ou SG 5%', doseUnit: 'mcg/kg/min', faixa: [1, 20], dose: 5 },
    { id: 'nitroprussiato', nome: 'Nitroprussiato', qtd: 50, u: 'mg', vol: 250,
      solucao: '1 amp (50 mg/2 mL) + 248 mL SG 5% — proteger da luz', doseUnit: 'mcg/kg/min', faixa: [0.3, 10], dose: 0.5 },
    { id: 'nitroglicerina', nome: 'Nitroglicerina', qtd: 50, u: 'mg', vol: 250,
      solucao: '1 amp (50 mg/10 mL) + 240 mL SG 5%', doseUnit: 'mcg/min', faixa: [5, 200], dose: 10 },
    { id: 'vasopressina', nome: 'Vasopressina', qtd: 20, u: 'UI', vol: 100,
      solucao: '1 amp (20 UI/mL) + 99 mL SF 0,9%', doseUnit: 'UI/min', faixa: [0.01, 0.04], dose: 0.03 },
    { id: 'amiodarona', nome: 'Amiodarona (manutenção)', qtd: 900, u: 'mg', vol: 500,
      solucao: '6 amp (150 mg/3 mL) + 482 mL SG 5%', doseUnit: 'mg/min', faixa: [0.5, 1], dose: 1 },
    { id: 'midazolam', nome: 'Midazolam', qtd: 150, u: 'mg', vol: 150,
      solucao: '30 mL (5 mg/mL) + 120 mL SF 0,9%', doseUnit: 'mg/kg/h', faixa: [0.02, 0.2], dose: 0.05 },
    { id: 'fentanil', nome: 'Fentanil', qtd: 1000, u: 'mcg', vol: 100,
      solucao: '20 mL (50 mcg/mL) + 80 mL SF 0,9%', doseUnit: 'mcg/kg/h', faixa: [0.7, 10], dose: 1 },
    { id: 'propofol', nome: 'Propofol 1%', qtd: 1000, u: 'mg', vol: 100,
      solucao: 'Puro (10 mg/mL) — trocar frasco/equipo a cada 12 h', doseUnit: 'mg/kg/h', faixa: [0.3, 3], dose: 1 },
    { id: 'dexmedetomidina', nome: 'Dexmedetomidina', qtd: 200, u: 'mcg', vol: 50,
      solucao: '2 mL (100 mcg/mL) + 48 mL SF 0,9%', doseUnit: 'mcg/kg/h', faixa: [0.2, 1.4], dose: 0.4 },
    { id: 'insulina', nome: 'Insulina regular', qtd: 100, u: 'UI', vol: 100,
      solucao: '1 mL (100 UI) + 99 mL SF 0,9%', doseUnit: 'UI/h', faixa: [0.5, 15], dose: 2 },
    { id: 'heparina', nome: 'Heparina', qtd: 25000, u: 'UI', vol: 250,
      solucao: '5 mL (25.000 UI) + 245 mL SF 0,9%', doseUnit: 'UI/kg/h', faixa: [12, 18], dose: 18 },
    { id: 'ocitocina', nome: 'Ocitocina', qtd: 5, u: 'UI', vol: 500,
      solucao: '1 amp (5 UI) em 500 mL de SG 5% (10 mUI/mL)', doseUnit: 'mUI/min', faixa: [1, 32], dose: 2 }
  ];

  // Eletrólitos: mEq por mL e mg por mL
  var ELECTROLYTES = [
    { id: 'kcl191', nome: 'KCl 19,1%', meqMl: 2.56, mgMl: 191, alerta: 'Nunca EV direto. Diluir e infundir em bomba.' },
    { id: 'kcl10', nome: 'KCl 10%', meqMl: 1.34, mgMl: 100, alerta: 'Nunca EV direto. Diluir e infundir em bomba.' },
    { id: 'nacl20', nome: 'NaCl 20%', meqMl: 3.42, mgMl: 200, alerta: 'Solução hipertônica: sempre diluir.' },
    { id: 'nacl10', nome: 'NaCl 10%', meqMl: 1.71, mgMl: 100, alerta: 'Solução hipertônica: sempre diluir.' },
    { id: 'nacl3', nome: 'NaCl 3%', meqMl: 0.513, mgMl: 30, alerta: 'Hipertônico: monitorar sódio sérico.' },
    { id: 'nacl09', nome: 'NaCl 0,9% (SF)', meqMl: 0.154, mgMl: 9, alerta: '' },
    { id: 'bic84', nome: 'Bicarbonato de sódio 8,4%', meqMl: 1, mgMl: 84, alerta: 'Incompatível com cálcio.' },
    { id: 'bic10', nome: 'Bicarbonato de sódio 10%', meqMl: 1.19, mgMl: 100, alerta: 'Incompatível com cálcio.' },
    { id: 'gluca10', nome: 'Gluconato de cálcio 10%', meqMl: 0.465, mgMl: 100, alerta: 'Infundir lentamente com monitorização.' },
    { id: 'mg10', nome: 'Sulfato de magnésio 10%', meqMl: 0.81, mgMl: 100, alerta: '' },
    { id: 'mg50', nome: 'Sulfato de magnésio 50%', meqMl: 4.06, mgMl: 500, alerta: 'Sempre diluir.' }
  ];

  // Escalas — cada item: { label, opts: [[pontos, texto], ...] }
  var MRC_OPTS = [[0, '0 — sem contração visível'], [1, '1 — contração visível, sem movimento'], [2, '2 — movimento sem vencer a gravidade'], [3, '3 — vence a gravidade, sem resistência'], [4, '4 — vence alguma resistência'], [5, '5 — força normal']];
  var SCALES = [
    { id: 'glasgow', nome: 'Escala de Coma de Glasgow', desc: 'Nível de consciência (com reatividade pupilar — GCS-P)',
      items: [
        { label: 'Abertura ocular', opts: [[4, 'Espontânea'], [3, 'Ao som'], [2, 'À pressão'], [1, 'Ausente']] },
        { label: 'Resposta verbal', opts: [[5, 'Orientada'], [4, 'Confusa'], [3, 'Palavras'], [2, 'Sons'], [1, 'Ausente']] },
        { label: 'Resposta motora', opts: [[6, 'Obedece comandos'], [5, 'Localiza estímulo'], [4, 'Flexão normal'], [3, 'Flexão anormal'], [2, 'Extensão'], [1, 'Ausente']] },
        { label: 'Reatividade pupilar (subtrai)', opts: [[0, 'Ambas reagem à luz'], [-1, 'Uma pupila não reage'], [-2, 'Nenhuma reage']], optional: true }
      ],
      interp: function (s, v) {
        var gcs = v[0] + v[1] + v[2];
        var txt = gcs >= 13 ? 'TCE leve' : gcs >= 9 ? 'TCE moderado' : 'TCE grave — considerar via aérea definitiva (≤ 8)';
        return { score: s, label: 'GCS ' + gcs + (v[3] !== undefined ? ' · GCS-P ' + s : ''), txt: txt, level: gcs >= 13 ? 'ok' : gcs >= 9 ? 'warn' : 'bad' };
      } },

    { id: 'braden', nome: 'Escala de Braden', desc: 'Risco de lesão por pressão',
      items: [
        { label: 'Percepção sensorial', opts: [[1, 'Totalmente limitado'], [2, 'Muito limitado'], [3, 'Levemente limitado'], [4, 'Nenhuma limitação']] },
        { label: 'Umidade', opts: [[1, 'Completamente molhada'], [2, 'Muito molhada'], [3, 'Ocasionalmente molhada'], [4, 'Raramente molhada']] },
        { label: 'Atividade', opts: [[1, 'Acamado'], [2, 'Confinado à cadeira'], [3, 'Anda ocasionalmente'], [4, 'Anda frequentemente']] },
        { label: 'Mobilidade', opts: [[1, 'Totalmente imóvel'], [2, 'Bastante limitado'], [3, 'Levemente limitado'], [4, 'Não apresenta limitações']] },
        { label: 'Nutrição', opts: [[1, 'Muito pobre'], [2, 'Provavelmente inadequada'], [3, 'Adequada'], [4, 'Excelente']] },
        { label: 'Fricção e cisalhamento', opts: [[1, 'Problema'], [2, 'Problema em potencial'], [3, 'Nenhum problema aparente']] }
      ],
      interp: function (s) {
        if (s <= 9) return { score: s, txt: 'Risco muito alto', level: 'bad' };
        if (s <= 12) return { score: s, txt: 'Risco alto', level: 'bad' };
        if (s <= 14) return { score: s, txt: 'Risco moderado', level: 'warn' };
        if (s <= 18) return { score: s, txt: 'Risco baixo', level: 'warn' };
        return { score: s, txt: 'Sem risco', level: 'ok' };
      } },

    { id: 'morse', nome: 'Escala de Morse', desc: 'Risco de queda',
      items: [
        { label: 'Histórico de quedas', opts: [[0, 'Não'], [25, 'Sim']] },
        { label: 'Diagnóstico secundário', opts: [[0, 'Não'], [15, 'Sim']] },
        { label: 'Auxílio na deambulação', opts: [[0, 'Nenhum / acamado / auxiliado por profissional'], [15, 'Muletas / bengala / andador'], [30, 'Apoia-se no mobiliário']] },
        { label: 'Terapia endovenosa / dispositivo salinizado', opts: [[0, 'Não'], [20, 'Sim']] },
        { label: 'Marcha', opts: [[0, 'Normal / sem deambulação / acamado / cadeira de rodas'], [10, 'Fraca'], [20, 'Comprometida / cambaleante']] },
        { label: 'Estado mental', opts: [[0, 'Orientado / capaz quanto à própria capacidade'], [15, 'Superestima capacidade / esquece limitações']] }
      ],
      interp: function (s) {
        if (s >= 45) return { score: s, txt: 'Risco alto', level: 'bad' };
        if (s >= 25) return { score: s, txt: 'Risco moderado', level: 'warn' };
        return { score: s, txt: 'Risco baixo', level: 'ok' };
      } },

    { id: 'rass', nome: 'RASS', desc: 'Richmond Agitation-Sedation Scale',
      items: [
        { label: 'Nível', opts: [[4, '+4 Combativo'], [3, '+3 Muito agitado'], [2, '+2 Agitado'], [1, '+1 Inquieto'], [0, '0 Alerta e calmo'],
          [-1, '−1 Sonolento (desperta à voz > 10 s)'], [-2, '−2 Sedação leve (desperta à voz < 10 s)'], [-3, '−3 Sedação moderada (movimento à voz, sem contato visual)'],
          [-4, '−4 Sedação profunda (movimento ao estímulo físico)'], [-5, '−5 Não desperta']] }
      ],
      interp: function (s) {
        if (s > 0) return { score: s, txt: 'Agitação', level: s >= 3 ? 'bad' : 'warn' };
        if (s === 0) return { score: s, txt: 'Alerta e calmo', level: 'ok' };
        if (s >= -2) return { score: s, txt: 'Sedação leve (alvo usual: 0 a −2)', level: 'ok' };
        return { score: s, txt: 'Sedação moderada a profunda', level: 'warn' };
      } },

    { id: 'ramsay', nome: 'Escala de Ramsay', desc: 'Nível de sedação',
      items: [
        { label: 'Nível', opts: [[1, '1 — Ansioso, agitado ou inquieto'], [2, '2 — Cooperativo, orientado e tranquilo'], [3, '3 — Responde apenas a comandos'],
          [4, '4 — Resposta rápida a estímulo glabelar ou sonoro alto'], [5, '5 — Resposta lenta a estímulo glabelar ou sonoro alto'], [6, '6 — Sem resposta']] }
      ],
      interp: function (s) {
        if (s === 1) return { score: s, txt: 'Sedação insuficiente', level: 'warn' };
        if (s <= 4) return { score: s, txt: 'Sedação adequada (2–4)', level: 'ok' };
        return { score: s, txt: 'Sedação profunda', level: 'warn' };
      } },

    { id: 'apgar', nome: 'Índice de Apgar', desc: 'Vitalidade do recém-nascido (1º e 5º minuto)',
      items: [
        { label: 'Frequência cardíaca', opts: [[0, 'Ausente'], [1, '< 100 bpm'], [2, '≥ 100 bpm']] },
        { label: 'Esforço respiratório', opts: [[0, 'Ausente'], [1, 'Lento, irregular'], [2, 'Choro forte']] },
        { label: 'Tônus muscular', opts: [[0, 'Flácido'], [1, 'Alguma flexão'], [2, 'Movimentos ativos']] },
        { label: 'Irritabilidade reflexa', opts: [[0, 'Sem resposta'], [1, 'Careta'], [2, 'Choro / espirro / tosse']] },
        { label: 'Cor', opts: [[0, 'Cianose / palidez'], [1, 'Corpo róseo, extremidades cianóticas'], [2, 'Completamente róseo']] }
      ],
      interp: function (s) {
        if (s >= 7) return { score: s, txt: 'Boa vitalidade', level: 'ok' };
        if (s >= 4) return { score: s, txt: 'Asfixia moderada', level: 'warn' };
        return { score: s, txt: 'Asfixia grave', level: 'bad' };
      } },

    { id: 'qsofa', nome: 'qSOFA', desc: 'Triagem de risco em suspeita de sepse',
      items: [
        { label: 'Frequência respiratória ≥ 22 irpm', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Alteração do nível de consciência (Glasgow < 15)', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'PA sistólica ≤ 100 mmHg', opts: [[0, 'Não'], [1, 'Sim']] }
      ],
      interp: function (s) {
        return s >= 2 ? { score: s, txt: 'Alto risco de desfecho desfavorável — acionar protocolo de sepse', level: 'bad' }
                      : { score: s, txt: 'Baixo risco pelo qSOFA (não exclui sepse)', level: 'ok' };
      } },

    { id: 'news2', nome: 'NEWS2', desc: 'Escore de alerta precoce de deterioração clínica (adultos)',
      fonte: 'Royal College of Physicians (2017); adaptação brasileira: Rev Gaúcha Enferm 2020',
      items: [
        { label: 'Frequência respiratória (irpm)', opts: [[3, '≤ 8'], [1, '9–11'], [0, '12–20'], [2, '21–24'], [3, '≥ 25']] },
        { label: 'SpO₂ — escala 1 (%)', opts: [[3, '≤ 91'], [2, '92–93'], [1, '94–95'], [0, '≥ 96']] },
        { label: 'Oxigênio suplementar', opts: [[0, 'Ar ambiente'], [2, 'Em uso de O₂']] },
        { label: 'PA sistólica (mmHg)', opts: [[3, '≤ 90'], [2, '91–100'], [1, '101–110'], [0, '111–219'], [3, '≥ 220']] },
        { label: 'Frequência cardíaca (bpm)', opts: [[3, '≤ 40'], [1, '41–50'], [0, '51–90'], [1, '91–110'], [2, '111–130'], [3, '≥ 131']] },
        { label: 'Nível de consciência', opts: [[0, 'Alerta'], [3, 'Confusão nova, responde à voz, à dor ou não responde (CVPU)']] },
        { label: 'Temperatura (°C)', opts: [[3, '≤ 35,0'], [1, '35,1–36,0'], [0, '36,1–38,0'], [1, '38,1–39,0'], [2, '≥ 39,1']] }
      ],
      interp: function (s, v) {
        var tres = v.some(function (x) { return x === 3; });
        if (s >= 7) return { score: s, txt: 'Risco ALTO — resposta de emergência (equipe de resposta rápida/médico imediatamente); monitorização contínua', level: 'bad' };
        if (s >= 5) return { score: s, txt: 'Risco MÉDIO — resposta urgente: avaliação médica imediata; sinais vitais no mínimo de 1/1 h', level: 'bad' };
        if (tres) return { score: s, txt: 'Risco baixo-médio (3 pontos em um parâmetro) — avaliação médica urgente; sinais vitais no mínimo de 1/1 h', level: 'warn' };
        if (s >= 1) return { score: s, txt: 'Risco baixo — avaliação pelo enfermeiro; sinais vitais no mínimo de 4/4 h', level: 'ok' };
        return { score: s, txt: 'Escore 0 — monitorização no mínimo de 12/12 h', level: 'ok' };
      } },

    { id: 'flacc', nome: 'Escala FLACC', desc: 'Dor em crianças (2 meses a 7 anos) ou pacientes que não verbalizam',
      fonte: 'Merkel et al. (1997); versões brasileiras validadas',
      items: [
        { label: 'Face', opts: [[0, 'Nenhuma expressão particular ou sorriso'], [1, 'Careta ou testa franzida ocasional; retraído, desinteressado'], [2, 'Queixo trêmulo frequente/constante; mandíbula cerrada']] },
        { label: 'Pernas', opts: [[0, 'Posição normal ou relaxadas'], [1, 'Inquietas, agitadas, tensas'], [2, 'Chutando ou encolhidas']] },
        { label: 'Atividade', opts: [[0, 'Deitado quieto, posição normal, move-se facilmente'], [1, 'Contorcendo-se, mudando de posição, tenso'], [2, 'Arqueado, rígido ou com movimentos bruscos']] },
        { label: 'Choro', opts: [[0, 'Sem choro'], [1, 'Gemidos ou choramingos; queixa ocasional'], [2, 'Choro contínuo, grito ou soluço; queixas frequentes']] },
        { label: 'Consolabilidade', opts: [[0, 'Contente, relaxado'], [1, 'Tranquilizado por toque, abraço ou conversa; distraível'], [2, 'Difícil de consolar ou confortar']] }
      ],
      interp: function (s) {
        if (s === 0) return { score: s, txt: 'Relaxado e confortável', level: 'ok' };
        if (s <= 3) return { score: s, txt: 'Desconforto leve', level: 'ok' };
        if (s <= 6) return { score: s, txt: 'Dor moderada', level: 'warn' };
        return { score: s, txt: 'Dor intensa', level: 'bad' };
      } },

    { id: 'cpot', nome: 'CPOT', desc: 'Dor em paciente crítico que não verbaliza (intubado ou não)',
      fonte: 'Gélinas et al. (2006); versão brasileira validada (Rev Bras Ter Intensiva)',
      items: [
        { label: 'Expressão facial', opts: [[0, 'Relaxada, neutra'], [1, 'Tensa (testa franzida, sobrancelhas abaixadas)'], [2, 'Careta (todos os anteriores + pálpebras fortemente fechadas)']] },
        { label: 'Movimentos corporais', opts: [[0, 'Ausência de movimentos ou posição normal'], [1, 'Proteção (movimentos lentos e cautelosos, toca o local da dor)'], [2, 'Inquietação/agitação (puxa o tubo, tenta sentar, debate-se)']] },
        { label: 'Ventilador (intubado) OU vocalização (extubado)', opts: [[0, 'Tolera o ventilador / fala em tom normal ou não emite sons'], [1, 'Tosse mas tolera / suspira, geme'], [2, 'Briga com o ventilador / grita, soluça']] },
        { label: 'Tensão muscular (flexão/extensão passiva dos membros superiores)', opts: [[0, 'Relaxado, sem resistência'], [1, 'Tenso, rígido (resistência)'], [2, 'Muito tenso ou rígido (forte resistência)']] }
      ],
      interp: function (s) {
        return s > 2 ? { score: s, txt: 'Dor provável (> 2) — tratar e reavaliar', level: s >= 5 ? 'bad' : 'warn' }
                     : { score: s, txt: 'Dor improvável (≤ 2)', level: 'ok' };
      } },

    { id: 'aldrete', nome: 'Aldrete e Kroulik', desc: 'Recuperação pós-anestésica (alta da SRPA)',
      fonte: 'Aldrete & Kroulik (1970), versão modificada com SpO₂ (1995)',
      items: [
        { label: 'Atividade motora', opts: [[2, 'Move os 4 membros (voluntariamente ou sob comando)'], [1, 'Move 2 membros'], [0, 'Não move os membros']] },
        { label: 'Respiração', opts: [[2, 'Respira profundamente e tosse livremente'], [1, 'Dispneia ou respiração limitada'], [0, 'Apneia']] },
        { label: 'Circulação (PA em relação ao pré-anestésico)', opts: [[2, 'Variação até 20%'], [1, 'Variação de 20–49%'], [0, 'Variação ≥ 50%']] },
        { label: 'Consciência', opts: [[2, 'Completamente acordado'], [1, 'Desperta ao ser chamado'], [0, 'Não responde']] },
        { label: 'Saturação de O₂', opts: [[2, '> 92% em ar ambiente'], [1, 'Necessita de O₂ para manter > 90%'], [0, '< 90% mesmo com O₂']] }
      ],
      interp: function (s) {
        return s >= 8 ? { score: s, txt: 'Critério de alta da SRPA atingido (8–10) — avaliar também dor, náuseas, temperatura e sangramento', level: 'ok' }
                      : { score: s, txt: 'Manter na SRPA e reavaliar', level: s >= 5 ? 'warn' : 'bad' };
      } },

    { id: 'dor', nome: 'Escala Numérica de Dor', desc: 'Intensidade da dor (0–10)',
      items: [
        { label: 'Intensidade referida', opts: [[0, '0 — Sem dor'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [7, '7'], [8, '8'], [9, '9'], [10, '10 — Pior dor imaginável']] }
      ],
      interp: function (s) {
        if (s === 0) return { score: s, txt: 'Sem dor', level: 'ok' };
        if (s <= 3) return { score: s, txt: 'Dor leve', level: 'ok' };
        if (s <= 6) return { score: s, txt: 'Dor moderada', level: 'warn' };
        return { score: s, txt: 'Dor intensa', level: 'bad' };
      } },

    { id: 'cincinnati', nome: 'Escala de Cincinnati (AVC)', desc: 'Triagem pré-hospitalar de AVC — qualquer item alterado sugere AVC',
      fonte: 'Kothari et al., Ann Emerg Med 1999; Protocolos SAMU 192 (Ministério da Saúde)',
      items: [
        { label: 'Assimetria facial (pedir para sorrir/mostrar os dentes)', opts: [[0, 'Normal — os dois lados movem igualmente'], [1, 'Alterado — um lado não se move como o outro']] },
        { label: 'Queda do braço (braços estendidos, olhos fechados, 10 s)', opts: [[0, 'Normal — os dois braços se mantêm'], [1, 'Alterado — um braço cai ou não se move']] },
        { label: 'Fala (repetir uma frase simples)', opts: [[0, 'Normal — palavras corretas e sem arrastar'], [1, 'Alterada — arrastada, palavras erradas ou não consegue falar']] }
      ],
      interp: function (s) {
        return s >= 1 ? { score: s, txt: 'Suspeita de AVC: anotar o horário do início dos sintomas (último momento visto bem), glicemia capilar e acionar o protocolo de AVC', level: 'bad' }
                      : { score: s, txt: 'Sem alterações na triagem (não exclui AVC se houver outros sinais)', level: 'ok' };
      } },

    { id: 'curb65', nome: 'CURB-65', desc: 'Gravidade da pneumonia adquirida na comunidade',
      fonte: 'Lim et al., Thorax 2003; Diretrizes brasileiras para pneumonia adquirida na comunidade (SBPT)',
      items: [
        { label: 'Confusão mental (nova)', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Ureia > 7 mmol/L (≈ 42 mg/dL; a diretriz da SBPT usa > 50 mg/dL)', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Frequência respiratória ≥ 30 irpm', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'PAS < 90 ou PAD ≤ 60 mmHg', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Idade ≥ 65 anos', opts: [[0, 'Não'], [1, 'Sim']] }
      ],
      interp: function (s) {
        return s >= 3 ? { score: s, txt: 'Pneumonia grave — internação, considerar UTI (especialmente 4–5)', level: 'bad' }
             : s === 2 ? { score: s, txt: 'Risco intermediário — considerar internação ou observação', level: 'warn' }
             : { score: s, txt: 'Baixo risco — candidato a tratamento ambulatorial (avaliação clínica)', level: 'ok' };
      } },

    { id: 'wells-tep', nome: 'Escore de Wells (TEP)', desc: 'Probabilidade clínica de tromboembolia pulmonar',
      fonte: 'Wells et al., Thromb Haemost 2000; ESC 2019',
      items: [
        { label: 'Sinais clínicos de TVP (edema, dor à palpação da veia)', opts: [[0, 'Não'], [3, 'Sim']] },
        { label: 'TEP é o diagnóstico mais provável', opts: [[0, 'Não'], [3, 'Sim']] },
        { label: 'Frequência cardíaca > 100 bpm', opts: [[0, 'Não'], [1.5, 'Sim']] },
        { label: 'Imobilização ≥ 3 dias ou cirurgia nas últimas 4 semanas', opts: [[0, 'Não'], [1.5, 'Sim']] },
        { label: 'TVP ou TEP prévios', opts: [[0, 'Não'], [1.5, 'Sim']] },
        { label: 'Hemoptise', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Câncer ativo (tratamento nos últimos 6 meses ou paliativo)', opts: [[0, 'Não'], [1, 'Sim']] }
      ],
      interp: function (s) {
        return s > 6 ? { score: s, txt: 'Probabilidade alta (> 6) — TEP provável', level: 'bad' }
             : s >= 2 ? { score: s, txt: 'Probabilidade intermediária (2–6)' + (s > 4 ? ' — TEP provável pelo critério de 2 níveis (> 4)' : ' — TEP improvável pelo critério de 2 níveis (≤ 4)'), level: 'warn' }
             : { score: s, txt: 'Probabilidade baixa (< 2)', level: 'ok' };
      } },

    { id: 'push', nome: 'Escala PUSH (cicatrização)', desc: 'Acompanhamento da evolução de lesões por pressão e feridas crônicas',
      fonte: 'NPUAP — Pressure Ulcer Scale for Healing (PUSH 3.0); adaptação brasileira: Santos et al., Rev Latino-Am Enfermagem 2005',
      items: [
        { label: 'Área: comprimento × largura (cm²)', opts: [[0, '0'], [1, '< 0,3'], [2, '0,3–0,6'], [3, '0,7–1,0'], [4, '1,1–2,0'], [5, '2,1–3,0'], [6, '3,1–4,0'], [7, '4,1–8,0'], [8, '8,1–12,0'], [9, '12,1–24,0'], [10, '> 24,0']] },
        { label: 'Quantidade de exsudato', opts: [[0, 'Ausente'], [1, 'Pequena'], [2, 'Moderada'], [3, 'Grande']] },
        { label: 'Tipo de tecido (o pior presente)', opts: [[0, 'Ferida fechada'], [1, 'Tecido epitelial'], [2, 'Tecido de granulação'], [3, 'Esfacelo'], [4, 'Tecido necrótico']] }
      ],
      interp: function (s) {
        return s === 0 ? { score: s, txt: 'Lesão cicatrizada', level: 'ok' }
                       : { score: s, txt: 'Pontuação de 0 a 17: compare a cada avaliação (geralmente semanal) — a queda indica melhora; o aumento, piora', level: s >= 12 ? 'bad' : s >= 7 ? 'warn' : 'ok' };
      } },

    { id: 'bishop', nome: 'Índice de Bishop', desc: 'Avaliação do colo uterino para indução do parto',
      fonte: 'Bishop, Obstet Gynecol 1964; Febrasgo',
      items: [
        { label: 'Dilatação (cm)', opts: [[0, 'Fechado'], [1, '1–2'], [2, '3–4'], [3, '≥ 5']] },
        { label: 'Esvaecimento (apagamento)', opts: [[0, '0–30%'], [1, '40–50%'], [2, '60–70%'], [3, '≥ 80%']] },
        { label: 'Altura da apresentação (plano de De Lee)', opts: [[0, '−3'], [1, '−2'], [2, '−1 / 0'], [3, '+1 / +2']] },
        { label: 'Consistência do colo', opts: [[0, 'Firme'], [1, 'Média'], [2, 'Amolecida']] },
        { label: 'Posição do colo', opts: [[0, 'Posterior'], [1, 'Central'], [2, 'Anterior']] }
      ],
      interp: function (s) {
        return s >= 8 ? { score: s, txt: 'Colo favorável (≥ 8) — boa chance de sucesso da indução', level: 'ok' }
             : s >= 6 ? { score: s, txt: 'Colo intermediário (6–7)', level: 'warn' }
             : { score: s, txt: 'Colo desfavorável (≤ 5) — preparo cervical conforme protocolo', level: 'bad' };
      } },

    { id: 'katz', nome: 'Índice de Katz (AVD)', desc: 'Independência nas atividades básicas de vida diária',
      fonte: 'Katz et al., JAMA 1963; adaptação brasileira: Lino et al., Cad Saúde Pública 2008',
      items: [
        { label: 'Banho', opts: [[1, 'Independente (ou ajuda só para uma parte do corpo)'], [0, 'Dependente']] },
        { label: 'Vestir-se', opts: [[1, 'Independente (exceto amarrar sapatos)'], [0, 'Dependente']] },
        { label: 'Uso do banheiro', opts: [[1, 'Independente'], [0, 'Dependente']] },
        { label: 'Transferência (cama/cadeira)', opts: [[1, 'Independente'], [0, 'Dependente']] },
        { label: 'Continência', opts: [[1, 'Controle total de urina e fezes'], [0, 'Incontinência parcial ou total']] },
        { label: 'Alimentação', opts: [[1, 'Independente'], [0, 'Dependente (ajuda, sonda ou via parenteral)']] }
      ],
      interp: function (s) {
        return s === 6 ? { score: s, txt: 'Independente para todas as atividades básicas', level: 'ok' }
             : s >= 3 ? { score: s, txt: 'Dependência parcial (' + (6 - s) + ' atividade' + (6 - s > 1 ? 's' : '') + ')', level: 'warn' }
             : { score: s, txt: 'Dependência importante — planejar cuidados e apoio ao cuidador', level: 'bad' };
      } },

    { id: 'ecog', nome: 'Escala de desempenho ECOG', desc: 'Capacidade funcional (oncologia e cuidados paliativos)',
      fonte: 'Oken et al., Am J Clin Oncol 1982 (Eastern Cooperative Oncology Group)',
      items: [
        { label: 'Situação atual', opts: [[0, '0 — Totalmente ativo, sem restrições'], [1, '1 — Restrito em atividade física intensa; deambula e faz trabalho leve'],
          [2, '2 — Deambula e cuida de si, mas não trabalha; fora do leito > 50% do dia'], [3, '3 — Autocuidado limitado; leito ou cadeira > 50% do dia'], [4, '4 — Totalmente dependente; restrito ao leito ou cadeira']] }
      ],
      interp: function (s) {
        return { score: s, txt: s <= 1 ? 'Bom desempenho funcional' : s === 2 ? 'Desempenho intermediário' : 'Desempenho baixo — priorizar conforto, prevenção de lesões e apoio ao cuidador', level: s <= 1 ? 'ok' : s === 2 ? 'warn' : 'bad' };
      } },

    { id: 'bristol', nome: 'Escala de Bristol (fezes)', desc: 'Forma das fezes — constipação e diarreia',
      fonte: 'Lewis & Heaton, Scand J Gastroenterol 1997',
      items: [
        { label: 'Tipo de fezes', opts: [[1, 'Tipo 1 — caroços duros separados'], [2, 'Tipo 2 — formato de salsicha, encaroçada'], [3, 'Tipo 3 — salsicha com rachaduras na superfície'],
          [4, 'Tipo 4 — salsicha lisa e macia'], [5, 'Tipo 5 — pedaços macios com bordas definidas'], [6, 'Tipo 6 — pedaços moles, bordas irregulares, pastosa'], [7, 'Tipo 7 — líquida, sem pedaços sólidos']] }
      ],
      interp: function (s) {
        return s <= 2 ? { score: s, txt: 'Sugere constipação (trânsito lento)', level: 'warn' }
             : s <= 5 ? { score: s, txt: 'Fezes dentro do esperado', level: 'ok' }
             : { score: s, txt: 'Sugere diarreia — avaliar hidratação', level: 'warn' };
      } },

    // ---------- Escalas ampliadas ----------
    { id: 'nihss', cat: 'neuro', nome: 'NIHSS', desc: 'Gravidade do AVC (National Institutes of Health Stroke Scale)',
      fonte: 'NINDS/NIH — domínio público; AHA/ASA (2019)',
      items: [
        { label: '1a. Nível de consciência', opts: [[0, 'Alerta'], [1, 'Sonolento, desperta com estímulo leve'], [2, 'Obnubilado, só responde a estímulo repetido/doloroso'], [3, 'Coma / só respostas reflexas']] },
        { label: '1b. Perguntas (mês e idade)', opts: [[0, 'Ambas corretas'], [1, 'Uma correta'], [2, 'Nenhuma correta']] },
        { label: '1c. Comandos (abrir/fechar olhos, apertar a mão)', opts: [[0, 'Realiza ambos'], [1, 'Realiza um'], [2, 'Nenhum']] },
        { label: '2. Melhor olhar conjugado', opts: [[0, 'Normal'], [1, 'Paralisia parcial do olhar'], [2, 'Desvio forçado']] },
        { label: '3. Campos visuais', opts: [[0, 'Sem perda'], [1, 'Hemianopsia parcial'], [2, 'Hemianopsia completa'], [3, 'Hemianopsia bilateral / cegueira']] },
        { label: '4. Paralisia facial', opts: [[0, 'Normal'], [1, 'Leve (apagamento do sulco, assimetria ao sorrir)'], [2, 'Parcial (face inferior)'], [3, 'Completa (superior e inferior)']] },
        { label: '5a. Motor — braço esquerdo', opts: [[0, 'Sem queda por 10 s'], [1, 'Queda antes de 10 s, sem tocar o leito'], [2, 'Algum esforço contra a gravidade'], [3, 'Sem esforço contra a gravidade'], [4, 'Nenhum movimento']] },
        { label: '5b. Motor — braço direito', opts: [[0, 'Sem queda por 10 s'], [1, 'Queda antes de 10 s, sem tocar o leito'], [2, 'Algum esforço contra a gravidade'], [3, 'Sem esforço contra a gravidade'], [4, 'Nenhum movimento']] },
        { label: '6a. Motor — perna esquerda', opts: [[0, 'Sem queda por 5 s'], [1, 'Queda antes de 5 s, sem tocar o leito'], [2, 'Algum esforço contra a gravidade'], [3, 'Sem esforço contra a gravidade'], [4, 'Nenhum movimento']] },
        { label: '6b. Motor — perna direita', opts: [[0, 'Sem queda por 5 s'], [1, 'Queda antes de 5 s, sem tocar o leito'], [2, 'Algum esforço contra a gravidade'], [3, 'Sem esforço contra a gravidade'], [4, 'Nenhum movimento']] },
        { label: '7. Ataxia de membros', opts: [[0, 'Ausente'], [1, 'Presente em um membro'], [2, 'Presente em dois membros']] },
        { label: '8. Sensibilidade', opts: [[0, 'Normal'], [1, 'Perda leve a moderada'], [2, 'Perda grave ou total']] },
        { label: '9. Linguagem', opts: [[0, 'Normal'], [1, 'Afasia leve a moderada'], [2, 'Afasia grave'], [3, 'Mutismo / afasia global']] },
        { label: '10. Disartria', opts: [[0, 'Normal'], [1, 'Leve a moderada'], [2, 'Grave / ininteligível']] },
        { label: '11. Extinção / desatenção (negligência)', opts: [[0, 'Ausente'], [1, 'Em uma modalidade'], [2, 'Profunda ou em mais de uma modalidade']] }
      ],
      interp: function (s) {
        return s === 0 ? { score: s, txt: 'Sem déficit mensurável', level: 'ok' }
          : s <= 4 ? { score: s, txt: 'AVC leve', level: 'warn' }
          : s <= 15 ? { score: s, txt: 'AVC moderado', level: 'warn' }
          : s <= 20 ? { score: s, txt: 'AVC moderado a grave', level: 'bad' }
          : { score: s, txt: 'AVC grave', level: 'bad' };
      } },

    { id: 'rankin', cat: 'neuro', nome: 'Escala de Rankin modificada', desc: 'Grau de incapacidade após AVC',
      fonte: 'van Swieten et al., Stroke 1988',
      items: [{ label: 'Situação funcional atual', opts: [[0, 'Sem sintomas'], [1, 'Sintomas sem incapacidade significativa; realiza as atividades habituais'], [2, 'Incapacidade leve; cuida de si sem ajuda, mas não faz todas as atividades prévias'], [3, 'Incapacidade moderada; precisa de alguma ajuda, mas anda sem auxílio'], [4, 'Incapacidade moderadamente grave; não anda nem cuida de si sem ajuda'], [5, 'Incapacidade grave; acamado, incontinente, cuidados constantes'], [6, 'Óbito']] }],
      interp: function (s) {
        return s <= 1 ? { score: s, txt: 'Sem incapacidade significativa', level: 'ok' } : s <= 3 ? { score: s, txt: 'Incapacidade leve a moderada', level: 'warn' } : { score: s, txt: s === 6 ? 'Óbito' : 'Incapacidade grave — alta dependência', level: 'bad' };
      } },

    { id: 'glasgow-ped', cat: 'neuro', nome: 'Glasgow pediátrica (lactentes)', desc: 'Nível de consciência em crianças pré-verbais',
      fonte: 'Adaptação pediátrica da Escala de Coma de Glasgow (ATLS/PALS)',
      items: [
        { label: 'Abertura ocular', opts: [[4, 'Espontânea'], [3, 'Ao som / à voz'], [2, 'À dor'], [1, 'Nenhuma']] },
        { label: 'Resposta verbal', opts: [[5, 'Balbucia, sorri, acompanha objetos'], [4, 'Choro irritado, consolável'], [3, 'Choro à dor'], [2, 'Gemido à dor'], [1, 'Nenhuma']] },
        { label: 'Resposta motora', opts: [[6, 'Movimentos espontâneos normais'], [5, 'Retira ao toque'], [4, 'Retira à dor'], [3, 'Flexão anormal (decorticação)'], [2, 'Extensão (descerebração)'], [1, 'Nenhuma']] }
      ],
      interp: function (s) {
        return s >= 13 ? { score: s, txt: 'Alteração leve ou ausente', level: 'ok' } : s >= 9 ? { score: s, txt: 'Alteração moderada', level: 'warn' } : { score: s, txt: 'Grave (≤ 8): proteger via aérea', level: 'bad' };
      } },

    { id: 'cam-icu', cat: 'neuro', nome: 'CAM-ICU', desc: 'Rastreio de delirium na UTI (inclusive em ventilação mecânica)',
      fonte: 'Ely et al., JAMA 2001; validação brasileira: Gusmao-Flores et al., 2011',
      items: [
        { label: '1. Alteração aguda ou flutuação do estado mental (nas últimas 24 h)', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: '2. Desatenção (teste das letras: ≥ 3 erros)', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: '3. Nível de consciência alterado (RASS diferente de zero)', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: '4. Pensamento desorganizado (≥ 2 erros nas perguntas/comandos)', opts: [[0, 'Não'], [1, 'Sim']] }
      ],
      interp: function (s, v) {
        var pos = v[0] === 1 && v[1] === 1 && (v[2] === 1 || v[3] === 1);
        return pos ? { score: s, txt: 'CAM-ICU POSITIVO — delirium presente: comunicar equipe, buscar causas', level: 'bad', label: 'Critério: 1 + 2 + (3 ou 4)' }
          : { score: s, txt: 'CAM-ICU negativo — sem delirium nesta avaliação', level: 'ok', label: 'Só aplicar com RASS ≥ −3; reavaliar a cada turno' };
      } },

    { id: 'bps', cat: 'dor', nome: 'BPS — Behavioral Pain Scale', desc: 'Dor em paciente sedado e em ventilação mecânica',
      fonte: 'Payen et al., Crit Care Med 2001',
      items: [
        { label: 'Expressão facial', opts: [[1, 'Relaxada'], [2, 'Parcialmente tensa (testa franzida)'], [3, 'Totalmente tensa (pálpebras fechadas)'], [4, 'Careta']] },
        { label: 'Membros superiores', opts: [[1, 'Sem movimento'], [2, 'Parcialmente fletidos'], [3, 'Totalmente fletidos, dedos fletidos'], [4, 'Permanentemente retraídos']] },
        { label: 'Adaptação ao ventilador', opts: [[1, 'Tolera a ventilação'], [2, 'Tosse, mas tolera a maior parte do tempo'], [3, 'Briga com o ventilador'], [4, 'Impossível ventilar']] }
      ],
      interp: function (s) {
        return s <= 5 ? { score: s, txt: 'Sem dor significativa', level: 'ok' } : { score: s, txt: 'Dor presente (> 5): tratar e reavaliar', level: s >= 8 ? 'bad' : 'warn' };
      } },

    { id: 'poss', cat: 'dor', nome: 'POSS — sedação por opioide (Pasero)', desc: 'Sedação induzida por opioide antes e após doses',
      fonte: 'Pasero C., J Perianesth Nurs 2009',
      items: [{ label: 'Nível de sedação', opts: [[0, 'S — dormindo, desperta facilmente'], [1, '1 — acordado e alerta'], [2, '2 — levemente sonolento, desperta facilmente'], [3, '3 — sonolento com frequência, adormece durante a conversa'], [4, '4 — sonolento, resposta mínima ou ausente ao estímulo']] }],
      interp: function (s) {
        return s <= 2 ? { score: s, txt: 'Aceitável — manter analgesia', level: 'ok' }
          : s === 3 ? { score: s, txt: 'Inaceitável — reduzir/adiar opioide, monitorar FR e SpO₂, comunicar', level: 'warn' }
          : { score: s, txt: 'Inaceitável — suspender opioide, estimular, considerar naloxona, chamar médico', level: 'bad' };
      } },

    { id: 'flebite', cat: 'pele', nome: 'Escala de flebite (INS)', desc: 'Graduação de flebite em acesso venoso periférico',
      fonte: 'Infusion Nurses Society — Infusion Therapy Standards of Practice',
      items: [{ label: 'Sinais no local da inserção', opts: [[0, 'Sem sinais'], [1, 'Eritema, com ou sem dor'], [2, 'Dor com eritema e/ou edema'], [3, 'Dor, eritema, estria e cordão venoso palpável'], [4, 'Dor, eritema, estria, cordão > 2,5 cm e drenagem purulenta']] }],
      interp: function (s) {
        return s === 0 ? { score: s, txt: 'Sem flebite — manter avaliação a cada turno', level: 'ok' } : s <= 2 ? { score: s, txt: 'Flebite: retirar o cateter, compressa e notificar', level: 'warn' } : { score: s, txt: 'Flebite grave: retirar o cateter, comunicar e notificar', level: 'bad' };
      } },

    { id: 'infiltracao', cat: 'pele', nome: 'Escala de infiltração (INS)', desc: 'Infiltração e extravasamento em acesso periférico',
      fonte: 'Infusion Nurses Society — Infusion Therapy Standards of Practice',
      items: [{ label: 'Achado no local', opts: [[0, 'Sem sinais'], [1, 'Pele fria e pálida, edema < 2,5 cm, com ou sem dor'], [2, 'Pele fria e pálida, edema de 2,5 a 15 cm, com ou sem dor'], [3, 'Pele translúcida, edema > 15 cm, dor leve a moderada, possível dormência'], [4, 'Pele tensa, descolorida, edema > 15 cm com cacifo, comprometimento circulatório, dor intensa, ou qualquer volume de vesicante/hemoderivado']] }],
      interp: function (s) {
        return s === 0 ? { score: s, txt: 'Sem infiltração', level: 'ok' } : s <= 2 ? { score: s, txt: 'Interromper a infusão, retirar o cateter, elevar o membro e notificar', level: 'warn' } : { score: s, txt: 'Grave: interromper, avaliar antídoto/protocolo de extravasamento, comunicar e notificar', level: 'bad' };
      } },

    { id: 'cha2ds2vasc', cat: 'cardio', nome: 'CHA₂DS₂-VASc', desc: 'Risco de AVC na fibrilação atrial',
      fonte: 'Lip et al., Chest 2010; diretrizes SBC/ESC',
      items: [
        { label: 'Insuficiência cardíaca / disfunção do VE', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Hipertensão arterial', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Idade', opts: [[0, '< 65 anos'], [1, '65 a 74 anos'], [2, '≥ 75 anos']] },
        { label: 'Diabetes', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'AVC, AIT ou tromboembolismo prévio', opts: [[0, 'Não'], [2, 'Sim']] },
        { label: 'Doença vascular (IAM prévio, doença arterial periférica, placa aórtica)', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Sexo', opts: [[0, 'Masculino'], [1, 'Feminino']] }
      ],
      interp: function (s, v) {
        var semSexo = s - (v[6] || 0);
        return semSexo === 0 ? { score: s, txt: 'Baixo risco: em geral sem anticoagulação', level: 'ok' } : semSexo === 1 ? { score: s, txt: 'Risco intermediário: considerar anticoagulação', level: 'warn' } : { score: s, txt: 'Alto risco: anticoagulação recomendada (avaliar sangramento)', level: 'bad' };
      } },

    { id: 'hasbled', cat: 'cardio', nome: 'HAS-BLED', desc: 'Risco de sangramento em anticoagulação',
      fonte: 'Pisters et al., Chest 2010',
      items: [
        { label: 'Hipertensão não controlada (PAS > 160 mmHg)', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Função renal alterada (diálise, transplante, creatinina ≥ 2,26 mg/dL)', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Função hepática alterada (cirrose ou bilirrubina > 2× e transaminases > 3×)', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'AVC prévio', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Sangramento prévio ou predisposição', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'INR lábil', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Idade > 65 anos', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Uso de antiagregante ou AINE', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Álcool (≥ 8 doses/semana)', opts: [[0, 'Não'], [1, 'Sim']] }
      ],
      interp: function (s) {
        return s >= 3 ? { score: s, txt: 'Alto risco de sangramento: corrigir fatores modificáveis e monitorar de perto', level: 'bad' } : { score: s, txt: 'Risco baixo a moderado', level: s === 2 ? 'warn' : 'ok' };
      } },

    { id: 'wells-tvp', cat: 'cardio', nome: 'Wells — TVP', desc: 'Probabilidade clínica de trombose venosa profunda',
      fonte: 'Wells et al., NEJM 2003',
      items: [
        { label: 'Câncer ativo', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Paralisia, paresia ou imobilização gessada recente de membro inferior', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Acamado > 3 dias ou cirurgia maior nas últimas 12 semanas', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Dor à palpação no trajeto venoso profundo', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Edema de todo o membro', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Panturrilha > 3 cm maior que a outra', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Edema com cacifo só na perna sintomática', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Veias superficiais colaterais (não varicosas)', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'TVP prévia documentada', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Diagnóstico alternativo tão ou mais provável', opts: [[0, 'Não'], [-2, 'Sim']] }
      ],
      interp: function (s) {
        return s >= 2 ? { score: s, txt: 'TVP provável: ultrassom Doppler', level: 'bad' } : { score: s, txt: 'TVP improvável: considerar D-dímero', level: 'ok' };
      } },

    { id: 'padua', cat: 'cardio', nome: 'Escore de Pádua', desc: 'Risco de TEV em paciente clínico internado',
      fonte: 'Barbar et al., J Thromb Haemost 2010',
      items: [
        { label: 'Câncer ativo', opts: [[0, 'Não'], [3, 'Sim']] },
        { label: 'TEV prévio (exceto trombose superficial)', opts: [[0, 'Não'], [3, 'Sim']] },
        { label: 'Mobilidade reduzida (≥ 3 dias)', opts: [[0, 'Não'], [3, 'Sim']] },
        { label: 'Trombofilia conhecida', opts: [[0, 'Não'], [3, 'Sim']] },
        { label: 'Trauma ou cirurgia recente (≤ 1 mês)', opts: [[0, 'Não'], [2, 'Sim']] },
        { label: 'Idade ≥ 70 anos', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Insuficiência cardíaca e/ou respiratória', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'IAM ou AVC isquêmico agudo', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Infecção aguda e/ou doença reumatológica', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Obesidade (IMC ≥ 30)', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Tratamento hormonal em curso', opts: [[0, 'Não'], [1, 'Sim']] }
      ],
      interp: function (s) {
        return s >= 4 ? { score: s, txt: 'Alto risco de TEV: profilaxia indicada se não houver contraindicação', level: 'bad' } : { score: s, txt: 'Baixo risco de TEV', level: 'ok' };
      } },

    { id: 'barthel', cat: 'funcional', nome: 'Índice de Barthel', desc: 'Independência nas atividades básicas de vida diária',
      fonte: 'Mahoney & Barthel, 1965; versão brasileira: Minosso et al., 2010',
      items: [
        { label: 'Alimentação', opts: [[0, 'Dependente'], [5, 'Precisa de ajuda (cortar, passar manteiga)'], [10, 'Independente']] },
        { label: 'Banho', opts: [[0, 'Dependente'], [5, 'Independente']] },
        { label: 'Higiene pessoal (rosto, cabelo, dentes, barba)', opts: [[0, 'Precisa de ajuda'], [5, 'Independente']] },
        { label: 'Vestir-se', opts: [[0, 'Dependente'], [5, 'Precisa de ajuda, faz metade sozinho'], [10, 'Independente']] },
        { label: 'Intestino', opts: [[0, 'Incontinente'], [5, 'Acidentes ocasionais'], [10, 'Continente']] },
        { label: 'Bexiga', opts: [[0, 'Incontinente ou sondado'], [5, 'Acidentes ocasionais'], [10, 'Continente']] },
        { label: 'Uso do vaso sanitário', opts: [[0, 'Dependente'], [5, 'Precisa de alguma ajuda'], [10, 'Independente']] },
        { label: 'Transferência cama–cadeira', opts: [[0, 'Incapaz'], [5, 'Grande ajuda (1–2 pessoas), consegue sentar'], [10, 'Pequena ajuda'], [15, 'Independente']] },
        { label: 'Mobilidade em superfície plana', opts: [[0, 'Imóvel ou < 50 m'], [5, 'Independente em cadeira de rodas'], [10, 'Anda com ajuda de uma pessoa'], [15, 'Independente (pode usar bengala)']] },
        { label: 'Escadas', opts: [[0, 'Incapaz'], [5, 'Precisa de ajuda'], [10, 'Independente']] }
      ],
      interp: function (s) {
        return s === 100 ? { score: s, txt: 'Independente', level: 'ok' } : s >= 91 ? { score: s, txt: 'Dependência leve', level: 'ok' } : s >= 61 ? { score: s, txt: 'Dependência moderada', level: 'warn' } : s >= 21 ? { score: s, txt: 'Dependência grave', level: 'bad' } : { score: s, txt: 'Dependência total', level: 'bad' };
      } },

    { id: 'fugulin', cat: 'funcional', nome: 'Classificação de Fugulin', desc: 'Grau de dependência da enfermagem (dimensionamento — COFEN)',
      fonte: 'Fugulin, Gaidzinski & Kurcgant, 2005; Resolução COFEN 543/2017',
      items: [
        { label: 'Estado mental', opts: [[1, 'Orientado no tempo e espaço'], [2, 'Períodos de desorientação'], [3, 'Períodos de inconsciência'], [4, 'Inconsciente']] },
        { label: 'Oxigenação', opts: [[1, 'Não depende de oxigênio'], [2, 'Uso intermitente de máscara ou cateter'], [3, 'Uso contínuo de máscara ou cateter'], [4, 'Ventilação mecânica']] },
        { label: 'Sinais vitais', opts: [[1, 'Rotina (8/8 h)'], [2, 'A cada 6 h'], [3, 'A cada 4 h'], [4, 'Intervalos ≤ 2 h']] },
        { label: 'Motilidade', opts: [[1, 'Movimenta todos os segmentos'], [2, 'Limitação de movimentos'], [3, 'Dificuldade; mudança de decúbito pela enfermagem'], [4, 'Incapaz de movimentar qualquer segmento']] },
        { label: 'Deambulação', opts: [[1, 'Ambulante'], [2, 'Necessita de auxílio'], [3, 'Locomoção em cadeira de rodas'], [4, 'Restrito ao leito']] },
        { label: 'Alimentação', opts: [[1, 'Autossuficiente'], [2, 'Por boca com auxílio'], [3, 'Por sonda'], [4, 'Por cateter central (nutrição parenteral)']] },
        { label: 'Cuidado corporal', opts: [[1, 'Autossuficiente'], [2, 'Auxílio no banho de chuveiro e/ou higiene oral'], [3, 'Banho de chuveiro e higiene oral pela enfermagem'], [4, 'Banho no leito e higiene oral pela enfermagem']] },
        { label: 'Eliminação', opts: [[1, 'Autossuficiente'], [2, 'Vaso sanitário com auxílio'], [3, 'Comadre ou eliminações no leito'], [4, 'Evacuação no leito e sonda vesical']] },
        { label: 'Terapêutica', opts: [[1, 'IM ou VO'], [2, 'EV intermitente'], [3, 'EV contínua ou por sonda'], [4, 'Drogas vasoativas']] }
      ],
      interp: function (s) {
        return s <= 14 ? { score: s, txt: 'Cuidados mínimos', level: 'ok' } : s <= 20 ? { score: s, txt: 'Cuidados intermediários', level: 'ok' } : s <= 26 ? { score: s, txt: 'Alta dependência', level: 'warn' } : s <= 31 ? { score: s, txt: 'Cuidados semi-intensivos', level: 'bad' } : { score: s, txt: 'Cuidados intensivos', level: 'bad' };
      } },

    { id: 'downton', cat: 'seguranca', nome: 'Escala de Downton', desc: 'Risco de queda (idosos e adultos internados)',
      fonte: 'Downton, 1993',
      items: [
        { label: 'Quedas anteriores', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Usa tranquilizantes/sedativos', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Usa diuréticos', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Usa anti-hipertensivos (não diuréticos)', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Usa antiparkinsonianos', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Usa antidepressivos', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Déficit visual', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Déficit auditivo', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Déficit em extremidades (paresia, amputação)', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Estado mental', opts: [[0, 'Orientado'], [1, 'Confuso']] },
        { label: 'Marcha', opts: [[0, 'Normal'], [1, 'Segura com ajuda'], [1, 'Insegura (com ou sem ajuda)'], [1, 'Impossível']] }
      ],
      interp: function (s) {
        return s >= 3 ? { score: s, txt: 'Alto risco de queda: medidas de prevenção e sinalização', level: 'bad' } : { score: s, txt: 'Baixo risco de queda — manter medidas universais', level: 'ok' };
      } },

    { id: 'humpty-dumpty', cat: 'seguranca', nome: 'Humpty Dumpty', desc: 'Risco de queda em pediatria',
      fonte: 'Hill-Rodriguez et al., J Spec Pediatr Nurs 2009',
      items: [
        { label: 'Idade', opts: [[4, '< 3 anos'], [3, '3 a < 7 anos'], [2, '7 a < 13 anos'], [1, '≥ 13 anos']] },
        { label: 'Sexo', opts: [[2, 'Masculino'], [1, 'Feminino']] },
        { label: 'Diagnóstico', opts: [[4, 'Neurológico'], [3, 'Alteração da oxigenação (respiratório, desidratação, anemia, anorexia, síncope)'], [2, 'Psiquiátrico ou comportamental'], [1, 'Outros']] },
        { label: 'Prejuízo cognitivo', opts: [[3, 'Não tem consciência das limitações'], [2, 'Esquece as limitações'], [1, 'Orientado às próprias capacidades']] },
        { label: 'Fatores ambientais', opts: [[4, 'Histórico de quedas ou lactente/criança pequena em cama'], [3, 'Usa dispositivos (berço, andador, móveis, iluminação)'], [2, 'No leito'], [1, 'Área ambulatorial']] },
        { label: 'Cirurgia / sedação / anestesia', opts: [[3, 'Nas últimas 24 h'], [2, 'Nas últimas 48 h'], [1, 'Há mais de 48 h ou nenhuma']] },
        { label: 'Medicamentos (sedativos, hipnóticos, barbitúricos, fenotiazinas, antidepressivos, laxantes/diuréticos, opioides)', opts: [[3, 'Uso de dois ou mais'], [2, 'Um deles'], [1, 'Outros ou nenhum']] }
      ],
      interp: function (s) {
        return s >= 12 ? { score: s, txt: 'Alto risco de queda: protocolo de prevenção pediátrico', level: 'bad' } : { score: s, txt: 'Baixo risco de queda', level: 'ok' };
      } },

    { id: 'silverman', cat: 'neo', nome: 'Boletim de Silverman-Andersen', desc: 'Desconforto respiratório no recém-nascido',
      fonte: 'Silverman & Andersen, Pediatrics 1956; Ministério da Saúde — Atenção ao RN',
      items: [
        { label: 'Movimentos de tórax e abdome', opts: [[0, 'Sincronizados'], [1, 'Declínio inspiratório'], [2, 'Balancim (gangorra)']] },
        { label: 'Tiragem intercostal', opts: [[0, 'Ausente'], [1, 'Discreta'], [2, 'Acentuada']] },
        { label: 'Retração xifoide', opts: [[0, 'Ausente'], [1, 'Discreta'], [2, 'Acentuada']] },
        { label: 'Batimento de asa nasal', opts: [[0, 'Ausente'], [1, 'Discreto'], [2, 'Acentuado']] },
        { label: 'Gemido expiratório', opts: [[0, 'Ausente'], [1, 'Audível com estetoscópio'], [2, 'Audível sem estetoscópio']] }
      ],
      interp: function (s) {
        return s === 0 ? { score: s, txt: 'Sem desconforto respiratório', level: 'ok' } : s <= 3 ? { score: s, txt: 'Desconforto leve', level: 'warn' } : s <= 6 ? { score: s, txt: 'Desconforto moderado', level: 'bad' } : { score: s, txt: 'Desconforto grave', level: 'bad' };
      } },

    { id: 'child-pugh', cat: 'clinica', nome: 'Child-Pugh', desc: 'Gravidade da cirrose hepática',
      fonte: 'Pugh et al., Br J Surg 1973',
      items: [
        { label: 'Bilirrubina total', opts: [[1, '< 2 mg/dL'], [2, '2 a 3 mg/dL'], [3, '> 3 mg/dL']] },
        { label: 'Albumina', opts: [[1, '> 3,5 g/dL'], [2, '2,8 a 3,5 g/dL'], [3, '< 2,8 g/dL']] },
        { label: 'INR', opts: [[1, '< 1,7'], [2, '1,7 a 2,3'], [3, '> 2,3']] },
        { label: 'Ascite', opts: [[1, 'Ausente'], [2, 'Leve / controlada'], [3, 'Moderada a grave']] },
        { label: 'Encefalopatia', opts: [[1, 'Ausente'], [2, 'Grau 1–2'], [3, 'Grau 3–4']] }
      ],
      interp: function (s) {
        return s <= 6 ? { score: s, txt: 'Classe A — doença compensada', level: 'ok' } : s <= 9 ? { score: s, txt: 'Classe B — comprometimento significativo', level: 'warn' } : { score: s, txt: 'Classe C — doença descompensada', level: 'bad' };
      } },

    { id: 'sofa', cat: 'uti', nome: 'SOFA', desc: 'Disfunção orgânica (sepse-3, UTI)',
      fonte: 'Vincent et al., Intensive Care Med 1996; Singer et al., JAMA 2016',
      items: [
        { label: 'Respiração — PaO₂/FiO₂', opts: [[0, '≥ 400'], [1, '< 400'], [2, '< 300'], [3, '< 200 com suporte ventilatório'], [4, '< 100 com suporte ventilatório']] },
        { label: 'Coagulação — plaquetas (×10³/µL)', opts: [[0, '≥ 150'], [1, '< 150'], [2, '< 100'], [3, '< 50'], [4, '< 20']] },
        { label: 'Fígado — bilirrubina (mg/dL)', opts: [[0, '< 1,2'], [1, '1,2 a 1,9'], [2, '2,0 a 5,9'], [3, '6,0 a 11,9'], [4, '≥ 12']] },
        { label: 'Cardiovascular', opts: [[0, 'PAM ≥ 70 mmHg'], [1, 'PAM < 70 mmHg'], [2, 'Dopamina ≤ 5 ou dobutamina (qualquer dose)'], [3, 'Dopamina > 5 ou nora/adrenalina ≤ 0,1 mcg/kg/min'], [4, 'Dopamina > 15 ou nora/adrenalina > 0,1 mcg/kg/min']] },
        { label: 'Neurológico — Glasgow', opts: [[0, '15'], [1, '13 a 14'], [2, '10 a 12'], [3, '6 a 9'], [4, '< 6']] },
        { label: 'Renal — creatinina (mg/dL) ou diurese', opts: [[0, '< 1,2'], [1, '1,2 a 1,9'], [2, '2,0 a 3,4'], [3, '3,5 a 4,9 ou diurese < 500 mL/dia'], [4, '≥ 5,0 ou diurese < 200 mL/dia']] }
      ],
      interp: function (s) {
        return s >= 2 ? { score: s, txt: 'Aumento ≥ 2 pontos em relação ao basal indica disfunção orgânica (sepse, se houver infecção)', level: s >= 10 ? 'bad' : 'warn' } : { score: s, txt: 'Disfunção orgânica ausente ou mínima', level: 'ok' };
      } },

    { id: 'hunt-hess', cat: 'neuro', nome: 'Hunt-Hess', desc: 'Gravidade clínica da hemorragia subaracnóidea',
      fonte: 'Hunt & Hess, J Neurosurg 1968',
      items: [{ label: 'Quadro clínico', opts: [[1, 'Assintomático ou cefaleia leve e rigidez de nuca leve'], [2, 'Cefaleia moderada a grave, rigidez de nuca, sem déficit além de paralisia de nervo craniano'], [3, 'Sonolência, confusão ou déficit focal leve'], [4, 'Torpor, hemiparesia moderada a grave'], [5, 'Coma profundo, descerebração']] }],
      interp: function (s) {
        return s <= 2 ? { score: s, txt: 'Grau ' + s + ' — melhor prognóstico', level: 'warn' } : { score: s, txt: 'Grau ' + s + ' — alta gravidade', level: 'bad' };
      } },

    { id: 'karnofsky', cat: 'funcional', nome: 'Karnofsky (KPS)', desc: 'Capacidade funcional em oncologia e cuidados paliativos',
      fonte: 'Karnofsky & Burchenal, 1949',
      items: [{ label: 'Situação atual', opts: [[100, 'Normal, sem queixas'], [90, 'Atividade normal, sinais ou sintomas mínimos'], [80, 'Atividade normal com esforço'], [70, 'Cuida de si, incapaz de atividade normal ou trabalho'], [60, 'Precisa de ajuda ocasional'], [50, 'Precisa de ajuda considerável e cuidados médicos frequentes'], [40, 'Incapacitado, precisa de cuidados especiais'], [30, 'Gravemente incapacitado, internação indicada'], [20, 'Muito doente, suporte ativo necessário'], [10, 'Moribundo'], [0, 'Óbito']] }],
      interp: function (s) {
        return s >= 80 ? { score: s, txt: 'Capaz de atividade normal', level: 'ok' } : s >= 50 ? { score: s, txt: 'Incapaz de trabalhar; cuida de si com ajuda variável', level: 'warn' } : { score: s, txt: 'Incapaz de cuidar de si', level: 'bad' };
      } },

    { id: 'heart', cat: 'cardio', nome: 'HEART', desc: 'Risco de evento cardíaco maior na dor torácica no pronto-socorro',
      fonte: 'Six AJ, Backus BE, Kelder JC. Neth Heart J 2008; Backus BE et al., Int J Cardiol 2013',
      items: [
        { label: 'História (anamnese)', opts: [[0, 'Pouco suspeita'], [1, 'Moderadamente suspeita'], [2, 'Muito suspeita']] },
        { label: 'ECG', opts: [[0, 'Normal'], [1, 'Alteração inespecífica da repolarização'], [2, 'Infradesnivelamento de ST significativo']] },
        { label: 'Idade', opts: [[0, '< 45 anos'], [1, '45 a 64 anos'], [2, '≥ 65 anos']] },
        { label: 'Fatores de risco (HAS, DM, dislipidemia, tabagismo, obesidade, história familiar)', opts: [[0, 'Nenhum conhecido'], [1, '1 ou 2 fatores'], [2, '≥ 3 fatores ou doença aterosclerótica conhecida']] },
        { label: 'Troponina', opts: [[0, '≤ limite da normalidade'], [1, '1 a 3 × o limite'], [2, '> 3 × o limite']] }
      ],
      interp: function (s) {
        return s <= 3 ? { score: s, txt: 'Baixo risco (0–3)', level: 'ok' } : s <= 6 ? { score: s, txt: 'Risco intermediário (4–6)', level: 'warn' } : { score: s, txt: 'Alto risco (7–10)', level: 'bad' };
      } },

    { id: 'perc', cat: 'cardio', nome: 'PERC (TEP)', desc: 'Critérios para afastar TEP em paciente de baixa probabilidade clínica',
      fonte: 'Kline JA et al., J Thromb Haemost 2004; ESC 2019',
      items: [
        { label: 'Idade ≥ 50 anos', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Frequência cardíaca ≥ 100 bpm', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'SpO₂ < 95% em ar ambiente', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Edema unilateral de membro inferior', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Hemoptise', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Cirurgia ou trauma nas últimas 4 semanas', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'TEP ou TVP prévios', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Uso de hormônio (estrogênio, anticoncepcional, reposição)', opts: [[0, 'Não'], [1, 'Sim']] }
      ],
      interp: function (s) {
        return s === 0 ? { score: s, txt: 'PERC negativo: com baixa probabilidade clínica, TEP pode ser afastado sem D-dímero', level: 'ok' } : { score: s, txt: 'PERC positivo (' + s + ' critério' + (s > 1 ? 's' : '') + '): não afasta TEP; seguir a investigação', level: 'warn' };
      } },

    { id: 'abcd2', cat: 'neuro', nome: 'ABCD²', desc: 'Risco precoce de AVC após ataque isquêmico transitório (AIT)',
      fonte: 'Johnston SC et al., Lancet 2007',
      items: [
        { label: 'Idade ≥ 60 anos', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'PA ≥ 140/90 mmHg na primeira avaliação', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Quadro clínico', opts: [[0, 'Outros sintomas'], [1, 'Alteração da fala sem fraqueza'], [2, 'Fraqueza unilateral']] },
        { label: 'Duração dos sintomas', opts: [[0, '< 10 min'], [1, '10 a 59 min'], [2, '≥ 60 min']] },
        { label: 'Diabetes', opts: [[0, 'Não'], [1, 'Sim']] }
      ],
      interp: function (s) {
        return s <= 3 ? { score: s, txt: 'Baixo risco (0–3)', level: 'ok' } : s <= 5 ? { score: s, txt: 'Risco moderado (4–5)', level: 'warn' } : { score: s, txt: 'Alto risco (6–7)', level: 'bad' };
      } },

    { id: 'centor', cat: 'clinica', nome: 'Centor-McIsaac', desc: 'Probabilidade de faringoamigdalite estreptocócica',
      fonte: 'Centor RM et al., Med Decis Making 1981; McIsaac WJ et al., CMAJ 1998',
      items: [
        { label: 'Temperatura > 38 °C', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Ausência de tosse', opts: [[0, 'Não (tem tosse)'], [1, 'Sim (sem tosse)']] },
        { label: 'Linfonodos cervicais anteriores aumentados e dolorosos', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Edema ou exsudato amigdaliano', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Idade', opts: [[1, '3 a 14 anos'], [0, '15 a 44 anos'], [-1, '≥ 45 anos']] }
      ],
      interp: function (s) {
        return s <= 1 ? { score: s, txt: 'Baixa probabilidade: em geral sem teste nem antibiótico', level: 'ok' } : s <= 3 ? { score: s, txt: 'Probabilidade intermediária: considerar teste rápido ou cultura', level: 'warn' } : { score: s, txt: 'Alta probabilidade: teste e/ou tratamento conforme a avaliação médica', level: 'bad' };
      } },

    { id: 'timi', cat: 'cardio', nome: 'TIMI (AI/IAMSSST)', desc: 'Risco na angina instável e no infarto sem supra de ST',
      fonte: 'Antman EM et al., JAMA 2000',
      items: [
        { label: 'Idade ≥ 65 anos', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: '≥ 3 fatores de risco para doença coronariana', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Doença coronariana conhecida (estenose ≥ 50%)', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Uso de AAS nos últimos 7 dias', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: '≥ 2 episódios de angina nas últimas 24 h', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Desvio do segmento ST ≥ 0,5 mm', opts: [[0, 'Não'], [1, 'Sim']] },
        { label: 'Marcador de necrose miocárdica elevado', opts: [[0, 'Não'], [1, 'Sim']] }
      ],
      interp: function (s) {
        return s <= 2 ? { score: s, txt: 'Baixo risco (0–2)', level: 'ok' } : s <= 4 ? { score: s, txt: 'Risco intermediário (3–4)', level: 'warn' } : { score: s, txt: 'Alto risco (5–7)', level: 'bad' };
      } }
,

    { id: 'mrc', cat: 'funcional', nome: 'MRC — escore de força muscular', desc: 'Soma da força de 6 grupos musculares nos dois lados (0–60); fraqueza adquirida na UTI',
      fonte: 'Medical Research Council, 1976; Kleyweg et al., 1991; De Jonghe et al., JAMA 2002; Hermans et al., 2012',
      items: [
        { label: 'Abdução do ombro — lado direito', opts: MRC_OPTS },
        { label: 'Abdução do ombro — lado esquerdo', opts: MRC_OPTS },
        { label: 'Flexão do cotovelo — lado direito', opts: MRC_OPTS },
        { label: 'Flexão do cotovelo — lado esquerdo', opts: MRC_OPTS },
        { label: 'Extensão do punho — lado direito', opts: MRC_OPTS },
        { label: 'Extensão do punho — lado esquerdo', opts: MRC_OPTS },
        { label: 'Flexão do quadril — lado direito', opts: MRC_OPTS },
        { label: 'Flexão do quadril — lado esquerdo', opts: MRC_OPTS },
        { label: 'Extensão do joelho — lado direito', opts: MRC_OPTS },
        { label: 'Extensão do joelho — lado esquerdo', opts: MRC_OPTS },
        { label: 'Dorsiflexão do tornozelo — lado direito', opts: MRC_OPTS },
        { label: 'Dorsiflexão do tornozelo — lado esquerdo', opts: MRC_OPTS }
      ],
      interp: function (s) {
        return s >= 48 ? { score: s, txt: 'Sem fraqueza significativa pelo escore (≥ 48)', level: 'ok' } :
          s >= 36 ? { score: s, txt: 'Fraqueza muscular — compatível com fraqueza adquirida na UTI (< 48)', level: 'warn' } :
          { score: s, txt: 'Fraqueza grave (< 36)', level: 'bad' };
      } },

    { id: 'ims', cat: 'funcional', nome: 'IMS — escala de mobilidade na UTI', desc: 'Maior nível de mobilidade alcançado no dia (0–10)',
      fonte: 'Hodgson C et al., Heart & Lung 2014 (ICU Mobility Scale); versão brasileira: Kawaguchi YMF et al., 2016',
      items: [{ label: 'Maior nível de mobilidade alcançado', opts: [
        [0, 'Nada — deitado no leito, mobilizado passivamente'], [1, 'Sentado no leito ou exercícios no leito'], [2, 'Transferido passivamente para a poltrona, sem ficar em pé'],
        [3, 'Sentado à beira do leito'], [4, 'Em pé (com ou sem ajuda)'], [5, 'Transferência do leito para a poltrona (passando pela posição em pé)'],
        [6, 'Marcha estacionária (no lugar)'], [7, 'Caminha com ajuda de 2 ou mais pessoas'], [8, 'Caminha com ajuda de 1 pessoa'],
        [9, 'Caminha sozinho com dispositivo de auxílio'], [10, 'Caminha sozinho sem dispositivo de auxílio']] }],
      interp: function (s) {
        return s >= 7 ? { score: s, txt: 'Deambula', level: 'ok' } : s >= 3 ? { score: s, txt: 'Fora do leito ou em ortostatismo, sem deambular', level: 'warn' } : { score: s, txt: 'Restrito ao leito', level: 'bad' };
      } }
,

    { id: 'nrs2002', cat: 'clinica', nome: 'NRS-2002 — risco nutricional', desc: 'Triagem de risco nutricional no paciente internado',
      fonte: 'Kondrup J et al., Clin Nutr 2003 (ESPEN)',
      items: [
        { label: 'Prejuízo do estado nutricional (o pior item)', opts: [[0, 'Ausente — estado nutricional normal'],
          [1, 'Leve — perda de peso > 5% em 3 meses OU ingestão de 50–75% da necessidade na última semana'],
          [2, 'Moderado — perda > 5% em 2 meses OU IMC 18,5–20,5 com estado geral comprometido OU ingestão de 25–60% na última semana'],
          [3, 'Grave — perda > 5% em 1 mês (> 15% em 3 meses) OU IMC < 18,5 com estado geral comprometido OU ingestão de 0–25% na última semana']] },
        { label: 'Gravidade da doença (aumento da necessidade)', opts: [[0, 'Ausente — necessidade nutricional normal'],
          [1, 'Leve — fratura de quadril, doença crônica com complicação aguda (cirrose, DPOC), hemodiálise, diabetes, câncer'],
          [2, 'Moderada — cirurgia abdominal de grande porte, AVC, pneumonia grave, neoplasia hematológica'],
          [3, 'Grave — trauma craniano, transplante de medula óssea, paciente de UTI (APACHE > 10)']] },
        { label: 'Idade', opts: [[0, 'Menos de 70 anos'], [1, '70 anos ou mais']] }
      ],
      interp: function (s) {
        return s >= 3 ? { score: s, txt: 'Em risco nutricional (≥ 3) — iniciar plano de cuidado nutricional', level: 'bad' } : { score: s, txt: 'Sem risco no momento (< 3) — repetir a triagem semanalmente', level: 'ok' };
      } }
  ];

  // Modelos de maleta (ponto de partida; o usuário personaliza)
  var KITS = [
    { id: 'emergencia', nome: 'Carrinho de emergência', icon: '🚑', local: 'Parada / urgência',
      drogas: ['adrenalina', 'amiodarona', 'atropina', 'adenosina', 'bicarbonato', 'gluconato-calcio', 'sulfato-magnesio', 'glicose-50',
        'midazolam', 'diazepam', 'fentanil', 'naloxona', 'flumazenil', 'furosemida', 'hidrocortisona', 'noradrenalina'] },
    { id: 'domiciliar', nome: 'Atendimento domiciliar', icon: '🏠', local: 'Antibioticoterapia e suporte em casa',
      drogas: ['ceftriaxona', 'cefepima', 'ertapenem', 'meropenem', 'pipe-tazo', 'amicacina', 'gentamicina', 'vancomicina', 'teicoplanina',
        'enoxaparina', 'sacarato-ferro', 'dipirona', 'escopolamina', 'ondansetrona', 'bromoprida', 'tramadol', 'furosemida', 'omeprazol'] },
    { id: 'uti', nome: 'UTI — sedação e DVA', icon: '🫀', local: 'Terapia intensiva',
      drogas: ['noradrenalina', 'adrenalina', 'nitroglicerina', 'nitroprussiato', 'amiodarona', 'midazolam', 'fentanil', 'morfina',
        'heparina', 'insulina-regular', 'cloreto-potassio', 'sulfato-magnesio', 'dobutamina', 'dopamina', 'vasopressina', 'propofol'] },
    { id: 'obstetricia', nome: 'Obstetrícia', icon: '🤰', local: 'Centro obstétrico',
      drogas: ['ocitocina', 'sulfato-magnesio', 'gluconato-calcio', 'hidralazina', 'tranexamico', 'cefazolina', 'dipirona', 'ondansetrona'] },
    { id: 'ubs', nome: 'UBS / atenção primária', icon: '🩺', local: 'Unidade básica de saúde',
      drogas: ['penicilina-benzatina', 'adrenalina', 'hidrocortisona', 'dexametasona', 'dipirona', 'escopolamina', 'bromoprida', 'glicose-50', 'fitomenadiona'] }
  ];

  root.DATA = { DRUGS: DRUGS, INFUSIONS: INFUSIONS, ELECTROLYTES: ELECTROLYTES, SCALES: SCALES, KITS: KITS };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.DATA;
})(typeof window !== 'undefined' ? window : this);
