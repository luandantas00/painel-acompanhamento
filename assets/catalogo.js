/* Catálogo da operadora e utilitários.
   Tudo que é "regra de negócio que muda de operadora para operadora" fica aqui ou no banco
   (tabelas indicadores e categorias). Os módulos de tela não conhecem nomes da TIM. */
(function () {
  const U = {
    // texto sem acento, minúsculo, espaços simples
    norm(s) {
      return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().replace(/\s+/g, ' ').trim();
    },
    // "1.234,56" | "71,25" | 71.25 -> número
    num(v) {
      if (typeof v === 'number') return isFinite(v) ? v : 0;
      let s = String(v == null ? '' : v).trim().replace(/[R$\s]/g, '');
      if (!s || s === '-') return 0;
      if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
      const n = parseFloat(s);
      return isFinite(n) ? n : 0;
    },
    // "22/07/2026" -> "2026-07-22"
    dataBR(s) {
      const m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
    },
    MESES: ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
    MES_CURTO: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
    // "2026-07" -> "jul/26"
    compCurta(c) { const [a, m] = String(c).split('-'); return `${U.MES_CURTO[+m - 1]}/${String(a).slice(2)}`; },
    compLonga(c) { const [a, m] = String(c).split('-'); const n = U.MESES[+m - 1]; return (n === 'marco' ? 'Março' : n[0].toUpperCase() + n.slice(1)) + ' de ' + a; },
    reais(v, casas) {
      const c = casas == null ? 2 : casas;
      return (v < 0 ? '−' : '') + 'R$ ' + Math.abs(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
    },
    reaisCurto(v) {
      const a = Math.abs(v || 0), s = v < 0 ? '−' : '';
      if (a >= 1e6) return s + 'R$ ' + (a / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi';
      if (a >= 1e4) return s + 'R$ ' + (a / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
      return U.reais(v, 0);
    },
    int(v) { return Math.round(v || 0).toLocaleString('pt-BR'); },
    pct(v, casas) { return isFinite(v) ? (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: casas == null ? 1 : casas, maximumFractionDigits: casas == null ? 1 : casas }) + '%' : '—'; },
    esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
    titulo(s) { return String(s || '').toLowerCase().replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(Da|De|Do|Das|Dos|E)\b/g, w => w.toLowerCase()); },
    uid() { return (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2)); },
    hoje() { const d = new Date(); return d.toISOString().slice(0, 10); },
    soma(arr, f) { let t = 0; for (const x of arr) t += (f ? f(x) : x) || 0; return t; },
    agrupar(arr, chave) { const m = new Map(); for (const x of arr) { const k = typeof chave === 'function' ? chave(x) : x[chave]; if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; }
  };

  /* Indicadores padrão para uma empresa TIM. Ficam na tabela "indicadores" e podem ser editados em Cadastros.
     produto_extrato = como o indicador aparece na coluna "produto" do extrato. */
  const INDICADORES_TIM = [
    { codigo: 'CONTROLE', nome: 'Controle', grupo: 'Móvel', ordem: 1, produto_extrato: 'CONTROLE' },
    { codigo: 'POS', nome: 'Pós / Black', grupo: 'Móvel', ordem: 2, produto_extrato: 'POS-PAGO' },
    { codigo: 'FIBRA', nome: 'Fibra', grupo: 'Residencial', ordem: 3, produto_extrato: 'BANDA LARGA' },
    { codigo: 'PRE', nome: 'Pré-pago', grupo: 'Móvel', ordem: 4, produto_extrato: 'PRE-PAGO' },
    { codigo: 'MIGRACAO', nome: 'Migração Pré → Controle', grupo: 'Móvel', ordem: 5, produto_extrato: null },
    { codigo: 'PORTAB', nome: 'Portabilidade', grupo: 'Serviços', ordem: 6, produto_extrato: null },
    { codigo: 'UPGRADE', nome: 'Upgrade', grupo: 'Serviços', ordem: 7, produto_extrato: null },
    { codigo: 'DACC', nome: 'Débito automático', grupo: 'Serviços', ordem: 8, produto_extrato: null },
    { codigo: 'MEUTIM', nome: 'Meu TIM', grupo: 'Serviços', ordem: 9, produto_extrato: null },
    { codigo: 'APARELHO', nome: 'Aparelho', grupo: 'Loja', ordem: 10, produto_extrato: null },
    { codigo: 'CHIP', nome: 'Chip', grupo: 'Loja', ordem: 11, produto_extrato: null },
    { codigo: 'ACESSORIO', nome: 'Acessório', grupo: 'Loja', ordem: 12, produto_extrato: null }
  ];

  /* Plano de contas padrão. dre: onde a conta cai no DRE ("fora" = só fluxo de caixa). */
  const CATEGORIAS = [
    { codigo: '1.1', nome: 'Comissão da operadora', tipo: 'entrada', dre: 'receita', ordem: 11 },
    { codigo: '1.2', nome: 'Venda de aparelhos', tipo: 'entrada', dre: 'receita', ordem: 12 },
    { codigo: '1.3', nome: 'Venda de chip', tipo: 'entrada', dre: 'receita', ordem: 13 },
    { codigo: '1.4', nome: 'Venda de acessórios', tipo: 'entrada', dre: 'receita', ordem: 14 },
    { codigo: '1.5', nome: 'Outras receitas', tipo: 'entrada', dre: 'receita', ordem: 15 },
    { codigo: '2.1', nome: 'Impostos sobre a receita', tipo: 'saida', dre: 'deducao', ordem: 21 },
    { codigo: '3.1', nome: 'Custo dos aparelhos vendidos', tipo: 'saida', dre: 'custo', ordem: 31 },
    { codigo: '3.2', nome: 'Custo de chip e acessórios', tipo: 'saida', dre: 'custo', ordem: 32 },
    { codigo: '4.1', nome: 'Salários e encargos', tipo: 'saida', dre: 'despesa', ordem: 41 },
    { codigo: '4.2', nome: 'Comissão de vendedores', tipo: 'saida', dre: 'despesa', ordem: 42 },
    { codigo: '4.3', nome: 'Aluguel e condomínio', tipo: 'saida', dre: 'despesa', ordem: 43 },
    { codigo: '4.4', nome: 'Energia, água e internet', tipo: 'saida', dre: 'despesa', ordem: 44 },
    { codigo: '4.5', nome: 'Marketing', tipo: 'saida', dre: 'despesa', ordem: 45 },
    { codigo: '4.6', nome: 'Sistemas e tarifas', tipo: 'saida', dre: 'despesa', ordem: 46 },
    { codigo: '4.7', nome: 'Contabilidade', tipo: 'saida', dre: 'despesa', ordem: 47 },
    { codigo: '4.8', nome: 'Outras despesas', tipo: 'saida', dre: 'despesa', ordem: 48 },
    { codigo: '5.1', nome: 'Taxas de cartão e juros', tipo: 'saida', dre: 'financeiro', ordem: 51 },
    { codigo: '6.1', nome: 'Retirada dos sócios', tipo: 'saida', dre: 'fora', ordem: 61 },
    { codigo: '6.2', nome: 'Investimentos', tipo: 'saida', dre: 'fora', ordem: 62 },
    { codigo: '6.3', nome: 'Empréstimos recebidos', tipo: 'entrada', dre: 'fora', ordem: 63 }
  ];

  /* Rubricas do extrato da TIM -> grupo.
     grupos: basica | acelerador | canvass (créditos) ; qualidade | estorno (descontos) ; saldo (ajuste de saldo) */
  const MOTIVOS = [
    ['doc com anomalia', 'Documento com anomalia', true],
    ['doc nao enviada no prazo', 'Documento não enviado no prazo', true],
    ['downgrade', 'Downgrade', false],
    ['penalidade', 'Penalidade', false],
    ['cancelamento', 'Cancelamento', false]
  ];
  function classificarRubrica(desc) {
    const d = U.norm(desc);
    let base = String(desc || '').replace(/^REV\s*-\s*/i, '').trim();
    if (!d.startsWith('rev') && (d.includes('saldo') || d.includes('debito com'))) return { grupo: 'saldo', base, motivo: null, recuperavel: false };
    if (d.includes('estorno')) {
      let motivo = 'Outros', rec = false;
      for (const [k, rot, r] of MOTIVOS) if (d.includes(k)) { motivo = rot; rec = r; break; }
      base = base.replace(/^Estorno\s+/i, '').replace(/\s*-\s*(DOC COM ANOMALIA|DOC NAO ENVIADA NO PRAZO|DOWNGRADE|PENALIDADE|CANCELAMENTO)\s*$/i, '').trim();
      return { grupo: 'estorno', base, motivo, recuperavel: rec };
    }
    if (/-\s*qualidade$/.test(d)) return { grupo: 'qualidade', base: base.replace(/\s*-\s*Qualidade$/i, '').trim(), motivo: null, recuperavel: false };
    if (d.includes('comissao basica')) return { grupo: 'basica', base, motivo: null, recuperavel: false };
    if (d.includes('canvass')) return { grupo: 'canvass', base, motivo: null, recuperavel: false };
    if (d.includes('acelerador')) return { grupo: 'acelerador', base, motivo: null, recuperavel: false };
    return { grupo: 'canvass', base, motivo: null, recuperavel: false };
  }
  const GRUPOS_RUBRICA = {
    basica: { nome: 'Comissão básica', credito: true },
    acelerador: { nome: 'Aceleradores', credito: true },
    canvass: { nome: 'Canvass e incentivos', credito: true },
    qualidade: { nome: 'Descontos de qualidade', credito: false },
    estorno: { nome: 'Estornos', credito: false },
    saldo: { nome: 'Saldos e débitos anteriores', credito: false }
  };


  /* Regras do Regulamento Operacional (RO) da TIM — canal Revendas, regional TNE.
     Fonte: RO_2025_54 Revendas Serviços TNE (vigência 01/03/2025) e RO Multiserviços 03/2025.
     ATENÇÃO: valores de 2025; o extrato de 2026 já mostra canvass e fatores diferentes. Atualizar com o RO vigente. */
  const REGRAS_TIM = {
    fonte: 'RO_2025_54 Revendas TNE (vig. 01/03/2025)',
    prazo_doc_dias: 15,            // enviar/corrigir/liberar documentação
    corte_estorno_doc_dias: 120,   // estorno de documentação aparece no espelho no corte de 120 dias
    corte_downgrade_dias: 60,
    contestacao_dias: 20,          // após a divulgação do espelho no TIMForma Plus
    safra_qualidade_meses: 6,      // qualidade do mês M vem da safra M-6
    qt_novo_ge: 0.85, qt_upgrade_padrao: 0.80, qt_minima_canvass: 0.50,
    acelerador_min_meta_fat: 0.80, acelerador_min_gross_produto: 0.80,
    canvass_pdv_teto: { A: 35000, B: 20000, C: 6000 },
    app_tim_vendas_min: 0.85, deflator_app_tim_vendas: 0.20,
    meu_tim_min: 0.10,
    // valor de referência para pagamento (TNE) por família de plano — sem versão (2.0, 9.0…)
    referencia: {
      'TIM CONTROLE A': 40, 'TIM CONTROLE': 55, 'TIM CONTROLE SMART': 55, 'TIM CONTROLE PLUS': 75, 'TIM CONTROLE REDES SOCIAIS': 75,
      'TIM CONTROLE PREMIUM': 86, 'TIM CONTROLE B EXPRESS': 45, 'TIM CONTROLE C EXPRESS': 55, 'TIM CONTROLE J EXPRESS': 45, 'TIM CONTROLE L EXPRESS': 55,
      'TIM BLACK A EXPRESS': 120, 'TIM BLACK B EXPRESS': 135, 'TIM BLACK C EXPRESS': 160, 'TIM BLACK': 120, 'TIM BLACK A': 120, 'TIM BLACK B': 135,
      'TIM BLACK PLUS': 135, 'TIM BLACK PREMIUM': 160, 'TIM BLACK C': 160, 'TIM BLACK MULTI A': 285, 'TIM BLACK MULTI B': 360, 'TIM BLACK MULTI C': 410, 'TIM BLACK MULTI D': 550
    }
  };
  // "TIM CONTROLE PLUS 2 0" -> "TIM CONTROLE PLUS"
  // acelerador de atingimento: multiplicador pela faixa de atingimento da meta total de faturamento (RO 4.8)
  REGRAS_TIM.multiplicador = at => { if (at == null || at < 0.8) return 0; if (at >= 1.05) return 0.65; if (at >= 1) return 0.60 + Math.floor((at - 1) * 100) * 0.01;
    const t = { 99: .57, 98: .54, 97: .51, 96: .48, 95: .45, 94: .43, 93: .41, 92: .39, 91: .37, 90: .35, 89: .32, 88: .29, 87: .26, 86: .23, 85: .20, 84: .19, 83: .18, 82: .17, 81: .16, 80: .15 }; return t[Math.floor(at * 100 + 1e-9)] || 0; };
  REGRAS_TIM.gross_min_acelerador = 0.8; // 80% da meta de gross de cada produto (Pós, Controle, Dados, Fixo)
  // colunas da carta de metas da TIM → indicador do painel
  REGRAS_TIM.carta = [
    { col: 'pos-pago', cod: 'POS', nome: 'Pós-Pago' }, { col: 'controle', cod: 'CONTROLE', nome: 'Controle' }, { col: 'dados', cod: 'DADOS', nome: 'Dados' },
    { col: 'fixo', cod: 'FIXO', nome: 'Fixo' }, { col: 'pre-pago', cod: 'PRE', nome: 'Pré-Pago' }, { col: 'tim casa internet', cod: 'CASA', nome: 'TIM Casa Internet' },
    { col: 'live tim', cod: 'FIBRA', nome: 'Live TIM / Fibra' }, { col: 'upgrade', cod: 'UPGRADE', nome: 'Upgrade' }];
  REGRAS_TIM.familia = plano => String(plano || '').toUpperCase().replace(/\s+\d+(\s+\d+)?$/, '').replace(/\s+/g, ' ').trim();

  window.U = U;
  window.CATALOGO = { INDICADORES_TIM, CATEGORIAS, classificarRubrica, GRUPOS_RUBRICA, REGRAS_TIM };
})();
