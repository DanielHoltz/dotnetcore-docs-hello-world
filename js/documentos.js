/*
 * Plantonista — outros documentos do prescritor: solicitação de exames, atestado e declarações,
 * e histórico opcional por paciente (guardado só neste aparelho, com consentimento do profissional).
 * Os exames são só nomes (sem indicação sugerida). Os textos de atestado são próprios do app;
 * o CID só entra com a autorização do paciente (Código de Ética Médica, art. 73, e Res. CFM nº 1.658/2002).
 */
(function (root) {
  'use strict';

  var EXAMES = [
    { id: 'hemato', ic: '🩸', nome: 'Hematologia', itens: ['Hemograma completo', 'Contagem de plaquetas', 'Coagulograma (TP/INR e TTPa)', 'VHS', 'Contagem de reticulócitos', 'Tipagem sanguínea ABO e fator Rh'] },
    { id: 'bioq', ic: '🧪', nome: 'Bioquímica', itens: ['Glicemia de jejum', 'Hemoglobina glicada (HbA1c)', 'Ureia', 'Creatinina', 'Sódio', 'Potássio', 'Cálcio', 'Magnésio', 'Fósforo',
      'TGO (AST)', 'TGP (ALT)', 'Gama-GT', 'Fosfatase alcalina', 'Bilirrubinas total e frações', 'Proteínas totais e frações', 'Albumina', 'Amilase', 'Lipase', 'Ácido úrico',
      'Colesterol total e frações (HDL e LDL)', 'Triglicerídeos', 'CPK', 'Proteína C-reativa (PCR)', 'Ferritina', 'Ferro sérico', 'Vitamina B12', '25-hidroxivitamina D', 'Gasometria arterial', 'Lactato'] },
    { id: 'hormonios', ic: '🧬', nome: 'Hormônios', itens: ['TSH', 'T4 livre', 'Beta-HCG quantitativo', 'PSA total'] },
    { id: 'cardio', ic: '🫀', nome: 'Cardiologia', itens: ['Troponina', 'BNP ou NT-proBNP', 'D-dímero', 'Eletrocardiograma', 'Ecocardiograma transtorácico', 'Holter 24 horas', 'MAPA 24 horas', 'Teste ergométrico'] },
    { id: 'urina', ic: '🚻', nome: 'Urina e fezes', itens: ['Urina tipo 1 (EAS)', 'Urocultura com antibiograma', 'Microalbuminúria', 'Parasitológico de fezes', 'Pesquisa de sangue oculto nas fezes'] },
    { id: 'infecto', ic: '🦠', nome: 'Microbiologia e sorologias', itens: ['Hemocultura (2 amostras)', 'Teste para HIV (rápido ou sorologia)', 'Teste para sífilis (treponêmico ou VDRL)', 'Hepatite B (HBsAg)', 'Hepatite C (anti-HCV)', 'Teste para COVID-19 (antígeno ou RT-PCR)', 'Teste para influenza'] },
    { id: 'imagem', ic: '🩻', nome: 'Imagem', itens: ['Radiografia de tórax (PA e perfil)', 'Ultrassonografia de abdome total', 'Ultrassonografia de vias urinárias', 'Ultrassonografia transvaginal', 'Ultrassonografia obstétrica',
      'Tomografia de crânio sem contraste', 'Tomografia de tórax', 'Tomografia de abdome e pelve', 'Mamografia bilateral', 'Densitometria óssea'] },
    { id: 'outros', ic: '🔬', nome: 'Outros', itens: ['Endoscopia digestiva alta', 'Colonoscopia', 'Espirometria'] }
  ];

  var UN = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  var DZ = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  /** Número por extenso de 1 a 99 (para os dias do atestado). */
  function extenso(n) {
    n = Math.floor(n);
    if (!(n >= 1 && n <= 99)) return String(n);
    if (n < 20) return UN[n];
    return DZ[Math.floor(n / 10)] + (n % 10 ? ' e ' + UN[n % 10] : '');
  }
  function dataBR(iso) { if (!iso) return '___/___/______'; var p = String(iso).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; }

  var TIPOS_ATESTADO = [
    { id: 'afastamento', nome: 'Atestado de afastamento', titulo: 'Atestado médico' },
    { id: 'comparecimento', nome: 'Declaração de comparecimento', titulo: 'Declaração de comparecimento' },
    { id: 'acompanhante', nome: 'Declaração de acompanhante', titulo: 'Declaração de comparecimento de acompanhante' }
  ];

  /**
   * Texto do atestado ou declaração.
   * a = { tipo, paciente, dias, inicio (aaaa-mm-dd), data, de (hh:mm), ate (hh:mm), cid, cidAutorizado, acompanhado }
   */
  function atestado(a) {
    var pac = a.paciente || '______________________________', t = '';
    if (a.tipo === 'afastamento') {
      var d = parseInt(a.dias, 10);
      t = 'Atesto, para os devidos fins, que ' + pac + ' foi atendido(a) por mim nesta data e necessita de afastamento de suas atividades por ' +
        (d > 0 ? d + ' (' + extenso(d) + ') dia' + (d > 1 ? 's' : '') : '____ dia(s)') + ', a partir de ' + dataBR(a.inicio) + '.';
      if (a.cid && a.cidAutorizado) t += ' CID-10: ' + a.cid + ' (incluído a pedido e com autorização do(a) paciente).';
    } else {
      var hora = (a.de ? 'das ' + a.de : 'das ____') + (a.ate ? ' às ' + a.ate : ' às ____');
      t = 'Declaro, para os devidos fins, que ' + pac + ' esteve neste serviço em ' + dataBR(a.data) + ', ' + hora +
        (a.tipo === 'acompanhante' ? ', como acompanhante de ' + (a.acompanhado || 'paciente') + ' em atendimento.' : ', para atendimento.');
    }
    return t;
  }
  function tipoAtestado(id) { for (var i = 0; i < TIPOS_ATESTADO.length; i++) if (TIPOS_ATESTADO[i].id === id) return TIPOS_ATESTADO[i]; return TIPOS_ATESTADO[0]; }

  /** Texto da solicitação de exames. */
  function textoExames(e, prescritor) {
    var L = ['Solicitação de exames' + (e.paciente ? ' — ' + e.paciente : '')], p = prescritor || {};
    if (p.nome) L.push(p.nome + (p.registro ? ' · ' + (p.conselho || 'CRM') + ' ' + p.registro + (p.uf ? '/' + p.uf : '') : ''));
    L.push('');
    listaExames(e).forEach(function (x, i) { L.push((i + 1) + '. ' + x); });
    if (e.indicacao) { L.push(''); L.push('Indicação clínica: ' + e.indicacao); }
    if (e.cid && e.cidAutorizado) L.push('CID-10: ' + e.cid);
    return L.join('\n');
  }
  /** Exames marcados + os digitados (um por linha), sem repetição. */
  function listaExames(e) {
    var out = [];
    (e.sel || []).concat(String(e.extra || '').split('\n')).forEach(function (x) { x = String(x).trim(); if (x && out.indexOf(x) < 0) out.push(x); });
    return out;
  }

  // ---- histórico opcional (só no aparelho) ----
  function chave(nome) { return String(nome || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' '); }
  /** Novo registro no início, até `max` registros. */
  function registrar(hist, reg, max) {
    var h = Array.isArray(hist) ? hist.slice() : [];
    h.unshift(reg);
    return h.slice(0, max || 300);
  }
  /** Agrupa por paciente (nome normalizado), mais recente primeiro; filtra pelo texto. */
  function porPaciente(hist, filtro) {
    var g = {}, ordem = [], f = chave(filtro);
    (hist || []).forEach(function (r) {
      var k = chave(r.paciente);
      if (!k || f && k.indexOf(f) < 0) return;
      if (!g[k]) { g[k] = { paciente: r.paciente, regs: [] }; ordem.push(k); }
      g[k].regs.push(r);
    });
    return ordem.map(function (k) { return g[k]; });
  }

  var api = { EXAMES: EXAMES, TIPOS_ATESTADO: TIPOS_ATESTADO, extenso: extenso, dataBR: dataBR, atestado: atestado, tipoAtestado: tipoAtestado,
    textoExames: textoExames, listaExames: listaExames, chave: chave, registrar: registrar, porPaciente: porPaciente };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Documentos = api;
})(this);
