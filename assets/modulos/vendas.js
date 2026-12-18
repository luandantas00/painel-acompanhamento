/* Acompanhamento diário — visão comercial (base: Demonstrativo de Vendas do sistema da loja).
   Três telas dentro do mesmo módulo:
   1. Painel do mês: cartões por indicador e "Abertura por indicador" (indicador › loja › vendedor) com
      real, projeção, meta, % de atingimento, variação do mês e do ano, acumulado do ano e necessidade por dia.
   2. Venda diária e conversão: barras por dia com média e meta do dia, conversão em plano, drive por vendedor.
   3. Metas do vendedor: cada vendedor vê a própria meta por indicador (projeção ÷ meta ou real ÷ meta).
   Planos = Controle + Pós + Migração + Fibra + Upgrade. Dias úteis em Cadastros › Parâmetros.
   Regra: variações sempre mês contra mês, ano contra ano e acumulado do ano. */
(function () {
  const PLANOS = ['CONTROLE', 'POS', 'MIGRACAO', 'FIBRA', 'UPGRADE'];
  const TOT = 'PLANOS';
  const COR_FIXA = { FAT: 'var(--s4)', PORTAB: 'var(--s8)', PLANOS: 'var(--accent)', CONTROLE: 'var(--s1)', POS: 'var(--s2)', MIGRACAO: 'var(--s5)', FIBRA: 'var(--s3)', UPGRADE: 'var(--s7)', PRE: 'var(--s4)', CHIP: 'var(--s6)', APARELHO: 'var(--s8)', ACESSORIO: 'var(--faint)' };
  const COR = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)'];
  const DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

  function css() {
    if (document.getElementById('css-ad')) return;
    const s = document.createElement('style'); s.id = 'css-ad';
    s.textContent = `
    .ad { display: flex; flex-direction: column; gap: 16px; }
    .ad-fil { display: flex; flex-wrap: wrap; gap: 12px 18px; align-items: flex-end; }
    .ad-fil label { display: flex; flex-direction: column; gap: 5px; font-size: 11px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
    .ad-sel { border: 1px solid var(--line); background: var(--surface); border-radius: 12px; padding: 9px 12px; font-weight: 650; font-size: 13.5px; color: var(--ink); min-width: 190px; }
    .ad-chips { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .ad-chips .rot { font-size: 11px; font-weight: 800; letter-spacing: .06em; color: var(--muted); text-transform: uppercase; margin-right: 4px; }
    .ad-chip { border: 1px solid var(--line); background: var(--surface); border-radius: 999px; padding: 7px 14px; font-weight: 650; font-size: 13px; color: var(--muted); cursor: pointer; display: inline-flex; align-items: center; gap: 7px; }
    .ad-chip i { width: 9px; height: 9px; border-radius: 3px; background: var(--c, var(--faint)); }
    .ad-chip.ativo { background: color-mix(in srgb, var(--accent) 12%, var(--surface)); border-color: var(--accent); color: var(--ink); }
    .ad-nota { font-size: 12px; color: var(--muted); margin: -6px 0 0; }
    .ad-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(165px, 1fr)); gap: 12px; }
    .ad-k { background: var(--surface); border: 1px solid var(--line); border-left: 4px solid var(--c); border-radius: 16px; padding: 14px 16px; box-shadow: var(--sombra); min-width: 0; }
    .ad-k .nm { display: flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ad-k .nm i { width: 9px; height: 9px; border-radius: 2px; background: var(--c); flex: none; }
    .ad-k .vl { font: 600 34px/1.15 var(--f-titulo); font-variant-numeric: tabular-nums; margin: 6px 0 8px; }
    .ad-k .ln { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
    .ad-pill { display: inline-block; border-radius: 999px; padding: 2px 9px; font-weight: 800; font-size: 12px; }
    .ad-pill.ok { background: color-mix(in srgb, var(--ok) 15%, transparent); color: var(--ok); }
    .ad-pill.alerta { background: color-mix(in srgb, var(--alerta) 18%, transparent); color: color-mix(in srgb, var(--alerta) 75%, var(--ink)); }
    .ad-pill.ruim { background: color-mix(in srgb, var(--ruim) 14%, transparent); color: var(--ruim); }
    .ad-pill.neutro { background: var(--surface-2); color: var(--muted); }
    .vf-var.sobe { color: var(--ok); font-weight: 750; } .vf-var.desce { color: var(--ruim); font-weight: 750; } .vf-var.neutro { color: var(--faint); font-weight: 600; }
    .ad-cab { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; }
    .ad-cab h2 { margin: 0; font: 650 19px var(--f-titulo); }
    .ad-cab h2 small { font: 500 13px var(--f-corpo); color: var(--muted); margin-left: 10px; }
    .ad-ab { display: flex; flex-direction: column; gap: 10px; }
    .ad-row { display: grid; grid-template-columns: 18px 5px minmax(150px, 1fr) 110px repeat(8, minmax(62px, auto)); align-items: center; gap: 4px 14px;
      background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 14px 18px; box-shadow: var(--sombra); cursor: pointer; }
    .ad-row:hover { border-color: color-mix(in srgb, var(--accent) 40%, var(--line)); }
    .ad-row .car { color: var(--muted); font-size: 12px; transition: transform .15s; }
    .ad-row.aberto .car { transform: rotate(90deg); }
    .ad-row .fx { width: 5px; height: 26px; border-radius: 3px; background: var(--c); }
    .ad-row .tt { font: 650 17px var(--f-titulo); min-width: 0; }
    .ad-row .tt small { display: block; font: 500 12px var(--f-corpo); color: var(--muted); }
    .ad-row .sp { display: flex; align-items: flex-end; gap: 3px; height: 34px; }
    .ad-row .sp i { flex: 1; border-radius: 2px 2px 0 0; background: color-mix(in srgb, var(--c) 45%, var(--surface)); position: relative; }
    .ad-row .sp i.at { background: color-mix(in srgb, var(--c) 22%, var(--surface)); }
    .ad-row .sp i.at b { position: absolute; left: 0; right: 0; bottom: 0; background: var(--c); border-radius: 2px 2px 0 0; }
    .ad-m { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .ad-m span { display: block; font-size: 10.5px; font-weight: 800; letter-spacing: .06em; color: var(--muted); text-transform: uppercase; }
    .ad-m b { font: 600 17px/1.3 var(--f-titulo); }
    .ad-m.big b { font-size: 25px; }
    .ad-m small { display: block; font-size: 11px; color: var(--muted); white-space: nowrap; }
    .ad-m .vf-var, .ad-k .vf-var { font-size: inherit; }
    .ad .vf-var { display: inline; }
    .ad-acel-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; }
    .ad-acel-n span { display: block; font-size: 11px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
    .ad-acel-n > b { display: block; font: 600 26px/1.2 var(--f-titulo); font-variant-numeric: tabular-nums; }
    .ad-acel-n small { color: var(--muted); font-size: 12px; }
    .ad-acel-bar { position: relative; height: 12px; border-radius: 6px; background: var(--surface-3); margin: 14px 0 20px; }
    .ad-acel-bar i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 6px; }
    .ad-acel-bar u { position: absolute; top: -3px; bottom: -3px; width: 2px; background: var(--ink); opacity: .5; }
    .ad-acel-bar em { position: absolute; top: 15px; transform: translateX(-50%); font-style: normal; font-size: 11px; color: var(--muted); font-weight: 700; }
    .ad-acel-p { display: flex; flex-wrap: wrap; gap: 6px 8px; align-items: center; }
    .ad-acel-p .rot { font-size: 11px; font-weight: 800; letter-spacing: .06em; color: var(--muted); text-transform: uppercase; margin-right: 4px; }
    .ad-sub { display: flex; flex-direction: column; gap: 6px; margin: -4px 0 4px 28px; }
    .ad-sub .ad-row { padding: 10px 16px; border-radius: 12px; box-shadow: none; background: var(--surface-2); }
    .ad-sub .ad-row .tt { font-size: 15px; }
    .ad-sub .ad-m.big b { font-size: 20px; }
    .ad-sub .ad-sub .ad-row { background: var(--surface); cursor: default; }
    .ad-pos { display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 7px; background: var(--surface-3); font-size: 11.5px; font-weight: 800; margin-right: 7px; color: var(--muted); }
    .ad-card { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 18px 20px; box-shadow: var(--sombra); }
    .ad-card > h3 { margin: 0 0 12px; font: 650 17px var(--f-titulo); display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; }
    .ad-card > h3 small { font: 500 12.5px var(--f-corpo); color: var(--muted); }
    .ad-leg { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 12px; color: var(--muted); margin-top: 8px; align-items: center; }
    .ad-leg i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin-right: 5px; vertical-align: -1px; }
    .ad-leg i.ln { height: 0; border-top: 2px dashed var(--ink); border-radius: 0; width: 14px; vertical-align: 3px; }
    .ad-leg i.lm { height: 0; border-top: 2px dotted var(--muted); border-radius: 0; width: 14px; vertical-align: 3px; }
    .ad-conv { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; }
    .ad-conv > div { border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; }
    .ad-conv span { display: block; font-size: 12px; color: var(--muted); font-weight: 650; }
    .ad-conv b { display: block; font: 600 26px/1.2 var(--f-titulo); font-variant-numeric: tabular-nums; }
    .ad-conv small { display: block; font-size: 11.5px; color: var(--muted); }
    .ad-conv em { display: block; height: 6px; border-radius: 3px; background: var(--surface-3); margin: 6px 0 4px; overflow: hidden; }
    .ad-conv em i { display: block; height: 100%; border-radius: 3px; }
    .ad-tw { overflow-x: auto; }
    .ad-t { width: 100%; border-collapse: collapse; font-size: 13px; min-width: 640px; }
    .ad-t th { font-size: 10.5px; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); font-weight: 800; padding: 6px 10px; border-bottom: 2px solid var(--line); text-align: right; white-space: nowrap; }
    .ad-t th:first-child, .ad-t td:first-child { text-align: left; }
    .ad-t td { padding: 8px 10px; border-bottom: 1px solid var(--line-2); text-align: right; font-variant-numeric: tabular-nums; }
    .ad-t td:first-child { font-weight: 700; }
    .ad-t tr.total td { background: var(--surface-2); font-weight: 800; }
    .ad-t .ad-br { display: inline-block; width: 60px; height: 6px; border-radius: 3px; background: var(--surface-3); vertical-align: middle; margin-left: 8px; overflow: hidden; }
    .ad-t .ad-br i { display: block; height: 100%; }
    .ad-heat { width: 100%; border-collapse: separate; border-spacing: 2px; font-size: 11px; table-layout: fixed; min-width: 700px; }
    .ad-heat th { font-weight: 700; color: var(--muted); text-align: center; padding: 0; }
    .ad-heat th.nm, .ad-heat td.nm { text-align: left; width: 124px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 650; color: var(--ink); font-size: 12px; }
    .ad-heat th.tt, .ad-heat td.tt { width: 40px; text-align: right; font-weight: 800; color: var(--ink); font-size: 12px; }
    .ad-heat td.c { height: 22px; border-radius: 4px; text-align: center; font-weight: 700; font-variant-numeric: tabular-nums; }
    .ad-hist { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 330px), 1fr)); gap: 12px; }
    .ad-hist .vf-card h2 .cor { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
    /* metas do vendedor */
    .mv-hero { display: grid; grid-template-columns: auto minmax(200px, 1fr) minmax(240px, 1.4fr); gap: 16px 26px; align-items: center; background: var(--surface); border: 1px solid var(--line); border-radius: 22px; padding: 20px 26px; box-shadow: var(--sombra); }
    .mv-hero h2 { margin: 0; font: 700 22px var(--f-titulo); }
    .mv-hero .sub { font-size: 13px; color: var(--muted); margin: 2px 0 10px; }
    .mv-hero .num { font: 600 21px var(--f-titulo); font-variant-numeric: tabular-nums; }
    .mv-hero .num small { font: 500 12px var(--f-corpo); color: var(--muted); display: block; letter-spacing: .06em; text-transform: uppercase; }
    .mv-st { display: inline-block; margin-top: 10px; border-radius: 999px; padding: 6px 14px; font-weight: 800; font-size: 13.5px; }
    .mv-st.ruim { background: color-mix(in srgb, var(--ruim) 12%, transparent); color: var(--ruim); }
    .mv-st.alerta { background: color-mix(in srgb, var(--alerta) 18%, transparent); color: color-mix(in srgb, var(--alerta) 70%, var(--ink)); }
    .mv-st.ok { background: color-mix(in srgb, var(--ok) 14%, transparent); color: var(--ok); }
    .mv-dica { background: color-mix(in srgb, var(--alerta) 14%, var(--surface)); border-radius: 14px; padding: 14px 18px; font-size: 15px; line-height: 1.45; }
    .mv-dica.ok { background: color-mix(in srgb, var(--ok) 10%, var(--surface)); }
    .mv-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
    .mv-c { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 16px; box-shadow: var(--sombra); display: flex; flex-direction: column; gap: 10px; }
    .mv-c .tp { display: flex; justify-content: space-between; align-items: center; }
    .mv-c .tp span { font: 650 17px var(--f-titulo); display: flex; align-items: center; gap: 8px; }
    .mv-c .tp span i { width: 10px; height: 10px; border-radius: 50%; background: var(--c); }
    .mv-c .tp b { font: 700 28px var(--f-titulo); font-variant-numeric: tabular-nums; }
    .mv-bar { position: relative; height: 12px; border-radius: 6px; background: var(--surface-3); }
    .mv-bar i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 6px; }
    .mv-bar u { position: absolute; top: -3px; bottom: -3px; width: 2px; background: var(--ink); opacity: .45; text-decoration: none; }
    .mv-g { display: grid; gap: 6px; }
    .mv-g.t3 { grid-template-columns: repeat(3, 1fr); } .mv-g.t2 { grid-template-columns: repeat(2, 1fr); }
    .mv-g > div { background: var(--surface-2); border-radius: 10px; padding: 8px 10px; min-width: 0; }
    .mv-g span { display: block; font-size: 10.5px; font-weight: 800; letter-spacing: .06em; color: var(--muted); text-transform: uppercase; }
    .mv-g b { font: 600 19px/1.3 var(--f-titulo); font-variant-numeric: tabular-nums; }
    .mv-g em { font-style: normal; display: inline-block; font-size: 11.5px; font-weight: 800; border-radius: 6px; padding: 1px 6px; margin-top: 2px; }
    .mv-g em.ok { background: color-mix(in srgb, var(--ok) 14%, transparent); color: var(--ok); }
    .mv-g em.ruim { background: color-mix(in srgb, var(--ruim) 12%, transparent); color: var(--ruim); }
    .mv-msg { border-radius: 10px; padding: 9px 11px; font-size: 12.5px; line-height: 1.4; background: color-mix(in srgb, var(--alerta) 12%, var(--surface)); }
    .mv-msg.ok { background: color-mix(in srgb, var(--ok) 10%, var(--surface)); }
    .mv-msg.ruim { background: color-mix(in srgb, var(--ruim) 9%, var(--surface)); }
    @media (max-width: 1100px) {
      .ad-row { grid-template-columns: 18px 5px 1fr 110px; }
      .ad-row .mts { grid-column: 3 / -1; display: grid !important; grid-template-columns: repeat(4, 1fr); gap: 8px 14px; }
      .ad-row .mts .ad-m { text-align: left; }
      .mv-hero { grid-template-columns: auto 1fr; } .mv-hero .mv-dica { grid-column: 1 / -1; }
    }
    @media (max-width: 640px) {
      .ad-row { grid-template-columns: 14px 5px 1fr; padding: 12px 14px; }
      .ad-row .sp { display: none; }
      .ad-row .mts { grid-column: 1 / -1; display: grid !important; grid-template-columns: repeat(3, 1fr); gap: 8px; }
      .ad-row .mts .ad-m { text-align: left; }
      .ad-sub { margin-left: 10px; }
      .ad-k .vl { font-size: 28px; }
      .mv-hero { grid-template-columns: 1fr; justify-items: start; padding: 18px; }
      .ad-sel { min-width: 0; width: 100%; } .ad-fil label { flex: 1 1 140px; }
    }`;
    document.head.appendChild(s);
  }

  // ---------------- utilitários
  const diasDoMes = mes => { const [a, m] = mes.split('-').map(Number); return Array.from({ length: new Date(a, m, 0).getDate() }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`); };
  const dow = d => new Date(d + 'T12:00').getDay();
  const n1 = v => v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pctTxt = v => v == null || !isFinite(v) ? '—' : U.pct(v, 0);
  const varTxt = v => v == null || !isFinite(v) ? '<span class="vf-var neutro" title="sem base para comparar">—</span>' : `<span class="vf-var ${v > 0.005 ? 'sobe' : v < -0.005 ? 'desce' : 'neutro'}">${v > 0 ? '+' : ''}${Math.round(v * 100)}%</span>`;
  const classe = v => v == null ? 'neutro' : v >= 1 ? 'ok' : v >= 0.85 ? 'alerta' : 'ruim';
  const corCl = c => ({ ok: 'var(--ok)', alerta: 'var(--alerta)', ruim: 'var(--ruim)', neutro: 'var(--muted)' })[c];
  const curto = n => (w => w.length > 1 ? w[0] + ' ' + w[w.length - 1] : w[0])(String(n).split(' '));
  const varia = (a, b) => (a == null || b == null || !b) ? null : a / b - 1;
  const desloca = (c, m) => { const [a, mm] = c.split('-').map(Number); const d = new Date(a, mm - 1 + m, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };

  // ---------------- contexto comum (dados, travas por perfil, metas, ritmo)
  async function contexto(App, k) {
    const [vds, lojasT, inds, vendsCad, par, metasT] = await Promise.all([Dados.vendas(), Dados.lojas(), Dados.indicadores(), Dados.vendedores(), Dados.parametros(), DB.listar('metas')]);
    const sess = DB.sessao || {}, F = App.filtros;
    if (!vds.length) return { vazio: true };
    const travaLoja = !App.pode('admin') ? sess.loja_id : null;
    let travaVend = null;
    if (App.papel === 'vendedor') {
      const v = vendsCad.find(x => x.perfil_id === sess.id) || vendsCad.find(x => sess.nome_vendas && U.norm(x.nome) === U.norm(sess.nome_vendas));
      travaVend = v ? v.nome : (sess.nome_vendas || '__ninguem__');
    }
    const base = vds.filter(v => (!travaLoja || v.loja_id === travaLoja) && (!travaVend || U.norm(v.vendedor) === U.norm(travaVend)));
    if (!base.length) return { semVinculo: true };
    const meses = [...new Set(base.map(v => v.dia.slice(0, 7)))].sort();
    if (!meses.includes(F.mesAD)) F.mesAD = meses[meses.length - 1];
    const mes = F.mesAD, ano = mes.slice(0, 4);
    const lojas = lojasT.filter(l => base.some(v => v.loja_id === l.id));
    const ordemInd = c => { const i = inds.find(x => x.codigo === c); return i ? i.ordem : 99; };
    const cods = [...new Set(base.filter(v => v.dia.startsWith(ano)).map(v => v.indicador))].filter(c => c !== 'OUTROS')
      .sort((a, b) => (PLANOS.includes(b) - PLANOS.includes(a)) || ordemInd(a) - ordemInd(b));
    const mig = par.controle_com_migracao !== false;
    const nomeInd = c => c === TOT ? 'Total de planos' : c === 'FAT' ? 'Faturamento' : c === 'PORTAB' ? 'Portabilidade' : c === 'CONTROLE' && mig ? 'Controle + migração' : (inds.find(i => i.codigo === c) || {}).nome || ({ CHIP: 'Chip avulso' }[c] || U.titulo(c));
    const corInd = c => COR_FIXA[c] || COR[(Math.max(1, ordemInd(c)) - 1) % COR.length];
    // medidas: TOT = planos; FAT = receita contratada (R$) dos planos; PORTAB = portabilidades em Pós/Controle; CONTROLE inclui migração (parâmetro)
    const codesReal = c => c === TOT ? PLANOS : c === 'CONTROLE' && mig ? ['CONTROLE', 'MIGRACAO'] : [c];
    const qt = (arr, c) => c === 'FAT' ? U.soma(arr.filter(v => PLANOS.includes(v.indicador) || v.indicador === 'PRE'), v => v.receita_contratada || 0)
      : c === 'PORTAB' ? U.soma(arr.filter(v => PLANOS.includes(v.indicador) && v.movimento === 'Portabilidade'), v => v.qtd)
      : U.soma(arr.filter(v => codesReal(c).includes(v.indicador)), v => v.qtd);
    const dinheiro = c => c === 'FAT';
    const fmtV = (c, v) => v == null ? '—' : dinheiro(c) ? U.reais(v, 0) : U.int(v);
    const fmtD = (c, v) => v == null || !isFinite(v) ? '—' : dinheiro(c) ? U.reais(v, 0) : n1(v);
    // até que dia há venda (para comparar "até o mesmo dia")
    const ultimoDia = m => { const ds = base.filter(v => v.dia.startsWith(m)).map(v => v.dia).sort(); return ds.length ? ds[ds.length - 1] : null; };
    const real = (m, c, f, ateDia) => { const xs = base.filter(v => v.dia.startsWith(m) && (!f || f(v)) && (!ateDia || +v.dia.slice(8) <= ateDia)); return xs.length ? qt(xs, c) : null; };
    const metaDe = (m, c, lojaId, vendNome) => {
      const ms = metasT.filter(x => x.competencia === m), codes = c === TOT ? PLANOS : [c];
      const casa = x => c === 'FAT' ? !String(x.indicador).includes(':') && x.receita != null && x.receita !== '' : c === 'PORTAB' ? String(x.indicador).startsWith('PORTAB:') && x.qtd != null : codes.includes(x.indicador) && x.qtd != null && x.qtd !== '';
      const val = x => +(c === 'FAT' ? x.receita : x.qtd) || 0;
      if (vendNome) { const cad = vendsCad.find(v => U.norm(v.nome) === U.norm(vendNome)); if (!cad) return null; const xs = ms.filter(x => x.vendedor_id === cad.id && casa(x)); return xs.length ? U.soma(xs, val) : null; }
      const xs = ms.filter(x => !x.vendedor_id && casa(x) && (lojaId ? x.loja_id === lojaId : lojas.some(l => l.id === x.loja_id)));
      return xs.length ? U.soma(xs, val) : null;
    };
    const semana = par.dias_semana || [1, 2, 3, 4, 5, 6];
    const dias = diasDoMes(mes), uteis = dias.filter(d => semana.includes(dow(d)));
    const hoje = U.hoje(), emCurso = hoje.startsWith(mes);
    const corte = emCurso ? hoje : dias[dias.length - 1];
    const uteisPassados = Math.max(1, uteis.filter(d => d <= corte).length), restantes = uteis.length - uteis.filter(d => d <= corte).length;
    const diaRef = emCurso ? +(ultimoDia(mes) || hoje).slice(8) : null;
    const proj = v => v == null ? null : emCurso ? v / uteisPassados * uteis.length : v;
    const acum = (a, c, f, ateMes) => { let t = 0, ok = false; for (let m = 1; m <= ateMes; m++) { const x = real(`${a}-${String(m).padStart(2, '0')}`, c, f); if (x != null) { t += x; ok = true; } } return ok ? t : null; };
    // indicador completo para um recorte (f) e uma meta
    const ind = (c, f, meta) => {
      const r = real(mes, c, f) || 0, pj = proj(r);
      const bm = F.baseAD === 'dia' && emCurso;
      const vm = bm ? varia(r, real(desloca(mes, -1), c, f, diaRef)) : varia(pj, real(desloca(mes, -1), c, f));
      const va = bm ? varia(r, real(desloca(mes, -12), c, f, diaRef)) : varia(pj, real(desloca(mes, -12), c, f));
      const ac = acum(ano, c, f, +mes.slice(5)), vac = varia(ac, acum(String(+ano - 1), c, f, +mes.slice(5)));
      const at = meta ? r / meta : null, atp = meta ? pj / meta : null;
      const nec = meta && emCurso && restantes > 0 ? Math.max(0, meta - r) / restantes : null;
      const ritmo = r / uteisPassados, metaDia = meta ? meta / uteis.length : null;
      const hist = [-5, -4, -3, -2, -1].map(i => real(desloca(mes, i), c, f) || 0);
      return { c, r, pj, meta, at, atp, vm, va, ac, vac, nec, ritmo, metaDia, hist };
    };
    return { F, sess, base, meses, mes, ano, lojas, lojasT, vendsCad, metasT, cods, nomeInd, corInd, qt, fmtV, fmtD, mig, real, metaDe, semana, dias, uteis, emCurso, corte, uteisPassados, restantes, proj, ind, travaLoja, travaVend };
  }

  function vazio(el, App, X) {
    if (X.vazio) el.innerHTML = `<div class="cartao vazio"><h2>Sem vendas importadas</h2><p>${App.pode('admin') ? 'Importe o Demonstrativo de Vendas do sistema da loja (pode ser vários meses de uma vez).' : 'Assim que as vendas forem importadas, seu acompanhamento aparece aqui.'}</p>${App.pode('admin') ? '<a class="btn pri" href="#importar">Importar dados</a>' : ''}</div>`;
    else el.innerHTML = '<div class="cartao vazio"><h2>Nada para mostrar ainda</h2><p>Não há vendas ligadas ao seu usuário. Peça ao empresário para ligar seu acesso ao seu nome em Cadastros › Equipe.</p></div>';
  }

  // faixa de meses
  function faixaMeses(X) {
    const { ano, mes, meses, real } = X, mx = Math.max(1, ...meses.filter(x => x.startsWith(ano)).map(x => real(x, TOT) || 0));
    return `<div class="vf-meses" id="meses"><span class="vf-ano">${ano}</span>${Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`).map((c, i) => { const v = real(c, TOT); return `<button class="vf-mes ${c === mes ? 'ativo' : ''}" data-c="${c}" ${v == null ? 'disabled' : ''} title="${v == null ? 'sem vendas importadas' : v + ' planos'}"><i style="height:${v == null ? 3 : Math.max(4, v / mx * 22)}px"></i>${U.MES_CURTO[i]}</button>`; }).join('')}${meses.some(m => m < ano + '-01') ? `<button class="vf-mes" data-c="${meses.filter(m => m < ano + '-01').pop()}" title="ano anterior">‹ ${+ano - 1}</button>` : ''}</div>`;
  }
  const notaMes = X => `${U.compLonga(X.mes)} · ${X.emCurso ? `${X.uteisPassados} de ${X.uteis.length} dias úteis · faltam ${X.restantes}` : `mês fechado · ${X.uteis.length} dias úteis`}${X.metasT.some(m => m.competencia === X.mes) ? '' : ' · <b>metas do mês ainda não lançadas</b> (Cadastros › Metas)'}`;
  const ligarMeses = (el, X, re) => el.querySelectorAll('#meses .vf-mes').forEach(b => b.onclick = () => { X.F.mesAD = b.dataset.c; re(); });

  // =========================================================== 1. PAINEL DO MÊS
  async function painel(el, { App }) {
    css(); VF.css();
    const X = await contexto(App); if (X.vazio || X.semVinculo) return vazio(el, App, X);
    const { F, mes, lojas, cods, nomeInd, corInd, ind, metaDe, base, emCurso } = X;
    F.baseAD = F.baseAD || 'proj'; F.ordAD = F.ordAD || 'venda'; F.abAD = F.abAD || new Set();
    const temMeta = c => metaDe(mes, c, X.travaLoja || null, null);
    const LIN = [...['FAT', 'PORTAB'].filter(c => c === 'FAT' ? X.real(mes, c) || temMeta(c) : temMeta(c)), ...cods.filter(c => !(X.mig && c === 'MIGRACAO') && (X.real(mes, c) || X.real(desloca(mes, -1), c) || temMeta(c))), TOT];
    // ---- acelerador de atingimento (meta total de faturamento do grupo)
    const acel = () => {
      const RG = CATALOGO.REGRAS_TIM, oF = tot('FAT');
      if (!oF.meta) return '';
      const mNow = RG.multiplicador(oF.at), mPj = RG.multiplicador(oF.atp);
      const prods = ['POS', 'CONTROLE', 'DADOS', 'FIXO'].map(c => ({ c, o: tot(c) })).filter(x => x.o.meta);
      const ref = emCurso ? oF.atp : oF.at, cl = ref >= 1 ? 'ok' : ref >= 0.8 ? 'alerta' : 'ruim';
      return `<div class="ad-card ad-acel"><h3>Meta de faturamento · acelerador de atingimento<small>${X.travaLoja ? 'sua loja' : parcial('FAT') ? 'só lojas com meta lançada: ' + parcial('FAT').map(l => U.esc(l.nome)).join(', ') : 'grupo econômico (todas as lojas)'} · receita contratada dos planos vendidos</small></h3>
        <div class="ad-acel-g">
          <div class="ad-acel-n"><span>Realizado</span><b>${U.reais(oF.r, 0)}</b><small>de ${U.reais(oF.meta, 0)} · <b style="color:${corCl(classe(oF.at))}">${pctTxt(oF.at)}</b></small></div>
          ${emCurso ? `<div class="ad-acel-n"><span>Se seguir assim</span><b>${U.reais(oF.pj, 0)}</b><small><b style="color:${corCl(classe(oF.atp))}">${pctTxt(oF.atp)}</b> da meta</small></div>` : ''}
          <div class="ad-acel-n"><span>Multiplicador ${emCurso ? 'projetado' : 'do mês'}</span><b style="color:${corCl(cl)}">${(emCurso ? mPj : mNow) ? (emCurso ? mPj : mNow).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : 'sem acelerador'}</b><small>${emCurso ? `hoje: ${mNow ? mNow.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : 'abaixo de 80%'}` : ''}${emCurso && oF.nec != null ? ` · faltam ${U.reais(Math.max(0, oF.meta - oF.r), 0)} (${U.reais(oF.nec, 0)}/dia)` : ''}</small></div>
        </div>
        <div class="ad-acel-bar"><i style="width:${Math.min(100, (ref || 0) / 1.1 * 100)}%;background:${corCl(cl)}"></i><u style="left:${80 / 1.1}%" title="80%: começa o acelerador"></u><u style="left:${100 / 1.1}%" title="100%"></u><em style="left:${80 / 1.1}%">80%</em><em style="left:${100 / 1.1}%">100%</em></div>
        ${prods.length ? `<div class="ad-acel-p"><span class="rot">Gross mínimo (80% de cada produto)</span>${prods.map(({ c, o }) => { const v = emCurso ? o.atp : o.at; return `<span class="ad-pill ${v >= RG.gross_min_acelerador ? 'ok' : 'ruim'}">${U.esc(nomeInd(c))}: ${U.int(emCurso ? o.pj : o.r)} de ${U.int(o.meta)} · ${pctTxt(v)} ${v >= RG.gross_min_acelerador ? '✓' : '✗ perde o acelerador do produto'}</span>`; }).join('')}</div>` : ''}
        <p class="ad-nota" style="margin:8px 0 0">Faixas da TIM: 80% paga multiplicador 0,15; 90% → 0,35; 100% → 0,60; 105% ou mais → 0,65. A TIM também soma a recarga do pré em até 3 dias, que o relatório de vendas não traz.</p></div>`;
    };
    const fLoja = id => v => v.loja_id === id;
    const vendsDe = idLoja => [...new Set(base.filter(v => v.dia.startsWith(mes) && (!idLoja || v.loja_id === idLoja)).map(v => v.vendedor))];
    const ordenar = arr => arr.sort((a, b) => F.ordAD === 'ating' ? (b.at ?? -1) - (a.at ?? -1) : F.ordAD === 'nome' ? a.nome.localeCompare(b.nome) : b.r - a.r);
    // quando só algumas lojas têm meta do indicador, o total compara só essas lojas (senão o % fica distorcido)
    const lojasMeta = c => X.travaLoja ? [] : lojas.filter(l => metaDe(mes, c, l.id, null) != null);
    const parcial = c => { const lm = lojasMeta(c); return lm.length && lm.length < lojas.length ? lm : null; };
    const tot = c => { const lm = parcial(c); return ind(c, lm ? v => lm.some(l => l.id === v.loja_id) : null, metaDe(mes, c, X.travaLoja || null, null)); };

    const cartao = c => { const o = tot(c), cl = classe(o.atp);
      return `<div class="ad-k" style="--c:${corInd(c)}"><div class="nm"><i></i>${U.esc(nomeInd(c))}</div><div class="vl">${U.int(o.r)}</div>
        <div class="ln">${o.meta ? `<span class="ad-pill ${cl}" title="real ÷ meta">${pctTxt(o.at)}</span>` : '<span class="ad-pill neutro">sem meta</span>'}
        <span>${emCurso ? 'proj ' + U.int(o.pj) : o.meta ? 'meta ' + U.int(o.meta) : 'fechado'}</span>${varTxt(o.vm)}</div></div>`; };

    const spark = o => { const mx = Math.max(1, ...o.hist, o.pj); return `<div class="sp" title="5 meses anteriores e o mês atual (claro = projeção)">${o.hist.map(v => `<i style="height:${Math.max(2, v / mx * 100)}%"></i>`).join('')}<i class="at" style="height:${Math.max(2, o.pj / mx * 100)}%"><b style="height:${o.pj ? o.r / o.pj * 100 : 0}%"></b></i></div>`; };
    const metricas = o => `<div class="mts" style="display:contents">
      <div class="ad-m big"><span>Real</span><b>${X.fmtV(o.c, o.r)}</b></div>
      <div class="ad-m"><span>Projeção</span><b>${emCurso ? X.fmtV(o.c, o.pj) : '—'}</b></div>
      <div class="ad-m"><span>Meta</span><b>${o.meta ? X.fmtV(o.c, o.meta) : '—'}</b></div>
      <div class="ad-m"><span>% Ating.</span><b style="color:${corCl(classe(o.atp))}">${pctTxt(o.at)}</b></div>
      <div class="ad-m"><span>Var. mês</span><b>${varTxt(o.vm)}</b></div>
      <div class="ad-m x2"><span>Var. ano</span><b>${varTxt(o.va)}</b></div>
      <div class="ad-m x2"><span>Acum. ano</span><b>${o.ac == null ? '—' : X.fmtV(o.c, o.ac)}</b><small>${o.vac == null ? 'sem ' + (+X.ano - 1) : varTxt(o.vac) + ' vs ' + (+X.ano - 1)}</small></div>
      <div class="ad-m"><span>Nec/dia</span><b>${o.nec == null ? '—' : X.fmtD(o.c, o.nec)}</b></div></div>`;
    const linha = (key, cor, titulo, sub, o, abre, filhos) => `<div class="ad-row ${F.abAD.has(key) ? 'aberto' : ''}" data-k="${U.esc(key)}" style="--c:${cor};${abre ? '' : 'cursor:default'}">
        <span class="car">${abre ? '▶' : ''}</span><span class="fx"></span><div class="tt">${titulo}${sub ? `<small>${sub}</small>` : ''}</div>${spark(o)}${metricas(o)}</div>
      ${abre && F.abAD.has(key) ? `<div class="ad-sub">${filhos()}</div>` : ''}`;

    const vendRows = (c, idLoja, chave) => {
      const vs = ordenar(vendsDe(idLoja).map(n => ({ nome: n, ...ind(c, v => v.vendedor === n && (!idLoja || v.loja_id === idLoja), metaDe(mes, c, null, n)) }))).filter(o => o.r || o.meta);
      if (!vs.length) return '<p class="ad-nota" style="margin:4px 0">Sem vendas neste mês.</p>';
      return vs.map((o, i) => linha(chave + '|' + o.nome, corInd(c), `<span class="ad-pos">${i + 1}</span>${U.esc(curto(o.nome))}`, o.meta ? '' : 'sem meta individual', o, false)).join('');
    };
    const lojaRows = c => {
      if (X.travaLoja || lojas.length === 1) return vendRows(c, X.travaLoja || lojas[0].id, c);
      const ls = ordenar(lojas.map(l => ({ nome: l.nome, id: l.id, ...ind(c, fLoja(l.id), metaDe(mes, c, l.id, null)) })));
      return ls.map((o, i) => linha(c + '|' + o.id, corInd(c), `<span class="ad-pos">${i + 1}</span>${U.esc(o.nome)}`, 'clique para abrir os vendedores', o, true, () => vendRows(c, o.id, c + '|' + o.id))).join('');
    };
    const multi = !X.travaLoja && lojas.length > 1;

    el.innerHTML = `<div class="ad">
      ${faixaMeses(X)}
      <p class="ad-nota" style="margin:0">${notaMes(X)}</p>
      <div class="ad-fil">
        <label>Base da variação<select class="ad-sel" id="selBase">
          <option value="proj" ${F.baseAD === 'proj' ? 'selected' : ''}>Projeção vs mês fechado</option>
          <option value="dia" ${F.baseAD === 'dia' ? 'selected' : ''}>Real vs até o mesmo dia</option></select></label>
        <label>Ordenar por<select class="ad-sel" id="selOrd">
          <option value="venda" ${F.ordAD === 'venda' ? 'selected' : ''}>Ranking de venda</option>
          <option value="ating" ${F.ordAD === 'ating' ? 'selected' : ''}>% de atingimento</option>
          <option value="nome" ${F.ordAD === 'nome' ? 'selected' : ''}>Nome</option></select></label>
        ${App.pode('admin') ? '<a class="btn peq" href="#cadastros/metas" style="margin-left:auto">Lançar metas</a>' : ''}
      </div>
      ${acel()}
      <div class="ad-cab"><h2>Abertura por indicador<small>${multi ? 'clique no indicador para abrir por loja e na loja para ver os vendedores' : 'clique no indicador para ver os vendedores'}</small></h2>
        <button class="btn peq" id="btTodos">${LIN.every(c => F.abAD.has(c)) ? 'Fechar todos' : 'Abrir todos'}</button></div>
      <div class="ad-ab" id="ab">${LIN.map(c => linha(c, corInd(c), U.esc(nomeInd(c)), (c === 'FAT' ? 'receita contratada · ' : '') + (parcial(c) ? 'total só de ' + parcial(c).map(l => U.esc(l.nome)).join(', ') + ' (lojas com meta)' : multi ? 'ranking por loja' : 'ranking dos vendedores'), tot(c), true, () => lojaRows(c))).join('')}</div>
      <p class="ad-nota" style="margin:0">Projeção = ritmo por dia útil × dias úteis do mês. % Ating. = real ÷ meta (a cor segue a projeção: verde fecha a meta, amarelo chega a 85%, vermelho abaixo). Nec/dia = quanto falta ÷ dias úteis restantes. Var. mês e ano: ${F.baseAD === 'dia' ? 'real até o mesmo dia do mês anterior e do ano anterior' : 'projeção contra o mês anterior fechado e o mesmo mês do ano anterior'}. Planos = Controle, Pós, Migração, Fibra e Upgrade.</p>

      <div class="ad-card"><h3>Histórico de vendas ${X.ano}<small id="hSub"></small></h3>
        ${multi ? `<div class="ad-chips" id="hLoja" style="margin-bottom:8px"><span class="rot">Loja</span><button class="ad-chip ${!F.lojaHI ? 'ativo' : ''}" data-l=""><i></i>Todas as lojas</button>${lojas.map(l => `<button class="ad-chip ${F.lojaHI === l.id ? 'ativo' : ''}" data-l="${l.id}"><i></i>${U.esc(l.nome)}</button>`).join('')}</div>` : ''}
        <div class="ad-chips" id="hInd"><span class="rot">Indicador</span>${[TOT, ...cods].map(x => `<button class="ad-chip ${x === F.indHI ? 'ativo' : ''}" data-i="${x}" style="--c:${corInd(x)}"><i></i>${U.esc(nomeInd(x))}</button>`).join('')}</div>
        <div id="gHist" style="margin-top:10px"></div>
        <div class="ad-leg" id="hLeg"></div></div>
      <div class="ad-card"><h3>Histórico por vendedor<small id="hvSub"></small></h3><div class="ad-tw"><table class="ad-t ad-hv" id="hVend"></table></div></div>
    </div>`;

    // ---- histórico do ano (barras) e por vendedor
    if (![TOT, ...cods].includes(F.indHI)) F.indHI = TOT;
    if (F.lojaHI && !lojas.some(l => l.id === F.lojaHI)) F.lojaHI = '';
    const hc = F.indHI, hl = X.travaLoja || F.lojaHI || '', hcor = corInd(hc);
    const fH = v => !hl || v.loja_id === hl;
    const mesesH = Array.from({ length: 12 }, (_, i) => `${X.ano}-${String(i + 1).padStart(2, '0')}`).filter(m => m <= X.meses[X.meses.length - 1]);
    const ptsH = mesesH.map(m => ({ m, q: X.real(m, hc, fH), meta: metaDe(m, hc, hl || null, null) }));
    barrasMes(el.querySelector('#gHist'), ptsH, hcor, mes);
    const totH = U.soma(ptsH, p => p.q || 0), comV = ptsH.filter(p => p.q != null);
    el.querySelector('#hSub').textContent = `${nomeInd(hc)} · ${hl ? (lojas.find(l => l.id === hl) || {}).nome : 'todas as lojas'} · acumulado ${U.int(totH)} · média ${n1(comV.length ? totH / comV.length : 0)} por mês`;
    el.querySelector('#hLeg').innerHTML = `<span><i style="background:${hcor}"></i>Mês selecionado</span><span><i style="background:${hcor};opacity:.45"></i>Demais meses</span>${ptsH.some(p => p.meta) ? '<span><i class="lm"></i>Meta do mês</span>' : ''}<span>Variação sobre o mês anterior embaixo de cada barra.</span>`;
    // por vendedor: linhas = vendedores que venderam no ano, colunas = meses
    const anoH = base.filter(v => v.dia.startsWith(X.ano) && fH(v));
    const vendH = [...new Set(anoH.map(v => v.vendedor))].map(n => ({ n, vs: mesesH.map(m => X.real(m, hc, v => v.vendedor === n && fH(v)) || 0) })).map(o => ({ ...o, t: U.soma(o.vs, x => x) })).filter(o => o.t).sort((a, b) => b.t - a.t);
    const mxV = Math.max(1, ...vendH.flatMap(o => o.vs));
    const celH = q => q ? `background:color-mix(in srgb, ${hcor} ${Math.round(12 + q / mxV * 70)}%, var(--surface));color:${q / mxV > 0.55 ? '#fff' : 'var(--ink)'}` : 'color:var(--faint)';
    const idxM = mesesH.indexOf(mes);
    el.querySelector('#hvSub').textContent = `${nomeInd(hc)} · ${vendH.length} vendedores · ordenado pelo acumulado do ano`;
    el.querySelector('#hVend').innerHTML = `<thead><tr><th>Vendedor</th>${mesesH.map(m => `<th style="${m === mes ? 'color:var(--ink)' : ''}">${U.MES_CURTO[+m.slice(5) - 1]}</th>`).join('')}<th>Acum.</th><th>Média</th><th>Var. mês</th></tr></thead><tbody>
      ${vendH.map((o, i) => { const ativos = o.vs.filter(Boolean).length; return `<tr><td><span class="ad-pos">${i + 1}</span>${U.esc(curto(o.n))}</td>${o.vs.map((q, j) => `<td style="text-align:center;font-weight:750;${celH(q)};${mesesH[j] === mes ? 'outline:2px solid var(--ink);outline-offset:-2px' : ''}">${q || '·'}</td>`).join('')}<td><b>${U.int(o.t)}</b></td><td>${n1(ativos ? o.t / ativos : 0)}</td><td>${idxM > 0 ? varTxt(varia(o.vs[idxM], o.vs[idxM - 1])) : '—'}</td></tr>`; }).join('')}
      <tr class="total"><td>Total</td>${mesesH.map((m, j) => `<td style="text-align:center">${U.int(U.soma(vendH, o => o.vs[j]))}</td>`).join('')}<td>${U.int(U.soma(vendH, o => o.t))}</td><td></td><td>${idxM > 0 ? varTxt(varia(U.soma(vendH, o => o.vs[idxM]), U.soma(vendH, o => o.vs[idxM - 1]))) : '—'}</td></tr></tbody>`;

    const re = () => painel(el, { App });
    el.querySelectorAll('#hInd button').forEach(b => b.onclick = () => { F.indHI = b.dataset.i; const y = scrollY; re().then(() => scrollTo(0, y)); });
    el.querySelectorAll('#hLoja button').forEach(b => b.onclick = () => { F.lojaHI = b.dataset.l; const y = scrollY; re().then(() => scrollTo(0, y)); });
    ligarMeses(el, X, re);
    el.querySelector('#selBase').onchange = e => { F.baseAD = e.target.value; re(); };
    el.querySelector('#selOrd').onchange = e => { F.ordAD = e.target.value; re(); };
    el.querySelector('#btTodos').onclick = () => { const todos = LIN.every(c => F.abAD.has(c)); LIN.forEach(c => todos ? F.abAD.delete(c) : F.abAD.add(c)); re(); };
    el.querySelectorAll('.ad-row').forEach(r => r.onclick = e => {
      if (!r.querySelector('.car').textContent) return;
      const k = r.dataset.k; F.abAD.has(k) ? F.abAD.delete(k) : F.abAD.add(k); const y = scrollY; re().then(() => scrollTo(0, y));
    });
  }

  // =========================================================== 2. VENDA DIÁRIA E CONVERSÃO
  function barrasDia(el, pts, media, metaDia, cor) {
    const W = Math.max(320, el.clientWidth || 800), H = 300, m = { l: 34, r: 78, t: 24, b: 28 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b, mx = Math.max(5, ...pts.map(p => p.q), metaDia || 0, media) * 1.15;
    const passo = Math.pow(10, Math.floor(Math.log10(mx))) * (mx / Math.pow(10, Math.floor(Math.log10(mx))) > 5 ? 2 : 1) / 2 || 1;
    const y = v => m.t + ih - v / mx * ih, bw = iw / Math.max(1, pts.length);
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="vendas por dia">`;
    for (let v = 0; v <= mx; v += passo) s += `<line x1="${m.l}" x2="${m.l + iw}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end" style="font:500 11px var(--f-corpo);fill:var(--muted)">${Math.round(v)}</text>`;
    pts.forEach((p, i) => {
      const x = m.l + i * bw + bw * 0.16, w = bw * 0.68, h = p.q / mx * ih;
      const dica = `<b>${DS[dow(p.d)]} ${p.d.slice(8)}/${p.d.slice(5, 7)}</b><br>Vendas: ${p.q}${metaDia ? `<br>Meta do dia: ${n1(metaDia)}<br>Atingimento: ${pctTxt(p.q / metaDia)}` : ''}`;
      s += `<rect x="${x}" y="${y(p.q)}" width="${w}" height="${Math.max(0, h)}" rx="${Math.min(5, w / 3)}" fill="${cor}" opacity="${dow(p.d) === 6 ? .55 : 1}" data-dica="${U.esc(dica)}"/>`;
      if (bw > 15) s += `<text x="${x + w / 2}" y="${y(p.q) - 6}" text-anchor="middle" style="font:700 ${bw > 30 ? 13 : 10.5}px var(--f-titulo);fill:var(--ink);paint-order:stroke;stroke:var(--surface);stroke-width:4px">${p.q}</text>`;
      if (bw > 13 || i % 2 === 0) s += `<text x="${x + w / 2}" y="${H - 8}" text-anchor="middle" style="font:500 11px var(--f-corpo);fill:var(--muted)">${+p.d.slice(8)}</text>`;
    });
    if (metaDia) s += `<line x1="${m.l}" x2="${m.l + iw}" y1="${y(metaDia)}" y2="${y(metaDia)}" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="2 4"/><text x="${m.l + iw + 6}" y="${y(metaDia) + (Math.abs(y(metaDia) - y(media)) < 16 && metaDia > media ? -4 : 4)}" style="font:600 12px var(--f-corpo);fill:var(--muted)">meta ${n1(metaDia)}</text>`;
    s += `<line x1="${m.l}" x2="${m.l + iw}" y1="${y(media)}" y2="${y(media)}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="7 4"/><text x="${m.l + iw + 6}" y="${y(media) + (metaDia && Math.abs(y(metaDia) - y(media)) < 16 && metaDia <= media ? -4 : metaDia && Math.abs(y(metaDia) - y(media)) < 16 ? 14 : 4)}" style="font:700 12px var(--f-corpo);fill:var(--ink)">méd ${n1(media)}</text>`;
    el.innerHTML = s + '</svg>'; G.ligarDicas(el);
  }

  function barrasMes(el, pts, cor, mesSel) {
    const W = Math.max(320, el.clientWidth || 800), H = 290, m = { l: 36, r: 12, t: 26, b: 44 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b, mx = Math.max(5, ...pts.map(p => Math.max(p.q || 0, p.meta || 0))) * 1.15;
    const ex = Math.pow(10, Math.floor(Math.log10(mx))), passo = mx / ex > 5 ? ex : mx / ex > 2 ? ex / 2 : ex / 5;
    const y = v => m.t + ih - v / mx * ih, bw = iw / Math.max(1, pts.length);
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="histórico de vendas por mês">`;
    for (let v = 0; v <= mx; v += passo) s += `<line x1="${m.l}" x2="${m.l + iw}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end" style="font:500 11px var(--f-corpo);fill:var(--muted)">${Math.round(v)}</text>`;
    pts.forEach((p, i) => {
      const x = m.l + i * bw + bw * 0.18, w = bw * 0.64, q = p.q || 0, ant = i ? pts[i - 1].q : null, vr = varia(p.q, ant);
      const dica = `<b>${U.compLonga(p.m)}</b><br>Vendas: ${p.q == null ? 'sem dados' : U.int(q)}${p.meta ? `<br>Meta: ${U.int(p.meta)} (${pctTxt(q / p.meta)})` : ''}${vr != null ? `<br>Contra o mês anterior: ${vr > 0 ? '+' : ''}${Math.round(vr * 100)}%` : ''}`;
      s += `<rect x="${x}" y="${y(q)}" width="${w}" height="${Math.max(0, q / mx * ih)}" rx="${Math.min(6, w / 4)}" fill="${cor}" opacity="${p.m === mesSel ? 1 : .45}" data-dica="${U.esc(dica)}"/>`;
      if (p.meta) s += `<line x1="${x - 3}" x2="${x + w + 3}" y1="${y(p.meta)}" y2="${y(p.meta)}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="3 3"/>`;
      if (p.q != null) s += `<text x="${x + w / 2}" y="${y(q) - 7}" text-anchor="middle" style="font:700 ${bw > 50 ? 14 : 11}px var(--f-titulo);fill:var(--ink);paint-order:stroke;stroke:var(--surface);stroke-width:4px">${U.int(q)}</text>`;
      s += `<text x="${x + w / 2}" y="${H - 26}" text-anchor="middle" style="font:${p.m === mesSel ? 800 : 500} 12px var(--f-corpo);fill:${p.m === mesSel ? 'var(--ink)' : 'var(--muted)'}">${U.MES_CURTO[+p.m.slice(5) - 1]}</text>`;
      if (vr != null && bw > 34) s += `<text x="${x + w / 2}" y="${H - 9}" text-anchor="middle" style="font:700 11px var(--f-corpo);fill:${vr > 0.005 ? 'var(--ok)' : vr < -0.005 ? 'var(--ruim)' : 'var(--muted)'}">${vr > 0 ? '+' : ''}${Math.round(vr * 100)}%</text>`;
    });
    el.innerHTML = s + '</svg>'; G.ligarDicas(el);
  }

  async function diaria(el, { App }) {
    css(); VF.css();
    const X = await contexto(App); if (X.vazio || X.semVinculo) return vazio(el, App, X);
    const { F, mes, ano, lojas, cods, nomeInd, corInd, qt, base, dias, semana, metaDe, uteis, corte, emCurso } = X;
    if (F.lojaDD && !lojas.some(l => l.id === F.lojaDD)) F.lojaDD = '';
    const lojaSel = X.travaLoja || F.lojaDD || '';
    const LIN = [TOT, ...cods];
    if (!LIN.includes(F.indDD)) F.indDD = TOT;
    const c = F.indDD, cor = corInd(c);
    const doMes = base.filter(v => v.dia.startsWith(mes) && (!lojaSel || v.loja_id === lojaSel));
    const meta = metaDe(mes, c, lojaSel || null, null), metaDia = meta ? meta / uteis.length : null;
    const ultimo = doMes.map(v => v.dia).sort().pop() || corte;
    const pts = dias.filter(d => d <= (emCurso ? ultimo : dias[dias.length - 1]) && (semana.includes(dow(d)) || qt(doMes.filter(v => v.dia === d), c))).map(d => ({ d, q: qt(doMes.filter(v => v.dia === d), c) }));
    const ptsU = pts.filter(p => semana.includes(dow(p.d))), media = ptsU.length ? U.soma(ptsU, p => p.q) / ptsU.length : 0;
    const melhor = pts.reduce((a, p) => p.q > (a ? a.q : -1) ? p : a, null);
    const bateu = metaDia ? ptsU.filter(p => p.q >= metaDia).length : null;

    // conversão
    const LINHAS = [...PLANOS, 'PRE', 'CHIP'];
    const conv = arr => {
      const pl = qt(arr, TOT), linhas = U.soma(arr.filter(v => LINHAS.includes(v.indicador)), v => v.qtd);
      const plA = arr.filter(v => PLANOS.includes(v.indicador));
      return { pl, linhas, conv: linhas ? pl / linhas : null,
        port: pl ? U.soma(plA.filter(v => v.movimento === 'Portabilidade'), v => v.qtd) / pl : null,
        mig: pl ? qt(arr, 'MIGRACAO') / pl : null,
        app: pl ? U.soma(plA, v => v.app) / pl : null,
        esim: pl ? U.soma(plA, v => v.esim) / pl : null,
        ticket: pl ? U.soma(plA, v => v.receita_contratada) / pl : null,
        ap: qt(arr, 'APARELHO'), apPorPl: pl ? qt(arr, 'APARELHO') / pl : null };
    };
    const C = conv(doMes), Cant = conv(base.filter(v => v.dia.startsWith(desloca(mes, -1)) && (!lojaSel || v.loja_id === lojaSel)));
    const dif = (a, b) => a == null || b == null ? '' : `<small>${(a - b) >= 0 ? '▲' : '▼'} ${Math.abs(Math.round((a - b) * 100))} p.p. vs mês anterior</small>`;
    const RG = CATALOGO.REGRAS_TIM;
    const cartConv = (t, v, ant, cl, sub) => `<div><span>${t}</span><b style="color:${cl ? corCl(cl) : 'var(--ink)'}">${pctTxt(v)}</b><em><i style="width:${Math.min(100, (v || 0) * 100)}%;background:${cl ? corCl(cl) : 'var(--accent)'}"></i></em>${sub ? `<small>${sub}</small>` : ''}${dif(v, ant)}</div>`;
    const linhasConv = (nome, arr) => { const o = conv(arr); return `<td>${U.esc(nome)}</td><td>${U.int(o.linhas)}</td><td>${U.int(o.pl)}</td><td><b>${pctTxt(o.conv)}</b><span class="ad-br"><i style="width:${(o.conv || 0) * 100}%;background:var(--accent)"></i></span></td><td>${pctTxt(o.port)}</td><td>${pctTxt(o.mig)}</td><td style="color:${o.app == null ? '' : o.app >= RG.app_tim_vendas_min ? 'var(--ok)' : 'var(--ruim)'}">${pctTxt(o.app)}</td><td>${o.ticket == null ? '—' : U.reais(o.ticket)}</td>`; };
    const vendsMes = [...new Set(doMes.map(v => v.vendedor))].sort((a, b) => qt(doMes.filter(v => v.vendedor === b), TOT) - qt(doMes.filter(v => v.vendedor === a), TOT));

    el.innerHTML = `<div class="ad">
      ${faixaMeses(X)}
      <p class="ad-nota" style="margin:0">${notaMes(X)}</p>
      ${!X.travaLoja && lojas.length > 1 ? `<div class="ad-chips" id="chLoja"><span class="rot">Loja</span><button class="ad-chip ${!lojaSel ? 'ativo' : ''}" data-l=""><i></i>Todas as lojas</button>${lojas.map(l => `<button class="ad-chip ${lojaSel === l.id ? 'ativo' : ''}" data-l="${l.id}"><i></i>${U.esc(l.nome)}</button>`).join('')}</div>` : ''}
      <div class="ad-chips" id="chInd"><span class="rot">Indicador</span>${LIN.map(x => `<button class="ad-chip ${x === c ? 'ativo' : ''}" data-i="${x}" style="--c:${corInd(x)}"><i></i>${U.esc(nomeInd(x))}</button>`).join('')}</div>
      <div class="ad-card"><h3>Venda diária · ${U.esc(nomeInd(c))}<small>${lojaSel ? U.esc((lojas.find(l => l.id === lojaSel) || {}).nome || '') : 'todas as lojas'} · total ${U.int(qt(doMes, c))}${meta ? ` de ${U.int(meta)} (${pctTxt(qt(doMes, c) / meta)})` : ''}${melhor && melhor.q ? ` · melhor dia ${+melhor.d.slice(8)} (${melhor.q})` : ''}${bateu != null ? ` · bateu a meta do dia em ${bateu} de ${ptsU.length} dias` : ''}</small></h3>
        <div id="gDia"></div>
        <div class="ad-leg"><span><i style="background:${cor}"></i>Segunda a sexta</span><span><i style="background:${cor};opacity:.55"></i>Sábado</span><span><i class="ln"></i>Média por dia útil (${n1(media)})</span>${metaDia ? `<span><i class="lm"></i>Meta por dia (${n1(metaDia)})</span>` : '<span>sem meta lançada para este recorte</span>'}<span>Passe o mouse na barra: quantidade, meta do dia e atingimento.</span></div></div>

      <div class="ad-card"><h3>Conversão<small>${U.compLonga(mes)} · contra o mês anterior</small></h3>
        <div class="ad-conv">
          ${cartConv('Conversão em plano', C.conv, Cant.conv, null, `${U.int(C.pl)} planos em ${U.int(C.linhas)} linhas vendidas (planos + pré + chip)`)}
          ${cartConv('Portabilidade nos planos', C.port, Cant.port)}
          ${cartConv('Migração pré → controle', C.mig, Cant.mig)}
          ${cartConv('Pelo APP TIM Vendas', C.app, Cant.app, C.app == null ? null : C.app >= RG.app_tim_vendas_min ? 'ok' : 'ruim', `mínimo ${U.pct(RG.app_tim_vendas_min, 0)} para o Canvass PDV cheio`)}
          ${cartConv('eSIM nos planos', C.esim, Cant.esim)}
          <div><span>Ticket médio do plano</span><b>${C.ticket == null ? '—' : U.reais(C.ticket)}</b><small>${Cant.ticket ? varTxt(varia(C.ticket, Cant.ticket)) + ' vs mês anterior' : ''}</small><small>${U.int(C.ap)} aparelho(s) · ${C.apPorPl == null ? '—' : n1(C.apPorPl * 100)} por 100 planos</small></div>
        </div>
        <div class="ad-tw" style="margin-top:14px"><table class="ad-t"><thead><tr><th>${!X.travaLoja && !lojaSel && lojas.length > 1 ? 'Loja / vendedor' : 'Vendedor'}</th><th>Linhas</th><th>Planos</th><th>Conversão</th><th>Portab.</th><th>Migração</th><th>APP TIM</th><th>Ticket</th></tr></thead><tbody>
          ${!X.travaLoja && !lojaSel && lojas.length > 1 ? lojas.map(l => `<tr>${linhasConv(l.nome, doMes.filter(v => v.loja_id === l.id))}</tr>`).join('') : ''}
          ${vendsMes.map(n => `<tr>${linhasConv(curto(n), doMes.filter(v => v.vendedor === n))}</tr>`).join('')}
          <tr class="total">${linhasConv('Total', doMes)}</tr></tbody></table></div>
        <p class="ad-nota" style="margin:10px 0 0">Conversão em plano = planos ÷ linhas vendidas no mês. Para conversão sobre clientes atendidos é preciso lançar o fluxo de atendimentos da loja por dia; dá para incluir esse lançamento quando quiser.</p></div>

      <div class="ad-card"><h3>Drive diário por vendedor · ${U.esc(nomeInd(c))}<small>troque o indicador lá em cima</small></h3><div class="ad-tw"><table class="ad-heat" id="heat"></table></div></div>

      <h2 class="ad-sec" style="font:600 15px var(--f-titulo);margin:6px 0 -4px;color:var(--muted);text-transform:uppercase;letter-spacing:.05em">Histórico ${ano} · ${U.esc(nomeInd(c))}</h2>
      <div class="ad-hist"><div class="vf-card"><h2>Por mês<small>tracejado = meta</small></h2><div class="grafico" id="hMes"></div></div><div class="vf-card"><h2>Conversão em plano por mês</h2><div class="grafico" id="hConv"></div></div></div>
    </div>`;

    barrasDia(el.querySelector('#gDia'), pts, media, metaDia, cor);
    // drive
    const ht = el.querySelector('#heat');
    const val = (n, d) => qt(doMes.filter(v => v.vendedor === n && v.dia === d), c);
    const nomes = [...vendsMes].sort((a, b) => qt(doMes.filter(v => v.vendedor === b), c) - qt(doMes.filter(v => v.vendedor === a), c));
    const maxC = Math.max(1, ...nomes.flatMap(n => dias.map(d => val(n, d))));
    const cel = q => { if (!q) return 'background:var(--surface-2);color:transparent'; const t = q / maxC; return `background:color-mix(in srgb, ${cor} ${Math.round(18 + t * 82)}%, var(--surface));color:${t > 0.5 ? '#fff' : 'var(--ink)'}`; };
    ht.innerHTML = `<thead><tr><th class="nm"></th>${dias.map(d => `<th>${semana.includes(dow(d)) ? +d.slice(8) : ''}</th>`).join('')}<th class="tt">Tot</th><th class="tt">Meta</th><th class="tt">%</th></tr></thead><tbody>
      ${nomes.map(n => { const t = qt(doMes.filter(v => v.vendedor === n), c), mt = metaDe(mes, c, null, n);
        return `<tr><td class="nm" title="${U.esc(n)}">${U.esc(curto(n))}</td>${dias.map(d => { const q = val(n, d); return !semana.includes(dow(d)) && !q ? '<td></td>' : `<td class="c" style="${cel(q)}" data-dica="${U.esc(`<b>${U.esc(n)}</b><br>${U.esc(nomeInd(c))}<br>${d.split('-').reverse().join('/')}: ${q}`)}">${q || ''}</td>`; }).join('')}<td class="tt">${U.int(t)}</td><td class="tt" style="color:var(--muted)">${mt ? U.int(mt) : '—'}</td><td class="tt" style="color:${corCl(classe(mt ? t / mt : null))}">${mt ? pctTxt(t / mt) : '—'}</td></tr>`; }).join('')}
      <tr><td class="nm" style="color:var(--muted)">Total</td>${dias.map(d => { const q = U.soma(nomes, n => val(n, d)); return `<td style="text-align:center;font-weight:800;color:var(--muted)">${q || ''}</td>`; }).join('')}<td class="tt">${U.int(qt(doMes, c))}</td><td></td><td></td></tr></tbody>`;
    G.ligarDicas(ht);
    // históricos
    const mesesAno = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`).filter(m => m <= X.meses[X.meses.length - 1]);
    const fl = v => !lojaSel || v.loja_id === lojaSel;
    const sH = [{ nome: 'Realizado', cor, v: mesesAno.map(m => X.real(m, c, fl)) }], mH = mesesAno.map(m => metaDe(m, c, lojaSel || null, null));
    if (mH.some(x => x != null)) sH.push({ nome: 'Meta', cor: 'var(--faint)', v: mH, tracejada: true });
    const rot = mesesAno.map(m => U.MES_CURTO[+m.slice(5) - 1]);
    G.linhas(el.querySelector('#hMes'), rot, sH, { altura: 180, fmt: v => U.int(v), fmtEixo: v => String(v), titulo: nomeInd(c) });
    G.linhas(el.querySelector('#hConv'), rot, [{ nome: 'Conversão', cor: 'var(--accent)', v: mesesAno.map(m => { const arr = base.filter(v => v.dia.startsWith(m) && fl(v)); return arr.length ? Math.round((conv(arr).conv || 0) * 100) : null; }) }], { altura: 180, fmt: v => v + '%', fmtEixo: v => v + '%', titulo: 'conversão em plano' });

    const re = () => diaria(el, { App });
    ligarMeses(el, X, re);
    el.querySelectorAll('#chLoja button').forEach(b => b.onclick = () => { F.lojaDD = b.dataset.l; re(); });
    el.querySelectorAll('#chInd button').forEach(b => b.onclick = () => { F.indDD = b.dataset.i; re(); });
  }

  // =========================================================== 3. METAS DO VENDEDOR
  function anel(v, cl) {
    const R = 54, C = 2 * Math.PI * R, f = Math.max(0, Math.min(1, v || 0));
    return `<svg viewBox="0 0 132 132" width="132" height="132" role="img" aria-label="atingimento ${pctTxt(v)}"><circle cx="66" cy="66" r="${R}" fill="none" stroke="var(--surface-3)" stroke-width="12"/>
      <circle cx="66" cy="66" r="${R}" fill="none" stroke="${corCl(cl)}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C * f} ${C}" transform="rotate(-90 66 66)"/>
      <text x="66" y="76" text-anchor="middle" style="font:700 ${v != null && v >= 1 ? 28 : 31}px var(--f-titulo);fill:${corCl(cl)}">${pctTxt(v)}</text></svg>`;
  }

  async function metas(el, { App }) {
    css(); VF.css();
    const X = await contexto(App); if (X.vazio || X.semVinculo) return vazio(el, App, X);
    const { F, mes, lojas, cods, nomeInd, corInd, ind, metaDe, base, emCurso, restantes, uteis, uteisPassados, fmtV, fmtD } = X;
    F.modoMV = F.modoMV || 'proj';
    if (F.lojaMV && !lojas.some(l => l.id === F.lojaMV)) F.lojaMV = '';
    const lojaSel = X.travaLoja || F.lojaMV || '';
    const vendsLoja = [...new Set(base.filter(v => v.dia.startsWith(mes) && (!lojaSel || v.loja_id === lojaSel)).map(v => v.vendedor))].sort();
    if (F.vendMV && !vendsLoja.includes(F.vendMV)) F.vendMV = '';
    const vendSel = X.travaVend ? (vendsLoja[0] || X.travaVend) : (lojaSel ? F.vendMV : '');
    const f = v => (!lojaSel || v.loja_id === lojaSel) && (!vendSel || v.vendedor === vendSel);
    const metaR = c => vendSel ? metaDe(mes, c, null, vendSel) : metaDe(mes, c, lojaSel || null, null);
    const modo = emCurso ? F.modoMV : 'real';
    const pc = o => o.meta ? (modo === 'proj' ? o.atp : o.at) : null;
    const T = ind(TOT, f, metaR(TOT));
    const lista = ['FAT', 'PORTAB', ...cods.filter(c => !['ACESSORIO'].includes(c) && !(X.mig && c === 'MIGRACAO'))].map(c => ind(c, f, metaR(c)));
    const comMeta = lista.filter(o => o.meta), mostrar = comMeta.length ? comMeta : lista.filter(o => o.r && o.c !== 'PORTAB');
    const tituloNome = vendSel ? vendSel : lojaSel ? (lojas.find(l => l.id === lojaSel) || {}).nome : 'Todas as lojas';
    const pT = pc(T), clT = classe(pT);
    const status = T.meta == null ? ['neutro', 'Sem meta lançada'] : !emCurso ? (T.at >= 1 ? ['ok', '✓ Meta batida'] : ['ruim', 'Mês fechado abaixo da meta']) : pT >= 1 ? ['ok', '✓ No caminho da meta'] : pT >= 0.85 ? ['alerta', 'Atenção: perto da meta'] : ['ruim', '! Precisa acelerar'];
    // onde está a maior chance: indicador com meta mais longe de fechar
    const atras = comMeta.filter(o => o.c !== 'FAT' && (emCurso ? o.atp : o.at) < 1).sort((a, b) => (emCurso ? a.atp - b.atp : a.at - b.at));
    let dica;
    if (!comMeta.length) dica = ['', `Ainda não há meta lançada ${vendSel ? 'para este vendedor' : 'para este recorte'} em ${U.compLonga(mes)}. ${App.pode('admin') ? 'Lance em Cadastros › Metas.' : 'Peça ao gestor para lançar.'}`];
    else if (!atras.length) dica = ['ok', emCurso ? `Todos os indicadores no ritmo da meta. Mantendo o ritmo, ${vendSel ? 'você fecha' : 'o grupo fecha'} ${U.int(T.pj)} planos.` : 'Todas as metas do mês foram batidas. 👏'];
    else { const o = atras[0], falta = o.meta - o.r;
      dica = ['', emCurso ? `<b>${U.esc(nomeInd(o.c))}</b> é onde está a maior chance: faltam <b>${fmtV(o.c, falta)}</b>, o equivalente a <b>${fmtD(o.c, falta / Math.max(1, restantes))}/dia</b> contra <b>${fmtD(o.c, o.ritmo)}/dia</b> de hoje — <b>${fmtD(o.c, Math.max(0, falta / Math.max(1, restantes) - o.ritmo))} a mais por dia</b>.`
        : `<b>${U.esc(nomeInd(o.c))}</b> ficou mais longe da meta: ${fmtV(o.c, o.r)} de ${fmtV(o.c, o.meta)} (${pctTxt(o.at)}). É o ponto para atacar no próximo mês.`]; }

    const fc = (c, v) => c === 'FAT' && v != null ? U.reaisCurto(v) : fmtV(c, v);
    const card = o => {
      const p = pc(o), cl = classe(p), ritmoDelta = o.metaDia != null ? o.ritmo - o.metaDia : null, falta = o.meta ? o.meta - o.r : null;
      let msg = ['', 'Sem meta lançada para este indicador.'];
      if (o.meta) {
        if (o.r >= o.meta) msg = ['ok', `Meta batida: ${fmtV(o.c, o.r)} de ${fmtV(o.c, o.meta)}. Cada venda a mais agora é acelerador.`];
        else if (!emCurso) msg = ['ruim', `Fechou ${fmtV(o.c, o.r)} de ${fmtV(o.c, o.meta)}: faltaram ${fmtV(o.c, falta)}.`];
        else if (o.atp >= 1) msg = ['ok', `✓ No ritmo certo. Mantendo ${fmtD(o.c, o.ritmo)}/dia você fecha em ${fmtV(o.c, o.pj)}.`];
        else msg = [o.atp >= 0.85 ? '' : 'ruim', `Faltam <b>${fmtV(o.c, falta)}</b> em ${restantes} dias. Subir de ${fmtD(o.c, o.ritmo)}/dia para <b>${fmtD(o.c, falta / Math.max(1, restantes))}/dia</b> — ${fmtD(o.c, Math.max(0, falta / Math.max(1, restantes) - o.ritmo))} a mais por dia.`];
      }
      const marca = emCurso && o.meta ? Math.min(100, uteisPassados / uteis.length * 100) : null;
      return `<div class="mv-c" style="--c:${corInd(o.c)}">
        <div class="tp"><span><i></i>${U.esc(nomeInd(o.c))}</span><b style="color:${corCl(cl)}">${pctTxt(p)}</b></div>
        <div class="mv-bar" title="${marca != null ? 'traço = onde deveria estar hoje' : ''}"><i style="width:${Math.min(100, (o.meta ? o.r / o.meta : 0) * 100)}%;background:${corCl(cl)}"></i>${marca != null ? `<u style="left:${marca}%"></u>` : ''}</div>
        <div class="mv-g t3"><div><span>Real</span><b>${fc(o.c, o.r)}</b></div><div><span>Projeção</span><b>${emCurso ? fc(o.c, o.pj) : '—'}</b></div><div><span>Meta</span><b>${o.meta ? fc(o.c, o.meta) : '—'}</b></div></div>
        <div class="mv-g t2"><div><span>Meta por dia</span><b>${fmtD(o.c, o.metaDia)}</b></div><div><span>${vendSel ? 'Seu ritmo' : 'Ritmo'}</span><b>${fmtD(o.c, o.ritmo)}</b>${ritmoDelta != null ? `<br><em class="${ritmoDelta >= 0 ? 'ok' : 'ruim'}">${ritmoDelta >= 0 ? '+' : ''}${fmtD(o.c, ritmoDelta)}/dia</em>` : ''}</div></div>
        <div class="mv-msg ${msg[0]}">${msg[1]}</div></div>`;
    };

    el.innerHTML = `<div class="ad">
      ${faixaMeses(X)}
      ${!X.travaLoja && lojas.length > 1 ? `<div class="ad-chips" id="chLoja"><span class="rot">Loja</span><button class="ad-chip ${!lojaSel ? 'ativo' : ''}" data-l=""><i></i>Todas as lojas</button>${lojas.map(l => `<button class="ad-chip ${lojaSel === l.id ? 'ativo' : ''}" data-l="${l.id}"><i></i>${U.esc(l.nome)}</button>`).join('')}</div>` : ''}
      ${!X.travaVend && lojaSel ? `<div class="ad-chips" id="chVend"><span class="rot">Vendedor</span><button class="ad-chip ${!vendSel ? 'ativo' : ''}" data-v=""><i></i>A loja toda</button>${vendsLoja.map(n => `<button class="ad-chip ${vendSel === n ? 'ativo' : ''}" data-v="${U.esc(n)}"><i></i>${U.esc(curto(n))}</button>`).join('')}</div>` : ''}
      ${!X.travaVend && !lojaSel && lojas.length > 1 ? '<p class="ad-nota" style="margin:0">Escolha uma loja para ver cada vendedor.</p>' : ''}
      ${emCurso ? `<div class="vf-seg" id="segModo" style="align-self:flex-start"><button data-m="proj" class="${modo === 'proj' ? 'ativo' : ''}">Se seguir assim <small style="display:block;font-weight:500;opacity:.8">projeção ÷ meta</small></button><button data-m="real" class="${modo === 'real' ? 'ativo' : ''}">Como estou hoje <small style="display:block;font-weight:500;opacity:.8">real ÷ meta</small></button></div>` : ''}
      <div class="mv-hero">
        ${anel(pT, clT)}
        <div><h2>${U.esc(tituloNome)}</h2><div class="sub">${U.compCurta(mes)} · ${emCurso ? `${uteisPassados} de ${uteis.length} dias úteis` : `mês fechado · ${uteis.length} dias úteis`} · total de planos</div>
          <div class="num">${U.int(modo === 'proj' ? T.pj : T.r)}${T.meta ? ` de ${U.int(T.meta)}` : ''}<small>${modo === 'proj' ? 'projeção do mês' : 'realizado'}</small></div>
          <span class="mv-st ${status[0]}">${status[1]}</span></div>
        <div class="mv-dica ${dica[0]}">${dica[1]}</div>
      </div>
      <div class="mv-cards">${mostrar.map(card).join('')}</div>
      <p class="ad-nota" style="margin:0">Projeção = ritmo por dia útil × ${uteis.length} dias úteis. Meta por dia = meta ÷ dias úteis do mês. O traço na barra mostra onde deveria estar hoje.</p>
    </div>`;

    const re = () => metas(el, { App });
    ligarMeses(el, X, re);
    el.querySelectorAll('#chLoja button').forEach(b => b.onclick = () => { F.lojaMV = b.dataset.l; F.vendMV = ''; re(); });
    el.querySelectorAll('#chVend button').forEach(b => b.onclick = () => { F.vendMV = b.dataset.v; re(); });
    el.querySelectorAll('#segModo button').forEach(b => b.onclick = () => { F.modoMV = b.dataset.m; re(); });
  }

  for (const id of ['vendas', 'equipe']) { const i = MODULOS.findIndex(m => m.id === id && !m.pai); if (i >= 0) MODULOS.splice(i, 1); }
  MODULOS.push({ id: 'vendas', nome: () => App.papel === 'vendedor' ? 'Minha meta' : 'Acompanhamento diário', icone: 'vendas', ordem: 1, papeis: ['admin', 'gerente', 'vendedor'], render: () => { } });
  MODULOS.push({ id: 'ad-painel', pai: 'vendas', nome: 'Painel do mês', ordem: 1, papeis: ['admin', 'gerente'], render: painel });
  MODULOS.push({ id: 'ad-diaria', pai: 'vendas', nome: 'Venda diária e conversão', ordem: 2, papeis: ['admin', 'gerente'], render: diaria });
  MODULOS.push({ id: 'ad-metas', pai: 'vendas', nome: () => App.papel === 'vendedor' ? 'Minha meta' : 'Metas do vendedor', ordem: 3, papeis: ['admin', 'gerente', 'vendedor'], render: metas });
})();
