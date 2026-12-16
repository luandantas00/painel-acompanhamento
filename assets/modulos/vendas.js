/* Acompanhamento diário de vendas (base: Demonstrativo de Vendas do sistema da loja).
   - "Vendas" (empresário): visão completa, todas as lojas e vendedores, drive diário.
   - "Acompanhamento" (gerente / vendedor): mesma tela, simplificada e travada na loja ou no próprio vendedor.
   Planos = Controle + Pós + Migração + Fibra + Upgrade (chip avulso e aparelho ficam à parte).
   Ritmo: dias úteis = segunda a sábado (Parâmetros), projeção = média por dia útil × dias úteis do mês.
   Regra do painel: variações sempre contra mês anterior, ano anterior e acumulado do ano. */
(function () {
  const PLANOS = ['CONTROLE', 'POS', 'MIGRACAO', 'FIBRA', 'UPGRADE'];
  const COR = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)'];

  function css() {
    if (document.getElementById('css-ad')) return;
    const s = document.createElement('style'); s.id = 'css-ad';
    s.textContent = `
    .ad-sel { border: 1px solid var(--line); background: var(--surface); border-radius: 12px; padding: 7px 10px; font-weight: 650; font-size: 13px; color: var(--ink); }
    .ad-ritmo { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
    .ad-ritmo span { display: block; font-size: 11px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .03em; }
    .ad-ritmo b { display: block; font: 600 18px/1.2 var(--f-titulo); font-variant-numeric: tabular-nums; }
    .ad-ritmo small { color: var(--muted); font-size: 11.5px; }
    .ad-q { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 12px; }
    .ad-q div { min-width: 0; }
    .ad-q span { display: block; font-size: 11.5px; color: var(--muted); font-weight: 650; }
    .ad-q b { font: 600 17px/1.25 var(--f-titulo); font-variant-numeric: tabular-nums; }
    .ad-q i { display: block; height: 5px; border-radius: 3px; background: var(--surface-3); margin-top: 3px; overflow: hidden; }
    .ad-q i em { display: block; height: 100%; }
    .ad-heat { width: 100%; border-collapse: separate; border-spacing: 2px; font-size: 11px; table-layout: fixed; }
    .ad-heat th { font-weight: 700; color: var(--muted); text-align: center; padding: 0; }
    .ad-heat th.nm, .ad-heat td.nm { text-align: left; width: 120px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 650; color: var(--ink); font-size: 12px; }
    .ad-heat th.tt, .ad-heat td.tt { width: 34px; text-align: right; font-weight: 800; color: var(--ink); font-size: 12px; }
    .ad-heat td.c { height: 24px; border-radius: 4px; text-align: center; font-weight: 700; font-variant-numeric: tabular-nums; }
    .ad-heat td.dom { background: transparent !important; }
    .ad-rank { display: grid; gap: 8px; }
    .ad-rank .ln { display: grid; grid-template-columns: 20px minmax(0, 1fr) auto; gap: 2px 8px; align-items: center; font-size: 13px; }
    .ad-rank .pos { font: 800 12px var(--f-titulo); color: var(--muted); }
    .ad-rank .nm { font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ad-rank .vl { font-weight: 800; font-variant-numeric: tabular-nums; }
    .ad-rank .det { grid-column: 2 / -1; font-size: 11.5px; color: var(--muted); }
    .ad-rank .vf-bar { grid-column: 2 / -1; height: 6px; background: var(--surface-3); border-radius: 3px; overflow: hidden; }
    .ad-rank .vf-bar i { display: block; height: 100%; border-radius: 0 3px 3px 0; }
    @media (max-width: 760px) { .ad-heat-wrap { overflow-x: auto; } .ad-heat { min-width: 560px; } }`;
    document.head.appendChild(s);
  }

  const diasDoMes = mes => { const [a, m] = mes.split('-').map(Number); return Array.from({ length: new Date(a, m, 0).getDate() }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`); };
  const dow = d => new Date(d + 'T12:00').getDay();

  async function render(el, { App }, simples) {
    VF.css(); css();
    const [vds, lojasT, inds, vendsCad, par] = await Promise.all([Dados.vendas(), Dados.lojas(), Dados.indicadores(), Dados.vendedores(), Dados.parametros()]);
    const sess = DB.sessao || {};
    if (!vds.length) {
      el.innerHTML = `<div class="cartao vazio"><h2>Sem vendas importadas</h2><p>${App.pode('admin') ? 'Importe o Demonstrativo de Vendas do sistema da loja (pode ser vários meses de uma vez).' : 'Assim que as vendas forem importadas, seu acompanhamento aparece aqui.'}</p>${App.pode('admin') ? '<a class="btn pri" href="#importar">Importar dados</a>' : ''}</div>`;
      return;
    }
    const F = App.filtros, k = simples ? 'S' : 'V';
    // travas por perfil
    const travaLoja = !App.pode('admin') ? sess.loja_id : null;
    let travaVend = null;
    if (App.papel === 'vendedor') {
      const v = vendsCad.find(x => x.perfil_id === sess.id) || vendsCad.find(x => sess.nome_vendas && U.norm(x.nome) === U.norm(sess.nome_vendas));
      travaVend = v ? v.nome : (sess.nome_vendas || '__ninguem__');
    }
    const base = vds.filter(v => (!travaLoja || v.loja_id === travaLoja) && (!travaVend || U.norm(v.vendedor) === U.norm(travaVend)));
    if (!base.length) { el.innerHTML = '<div class="cartao vazio"><h2>Nada para mostrar ainda</h2><p>Não há vendas ligadas ao seu usuário. Peça ao empresário para ligar seu acesso ao seu nome em Cadastros › Equipe.</p></div>'; return; }
    const meses = [...new Set(base.map(v => v.dia.slice(0, 7)))].sort();
    if (!meses.includes(F['mes' + k])) F['mes' + k] = meses[meses.length - 1];
    const mes = F['mes' + k], ano = mes.slice(0, 4);
    const lojas = lojasT.filter(l => base.some(v => v.loja_id === l.id));
    if (F['loja' + k] && !lojas.some(l => l.id === F['loja' + k])) F['loja' + k] = '';
    const fl = v => (!F['loja' + k] || v.loja_id === F['loja' + k]) && (!F['vend' + k] || v.vendedor === F['vend' + k]);
    const doMes = base.filter(v => v.dia.startsWith(mes) && fl(v));
    const vendedoresMes = [...new Set(base.filter(v => v.dia.startsWith(mes) && (!F['loja' + k] || v.loja_id === F['loja' + k])).map(v => v.vendedor))].sort();
    if (F['vend' + k] && !vendedoresMes.includes(F['vend' + k])) F['vend' + k] = '';

    const ehPlano = v => PLANOS.includes(v.indicador);
    const planos = (arr) => U.soma(arr.filter(ehPlano), v => v.qtd);
    const planosMes = m => { const xs = base.filter(v => v.dia.startsWith(m) && fl(v)); return xs.length ? planos(xs) : null; };
    const P = planos(doMes);
    const vMom = VF.varia(P, planosMes(VF.desloca(mes, -1))), vYoy = VF.varia(P, planosMes(VF.desloca(mes, -12)));
    const acum = a => { let t = 0, ok = false; for (let m = 1; m <= +mes.slice(5); m++) { const x = planosMes(`${a}-${String(m).padStart(2, '0')}`); if (x != null) { t += x; ok = true; } } return ok ? t : null; };
    const ac = acum(ano), vYtd = VF.varia(ac, acum(String(+ano - 1)));

    // ritmo
    const semana = (par.dias_semana || [1, 2, 3, 4, 5, 6]);
    const dias = diasDoMes(mes), uteis = dias.filter(d => semana.includes(dow(d)));
    const hoje = U.hoje(), emCurso = hoje.startsWith(mes);
    const ultimoDia = doMes.map(v => v.dia).sort().pop();
    const corte = emCurso ? hoje : dias[dias.length - 1];
    const uteisPassados = uteis.filter(d => d <= corte).length || 1;
    const media = P / uteisPassados, proj = emCurso ? media * uteis.length : P;
    const metas = (await DB.listar('metas', { competencia: mes })).filter(m => (!F['loja' + k] || m.loja_id === F['loja' + k]) && !m.vendedor_id);
    const metaPlanos = U.soma(metas.filter(m => PLANOS.includes(m.indicador)), m => m.qtd || 0);

    // indicadores
    const nomeInd = c => (inds.find(i => i.codigo === c) || {}).nome || ({ CHIP: 'Chip avulso', OUTROS: 'Outros' }[c] || U.titulo(c));
    const ordemInd = c => { const i = inds.find(x => x.codigo === c); return i ? i.ordem : 99; };
    const codigos = [...new Set(doMes.map(v => v.indicador))].sort((a, b) => ordemInd(a) - ordemInd(b));
    const corInd = c => COR[(Math.max(1, ordemInd(c)) - 1) % COR.length];
    const porInd = codigos.map(c => { const xs = doMes.filter(v => v.indicador === c); return { c, q: U.soma(xs, v => v.qtd), rc: U.soma(xs, v => v.receita_contratada), rec: U.soma(xs, v => v.receita), custo: U.soma(xs, v => v.custo) }; });
    const maxInd = Math.max(1, ...porInd.map(x => x.q));

    // qualidade da venda
    const pl = doMes.filter(ehPlano), nPl = U.soma(pl, v => v.qtd) || 0;
    const app = nPl ? U.soma(pl, v => v.app) / nPl : null;
    const portab = nPl ? U.soma(pl.filter(v => v.movimento === 'Portabilidade'), v => v.qtd) / nPl : null;
    const esim = nPl ? U.soma(pl, v => v.esim) / nPl : null;
    const ticket = nPl ? U.soma(pl, v => v.receita_contratada) / nPl : null;
    const migr = nPl ? U.soma(pl.filter(v => v.indicador === 'MIGRACAO'), v => v.qtd) / nPl : null;
    const RG = CATALOGO.REGRAS_TIM;

    // vendedores
    const rank = vendedoresMes.filter(n => !F['vend' + k] || n === F['vend' + k]).map(n => {
      const xs = doMes.filter(v => v.vendedor === n), q = planos(xs), p2 = xs.filter(ehPlano), nq = U.soma(p2, v => v.qtd);
      const cad = vendsCad.find(v => v.nome === n);
      return { n, q, chip: U.soma(xs.filter(v => v.indicador === 'CHIP'), v => v.qtd), rc: U.soma(p2, v => v.receita_contratada), app: nq ? U.soma(p2, v => v.app) / nq : null, cad, loja: lojasT.find(l => l.id === (xs[0] || {}).loja_id) };
    }).sort((a, b) => b.q - a.q);
    const maxR = Math.max(1, ...rank.map(r => r.q));

    const tituloSimples = App.papel === 'vendedor' ? 'Minhas vendas' : 'Acompanhamento da loja';
    el.innerHTML = `<div class="vf">
      <div class="vf-topo"><h1>${simples ? tituloSimples : 'Acompanhamento diário'}</h1>
        <div class="vf-meses" id="meses"><span class="vf-ano">${ano}</span>${Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`).map((c, i) => { const v = planosMes(c), mx = Math.max(1, ...meses.map(planosMes).map(x => x || 0)); return `<button class="vf-mes ${c === mes ? 'ativo' : ''}" data-c="${c}" ${v == null ? 'disabled' : ''} title="${v == null ? 'sem vendas importadas' : v + ' planos'}"><i style="height:${v == null ? 3 : Math.max(4, v / mx * 22)}px"></i>${U.MES_CURTO[i]}</button>`; }).join('')}</div>
        ${!travaLoja && lojas.length > 1 ? `<div class="vf-seg" id="segLoja"><button data-l="" class="${!F['loja' + k] ? 'ativo' : ''}">Todas</button>${lojas.map(l => `<button data-l="${l.id}" class="${F['loja' + k] === l.id ? 'ativo' : ''}">${U.esc(l.nome)}</button>`).join('')}</div>` : ''}
        ${!travaVend && vendedoresMes.length > 1 ? `<select class="ad-sel" id="selVend"><option value="">Todos os vendedores</option>${vendedoresMes.map(n => `<option ${n === F['vend' + k] ? 'selected' : ''}>${U.esc(n)}</option>`).join('')}</select>` : ''}
      </div>
      <div class="vf-grade">
        <div class="vf-col c1">
          <div class="vf-card vf-hero"><div class="rot">Planos vendidos · ${U.compLonga(mes)}</div><div class="val">${U.int(P)}${metaPlanos ? ` <small style="font-size:15px;opacity:.8">de ${U.int(metaPlanos)} (${U.pct(P / metaPlanos, 0)})</small>` : ''}</div>
            <div class="vf-comp"><div>vs mês anterior<b>${VF.seta(vMom)}</b></div><div>vs ano anterior<b>${VF.seta(vYoy)}</b></div><div>acum. ${ano} · ${U.int(ac || 0)} planos<b>${VF.seta(vYtd)}</b></div></div></div>
          <div class="vf-card"><h2>Ritmo do mês<small>${uteisPassados} de ${uteis.length} dias úteis</small></h2>
            <div class="ad-ritmo"><div><span>Média/dia útil</span><b>${media.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</b></div>
              <div><span>${emCurso ? 'Projeção' : 'Fechamento'}</span><b>${U.int(proj)}</b>${metaPlanos ? `<small>${U.pct(proj / metaPlanos, 0)} da meta</small>` : ''}</div>
              <div><span>Último dia</span><b>${ultimoDia ? ultimoDia.slice(8) + '/' + ultimoDia.slice(5, 7) : '—'}</b><small>${ultimoDia ? planos(doMes.filter(v => v.dia === ultimoDia)) + ' planos' : ''}</small></div></div>
            ${metaPlanos && emCurso ? `<p class="vf-nota" style="margin:8px 0 0">Para bater a meta: <b>${Math.max(0, (metaPlanos - P) / Math.max(1, uteis.length - uteisPassados)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</b> planos por dia útil restante.</p>` : ''}</div>
        </div>
        <div class="vf-col c2">
          <div class="vf-card"><h2>Vendas por dia<small>${U.int(U.soma(doMes, v => v.qtd))} itens no mês</small></h2>
            <div class="legenda" style="margin:0 0 4px">${porInd.map(x => `<span><i style="background:${corInd(x.c)}"></i>${U.esc(nomeInd(x.c))}</span>`).join('')}</div>
            <div class="grafico" id="gDia"></div></div>
          <div class="vf-card"><h2>Qualidade da venda<small>planos do mês</small></h2>
            <div class="ad-q">
              <div><span>Pelo APP TIM Vendas</span><b style="color:var(--${app == null ? 'muted' : app >= RG.app_tim_vendas_min ? 'ok' : 'ruim'})">${app == null ? '—' : U.pct(app, 0)}</b><i><em style="width:${(app || 0) * 100}%;background:var(--${app >= RG.app_tim_vendas_min ? 'ok' : 'ruim'})"></em></i></div>
              <div><span>Portabilidade</span><b>${portab == null ? '—' : U.pct(portab, 0)}</b><i><em style="width:${(portab || 0) * 100}%;background:var(--s1)"></em></i></div>
              <div><span>Migração (pré → pós)</span><b>${migr == null ? '—' : U.pct(migr, 0)}</b><i><em style="width:${(migr || 0) * 100}%;background:var(--s2)"></em></i></div>
              <div><span>Ticket médio do plano</span><b>${ticket == null ? '—' : U.reais(ticket)}</b></div>
            </div>
            <p class="vf-nota" style="margin:8px 0 0">A TIM exige ${U.pct(RG.app_tim_vendas_min, 0)} das vendas pelo APP TIM Vendas para o Canvass PDV cheio${esim ? ` · eSIM em ${U.pct(esim, 0)}` : ''}.</p></div>
        </div>
        <div class="vf-col c3">
          <div class="vf-card"><h2>Por indicador<small>${U.compLonga(mes)}</small></h2>
            <div class="vf-lojas">${porInd.map(x => `<div class="vf-loja"><span class="cor" style="background:${corInd(x.c)}"></span><span class="nome">${U.esc(nomeInd(x.c))}</span><span class="vl">${U.int(x.q)}</span>
              <span class="vf-bar"><i style="width:${Math.max(0, x.q / maxInd * 100)}%;background:${corInd(x.c)}"></i></span>
              <span class="det">${PLANOS.includes(x.c) && x.rc ? `mensalidade média ${U.reais(x.rc / Math.max(1, x.q))}` : (x.c === 'APARELHO' || x.c === 'ACESSORIO') && x.rec ? `${U.reais(x.rec, 0)} vendidos · margem ${U.pct((x.rec - x.custo) / x.rec, 0)}` : x.rec ? `${U.reais(x.rec, 0)} na loja` : ''}</span></div>`).join('')}</div></div>
          ${travaVend ? '' : `<div class="vf-card"><h2>Ranking de vendedores<small>planos</small></h2>
            <div class="ad-rank">${rank.map((r, i) => `<div class="ln"><span class="pos">${i + 1}º</span><span class="nm">${U.esc(r.n)}${r.cad ? '' : ' <span class="etq alerta" title="não está em Cadastros › Equipe">!</span>'}</span><span class="vl">${U.int(r.q)}</span>
              <span class="vf-bar"><i style="width:${r.q / maxR * 100}%;background:var(--s1)"></i></span>
              <span class="det">${r.loja && lojas.length > 1 ? U.esc(r.loja.nome) + ' · ' : ''}${r.chip ? r.chip + ' chips · ' : ''}${r.q ? 'ticket ' + U.reais(r.rc / r.q) + ' · ' : ''}APP ${r.app == null ? '—' : U.pct(r.app, 0)}</span></div>`).join('') || '<p class="sub">Sem vendas.</p>'}</div></div>`}
        </div>
      </div>
      ${!simples || App.papel === 'gerente' ? `<div class="vf-card"><h2>Drive diário por vendedor<small>planos por dia · domingos em branco</small></h2>
            <div class="ad-heat-wrap"><table class="ad-heat" id="heat"></table></div></div>` : ''}
      <p class="vf-nota">Planos = Controle, Pós, Migração, Fibra e Upgrade. Chip avulso e aparelho aparecem à parte. Dias úteis: ${semana.length === 6 ? 'segunda a sábado' : semana.length + ' por semana'} (ajuste em Cadastros › Parâmetros).</p>
    </div>`;

    // gráfico diário empilhado por indicador
    const series = codigos.map(c => ({ nome: nomeInd(c), cor: corInd(c), v: Object.fromEntries(dias.map(d => [d, Math.max(0, U.soma(doMes.filter(v => v.dia === d && v.indicador === c), v => v.qtd))])) }));
    VF.empilhado(el.querySelector('#gDia'), dias, series, null, { altura: 190, fmt: v => U.int(v), fmtEixo: v => String(v), rotulo: d => String(+d.slice(8)), titulo: d => `${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][dow(d)]} ${d.slice(8)}/${d.slice(5, 7)}` });

    // heatmap vendedor × dia
    const ht = el.querySelector('#heat');
    if (ht) {
      const nomes = rank.map(r => r.n);
      const val = (n, d) => planos(doMes.filter(v => v.vendedor === n && v.dia === d));
      const maxC = Math.max(1, ...nomes.flatMap(n => dias.map(d => val(n, d))));
      const cel = q => { if (!q) return 'background:var(--surface-2);color:transparent'; const t = q / maxC; return `background:color-mix(in srgb, var(--s1) ${Math.round(18 + t * 82)}%, var(--surface));color:${t > 0.5 ? '#fff' : 'var(--ink)'}`; };
      ht.innerHTML = `<thead><tr><th class="nm"></th>${dias.map(d => `<th>${dow(d) === 0 ? '' : +d.slice(8)}</th>`).join('')}<th class="tt">Tot</th></tr></thead><tbody>
        ${nomes.map(n => `<tr><td class="nm" title="${U.esc(n)}">${U.esc((w => w.length > 1 ? w[0] + ' ' + w[w.length - 1] : w[0])(n.split(' ')))}</td>${dias.map(d => { const q = val(n, d); return dow(d) === 0 && !q ? '<td class="c dom"></td>' : `<td class="c" style="${cel(q)}" data-dica="${U.esc(`<b>${U.esc(n)}</b><br>${d.split('-').reverse().join('/')}: ${q} plano(s)`)}">${q || ''}</td>`; }).join('')}<td class="tt">${U.int(planos(doMes.filter(v => v.vendedor === n)))}</td></tr>`).join('')}
        <tr><td class="nm" style="color:var(--muted)">Total</td>${dias.map(d => { const q = U.soma(nomes, n => val(n, d)); return `<td style="text-align:center;font-weight:800;color:var(--muted)">${dow(d) === 0 && !q ? '' : q || ''}</td>`; }).join('')}<td class="tt">${U.int(P)}</td></tr></tbody>`;
      G.ligarDicas(ht);
    }

    const re = () => render(el, { App }, simples);
    el.querySelectorAll('#meses .vf-mes').forEach(b => b.onclick = () => { F['mes' + k] = b.dataset.c; re(); });
    el.querySelectorAll('#segLoja button').forEach(b => b.onclick = () => { F['loja' + k] = b.dataset.l; re(); });
    const sv = el.querySelector('#selVend'); if (sv) sv.onchange = () => { F['vend' + k] = sv.value; re(); };
    el.querySelectorAll('#gDia .alvo').forEach(r => r.style.cursor = 'default');
  }

  // substitui os quadros "aguardando" de Vendas e Acompanhamento
  for (const id of ['vendas', 'equipe']) { const i = MODULOS.findIndex(m => m.id === id); if (i >= 0) MODULOS.splice(i, 1); }
  MODULOS.push({ id: 'vendas', nome: 'Acompanhamento diário', icone: 'vendas', ordem: 1, papeis: ['admin'], render: (el, ctx) => render(el, ctx, false) });
  MODULOS.push({ id: 'equipe', nome: () => App.papel === 'vendedor' ? 'Minhas vendas' : 'Acompanhamento', icone: 'equipe', ordem: 2, papeis: ['gerente', 'vendedor'], render: (el, ctx) => render(el, ctx, true) });
})();
