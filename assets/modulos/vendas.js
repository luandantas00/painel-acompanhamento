/* Acompanhamento diário de vendas (base: Demonstrativo de Vendas do sistema da loja).
   Ordem da tela (pedido do Luan): números primeiro, gráficos de histórico embaixo.
   1. Cartões por indicador: realizado, meta, atingimento, projeção, variação mês/ano
   2. Vendas por dia × indicador (matriz com números) + barras por dia com total escrito
   3. Por loja e por vendedor: cada indicador com realizado, meta, %, mês/ano; totais
   4. Drive diário por vendedor, qualidade da venda
   5. Históricos: uma linha por indicador, com o valor de cada mês escrito
   Planos = Controle + Pós + Migração + Fibra + Upgrade. Chip, aparelho e acessório à parte.
   Dias úteis: segunda a sábado (Parâmetros). Regra: variações mês contra mês, ano contra ano e acumulado do ano. */
(function () {
  const PLANOS = ['CONTROLE', 'POS', 'MIGRACAO', 'FIBRA', 'UPGRADE'];
  const TOT = 'PLANOS';
  const COR = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)'];

  function css() {
    if (document.getElementById('css-ad')) return;
    const s = document.createElement('style'); s.id = 'css-ad';
    s.textContent = `
    .ad-sel { border: 1px solid var(--line); background: var(--surface); border-radius: 12px; padding: 7px 10px; font-weight: 650; font-size: 13px; color: var(--ink); }
    .ad-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
    .ad-k { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 11px 12px 10px; box-shadow: var(--sombra); border-top: 4px solid var(--c); min-width: 0; }
    .ad-k.tot { background: linear-gradient(140deg, var(--lat-1), var(--lat-2)); color: #fff; border-color: transparent; border-top-color: transparent; }
    .ad-k .nm { font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: .03em; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ad-k.tot .nm, .ad-k.tot .ln { color: rgba(255,255,255,.85); }
    .ad-k .rv { display: flex; align-items: baseline; gap: 6px; margin: 2px 0 4px; }
    .ad-k .rv b { font: 600 28px/1.1 var(--f-titulo); font-variant-numeric: tabular-nums; }
    .ad-k .rv span { font-size: 12.5px; color: var(--muted); font-weight: 650; }
    .ad-k.tot .rv span { color: rgba(255,255,255,.8); }
    .ad-k .bar { height: 6px; border-radius: 3px; background: var(--surface-3); overflow: hidden; margin: 2px 0 5px; }
    .ad-k.tot .bar { background: rgba(255,255,255,.2); }
    .ad-k .bar i { display: block; height: 100%; border-radius: 3px; }
    .ad-k .ln { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 6px; font-size: 11.5px; color: var(--muted); font-weight: 600; }
    .ad-k.tot .vf-var.sobe { color: #9ff0c2; } .ad-k.tot .vf-var.desce { color: #ffc2c2; } .ad-k.tot .vf-var.neutro { color: rgba(255,255,255,.7); }
    .vf-var.sobe { color: var(--ok); } .vf-var.desce { color: var(--ruim); } .vf-var.neutro { color: var(--faint); font-weight: 600; }
    .ad-mx-wrap { overflow-x: auto; }
    .ad-mx { width: 100%; border-collapse: separate; border-spacing: 2px; font-size: 12px; table-layout: fixed; min-width: 760px; }
    .ad-mx th { font-size: 10.5px; font-weight: 800; color: var(--muted); text-align: center; padding: 2px 0; }
    .ad-mx th.dom { color: var(--faint); }
    .ad-mx .nm { width: 128px; text-align: left; font-weight: 700; color: var(--ink); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-left: 6px; border-left: 4px solid var(--c); }
    .ad-mx td.c { height: 26px; border-radius: 5px; text-align: center; font-weight: 800; font-variant-numeric: tabular-nums; }
    .ad-mx td.dom { background: repeating-linear-gradient(135deg, var(--surface-2) 0 3px, transparent 3px 6px) !important; }
    .ad-mx .tt { width: 46px; text-align: right; font-weight: 800; font-size: 12.5px; padding-right: 4px; }
    .ad-mx .mt { width: 46px; text-align: right; color: var(--muted); font-weight: 700; }
    .ad-mx .pc { width: 52px; text-align: right; font-weight: 800; }
    .ad-mx tr.total td { border-top: 2px solid var(--line); padding-top: 3px; }
    .ad-tab-wrap { overflow-x: auto; }
    .ad-tab { width: 100%; border-collapse: collapse; font-size: 12.5px; min-width: 760px; }
    .ad-tab th { font-size: 11px; text-transform: uppercase; letter-spacing: .03em; color: var(--muted); font-weight: 800; padding: 6px 8px; border-bottom: 2px solid var(--line); text-align: right; white-space: nowrap; }
    .ad-tab th:first-child { text-align: left; }
    .ad-tab th .cor { display: inline-block; width: 9px; height: 9px; border-radius: 3px; margin-right: 5px; }
    .ad-tab td { padding: 7px 8px; border-bottom: 1px solid var(--line-2); text-align: right; vertical-align: top; }
    .ad-tab td:first-child { text-align: left; font-weight: 700; width: 170px; min-width: 150px; }
    .ad-tab td:first-child small { display: block; color: var(--muted); font-weight: 600; }
    .ad-tab .v { font: 600 17px/1.15 var(--f-titulo); font-variant-numeric: tabular-nums; }
    .ad-tab .m { font-size: 11px; color: var(--muted); font-weight: 650; white-space: nowrap; }
    .ad-tab .p { font-weight: 800; }
    .ad-tab tr.total td { background: var(--surface-2); font-weight: 700; border-top: 2px solid var(--line); }
    .ad-tab td.col-tot { background: color-mix(in srgb, var(--accent) 6%, transparent); }
    .ad-heat { width: 100%; border-collapse: separate; border-spacing: 2px; font-size: 11px; table-layout: fixed; min-width: 700px; }
    .ad-heat th { font-weight: 700; color: var(--muted); text-align: center; padding: 0; }
    .ad-heat th.nm, .ad-heat td.nm { text-align: left; width: 124px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 650; color: var(--ink); font-size: 12px; }
    .ad-heat th.tt, .ad-heat td.tt { width: 38px; text-align: right; font-weight: 800; color: var(--ink); font-size: 12px; }
    .ad-heat td.c { height: 22px; border-radius: 4px; text-align: center; font-weight: 700; font-variant-numeric: tabular-nums; }
    .ad-heat td.dom { background: transparent !important; }
    .ad-qual { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
    .ad-qual div span { display: block; font-size: 11.5px; color: var(--muted); font-weight: 650; }
    .ad-qual div b { font: 600 20px/1.2 var(--f-titulo); font-variant-numeric: tabular-nums; }
    .ad-qual div i { display: block; height: 5px; border-radius: 3px; background: var(--surface-3); margin-top: 3px; overflow: hidden; }
    .ad-qual div i em { display: block; height: 100%; }
    .ad-hist { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 330px), 1fr)); gap: 12px; }
    .ad-hist .vf-card h2 .cor { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
    @media (max-width: 760px) {
      .ad-mx .nm, .ad-heat .nm { position: sticky; left: 0; z-index: 2; background: var(--surface); width: 96px; }
      .ad-tab td:first-child, .ad-tab th:first-child { position: sticky; left: 0; z-index: 2; background: var(--surface); width: 120px; min-width: 120px; }
      .ad-tab tr.total td:first-child { background: var(--surface-2); }
      .ad-k .rv b { font-size: 24px; }
    }
    .ad-sec { font: 600 15px var(--f-titulo); margin: 6px 0 -2px; color: var(--muted); text-transform: uppercase; letter-spacing: .05em; }`;
    document.head.appendChild(s);
  }

  const diasDoMes = mes => { const [a, m] = mes.split('-').map(Number); return Array.from({ length: new Date(a, m, 0).getDate() }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`); };
  const dow = d => new Date(d + 'T12:00').getDay();
  const seta = v => v == null ? '<span class="vf-var neutro" title="sem histórico para comparar">—</span>' : VF.seta(v);
  const pctTxt = v => v == null ? '—' : U.pct(v, 0);
  const corPct = v => v == null ? 'var(--muted)' : v >= 1 ? 'var(--ok)' : v >= 0.8 ? 'var(--alerta)' : 'var(--ruim)';

  async function render(el, { App }, simples) {
    VF.css(); css();
    const [vds, lojasT, inds, vendsCad, par, metasT] = await Promise.all([Dados.vendas(), Dados.lojas(), Dados.indicadores(), Dados.vendedores(), Dados.parametros(), DB.listar('metas')]);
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
    const lojaSel = F['loja' + k];
    const vendedoresMes = [...new Set(base.filter(v => v.dia.startsWith(mes) && (!lojaSel || v.loja_id === lojaSel)).map(v => v.vendedor))].sort();
    if (F['vend' + k] && !vendedoresMes.includes(F['vend' + k])) F['vend' + k] = '';
    const vendSel = F['vend' + k];
    const fl = v => (!lojaSel || v.loja_id === lojaSel) && (!vendSel || v.vendedor === vendSel);
    const doMes = base.filter(v => v.dia.startsWith(mes) && fl(v));

    // indicadores da tela: os que aparecem no ano (ordem do cadastro), planos primeiro
    const ordemInd = c => { const i = inds.find(x => x.codigo === c); return i ? i.ordem : 99; };
    const doAno = base.filter(v => v.dia.startsWith(ano) && fl(v));
    const cods = [...new Set(doAno.map(v => v.indicador))].filter(c => c !== 'OUTROS').sort((a, b) => (PLANOS.includes(b) - PLANOS.includes(a)) || ordemInd(a) - ordemInd(b));
    const codsPl = cods.filter(c => PLANOS.includes(c));
    const nomeInd = c => c === TOT ? 'Total de planos' : (inds.find(i => i.codigo === c) || {}).nome || ({ CHIP: 'Chip avulso', OUTROS: 'Outros' }[c] || U.titulo(c));
      const COR_FIXA = { CONTROLE: 'var(--s1)', POS: 'var(--s2)', MIGRACAO: 'var(--s5)', FIBRA: 'var(--s3)', UPGRADE: 'var(--s7)', PRE: 'var(--s4)', CHIP: 'var(--s6)', APARELHO: 'var(--s8)', ACESSORIO: 'var(--faint)' };
    const corInd = c => c === TOT ? 'var(--accent)' : COR_FIXA[c] || COR[(Math.max(1, ordemInd(c)) - 1) % COR.length];
    const LIN = [TOT, ...cods];

    // somas
    const qt = (arr, c) => U.soma(arr.filter(v => c === TOT ? PLANOS.includes(v.indicador) : v.indicador === c), v => v.qtd);
    const real = (m, c, f) => { const xs = base.filter(v => v.dia.startsWith(m) && (f || fl)(v)); return xs.length ? qt(xs, c) : null; };
    // metas: da loja (vendedor vazio) ou do vendedor
    const metaDe = (m, c, lojaId, vendNome) => {
      const ms = metasT.filter(x => x.competencia === m);
      const codes = c === TOT ? PLANOS : [c];
      if (vendNome) { const cad = vendsCad.find(v => v.nome === vendNome); if (!cad) return null; const xs = ms.filter(x => x.vendedor_id === cad.id && codes.includes(x.indicador)); return xs.length ? U.soma(xs, x => x.qtd) : null; }
      const xs = ms.filter(x => !x.vendedor_id && codes.includes(x.indicador) && (lojaId ? x.loja_id === lojaId : lojas.some(l => l.id === x.loja_id)));
      return xs.length ? U.soma(xs, x => x.qtd) : null;
    };
    const metaSel = c => metaDe(mes, c, lojaSel || null, vendSel || null);

    // ritmo
    const semana = (par.dias_semana || [1, 2, 3, 4, 5, 6]);
    const dias = diasDoMes(mes), uteis = dias.filter(d => semana.includes(dow(d)));
    const hoje = U.hoje(), emCurso = hoje.startsWith(mes);
    const corte = emCurso ? hoje : dias[dias.length - 1];
    const uteisPassados = Math.max(1, uteis.filter(d => d <= corte).length);
    const proj = v => emCurso ? v / uteisPassados * uteis.length : v;
    const acum = (a, c, f) => { let t = 0, ok = false; for (let m = 1; m <= +mes.slice(5); m++) { const x = real(`${a}-${String(m).padStart(2, '0')}`, c, f); if (x != null) { t += x; ok = true; } } return ok ? t : null; };

    // ---------- 1. cartões por indicador
    const cartao = c => {
      const r = qt(doMes, c), mt = metaSel(c), at = mt ? r / mt : null, pj = proj(r);
      const vm = VF.varia(r, real(VF.desloca(mes, -1), c)), va = VF.varia(r, real(VF.desloca(mes, -12), c));
      return `<div class="ad-k ${c === TOT ? 'tot' : ''}" style="--c:${corInd(c)}"><div class="nm" title="${U.esc(nomeInd(c))}">${U.esc(nomeInd(c))}</div>
        <div class="rv"><b>${U.int(r)}</b><span>${mt ? `/ ${U.int(mt)} · <span style="color:${c === TOT ? '#fff' : corPct(at)}">${pctTxt(at)}</span>` : 'sem meta'}</span></div>
        <div class="bar"><i style="width:${mt ? Math.min(100, at * 100) : 0}%;background:${c === TOT ? '#fff' : corPct(at)}"></i></div>
        <div class="ln"><span>${emCurso ? 'proj. ' + U.int(pj) + (mt ? ' (' + pctTxt(pj / mt) + ')' : '') : 'fechado'}</span></div>
        <div class="ln"><span>mês ${seta(vm)}</span><span>ano ${seta(va)}</span></div></div>`;
    };

    // ---------- 2. matriz dia × indicador
    const porDia = (c, d) => qt(doMes.filter(v => v.dia === d), c);
    const matriz = () => {
      const linha = c => {
        const vs = dias.map(d => porDia(c, d)), mx = Math.max(1, ...vs), tot = qt(doMes, c), mt = metaSel(c);
        return `<tr class="${c === TOT ? 'total' : ''}"><td class="nm" style="--c:${corInd(c)}" title="${U.esc(nomeInd(c))}">${U.esc(nomeInd(c))}</td>
          ${dias.map((d, i) => { const q = vs[i], dom = !semana.includes(dow(d)); if (dom && !q) return '<td class="c dom"></td>'; const t = q / mx;
            return `<td class="c" style="${q ? `background:color-mix(in srgb, ${corInd(c)} ${Math.round(16 + t * 70)}%, var(--surface));color:${t > 0.55 ? '#fff' : 'var(--ink)'}` : 'background:var(--surface-2);color:var(--faint)'}" data-dica="${U.esc(`<b>${U.esc(nomeInd(c))}</b><br>${d.split('-').reverse().join('/')}: ${q}`)}">${q || '·'}</td>`; }).join('')}
          <td class="tt">${U.int(tot)}</td><td class="mt">${mt ? U.int(mt) : '—'}</td><td class="pc" style="color:${corPct(mt ? tot / mt : null)}">${mt ? pctTxt(tot / mt) : '—'}</td></tr>`;
      };
      return `<table class="ad-mx"><thead><tr><th class="nm" style="border:0"></th>${dias.map(d => `<th class="${semana.includes(dow(d)) ? '' : 'dom'}">${+d.slice(8)}<br>${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'][dow(d)]}</th>`).join('')}<th class="tt">Total</th><th class="mt">Meta</th><th class="pc">%</th></tr></thead>
        <tbody>${cods.map(linha).join('')}${linha(TOT)}</tbody></table>`;
    };

    // ---------- 3. tabelas por loja / por vendedor (mesmo formato)
    const celula = (r, mt, vm, va, extra) => `<div class="v">${U.int(r || 0)}</div>
      <div class="m">${mt ? `meta ${U.int(mt)} · <span class="p" style="color:${corPct(r / mt)}">${pctTxt(r / mt)}</span>` : 'sem meta'}</div>
      <div class="m">mês ${seta(vm)} · ano ${seta(va)}</div>${extra || ''}`;
    const tabela = (linhas, colunaNome) => {
      const colsCods = [...codsPl, ...cods.filter(c => !PLANOS.includes(c))];
      const cel = (f, c, lojaId, vendNome) => {
        const r = real(mes, c, f), mt = metaDe(mes, c, lojaId, vendNome);
        return celula(r, mt, VF.varia(r, real(VF.desloca(mes, -1), c, f)), VF.varia(r, real(VF.desloca(mes, -12), c, f)),
          c === TOT ? `<div class="m">acum. ${ano}: <b>${U.int(acum(ano, c, f) || 0)}</b> ${seta(VF.varia(acum(ano, c, f), acum(String(+ano - 1), c, f)))}</div>` : '');
      };
      return `<table class="ad-tab"><thead><tr><th>${colunaNome}</th>${colsCods.map(c => `<th><span class="cor" style="background:${corInd(c)}"></span>${U.esc(nomeInd(c))}</th>`).join('')}<th>Total de planos</th></tr></thead><tbody>
        ${linhas.map(L => `<tr class="${L.total ? 'total' : ''}"><td>${U.esc(L.nome)}${L.sub ? `<small>${U.esc(L.sub)}</small>` : ''}</td>${colsCods.map(c => `<td>${cel(L.f, c, L.lojaId, L.vend)}</td>`).join('')}<td class="col-tot">${cel(L.f, TOT, L.lojaId, L.vend)}</td></tr>`).join('')}
      </tbody></table>`;
    };
    const linhasLoja = lojas.filter(l => !lojaSel || l.id === lojaSel).map(l => ({ nome: l.nome, lojaId: l.id, f: v => v.loja_id === l.id }));
    if (linhasLoja.length > 1) linhasLoja.push({ nome: 'Total', total: true, lojaId: null, f: v => true });
    const rankVend = vendedoresMes.filter(n => !vendSel || n === vendSel).map(n => ({ n, q: qt(doMes.filter(v => v.vendedor === n), TOT) })).sort((a, b) => b.q - a.q);
    const linhasVend = rankVend.map(({ n }) => { const cad = vendsCad.find(v => v.nome === n), lj = lojasT.find(l => l.id === (doMes.find(v => v.vendedor === n) || {}).loja_id);
      return { nome: n, sub: [lj && lojas.length > 1 ? lj.nome : '', cad ? cad.cargo || '' : 'fora da equipe cadastrada'].filter(Boolean).join(' · '), vend: n, f: v => v.vendedor === n && (!lojaSel || v.loja_id === lojaSel) }; });
    if (linhasVend.length > 1) linhasVend.push({ nome: 'Total', total: true, f: v => (!lojaSel || v.loja_id === lojaSel), lojaId: lojaSel || null });

    // qualidade
    const pl = doMes.filter(v => PLANOS.includes(v.indicador)), nPl = U.soma(pl, v => v.qtd) || 0;
    const qv = f => nPl ? U.soma(pl.filter(f || (() => true)), v => v.qtd) / nPl : null;
    const app = nPl ? U.soma(pl, v => v.app) / nPl : null, esim = nPl ? U.soma(pl, v => v.esim) / nPl : null;
    const ticket = nPl ? U.soma(pl, v => v.receita_contratada) / nPl : null;
    const RG = CATALOGO.REGRAS_TIM;
    const ap = doMes.filter(v => v.indicador === 'APARELHO' || v.indicador === 'ACESSORIO'), apR = U.soma(ap, v => v.receita), apC = U.soma(ap, v => v.custo);

    const titulo = simples ? (App.papel === 'vendedor' ? 'Minhas vendas' : 'Acompanhamento da loja') : 'Acompanhamento diário';
    el.innerHTML = `<div class="vf">
      <div class="vf-topo"><h1>${titulo}</h1>
        <div class="vf-meses" id="meses"><span class="vf-ano">${ano}</span>${Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`).map((c, i) => { const v = real(c, TOT), mx = Math.max(1, ...meses.filter(x => x.startsWith(ano)).map(x => real(x, TOT) || 0)); return `<button class="vf-mes ${c === mes ? 'ativo' : ''}" data-c="${c}" ${v == null ? 'disabled' : ''} title="${v == null ? 'sem vendas importadas' : v + ' planos'}"><i style="height:${v == null ? 3 : Math.max(4, v / mx * 22)}px"></i>${U.MES_CURTO[i]}</button>`; }).join('')}</div>
        ${!travaLoja && lojas.length > 1 ? `<div class="vf-seg" id="segLoja"><button data-l="" class="${!lojaSel ? 'ativo' : ''}">Todas</button>${lojas.map(l => `<button data-l="${l.id}" class="${lojaSel === l.id ? 'ativo' : ''}">${U.esc(l.nome)}</button>`).join('')}</div>` : ''}
        ${!travaVend && vendedoresMes.length > 1 ? `<select class="ad-sel" id="selVend"><option value="">Todos os vendedores</option>${vendedoresMes.map(n => `<option ${n === vendSel ? 'selected' : ''}>${U.esc(n)}</option>`).join('')}</select>` : ''}
        ${App.pode('admin') ? '<a class="btn peq" href="#cadastros/metas">Metas</a>' : ''}
      </div>
      <p class="vf-nota" style="margin:-4px 0 0">${U.compLonga(mes)} · ${emCurso ? `${uteisPassados} de ${uteis.length} dias úteis · projeção pelo ritmo atual` : `mês fechado · ${uteis.length} dias úteis`}${metasT.some(m => m.competencia === mes) ? '' : ' · <b>metas do mês ainda não lançadas</b>'}</p>

      <div class="ad-kpis">${LIN.map(cartao).join('')}</div>

      <div class="vf-card"><h2>Vendas por dia e por indicador<small>dias não úteis riscados · passe o mouse para detalhes</small></h2>
        <div class="ad-mx-wrap">${matriz()}</div>
        <div class="legenda" style="margin:12px 0 2px">${cods.map(c => `<span><i style="background:${corInd(c)}"></i>${U.esc(nomeInd(c))}</span>`).join('')}</div>
        <div class="grafico" id="gDia"></div></div>

      ${!travaLoja && !simples ? `<div class="vf-card"><h2>Por loja<small>realizado · meta · atingimento · variação contra o mês e o ano anteriores</small></h2><div class="ad-tab-wrap">${tabela(linhasLoja, 'Loja')}</div></div>` : ''}
      ${!travaVend ? `<div class="vf-card"><h2>Por vendedor<small>mesmo formato, ordenado pelo total de planos</small></h2><div class="ad-tab-wrap">${tabela(linhasVend, 'Vendedor')}</div></div>` : ''}

      <div class="vf" style="gap:12px">
        ${!travaVend ? `<div class="vf-card"><h2>Drive diário por vendedor<small>escolha o produto</small></h2>
          <div class="vf-seg" id="segProd" style="margin-bottom:10px">${LIN.map(c => `<button data-p="${c}" class="${(F['prod' + k] || TOT) === c ? 'ativo' : ''}">${U.esc(c === TOT ? 'Total de planos' : nomeInd(c))}</button>`).join('')}</div>
          <div class="ad-mx-wrap"><table class="ad-heat" id="heat"></table></div></div>` : ''}
        <div class="vf-card"><h2>Qualidade da venda<small>planos do mês</small></h2>
          <div class="ad-qual">
            <div><span>Pelo APP TIM Vendas</span><b style="color:${app == null ? 'var(--muted)' : app >= RG.app_tim_vendas_min ? 'var(--ok)' : 'var(--ruim)'}">${pctTxt(app)}</b><i><em style="width:${(app || 0) * 100}%;background:${app >= RG.app_tim_vendas_min ? 'var(--ok)' : 'var(--ruim)'}"></em></i></div>
            <div><span>Portabilidade</span><b>${pctTxt(qv(v => v.movimento === 'Portabilidade'))}</b><i><em style="width:${(qv(v => v.movimento === 'Portabilidade') || 0) * 100}%;background:var(--s1)"></em></i></div>
            <div><span>Migração pré → pós</span><b>${pctTxt(qv(v => v.indicador === 'MIGRACAO'))}</b><i><em style="width:${(qv(v => v.indicador === 'MIGRACAO') || 0) * 100}%;background:var(--s2)"></em></i></div>
            <div><span>eSIM</span><b>${pctTxt(esim)}</b><i><em style="width:${(esim || 0) * 100}%;background:var(--s3)"></em></i></div>
            <div><span>Ticket médio do plano</span><b>${ticket == null ? '—' : U.reais(ticket)}</b></div>
            ${ap.length ? `<div><span>Aparelho e acessório</span><b>${U.reais(apR, 0)}</b><span>margem ${apR ? U.pct((apR - apC) / apR, 0) : '—'}</span></div>` : ''}
          </div>
          <p class="vf-nota" style="margin:10px 0 0">A TIM exige ${U.pct(RG.app_tim_vendas_min, 0)} das vendas pelo APP TIM Vendas para o Canvass PDV cheio.</p></div>
      </div>

      <h2 class="ad-sec">Histórico ${ano}</h2>
      <div class="ad-hist">${LIN.map((c, i) => `<div class="vf-card"><h2><span class="cor" style="background:${corInd(c)}"></span>${U.esc(nomeInd(c))}<small>acum. ${U.int(acum(ano, c) || 0)}${metasT.some(m => m.competencia.startsWith(ano)) ? ' · tracejado = meta' : ''}</small></h2><div class="grafico" id="h${i}"></div></div>`).join('')}</div>
      <p class="vf-nota">Planos = Controle, Pós, Migração, Fibra e Upgrade. Chip avulso, aparelho e acessório à parte. Dias úteis: ${semana.length === 6 ? 'segunda a sábado' : semana.length + ' por semana'} (Cadastros › Parâmetros).</p>
    </div>`;

    G.ligarDicas(el.querySelector('.ad-mx'));
    // barras por dia empilhadas por indicador, com o total escrito
    const series = cods.filter(c => c !== 'APARELHO' && c !== 'ACESSORIO').map(c => ({ nome: nomeInd(c), cor: corInd(c), v: Object.fromEntries(dias.map(d => [d, Math.max(0, porDia(c, d))])) }));
    VF.empilhado(el.querySelector('#gDia'), dias, series, null, { altura: 200, totais: true, fmt: v => U.int(v), fmtTotal: v => U.int(v), fmtEixo: v => String(v), rotulo: d => String(+d.slice(8)), titulo: d => `${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][dow(d)]} ${d.slice(8)}/${d.slice(5, 7)}` });

    // drive vendedor × dia, por produto
    const ht = el.querySelector('#heat');
    const desenharDrive = () => {
      if (!ht) return;
      const c = LIN.includes(F['prod' + k]) ? F['prod' + k] : TOT, cor = corInd(c);
      const nomes = [...rankVend.map(r => r.n)].sort((a, b) => qt(doMes.filter(v => v.vendedor === b), c) - qt(doMes.filter(v => v.vendedor === a), c));
      const val = (n, d) => qt(doMes.filter(v => v.vendedor === n && v.dia === d), c);
      const maxC = Math.max(1, ...nomes.flatMap(n => dias.map(d => val(n, d))));
      const cel = q => { if (!q) return 'background:var(--surface-2);color:transparent'; const t = q / maxC; return `background:color-mix(in srgb, ${cor} ${Math.round(18 + t * 82)}%, var(--surface));color:${t > 0.5 ? '#fff' : 'var(--ink)'}`; };
      const curto = n => (w => w.length > 1 ? w[0] + ' ' + w[w.length - 1] : w[0])(n.split(' '));
      ht.innerHTML = `<thead><tr><th class="nm"></th>${dias.map(d => `<th>${semana.includes(dow(d)) ? +d.slice(8) : ''}</th>`).join('')}<th class="tt">Tot</th><th class="tt">Meta</th><th class="tt">%</th></tr></thead><tbody>
        ${nomes.map(n => { const tot = qt(doMes.filter(v => v.vendedor === n), c), mt = metaDe(mes, c, null, n);
          return `<tr><td class="nm" title="${U.esc(n)}">${U.esc(curto(n))}</td>${dias.map(d => { const q = val(n, d); return !semana.includes(dow(d)) && !q ? '<td class="c dom"></td>' : `<td class="c" style="${cel(q)}" data-dica="${U.esc(`<b>${U.esc(n)}</b><br>${U.esc(nomeInd(c))}<br>${d.split('-').reverse().join('/')}: ${q}`)}">${q || ''}</td>`; }).join('')}<td class="tt">${U.int(tot)}</td><td class="tt" style="color:var(--muted)">${mt ? U.int(mt) : '—'}</td><td class="tt" style="color:${corPct(mt ? tot / mt : null)}">${mt ? pctTxt(tot / mt) : '—'}</td></tr>`; }).join('')}
        <tr><td class="nm" style="color:var(--muted)">Total</td>${dias.map(d => { const q = U.soma(nomes, n => val(n, d)); return `<td style="text-align:center;font-weight:800;color:var(--muted)">${q || ''}</td>`; }).join('')}<td class="tt">${U.int(qt(doMes, c))}</td><td></td><td></td></tr></tbody>`;
      G.ligarDicas(ht);
    };
    desenharDrive();
    el.querySelectorAll('#segProd button').forEach(b => b.onclick = () => { F['prod' + k] = b.dataset.p; el.querySelectorAll('#segProd button').forEach(x => x.classList.toggle('ativo', x === b)); desenharDrive(); });

    // históricos: uma linha por indicador com o valor de cada mês; meta tracejada
    const mesesAno = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`).filter(c => c <= meses[meses.length - 1]);
    LIN.forEach((c, i) => {
      const s = [{ nome: 'Realizado', cor: corInd(c), v: mesesAno.map(m => real(m, c)) }];
      const mt = mesesAno.map(m => metaDe(m, c, lojaSel || null, vendSel || null));
      if (mt.some(x => x != null)) s.push({ nome: 'Meta', cor: 'var(--faint)', v: mt, tracejada: true });
      G.linhas(el.querySelector('#h' + i), mesesAno.map(m => U.MES_CURTO[+m.slice(5) - 1]), s, { altura: 170, fmt: v => U.int(v), fmtEixo: v => String(v), titulo: 'histórico ' + nomeInd(c) });
    });

    const re = () => render(el, { App }, simples);
    el.querySelectorAll('#meses .vf-mes').forEach(b => b.onclick = () => { F['mes' + k] = b.dataset.c; re(); });
    el.querySelectorAll('#segLoja button').forEach(b => b.onclick = () => { F['loja' + k] = b.dataset.l; re(); });
    const sv = el.querySelector('#selVend'); if (sv) sv.onchange = () => { F['vend' + k] = sv.value; re(); };
  }

  for (const id of ['vendas', 'equipe']) { const i = MODULOS.findIndex(m => m.id === id); if (i >= 0) MODULOS.splice(i, 1); }
  MODULOS.push({ id: 'vendas', nome: 'Acompanhamento diário', icone: 'vendas', ordem: 1, papeis: ['admin'], render: (el, ctx) => render(el, ctx, false) });
  MODULOS.push({ id: 'equipe', nome: () => App.papel === 'vendedor' ? 'Minhas vendas' : 'Acompanhamento', icone: 'equipe', ordem: 2, papeis: ['gerente', 'vendedor'], soPara: ['gerente', 'vendedor'], render: (el, ctx) => render(el, ctx, true) });
})();
