/* Comissão dos vendedores e gerentes (regra própria da empresa, não a da operadora).
   Regra padrão (planilha "Comissão Vendedor"): receita gerada = quantidade × franquia TNE do plano (pré conta R$ 30 cada);
   atingimento = receita gerada ÷ meta de receita do vendedor; pela faixa de atingimento o vendedor recebe um % da
   franquia dos planos e um valor fixo por pré. Fibra paga valor fixo ao vendedor e ao gerente.
   Tudo editável em Comissão › Regras (gravado em config, chave "comissao_regras").
   Telas: Visão gerencial (empresário e gerente) · Minha comissão (vendedor e gerente) · Simulador do empresário · Regras. */
(function () {
  const PADRAO = {
    faixas: [{ min: 0.8, pct: 0.01, pre: 0.5 }, { min: 1, pct: 0.02, pre: 1 }, { min: 1.2, pct: 0.03, pre: 1.2 }],
    fibra_vendedor: 30, fibra_gerente: 20, meta_padrao: 3500, gerente_vende: true, gerente_faixas: [],
    franquias: [['PRÉ PAGO', 30], ['TIM CONTROLE', 82.99], ['TIM CONTROLE SMART', 86.99], ['TIM CONTROLE PLUS', 96.99], ['TIM CONTROLE REDES SOCIAIS', 101.99],
      ['TIM CONTROLE PREMIUM', 116.99], ['TIM CONTROLE B EXPRESS', 49.99], ['TIM CONTROLE C EXPRESS', 59.99], ['TIM CONTROLE J EXPRESS', 54.99], ['TIM CONTROLE L EXPRESS', 64.99],
      ['TIM BLACK A EXPRESS', 119.99], ['TIM BLACK B EXPRESS', 144.99], ['TIM BLACK C EXPRESS', 164.99], ['TIM BLACK', 169.99], ['TIM BLACK A', 179.99], ['TIM BLACK B', 194.99],
      ['TIM BLACK PLUS', 199.99], ['TIM BLACK PREMIUM', 219.99], ['TIM BLACK C', 234.99], ['TIM BLACK MULTI A', 330], ['TIM BLACK MULTI B', 420], ['TIM BLACK MULTI C', 470], ['TIM BLACK MULTI D', 650]]
      .map(([familia, valor]) => ({ familia, valor }))
  };
  const PLANOS = ['CONTROLE', 'POS', 'MIGRACAO', 'UPGRADE'];
  const SERV = [['CONTROLE', 'Controle (+ migração)'], ['POS', 'Pós / Black'], ['UPGRADE', 'Upgrade'], ['PRE', 'Pré-pago'], ['FIBRA', 'Fibra']];
  const servDe = ind => ind === 'MIGRACAO' ? 'CONTROLE' : ind;
  const DS = d => new Date(d + 'T12:00').getDay();
  const curto = n => (w => w.length > 1 ? w[0] + ' ' + w[w.length - 1] : w[0])(String(n).split(' '));
  const pct = v => v == null || !isFinite(v) ? '—' : U.pct(v, 0);
  const R$ = (v, c = 0) => v == null || !isFinite(v) ? '—' : U.reais(v, c);

  // ------- família do plano pela tabela de franquias (palavras da família contidas no nome do plano)
  const toks = s => U.norm(String(s || '')).toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\b\d+( \d+)?\b/g, ' ').split(/\s+/).filter(Boolean);
  function casaFamilia(plano, ind, fr) {
    if (ind === 'PRE') return fr.find(f => /PRE/.test(U.norm(f.familia).toUpperCase())) || null;
    const t = new Set(toks(plano)); if (t.has('BASICO')) t.add('B');
    let melhor = null;
    for (const f of fr) { const ft = toks(f.familia); if (ft.length && ft.every(x => t.has(x)) && (!melhor || ft.length > toks(melhor.familia).length)) melhor = f; }
    return melhor;
  }
  const faixaDe = (fx, at) => [...fx].sort((a, b) => b.min - a.min).find(f => at != null && at + 1e-9 >= f.min) || null;

  function css() {
    if (document.getElementById('css-cm')) return;
    const s = document.createElement('style'); s.id = 'css-cm';
    s.textContent = `
    .cm { display: flex; flex-direction: column; gap: 14px; }
    .cm-chips { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .cm-chips .rot { font-size: 11px; font-weight: 800; letter-spacing: .06em; color: var(--muted); text-transform: uppercase; margin-right: 4px; }
    .cm-chip { border: 1px solid var(--line); background: var(--surface); border-radius: 999px; padding: 7px 14px; font-weight: 650; font-size: 13px; color: var(--muted); cursor: pointer; }
    .cm-chip.ativo { background: color-mix(in srgb, var(--accent) 12%, var(--surface)); border-color: var(--accent); color: var(--ink); }
    .cm-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; }
    .cm-k { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 14px 16px; box-shadow: var(--sombra); }
    .cm-k span { display: block; font-size: 11px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
    .cm-k b { display: block; font: 600 26px/1.25 var(--f-titulo); font-variant-numeric: tabular-nums; }
    .cm-k small { color: var(--muted); font-size: 12px; }
    .cm-card { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 16px 18px; box-shadow: var(--sombra); }
    .cm-card > h3 { margin: 0 0 10px; font: 650 17px var(--f-titulo); display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; }
    .cm-card > h3 small { font: 500 12.5px var(--f-corpo); color: var(--muted); }
    .cm-tw { overflow-x: auto; }
    .cm-t { width: 100%; border-collapse: collapse; font-size: 13px; min-width: 760px; }
    .cm-t th { font-size: 10.5px; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); font-weight: 800; padding: 6px 9px; border-bottom: 2px solid var(--line); text-align: right; white-space: nowrap; }
    .cm-t th:first-child, .cm-t td:first-child { text-align: left; }
    .cm-t td { padding: 8px 9px; border-bottom: 1px solid var(--line-2); text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .cm-t tr.total td { background: var(--surface-2); font-weight: 800; }
    .cm-t tr.grupo td { background: var(--surface-2); font-weight: 800; color: var(--muted); font-size: 11.5px; text-transform: uppercase; letter-spacing: .05em; }
    .cm-fx { display: inline-block; border-radius: 999px; padding: 2px 9px; font-weight: 800; font-size: 11.5px; }
    .cm-fx.f0 { background: var(--surface-3); color: var(--muted); } .cm-fx.f1 { background: color-mix(in srgb, var(--alerta) 20%, transparent); color: color-mix(in srgb, var(--alerta) 70%, var(--ink)); }
    .cm-fx.f2 { background: color-mix(in srgb, var(--ok) 15%, transparent); color: var(--ok); } .cm-fx.f3 { background: color-mix(in srgb, var(--accent) 15%, transparent); color: var(--accent); }
    .cm-ins { display: grid; gap: 8px; }
    .cm-ins div { border-left: 4px solid var(--accent); background: var(--surface-2); border-radius: 0 10px 10px 0; padding: 9px 12px; font-size: 13.5px; line-height: 1.45; }
    .cm-ins div.ok { border-color: var(--ok); } .cm-ins div.alerta { border-color: var(--alerta); } .cm-ins div.ruim { border-color: var(--ruim); }
    .cm-hero { display: grid; grid-template-columns: auto 1fr minmax(220px, 1.1fr); gap: 14px 24px; align-items: center; }
    .cm-hero h2 { margin: 0; font: 700 21px var(--f-titulo); } .cm-hero .val { font: 700 38px/1.1 var(--f-titulo); font-variant-numeric: tabular-nums; color: var(--accent); }
    .cm-escada { position: relative; height: 14px; border-radius: 7px; background: var(--surface-3); margin: 26px 0 22px; }
    .cm-escada i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 7px; background: var(--accent); }
    .cm-escada i.pj { background: color-mix(in srgb, var(--accent) 30%, transparent); }
    .cm-escada u { position: absolute; top: -4px; bottom: -4px; width: 2px; background: var(--ink); opacity: .55; }
    .cm-escada em { position: absolute; transform: translateX(-50%); font-style: normal; font-size: 11px; font-weight: 800; color: var(--muted); white-space: nowrap; }
    .cm-escada em.cima { top: -22px; } .cm-escada em.baixo { top: 17px; font-weight: 600; }
    .cm-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
    .cm-form label { display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 700; color: var(--muted); }
    .cm-in { width: 90px; text-align: right; padding: 6px 8px; }
    @media (max-width: 900px) { .cm-hero { grid-template-columns: 1fr; } }`;
    document.head.appendChild(s);
  }

  // ------- contexto: dados + regra + cálculo por vendedor
  async function contexto(App) {
    const [vds, lojasT, vendsCad, par, metasT, regraBruta] = await Promise.all([Dados.vendas(), Dados.lojas(), Dados.vendedores(), Dados.parametros(), DB.listar('metas').catch(() => []), DB.lerConfig('comissao_regras', null).catch(() => null)]);
    const RG = Object.assign({}, PADRAO, regraBruta || {});
    const sess = DB.sessao || {}, F = App.filtros;
    const travaLoja = !App.pode('admin') ? sess.loja_id : null;
    let travaVend = null;
    if (App.papel === 'vendedor') { const v = vendsCad.find(x => x.perfil_id === sess.id); travaVend = v ? v.nome : '__ninguem__'; }
    const base = vds.filter(v => (!travaLoja || v.loja_id === travaLoja) && (!travaVend || U.norm(v.vendedor) === U.norm(travaVend)));
    const meses = [...new Set(base.map(v => v.dia.slice(0, 7)))].sort();
    if (!meses.includes(F.mesCM)) F.mesCM = meses[meses.length - 1];
    const mes = F.mesCM;
    const lojas = lojasT.filter(l => base.some(v => v.loja_id === l.id) || l.id === travaLoja);
    const semana = par.dias_semana || [1, 2, 3, 4, 5, 6];
    const dias = mes ? Array.from({ length: new Date(+mes.slice(0, 4), +mes.slice(5), 0).getDate() }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`) : [];
    const uteis = dias.filter(d => semana.includes(DS(d))), hoje = U.hoje(), emCurso = !!mes && hoje.startsWith(mes);
    const passados = Math.max(1, uteis.filter(d => d <= hoje).length), k = emCurso ? uteis.length / passados : 1;
    const cargoDe = (id, nome) => { const v = vendsCad.find(x => x.id === id) || vendsCad.find(x => U.norm(x.nome) === U.norm(nome)); return v ? v.cargo || '' : ''; };
    const ehGerente = (id, nome) => /gerente/i.test(cargoDe(id, nome));
    const metaVend = (m, nome) => { const cad = vendsCad.find(v => U.norm(v.nome) === U.norm(nome)); if (!cad) return null;
      const xs = metasT.filter(x => x.competencia === m && x.vendedor_id === cad.id && !String(x.indicador).includes(':') && x.receita != null && x.receita !== '');
      return xs.length ? U.soma(xs, x => +x.receita || 0) : null; };
    const metaLoja = (m, lid) => { const xs = metasT.filter(x => x.competencia === m && !x.vendedor_id && x.loja_id === lid && !String(x.indicador).includes(':') && x.receita != null && x.receita !== ''); return xs.length ? U.soma(xs, x => +x.receita || 0) : null; };

    // linhas de comissão de um conjunto de vendas
    const fr = RG.franquias || [];
    function receitaDe(arr) {
      const fam = new Map(); let pre = 0, fibra = 0, semFam = 0, rec = 0, recPre = 0;
      for (const v of arr) {
        if (v.indicador === 'FIBRA') { fibra += v.qtd; continue; }
        if (v.indicador !== 'PRE' && !PLANOS.includes(v.indicador)) continue;
        const f = casaFamilia(v.plano, v.indicador, fr), unit = f ? +f.valor : (+v.receita_contratada || 0);
        if (!f) semFam += v.qtd;
        const key = f ? f.familia : (v.plano || 'Sem plano') + ' *';
        if (!fam.has(key)) fam.set(key, { familia: key, unit, qtd: 0, receita: 0, pre: v.indicador === 'PRE', serv: servDe(v.indicador) });
        const o = fam.get(key); o.qtd += v.qtd; o.receita += v.qtd * unit;
        if (v.indicador === 'PRE') { pre += v.qtd; recPre += v.qtd * unit; } rec += v.qtd * unit;
      }
      return { familias: [...fam.values()].sort((a, b) => b.receita - a.receita), receita: rec, recPre, pre, fibra, semFam };
    }
    const comissaoEm = (r, f, fibraVend) => ({ planos: f ? (r.receita - r.recPre) * f.pct : 0, pre: f ? r.pre * f.pre : 0, fibra: r.fibra * (fibraVend ? RG.fibra_vendedor : 0) });
    function vendedor(nome, lojaId, m) {
      const arr = base.filter(v => v.dia.startsWith(m) && v.vendedor === nome && (!lojaId || v.loja_id === lojaId));
      const r = receitaDe(arr), meta = metaVend(m, nome) ?? (RG.meta_padrao || null);
      const ger = ehGerente(arr[0] && arr[0].vendedor_id, nome);
      const at = meta ? r.receita / meta : null, kk = m === mes ? k : 1, atPj = meta ? r.receita * kk / meta : null;
      const f = faixaDe(RG.faixas, at), fPj = faixaDe(RG.faixas, atPj);
      const recebe = !ger || RG.gerente_vende !== false;
      const c = recebe ? comissaoEm(r, f, true) : { planos: 0, pre: 0, fibra: 0 };
      const rPj = { ...r, receita: r.receita * kk, recPre: r.recPre * kk, pre: r.pre * kk, fibra: r.fibra * kk };
      const cPj = recebe ? comissaoEm(rPj, fPj, true) : { planos: 0, pre: 0, fibra: 0 };
      // gerente: valor por fibra da loja (vendida por outros) + % da receita da loja pela faixa da loja
      let g = 0, gPj = 0, gDet = null;
      if (ger) {
        const daLoja = base.filter(v => v.dia.startsWith(m) && v.loja_id === (lojaId || (arr[0] && arr[0].loja_id)));
        const fibOut = U.soma(daLoja.filter(v => v.indicador === 'FIBRA' && v.vendedor !== nome), v => v.qtd);
        const rl = receitaDe(daLoja), ml = metaLoja(m, lojaId || (arr[0] && arr[0].loja_id));
        const fg = ml && RG.gerente_faixas && RG.gerente_faixas.length ? faixaDe(RG.gerente_faixas, rl.receita / ml) : null;
        const fgPj = ml && RG.gerente_faixas && RG.gerente_faixas.length ? faixaDe(RG.gerente_faixas, rl.receita * kk / ml) : null;
        g = fibOut * RG.fibra_gerente + (fg ? rl.receita * fg.pct : 0);
        gPj = fibOut * kk * RG.fibra_gerente + (fgPj ? rl.receita * kk * fgPj.pct : 0);
        gDet = { fibOut, recLoja: rl.receita, metaLoja: ml, fg };
      }
      const total = c.planos + c.pre + c.fibra + g, totalPj = cPj.planos + cPj.pre + cPj.fibra + gPj;
      // próxima faixa
      const prox = meta ? [...RG.faixas].sort((a, b) => a.min - b.min).find(x => x.min > (at || 0) + 1e-9) : null;
      let proxInfo = null;
      if (prox && recebe) { const falta = prox.min * meta - r.receita, fator = r.receita ? prox.min * meta / r.receita : 0;
        const rNova = { ...r, receita: prox.min * meta, recPre: r.recPre * fator, pre: r.pre * fator }; const cN = comissaoEm(rNova, prox, true);
        proxInfo = { faixa: prox, falta, ganho: cN.planos + cN.pre - c.planos - c.pre }; }
      return { nome, lojaId: lojaId || (arr[0] && arr[0].loja_id), ger, r, meta, metaPropria: metaVend(m, nome) != null, at, atPj, f, fPj, c, cPj, g, gPj, gDet, total, totalPj, prox: proxInfo, planos: U.soma(arr.filter(v => PLANOS.includes(v.indicador)), v => v.qtd) };
    }
    const vendedoresDo = (m, lid) => [...new Set(base.filter(v => v.dia.startsWith(m) && (!lid || v.loja_id === lid)).map(v => v.vendedor))];
    // gerentes da equipe sem venda no mês também recebem pelas fibras da loja
    const gerentesCad = lid => vendsCad.filter(v => v.ativo !== false && /gerente/i.test(v.cargo || '') && (!lid || v.loja_id === lid) && (!travaVend || U.norm(v.nome) === U.norm(travaVend)));
    const equipe = (m, lid) => { const nomes = new Map(); for (const l of lojas.filter(x => !lid || x.id === lid)) { vendedoresDo(m, l.id).forEach(n => nomes.set(n + '|' + l.id, [n, l.id])); gerentesCad(l.id).forEach(g => { if (![...nomes.values()].some(([n]) => U.norm(n) === U.norm(g.nome))) nomes.set(g.nome + '|' + l.id, [g.nome, l.id]); }); }
      return [...nomes.values()].map(([n, l]) => vendedor(n, l, m)).filter(o => o.r.receita || o.r.fibra || o.ger); };
    return { F, sess, RG, base, meses, mes, lojas, vendsCad, metasT, emCurso, passados, uteis, k, receitaDe, vendedor, equipe, travaLoja, travaVend, casaFamilia: (p, i) => casaFamilia(p, i, fr), faixaDe, metaLoja };
  }

  const faixaTag = (RG, f) => { if (!f) return '<span class="cm-fx f0">abaixo de ' + pct([...RG.faixas].sort((a, b) => a.min - b.min)[0]?.min) + '</span>'; const i = [...RG.faixas].sort((a, b) => a.min - b.min).indexOf(f) + 1; return `<span class="cm-fx f${Math.min(3, i)}">faixa ${pct(f.min)} · ${U.pct(f.pct, 0)}</span>`; };
  const faixaMeses = X => `<div class="vf-meses" id="meses"><span class="vf-ano">${X.mes.slice(0, 4)}</span>${Array.from({ length: 12 }, (_, i) => `${X.mes.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`).map((c, i) => `<button class="vf-mes ${c === X.mes ? 'ativo' : ''}" data-c="${c}" ${X.meses.includes(c) ? '' : 'disabled'}><i style="height:${X.meses.includes(c) ? 14 : 3}px"></i>${U.MES_CURTO[i]}</button>`).join('')}</div>`;
  const ligarMeses = (el, X, re) => el.querySelectorAll('#meses .vf-mes').forEach(b => b.onclick = () => { X.F.mesCM = b.dataset.c; re(); });
  const vazio = (el, msg) => { el.innerHTML = `<div class="cartao vazio"><h2>Sem dados para a comissão</h2><p>${msg}</p></div>`; };

  // =================================== VISÃO GERENCIAL
  async function gerencial(el, { App }) {
    css(); VF.css();
    const X = await contexto(App); if (!X.mes) return vazio(el, 'Importe o relatório de vendas para calcular a comissão.');
    const { F, RG, mes, lojas, emCurso } = X;
    if (F.lojaCM && !lojas.some(l => l.id === F.lojaCM)) F.lojaCM = '';
    const lid = X.travaLoja || F.lojaCM || '';
    const eq = X.equipe(mes, lid).sort((a, b) => (a.lojaId > b.lojaId) - (a.lojaId < b.lojaId) || b.r.receita - a.r.receita);
    const T = k => U.soma(eq, o => o[k]);
    const totRec = U.soma(eq, o => o.r.receita), totCom = T('total'), totPj = T('totalPj');
    const extrato = App.pode('admin') ? await Dados.extrato().catch(() => null) : null;
    const rubM = extrato ? extrato.rubricas.filter(r => r.competencia === mes && (!lid || r.loja_id === lid)) : [];
    const tim = rubM.length ? U.soma(rubM, r => r.valor) : null;
    const planos = U.soma(eq, o => o.planos);
    // insights automáticos (regras sobre os números do mês)
    const ins = [];
    const fxOrd = [...RG.faixas].sort((a, b) => a.min - b.min);
    eq.filter(o => o.prox && o.prox.falta > 0 && !o.ger).sort((a, b) => a.prox.falta - b.prox.falta).slice(0, 3).forEach(o => {
      const tk = o.r.receita && o.planos ? (o.r.receita - o.r.recPre) / Math.max(1, o.planos) : 82.99;
      ins.push(['', `<b>${U.esc(curto(o.nome))}</b> está a <b>${R$(o.prox.falta)}</b> da faixa de ${pct(o.prox.faixa.min)} (≈ ${Math.max(1, Math.ceil(o.prox.falta / tk))} plano(s) no ticket dela${emCurso ? `, ${Math.max(1, X.uteis.length - X.passados)} dias úteis pela frente` : ''}). Ao passar, a comissão sobe cerca de <b>${R$(o.prox.ganho)}</b> e a loja ganha a receita junto.`]);
    });
    const abaixo = eq.filter(o => !o.ger && o.meta && (emCurso ? o.atPj : o.at) < fxOrd[0].min);
    if (abaixo.length) ins.push(['ruim', `${abaixo.length === 1 ? 'Abaixo' : abaixo.length + ' vendedores abaixo'} da primeira faixa (${pct(fxOrd[0].min)})${emCurso ? ' na projeção' : ''}: ${abaixo.map(o => `<b>${U.esc(curto(o.nome))}</b> (${pct(emCurso ? o.atPj : o.at)})`).join(', ')}. Sem faixa não há comissão de planos: vale acompanhamento diário e plano de abordagem.`]);
    const tudo = X.receitaDe(X.base.filter(v => v.dia.startsWith(mes) && (!lid || v.loja_id === lid)));
    const exp = tudo.familias.filter(f => /EXPRESS/.test(f.familia) && !/BLACK/.test(f.familia)), qExp = U.soma(exp, f => f.qtd), qCtrl = U.soma(tudo.familias.filter(f => f.serv === 'CONTROLE'), f => f.qtd);
    if (qCtrl && qExp / qCtrl > 0.3) { const smart = (RG.franquias.find(f => f.familia === 'TIM CONTROLE SMART') || { valor: 86.99 }).valor, medExp = U.soma(exp, f => f.receita) / qExp;
      ins.push(['alerta', `${pct(qExp / qCtrl)} dos Controles do mês foram planos <b>Express</b> (franquia média ${R$(medExp, 2)}). Cada troca por um Controle Smart (${R$(smart, 2)}) soma <b>${R$(smart - medExp, 2)}</b> de receita: ${Math.round(qExp * 0.2)} trocas (20% dos Express) seriam <b>${R$((smart - medExp) * Math.round(qExp * 0.2))}</b> a mais na meta.`]); }
    if (tudo.fibra === 0) ins.push(['alerta', `Nenhuma fibra no mês. Cada fibra paga ${R$(RG.fibra_vendedor)} ao vendedor e ${R$(RG.fibra_gerente)} ao gerente: bom argumento para campanha.`]);
    else ins.push(['ok', `${U.int(tudo.fibra)} fibra(s) no mês: ${R$(tudo.fibra * RG.fibra_vendedor)} para vendedores e até ${R$(tudo.fibra * RG.fibra_gerente)} para gerentes.`]);
    if (tim != null && tim > 0) ins.push([totCom / tim > 0.25 ? 'alerta' : 'ok', `A comissão da equipe (${R$(totCom)}) equivale a <b>${pct(totCom / tim)}</b> do que a TIM pagou no mês (${R$(tim)}).`]);
    else if (totRec) ins.push(['', `Custo de comissão: <b>${U.pct(totCom / totRec, 1)}</b> da receita gerada (${R$(totCom / Math.max(1, planos), 2)} por plano).`]);
    const semMeta = eq.filter(o => !o.ger && !o.metaPropria);
    if (semMeta.length) ins.push(['alerta', `Sem meta de receita lançada para ${semMeta.map(o => U.esc(curto(o.nome))).join(', ')}: usei a meta padrão de ${R$(RG.meta_padrao)} (Comissão › Regras). Lance em Cadastros › Metas.`]);
    if (tudo.semFam) ins.push(['', `${U.int(tudo.semFam)} venda(s) com plano fora da tabela de franquias (marcadas com *): usei o valor do relatório. Inclua a família em Comissão › Regras.`]);

    const multi = !lid && lojas.length > 1;
    el.innerHTML = `<div class="cm">
      ${faixaMeses(X)}
      ${!X.travaLoja && lojas.length > 1 ? `<div class="cm-chips" id="chL"><span class="rot">Loja</span><button class="cm-chip ${!lid ? 'ativo' : ''}" data-l="">Todas</button>${lojas.map(l => `<button class="cm-chip ${lid === l.id ? 'ativo' : ''}" data-l="${l.id}">${U.esc(l.nome)}</button>`).join('')}</div>` : ''}
      <div class="cm-kpis">
        <div class="cm-k"><span>Receita gerada</span><b>${R$(totRec)}</b><small>franquia TNE dos planos e pré · ${U.int(planos)} planos</small></div>
        <div class="cm-k"><span>Comissão ${emCurso ? 'até hoje' : 'do mês'}</span><b>${R$(totCom)}</b><small>${totRec ? U.pct(totCom / totRec, 1) + ' da receita gerada' : ''}</small></div>
        ${emCurso ? `<div class="cm-k"><span>Comissão projetada</span><b>${R$(totPj)}</b><small>se o ritmo continuar até o fim do mês</small></div>` : ''}
        <div class="cm-k"><span>Fibras</span><b>${U.int(tudo.fibra)}</b><small>${R$(RG.fibra_vendedor)} vendedor · ${R$(RG.fibra_gerente)} gerente</small></div>
        ${tim != null ? `<div class="cm-k"><span>Comissão ÷ TIM</span><b>${tim > 0 ? pct(totCom / tim) : '—'}</b><small>TIM pagou ${R$(tim)} no mês</small></div>` : ''}
      </div>
      <div class="cm-card"><h3>Insights para a meta<small>leitura automática dos números do mês</small></h3><div class="cm-ins">${ins.map(([c, t]) => `<div class="${c}">${t}</div>`).join('') || '<div>Nada a destacar.</div>'}</div></div>
      <div class="cm-card"><h3>Comissão por vendedor<small>${U.compLonga(mes)}${emCurso ? ` · ${X.passados} de ${X.uteis.length} dias úteis` : ''}</small></h3>
        <div class="cm-tw"><table class="cm-t"><thead><tr><th>Vendedor</th>${multi ? '<th>Loja</th>' : ''}<th>Receita gerada</th><th>Meta</th><th>Ating.</th><th>Faixa</th><th>Planos</th><th>Pré</th><th>Fibra</th><th>Gerente</th><th>Total</th>${emCurso ? '<th>Projeção</th>' : ''}<th>Próxima faixa</th></tr></thead><tbody>
        ${eq.map(o => `<tr><td><b>${U.esc(curto(o.nome))}</b>${o.ger ? ' <small style="color:var(--muted)">gerente</small>' : ''}</td>${multi ? `<td>${U.esc((lojas.find(l => l.id === o.lojaId) || {}).nome || '')}</td>` : ''}<td>${R$(o.r.receita)}</td><td>${o.meta ? R$(o.meta) + (o.metaPropria ? '' : '<sup title="meta padrão">*</sup>') : '—'}</td><td>${pct(o.at)}</td><td>${faixaTag(RG, o.f)}</td>
          <td>${R$(o.c.planos)}</td><td>${R$(o.c.pre)}</td><td>${R$(o.c.fibra)}</td><td>${o.ger ? R$(o.g) : '—'}</td><td><b>${R$(o.total)}</b></td>${emCurso ? `<td>${R$(o.totalPj)}</td>` : ''}<td>${o.prox ? `falta ${R$(o.prox.falta)} · +${R$(o.prox.ganho)}` : o.f ? 'faixa máxima' : '—'}</td></tr>`).join('')}
        <tr class="total"><td>Total</td>${multi ? '<td></td>' : ''}<td>${R$(totRec)}</td><td></td><td></td><td></td><td>${R$(U.soma(eq, o => o.c.planos))}</td><td>${R$(U.soma(eq, o => o.c.pre))}</td><td>${R$(U.soma(eq, o => o.c.fibra))}</td><td>${R$(T('g'))}</td><td>${R$(totCom)}</td>${emCurso ? `<td>${R$(totPj)}</td>` : ''}<td></td></tr></tbody></table></div>
        <p class="vf-nota" style="margin:8px 0 0">Receita gerada = quantidade × franquia TNE da família do plano (migração conta como Controle; pré ${R$((RG.franquias.find(f => /PR/i.test(f.familia)) || {}).valor, 2)} cada). Faixas: ${fxOrd.map(f => `${pct(f.min)} → ${U.pct(f.pct, 0)} da franquia e ${R$(f.pre, 2)} por pré`).join(' · ')}. Fibra: ${R$(RG.fibra_vendedor)} ao vendedor e ${R$(RG.fibra_gerente)} ao gerente por fibra da loja. * meta padrão.</p></div>
    </div>`;
    const re = () => gerencial(el, { App });
    ligarMeses(el, X, re);
    el.querySelectorAll('#chL button').forEach(b => b.onclick = () => { F.lojaCM = b.dataset.l; re(); });
  }

  // =================================== MINHA COMISSÃO (e prévia do vendedor para gestão)
  async function minha(el, { App }) {
    css(); VF.css();
    const X = await contexto(App); if (!X.mes) return vazio(el, 'Assim que as vendas forem importadas, sua comissão aparece aqui.');
    const { F, RG, mes, lojas, emCurso } = X;
    let nome = X.travaVend, lid = X.travaLoja || '';
    if (!nome) {
      const nomes = X.equipe(mes, lid || F.lojaMC || '').map(o => o.nome);
      if (!nomes.includes(F.vendMC)) F.vendMC = App.papel === 'gerente' ? (nomes.find(n => U.norm(n) === U.norm(X.sess.nome || '')) || nomes[0]) : nomes[0];
      nome = F.vendMC;
    }
    const o = nome ? X.vendedor(nome, null, mes) : null;
    if (!o || (!o.r.receita && !o.ger && !o.r.fibra)) {
      el.innerHTML = `<div class="cm">${faixaMeses(X)}<div class="cartao vazio"><h2>Sem vendas em ${U.compLonga(mes)}</h2><p>Escolha outro mês.</p></div></div>`; ligarMeses(el, X, () => minha(el, { App })); return; }
    const fxOrd = [...RG.faixas].sort((a, b) => a.min - b.min), topo = Math.max(1.3, (fxOrd[fxOrd.length - 1] || { min: 1.2 }).min + 0.1);
    const posX = v => Math.min(100, (v || 0) / topo * 100);
    const tk = o.planos ? (o.r.receita - o.r.recPre) / o.planos : 82.99;
    const msg = !o.meta ? 'Sem meta de receita.' : o.prox ? `Faltam <b>${R$(o.prox.falta)}</b> de receita para a faixa de <b>${pct(o.prox.faixa.min)}</b> — cerca de <b>${Math.max(1, Math.ceil(o.prox.falta / tk))} plano(s)</b> no seu ticket médio (${R$(tk, 2)}). A comissão sobe <b>${R$(o.prox.ganho)}</b>.` : `Você está na faixa máxima: ${U.pct(o.f.pct, 0)} da franquia em cada plano.`;
    el.innerHTML = `<div class="cm">
      ${faixaMeses(X)}
      ${!X.travaVend ? `<div class="cm-chips" id="chV"><span class="rot">Ver como</span>${X.equipe(mes, lid).map(x => `<button class="cm-chip ${x.nome === nome ? 'ativo' : ''}" data-v="${U.esc(x.nome)}">${U.esc(curto(x.nome))}</button>`).join('')}</div>` : ''}
      <div class="cm-card"><div class="cm-hero">
        <div><span style="font-size:11px;font-weight:800;letter-spacing:.06em;color:var(--muted);text-transform:uppercase">${emCurso ? 'Comissão até hoje' : 'Comissão do mês'}</span><div class="val">${R$(o.total, 2)}</div>${emCurso ? `<div style="color:var(--muted);font-size:13px">projeção: <b>${R$(o.totalPj, 2)}</b></div>` : ''}</div>
        <div><h2>${U.esc(o.nome)}</h2><div style="color:var(--muted);font-size:13px">${U.compLonga(mes)} · ${(lojas.find(l => l.id === o.lojaId) || {}).nome || ''}${o.ger ? ' · gerente' : ''}</div>
          <div style="margin-top:6px">${faixaTag(RG, o.f)} ${emCurso && o.fPj !== o.f ? `<span style="font-size:12px;color:var(--muted)">projeção: </span>${faixaTag(RG, o.fPj)}` : ''}</div></div>
        <div class="mv-dica" style="background:color-mix(in srgb, var(--accent) 8%, var(--surface));border-radius:14px;padding:12px 16px;font-size:14px;line-height:1.45">${msg}</div></div>
        ${o.meta ? `<div class="cm-escada" title="receita gerada ÷ meta"><i class="pj" style="width:${posX(o.atPj)}%"></i><i style="width:${posX(o.at)}%"></i>
          ${fxOrd.map(f => `<u style="left:${posX(f.min)}%"></u><em class="cima" style="left:${posX(f.min)}%">${pct(f.min)}</em><em class="baixo" style="left:${posX(f.min)}%">${U.pct(f.pct, 0)}</em>`).join('')}</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px 18px;font-size:13px;color:var(--muted)"><span>Receita gerada <b style="color:var(--ink)">${R$(o.r.receita)}</b> de ${R$(o.meta)}${o.metaPropria ? '' : ' (meta padrão)'} · <b style="color:var(--ink)">${pct(o.at)}</b></span>${emCurso ? `<span>Projeção <b style="color:var(--ink)">${pct(o.atPj)}</b></span>` : ''}</div>` : ''}
      </div>
      <div class="cm-kpis">
        <div class="cm-k"><span>Planos (${o.f ? U.pct(o.f.pct, 0) : '0%'} da franquia)</span><b>${R$(o.c.planos, 2)}</b></div>
        <div class="cm-k"><span>Pré (${o.f ? R$(o.f.pre, 2) : 'R$ 0'} cada)</span><b>${R$(o.c.pre, 2)}</b><small>${U.int(o.r.pre)} pré</small></div>
        <div class="cm-k"><span>Fibra (${R$(RG.fibra_vendedor)} cada)</span><b>${R$(o.c.fibra, 2)}</b><small>${U.int(o.r.fibra)} fibra(s)</small></div>
        ${o.ger ? `<div class="cm-k"><span>Gerente</span><b>${R$(o.g, 2)}</b><small>${U.int(o.gDet.fibOut)} fibra(s) da equipe × ${R$(RG.fibra_gerente)}</small></div>` : ''}
      </div>
      <div class="cm-card"><h3>Detalhe por plano<small>quantidade × franquia TNE</small></h3><div class="cm-tw"><table class="cm-t" style="min-width:520px"><thead><tr><th>Família</th><th>Qtd</th><th>Franquia</th><th>Receita gerada</th><th>Sua comissão</th></tr></thead><tbody>
        ${o.r.familias.map(f => `<tr><td>${U.esc(f.familia)}</td><td>${U.int(f.qtd)}</td><td>${R$(f.unit, 2)}</td><td>${R$(f.receita, 2)}</td><td>${o.f ? R$(f.pre ? f.qtd * o.f.pre : f.receita * o.f.pct, 2) : R$(0, 2)}</td></tr>`).join('')}
        <tr class="total"><td>Total</td><td>${U.int(U.soma(o.r.familias, f => f.qtd))}</td><td></td><td>${R$(o.r.receita, 2)}</td><td>${R$(o.c.planos + o.c.pre, 2)}</td></tr></tbody></table></div></div>
    </div>`;
    const re = () => minha(el, { App });
    ligarMeses(el, X, re);
    el.querySelectorAll('#chV button').forEach(b => b.onclick = () => { F.vendMC = b.dataset.v; re(); });
  }

  // =================================== SIMULADOR DO EMPRESÁRIO
  async function simulador(el, { App }) {
    css(); VF.css();
    const X = await contexto(App); if (!X.mes) return vazio(el, 'Importe o relatório de vendas: o simulador usa a média histórica para dividir a receita.');
    const { F, RG, lojas, meses } = X;
    F.simN = F.simN || 3;
    const base = meses.slice(-F.simN), vds = X.base.filter(v => base.includes(v.dia.slice(0, 7)));
    // mix histórico por serviço, loja e vendedor (receita em franquia; fibra pelo valor do relatório)
    const recServ = {}, qtdServ = {}, recLoja = {}, recVend = {};
    for (const v of vds) {
      const s = servDe(v.indicador); if (!SERV.some(x => x[0] === s)) continue;
      const f = s === 'FIBRA' ? null : X.casaFamilia(v.plano, v.indicador), unit = f ? +f.valor : (+v.receita_contratada || 0);
      recServ[s] = (recServ[s] || 0) + v.qtd * unit; qtdServ[s] = (qtdServ[s] || 0) + v.qtd;
      recLoja[v.loja_id] = (recLoja[v.loja_id] || 0) + v.qtd * unit;
      const kv = v.loja_id + '|' + v.vendedor; recVend[kv] = (recVend[kv] || 0) + v.qtd * unit;
    }
    const totH = U.soma(Object.values(recServ)) || 1;
    if (!F.simMix || F.simMixBase !== F.simN) { F.simMix = Object.fromEntries(SERV.map(([s]) => [s, Math.round((recServ[s] || 0) / totH * 1000) / 10])); F.simMixBase = F.simN; }
    const mediaMes = totH / base.length;
    if (F.simRec == null) F.simRec = Math.round(mediaMes / 100) * 100;
    const ticket = s => qtdServ[s] ? recServ[s] / qtdServ[s] : ({ CONTROLE: 82.99, POS: 169.99, UPGRADE: 169.99, PRE: 30, FIBRA: 100 })[s];
    const ativosLoja = lid => Object.keys(recVend).filter(k => k.startsWith(lid + '|') && X.vendsCad.some(v => v.ativo !== false && U.norm(v.nome) === U.norm(k.split('|')[1])));
    const calc = () => {
      const R = F.simRec, somaMix = U.soma(Object.values(F.simMix)) || 1;
      const serv = SERV.map(([s, n]) => { const p = (F.simMix[s] || 0) / somaMix, r = R * p; return { s, n, p, r, q: r / ticket(s), tk: ticket(s) }; });
      const totL = U.soma(lojas.map(l => recLoja[l.id] || 0)) || 1;
      const lj = lojas.map(l => { const p = (recLoja[l.id] || 0) / totL, r = R * p;
        let vs = ativosLoja(l.id); if (!vs.length) vs = Object.keys(recVend).filter(k => k.startsWith(l.id + '|'));
        const tv = U.soma(vs, k => recVend[k]) || 1;
        const vend = vs.map(k => { const pv = recVend[k] / tv, rv = r * pv, fx = [...RG.faixas].sort((a, b) => a.min - b.min).find(f => f.min >= 1) || RG.faixas[0];
          const preQ = serv.find(x => x.s === 'PRE').q * p * pv, fibQ = serv.find(x => x.s === 'FIBRA').q * p * pv, recPre = preQ * ticket('PRE'), recFib = fibQ * ticket('FIBRA');
          return { nome: k.split('|')[1], p: pv, r: rv, planos: serv.filter(x => !['PRE', 'FIBRA'].includes(x.s)).reduce((a, x) => a + x.q, 0) * p * pv, com: fx ? (rv - recPre - recFib) * fx.pct + preQ * fx.pre + fibQ * RG.fibra_vendedor : 0 }; })
          .sort((a, b) => b.r - a.r);
        return { l, p, r, vend, porServ: serv.map(x => ({ s: x.s, q: x.q * p, r: x.r * p })) }; });
      return { serv, lj };
    };
    const S = calc(), comTot = U.soma(S.lj, l => U.soma(l.vend, v => v.com));
    el.innerHTML = `<div class="cm">
      <div class="cm-card"><h3>Simulador do empresário<small>informe a receita do mês e veja como ela se divide pela média de ${F.simN} mês(es) (${base.map(U.compCurta).join(', ')})</small></h3>
        <div class="cm-form">
          <label>Receita desejada no mês (R$)<input class="ent" id="sRec" inputmode="decimal" value="${String(F.simRec).replace('.', ',')}"><small style="font-weight:500">média histórica: ${R$(mediaMes)}/mês</small></label>
          <label>Média de<select class="ent" id="sN">${[1, 3, 6, 12].map(n => `<option value="${n}" ${n === F.simN ? 'selected' : ''}>${n === 1 ? 'último mês' : 'últimos ' + n + ' meses'}</option>`).join('')}</select></label>
          <label>Crescimento sobre a média<span style="display:flex;gap:6px">${[0, 5, 10, 20].map(p => `<button class="btn peq" data-cr="${p}">${p ? '+' + p + '%' : 'média'}</button>`).join('')}</span></label>
        </div>
        <h4 style="margin:14px 0 6px;font-size:13px;color:var(--muted)">Mix por serviço (% da receita) — vem da média; pode ajustar</h4>
        <div class="cm-form" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr))">${SERV.map(([s, n]) => `<label>${n}<input class="ent cm-in" data-mix="${s}" inputmode="decimal" value="${String(F.simMix[s] || 0).replace('.', ',')}"></label>`).join('')}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn pri peq" id="sCalc">Recalcular</button><button class="btn peq" id="sMix">Voltar ao mix da média</button>${App.pode('admin') ? '<button class="btn peq" id="sMeta">Usar como meta de um mês…</button>' : ''}</div></div>
      <div class="cm-kpis">
        <div class="cm-k"><span>Receita simulada</span><b>${R$(F.simRec)}</b><small>${F.simRec && mediaMes ? (Math.abs(F.simRec / mediaMes - 1) < 0.005 ? 'igual à média' : (F.simRec > mediaMes ? '+' : '') + pct(F.simRec / mediaMes - 1) + ' sobre a média') : ''}</small></div>
        <div class="cm-k"><span>Planos necessários</span><b>${U.int(Math.round(U.soma(S.serv.filter(x => !['PRE', 'FIBRA'].includes(x.s)), x => x.q)))}</b><small>+ ${U.int(Math.round(S.serv.find(x => x.s === 'PRE').q))} pré · ${U.int(Math.round(S.serv.find(x => x.s === 'FIBRA').q))} fibra</small></div>
        <div class="cm-k"><span>Comissão da equipe a 100%</span><b>${R$(comTot)}</b><small>${F.simRec ? pct(comTot / F.simRec) + ' da receita' : ''}</small></div>
      </div>
      <div class="cm-card"><h3>Por serviço</h3><div class="cm-tw"><table class="cm-t" style="min-width:520px"><thead><tr><th>Serviço</th><th>% do mix</th><th>Receita</th><th>Ticket médio</th><th>Quantidade</th><th>Por dia útil</th></tr></thead><tbody>
        ${S.serv.map(x => `<tr><td>${x.n}</td><td>${pct(x.p)}</td><td>${R$(x.r)}</td><td>${R$(x.tk, 2)}</td><td><b>${U.int(Math.round(x.q))}</b></td><td>${(x.q / Math.max(1, X.uteis.length)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</td></tr>`).join('')}
        <tr class="total"><td>Total</td><td>100%</td><td>${R$(F.simRec)}</td><td></td><td></td><td></td></tr></tbody></table></div></div>
      <div class="cm-card"><h3>Por loja e vendedor<small>divisão pela participação média de cada um; comissão estimada se cada vendedor fizer exatamente essa receita (faixa de 100%)</small></h3><div class="cm-tw"><table class="cm-t"><thead><tr><th>Loja / vendedor</th><th>Participação</th><th>Receita</th>${SERV.map(([s, n]) => `<th>${n.split(' ')[0]}</th>`).join('')}<th>Comissão est.</th></tr></thead><tbody>
        ${S.lj.map(L => `<tr class="grupo"><td>${U.esc(L.l.nome)}</td><td>${pct(L.p)}</td><td>${R$(L.r)}</td>${L.porServ.map(x => `<td>${U.int(Math.round(x.q))}</td>`).join('')}<td>${R$(U.soma(L.vend, v => v.com))}</td></tr>
          ${L.vend.map(v => `<tr><td style="padding-left:20px">${U.esc(curto(v.nome))}</td><td>${pct(v.p)} da loja</td><td>${R$(v.r)}</td>${L.porServ.map(x => `<td>${U.int(Math.round(x.q * v.p))}</td>`).join('')}<td>${R$(v.com)}</td></tr>`).join('')}`).join('')}
        </tbody></table></div><p class="vf-nota" style="margin:8px 0 0">Quantidade = receita ÷ ticket médio do serviço no período. Vendedores fora da equipe ativa (Cadastros › Equipe) ficam de fora da divisão.</p></div>
    </div>`;
    const ler = () => { F.simRec = U.num(el.querySelector('#sRec').value) || 0; el.querySelectorAll('[data-mix]').forEach(i => F.simMix[i.dataset.mix] = U.num(i.value) || 0); };
    const re = () => simulador(el, { App });
    el.querySelector('#sCalc').onclick = () => { ler(); re(); };
    el.querySelector('#sRec').onkeydown = e => { if (e.key === 'Enter') { ler(); re(); } };
    el.querySelector('#sN').onchange = e => { F.simN = +e.target.value; re(); };
    el.querySelector('#sMix').onclick = () => { F.simMix = null; re(); };
    el.querySelectorAll('[data-cr]').forEach(b => b.onclick = () => { ler(); F.simRec = Math.round(mediaMes * (1 + +b.dataset.cr / 100) / 10) * 10; re(); });
    const bm = el.querySelector('#sMeta');
    if (bm) bm.onclick = async () => {
      const prox = (() => { const u = meses[meses.length - 1]; const d = new Date(+u.slice(0, 4), +u.slice(5), 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); })();
      const r = await App.modal('Usar a simulação como meta', `<label class="campo">Mês<input class="ent" type="month" id="mM" value="${U.hoje().slice(0, 7) > prox ? U.hoje().slice(0, 7) : prox}"></label><p class="sub" style="margin-top:10px">Grava, para cada loja e vendedor da simulação, a meta de quantidade e de receita por serviço. As metas já lançadas nesse mês para essas lojas serão substituídas. Depois dá para editar em Cadastros › Metas.</p>`,
        [{ rot: 'Cancelar', valor: null }, { rot: 'Gravar metas', pri: true, valor: md => md.querySelector('#mM').value }]);
      if (!r) return;
      const S2 = calc(), linhas = [];
      for (const L of S2.lj) {
        L.porServ.forEach(x => linhas.push({ competencia: r, loja_id: L.l.id, vendedor_id: null, indicador: x.s, qtd: Math.round(x.q), receita: Math.round(x.r * 100) / 100 }));
        for (const v of L.vend) { const cad = X.vendsCad.find(c => U.norm(c.nome) === U.norm(v.nome)); if (!cad) continue;
          L.porServ.forEach(x => linhas.push({ competencia: r, loja_id: L.l.id, vendedor_id: cad.id, indicador: x.s, qtd: Math.round(x.q * v.p), receita: Math.round(x.r * v.p * 100) / 100 })); }
      }
      try { for (const L of S2.lj) await DB.apagar('metas', { competencia: r, loja_id: L.l.id }); await DB.inserir('metas', linhas); App.toast(`Metas de ${U.compLonga(r)} gravadas (${linhas.length}). Confira em Cadastros › Metas.`); }
      catch (e) { App.toast(e.message || String(e), true); }
    };
  }

  // =================================== REGRAS (editáveis)
  async function regras(el, { App }, rascunho) {
    css();
    const cfg = rascunho || Object.assign({}, PADRAO, (await DB.lerConfig('comissao_regras', null).catch(() => null)) || {});
    const n2 = v => v == null ? '' : String(v).replace('.', ',');
    const linhaFx = (f, i, g) => `<tr><td><input class="ent cm-in" data-fx="${g}" data-i="${i}" data-k="min" value="${n2(Math.round(f.min * 1000) / 10)}"> %</td><td><input class="ent cm-in" data-fx="${g}" data-i="${i}" data-k="pct" value="${n2(Math.round(f.pct * 10000) / 100)}"> %</td>${g === 'v' ? `<td>R$ <input class="ent cm-in" data-fx="${g}" data-i="${i}" data-k="pre" value="${n2(f.pre)}"></td>` : ''}<td><button class="btn peq" data-del="${g}" data-i="${i}">Remover</button></td></tr>`;
    el.innerHTML = `<div class="cm">
      <div class="cm-card"><h3>Faixas do vendedor<small>atingimento = receita gerada ÷ meta de receita do vendedor (Cadastros › Metas)</small></h3>
        <div class="cm-tw"><table class="cm-t" style="min-width:460px"><thead><tr><th>A partir de</th><th>% sobre a franquia</th><th>Pré (por unidade)</th><th></th></tr></thead><tbody id="fxV">${cfg.faixas.map((f, i) => linhaFx(f, i, 'v')).join('')}</tbody></table></div>
        <button class="btn peq" id="addV" style="margin-top:8px">+ faixa</button></div>
      <div class="cm-card"><h3>Valores fixos e gerente</h3><div class="cm-form">
        <label>Fibra — vendedor (R$ por fibra)<input class="ent" id="rFv" value="${n2(cfg.fibra_vendedor)}"></label>
        <label>Fibra — gerente (R$ por fibra da loja)<input class="ent" id="rFg" value="${n2(cfg.fibra_gerente)}"></label>
        <label>Meta padrão do vendedor (R$, quando não há meta lançada)<input class="ent" id="rMp" value="${n2(cfg.meta_padrao)}"></label>
        <label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="rGv" ${cfg.gerente_vende !== false ? 'checked' : ''}> Gerente também ganha como vendedor nas próprias vendas</label></div>
        <h4 style="margin:14px 0 6px;font-size:13px;color:var(--muted)">Faixas do gerente sobre a receita da loja (opcional; atingimento da loja ÷ meta de receita da loja)</h4>
        <div class="cm-tw"><table class="cm-t" style="min-width:380px"><thead><tr><th>A partir de</th><th>% sobre a receita da loja</th><th></th></tr></thead><tbody id="fxG">${(cfg.gerente_faixas || []).map((f, i) => linhaFx(f, i, 'g')).join('') || '<tr><td colspan="3" style="color:var(--muted)">Sem faixas: o gerente recebe só pelas fibras e pelas próprias vendas.</td></tr>'}</tbody></table></div>
        <button class="btn peq" id="addG" style="margin-top:8px">+ faixa do gerente</button></div>
      <div class="cm-card"><h3>Tabela de franquias TNE<small>a família é reconhecida pelas palavras do nome do plano (ex.: "TIM CONTROLE BASICO EXPRESS" → TIM CONTROLE B EXPRESS)</small></h3>
        <div class="cm-tw"><table class="cm-t" style="min-width:420px"><thead><tr><th>Família</th><th>Franquia (R$)</th><th></th></tr></thead><tbody id="tFr">${cfg.franquias.map((f, i) => `<tr><td><input class="ent" style="width:100%" data-fr="${i}" data-k="familia" value="${U.esc(f.familia)}"></td><td><input class="ent cm-in" data-fr="${i}" data-k="valor" value="${n2(f.valor)}"></td><td><button class="btn peq" data-delfr="${i}">Remover</button></td></tr>`).join('')}</tbody></table></div>
        <button class="btn peq" id="addF" style="margin-top:8px">+ família</button></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="rSalvar">Salvar regras</button><button class="btn" id="rPadrao">Voltar ao padrão da planilha</button></div>
    </div>`;
    const ler = () => {
      const fx = g => [...el.querySelectorAll(`[data-fx="${g}"]`)].reduce((a, i) => { const o = a[i.dataset.i] || (a[i.dataset.i] = {}); const v = U.num(i.value); o[i.dataset.k] = i.dataset.k === 'pre' ? v : v / 100; return a; }, []).filter(Boolean).filter(f => isFinite(f.min));
      const frs = [...el.querySelectorAll('[data-fr]')].reduce((a, i) => { const o = a[i.dataset.fr] || (a[i.dataset.fr] = {}); o[i.dataset.k] = i.dataset.k === 'valor' ? U.num(i.value) : i.value.trim(); return a; }, []).filter(f => f && f.familia);
      return { faixas: fx('v').sort((a, b) => a.min - b.min), gerente_faixas: fx('g').sort((a, b) => a.min - b.min), franquias: frs,
        fibra_vendedor: U.num(el.querySelector('#rFv').value) || 0, fibra_gerente: U.num(el.querySelector('#rFg').value) || 0, meta_padrao: U.num(el.querySelector('#rMp').value) || 0, gerente_vende: el.querySelector('#rGv').checked };
    };
    const reRender = c => regras(el, { App }, c);
    el.querySelector('#rSalvar').onclick = async () => { try { await DB.gravarConfig('comissao_regras', ler()); App.toast('Regras salvas. A comissão já recalcula com elas.'); regras(el, { App }); } catch (e) { App.toast(e.message || String(e), true); } };
    el.querySelector('#rPadrao').onclick = async () => { if (await App.confirmar('Voltar todas as regras ao padrão da planilha (faixas 80/100/120%, fibra R$ 30/20 e a tabela de franquias)?')) { await DB.gravarConfig('comissao_regras', PADRAO); App.toast('Regras do padrão restauradas.'); regras(el, { App }); } };
    el.querySelector('#addV').onclick = () => { const c = ler(); c.faixas.push({ min: (c.faixas.slice(-1)[0] || { min: 1 }).min + 0.2, pct: 0, pre: 0 }); reRender(c); };
    el.querySelector('#addG').onclick = () => { const c = ler(); c.gerente_faixas.push({ min: 1, pct: 0 }); reRender(c); };
    el.querySelector('#addF').onclick = () => { const c = ler(); c.franquias.push({ familia: 'NOVA FAMÍLIA', valor: 0 }); reRender(c); };
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const c = ler(); (b.dataset.del === 'v' ? c.faixas : c.gerente_faixas).splice(+b.dataset.i, 1); reRender(c); });
    el.querySelectorAll('[data-delfr]').forEach(b => b.onclick = () => { const c = ler(); c.franquias.splice(+b.dataset.delfr, 1); reRender(c); });
  }

  const i = MODULOS.findIndex(m => m.id === 'comissao' && !m.pai); if (i >= 0) MODULOS.splice(i, 1);
  MODULOS.push({ id: 'comissao', nome: () => App.papel === 'vendedor' ? 'Minha comissão' : 'Comissão', icone: 'comissao', ordem: 4, papeis: ['admin', 'gerente', 'vendedor'], render: () => { } });
  MODULOS.push({ id: 'cm-gerencial', pai: 'comissao', nome: 'Visão gerencial', ordem: 1, papeis: ['admin', 'gerente'], render: gerencial });
  MODULOS.push({ id: 'cm-minha', pai: 'comissao', nome: () => App.papel === 'vendedor' ? 'Minha comissão' : App.papel === 'gerente' ? 'Minha comissão / vendedor' : 'Comissão do vendedor', ordem: 2, papeis: ['admin', 'gerente', 'vendedor'], render: minha });
  MODULOS.push({ id: 'cm-simulador', pai: 'comissao', nome: 'Simulador do empresário', ordem: 3, papeis: ['admin'], render: simulador });
  MODULOS.push({ id: 'cm-regras', pai: 'comissao', nome: 'Regras', ordem: 4, papeis: ['admin'], render: regras });
})();
