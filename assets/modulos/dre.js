/* Financeiro > DRE (regime de competência).
   Receita: comissão da operadora pelo mês da venda (extrato) + vendas da loja (Demonstrativo de Vendas; sem ele, o caixa) + lançamentos de receita.
   Custos: custo dos aparelhos, chips e acessórios vendidos (Demonstrativo de Vendas) + lançamentos.
   Deduções: descontos e estornos do extrato + impostos (alíquota em Parâmetros e/ou lançamentos).
   Custos e despesas: lançamentos, pela competência. Lançamentos da categoria 1.1 (recebimento da comissão)
   ficam fora, porque a comissão já entra pelo extrato. */
(function () {
  const GRUPO_CAT = { chip: '1.3', aparelho: '1.2', aparelhos: '1.2', acessorio: '1.4', acessorios: '1.4' };

  async function montar(loja) {
    const [ext, cx, lan, cats, par, vds] = await Promise.all([Dados.extrato(), Dados.caixa(), Dados.lancamentos(), Dados.categorias(), Dados.parametros(), Dados.vendas()]);
    const naLoja = r => !loja || r.loja_id === loja;
    const V = new Map(); // chave linha -> {comp: valor}
    const add = (k, comp, v) => { if (!comp || !v) return; if (!V.has(k)) V.set(k, {}); const o = V.get(k); o[comp] = (o[comp] || 0) + v; };
    for (const r of ext.rubricas.filter(naLoja)) {
      const g = r.grupo;
      add(CATALOGO.GRUPOS_RUBRICA[g].credito ? 'rec:1.1' : 'ded:' + g, r.competencia, r.valor);
    }
    // vendas da loja (Demonstrativo de Vendas): receita e custo por produto; onde houver, substitui o caixa
    const comVendas = new Set();
    for (const v of vds.filter(naLoja)) {
      const comp = v.dia.slice(0, 7); comVendas.add(v.loja_id + '|' + comp);
      const [r, c] = v.indicador === 'APARELHO' ? ['1.2', '3.1'] : v.indicador === 'ACESSORIO' ? ['1.4', '3.2'] : ['1.3', '3.2'];
      add('rec:' + r, comp, v.receita); add('cus:' + c, comp, -(v.custo || 0));
    }
    for (const d of cx.dias.filter(naLoja)) {
      const comp = d.dia.slice(0, 7);
      if (comVendas.has(d.loja_id + '|' + comp)) continue;
      const gs = cx.itens.filter(i => i.loja_id === d.loja_id && i.dia === d.dia && i.tipo === 'grupo' && i.valor > 0);
      gs.forEach(g => add('rec:' + (GRUPO_CAT[U.norm(g.nome)] || '1.5'), comp, g.valor));
      const resto = (d.vendas || d.creditos || 0) - U.soma(gs, g => g.valor);
      if (resto > 0.005) add('rec:1.5', comp, resto);
    }
    for (const l of lan.filter(naLoja)) {
      if (l.categoria === '1.1') continue;
      const c = cats.find(x => x.codigo === l.categoria); if (!c || c.dre === 'fora') continue;
      const comp = l.competencia || String(l.data).slice(0, 7);
      add(({ receita: 'rec:', deducao: 'ded:', custo: 'cus:', despesa: 'des:', financeiro: 'fin:' }[c.dre] || 'des:') + c.codigo, comp, (c.tipo === 'entrada' ? 1 : -1) * Math.abs(l.valor));
    }
    const comps = [...new Set([...V.values()].flatMap(o => Object.keys(o)))].sort();
    // impostos automáticos sobre a receita bruta
    if (+par.aliquota > 0) for (const c of comps) {
      const rb = [...V].filter(([k]) => k.startsWith('rec:')).reduce((t, [, o]) => t + (o[c] || 0), 0);
      add('ded:imposto', c, -rb * par.aliquota / 100);
    }
    return { V, comps, cats, par };
  }

  async function render(el, { App }) {
    const lojas = await Dados.lojas(), F = App.filtros;
    if (F.lojaDre && !lojas.some(l => l.id === F.lojaDre)) F.lojaDre = '';
    const { V, comps, cats, par } = await montar(F.lojaDre);
    if (!comps.length) {
      el.innerHTML = `<div class="cartao vazio"><h2>DRE ainda vazio</h2><p>Importe o extrato da operadora e os caixas, e registre as despesas em Lançamentos.</p><a class="btn pri" href="#importar">Importar dados</a></div>`;
      return;
    }
    const anos = [...new Set(comps.map(c => c.slice(0, 4)))].sort().reverse();
    if (!anos.includes(F.anoDre)) F.anoDre = anos[0];
    const cs = comps.filter(c => c.startsWith(F.anoDre));
    const nomeCat = cod => (cats.find(c => c.codigo === cod) || {}).nome || cod;
    const linhas = pref => [...V.keys()].filter(k => k.startsWith(pref)).sort();
    const val = (k, c) => (V.get(k) || {})[c] || 0;
    const tot = (ks, c) => ks.reduce((t, k) => t + val(k, c), 0);
    const ROT_DED = { 'ded:qualidade': 'Descontos de qualidade (operadora)', 'ded:estorno': 'Estornos (operadora)', 'ded:saldo': 'Saldos anteriores (operadora)', 'ded:imposto': `Impostos sobre a receita (${String(par.aliquota).replace('.', ',')}%)` };
    const rotulo = k => k === 'rec:1.1' ? 'Comissão da operadora (bruta)' : ROT_DED[k] || nomeCat(k.split(':')[1]);
    const G1 = [
      { id: 'rec', nome: 'Receita bruta', ks: linhas('rec:') },
      { id: 'ded', nome: '(−) Deduções', ks: linhas('ded:') },
      { id: '=rl', nome: 'Receita líquida', de: ['rec', 'ded'] },
      { id: 'cus', nome: '(−) Custos', ks: linhas('cus:') },
      { id: '=lb', nome: 'Lucro bruto', de: ['rec', 'ded', 'cus'] },
      { id: 'des', nome: '(−) Despesas operacionais', ks: linhas('des:') },
      { id: '=ro', nome: 'Resultado operacional', de: ['rec', 'ded', 'cus', 'des'] },
      { id: 'fin', nome: '(−) Financeiro', ks: linhas('fin:') },
      { id: '=rf', nome: 'Resultado líquido', de: ['rec', 'ded', 'cus', 'des', 'fin'] }
    ];
    const ksDe = ids => G1.filter(g => ids.includes(g.id)).flatMap(g => g.ks);
    const valG = (g, c) => tot(g.ks || ksDe(g.de), c);
    const cols = [...cs, 'tot'];
    const v = (g, c) => c === 'tot' ? cs.reduce((t, x) => t + valG(g, x), 0) : valG(g, c);
    const vl = (k, c) => c === 'tot' ? cs.reduce((t, x) => t + val(k, x), 0) : val(k, c);
    const R = x => x ? `<span class="${x < 0 ? 'neg' : ''}">${U.reais(x, 0)}</span>` : '<span style="color:var(--faint)">—</span>';
    const comCom = cs.filter(c => val('rec:1.1', c)), ult = comCom.length ? comCom[comCom.length - 1] : cs[cs.length - 1];
    const rb = valG(G1[0], ult), rl = valG(G1[2], ult), res = valG(G1[8], ult);
    const temDesp = linhas('des:').length + linhas('cus:').length > 0;

    el.innerHTML = `
      <div class="cabeca"><div><h1>DRE</h1><p>Resultado pelo mês de competência. A comissão da operadora entra no mês da venda (o do extrato), mesmo que seja paga depois.</p></div></div>
      <div class="filtros">
        <label class="campo">Ano <select id="fAno">${anos.map(a => `<option ${a === F.anoDre ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
        ${lojas.length > 1 ? `<label class="campo">Loja <select id="fLoja"><option value="">Todas as lojas</option>${lojas.map(l => `<option value="${l.id}" ${l.id === F.lojaDre ? 'selected' : ''}>${U.esc(l.nome)}</option>`).join('')}</select></label>` : ''}
        <button class="btn peq" id="btAbrir" style="margin-left:auto">Expandir detalhes</button>
      </div>
      ${!temDesp ? '<div class="aviso alerta"><b>Sem custos e despesas lançados.</b> O resultado abaixo ainda é só receita menos deduções. Registre aluguel, salários, custo dos aparelhos etc. em <a href="#financeiro/lancamentos">Lançamentos</a>.</div>' : ''}
      ${!(+par.aliquota > 0) && !linhas('ded:2').length ? '<div class="aviso"><b>Impostos não configurados.</b> Informe a alíquota (ex.: Simples Nacional) em <a href="#cadastros/parametros">Cadastros › Parâmetros</a> ou lance os impostos pagos.</div>' : ''}
      <div class="grade-kpi">
        <div class="kpi"><div class="kpi-rot">Receita bruta · ${U.compCurta(ult)}</div><div class="kpi-val">${U.reais(rb, 0)}</div></div>
        <div class="kpi"><div class="kpi-rot">Receita líquida</div><div class="kpi-val">${U.reais(rl, 0)}</div><div class="kpi-det">${rb ? U.pct(rl / rb) + ' da bruta' : ''}</div></div>
        <div class="kpi destaque"><div class="kpi-rot">Resultado líquido</div><div class="kpi-val">${U.reais(res, 0)}</div><div class="kpi-det">margem ${rb ? U.pct(res / rb) : '—'}</div></div>
      </div>
      <section class="cartao"><h2>Demonstrativo</h2><p class="sub">Clique em um tópico para abrir as linhas.</p><div id="tDre"></div></section>
      ${cs.length > 1 ? '<section class="cartao"><h2>Resultado líquido por mês</h2><div class="legenda"><span><i style="background:var(--pos)"></i>Lucro</span><span><i style="background:var(--neg)"></i>Prejuízo</span></div><div class="grafico" id="gRes"></div></section>' : ''}`;

    let h = `<table class="t"><thead><tr><th>Conta</th>${cols.map(c => `<th class="n">${c === 'tot' ? 'Total ' + F.anoDre : U.compCurta(c)}</th>`).join('')}</tr></thead><tbody>`;
    for (const g of G1) {
      if (g.ks) {
        h += `<tr class="grupo" data-g="${g.id}"><td>▸ ${g.nome}</td>${cols.map(c => `<td class="n">${R(v(g, c))}</td>`).join('')}</tr>`;
        h += g.ks.map(k => `<tr class="sub" data-p="${g.id}" hidden><td>${U.esc(rotulo(k))}</td>${cols.map(c => `<td class="n">${R(vl(k, c))}</td>`).join('')}</tr>`).join('');
      } else {
        h += `<tr class="total"><td>${g.nome}</td>${cols.map(c => `<td class="n">${R(v(g, c))}</td>`).join('')}</tr>`;
      }
    }
    h += `<tr><td style="color:var(--muted)">Margem líquida</td>${cols.map(c => { const b = v(G1[0], c); return `<td class="n" style="color:var(--muted)">${b ? U.pct(v(G1[8], c) / b) : '—'}</td>`; }).join('')}</tr></tbody></table>`;
    const tD = el.querySelector('#tDre'); tD.innerHTML = `<div style="overflow-x:auto">${h}</div>`;
    const abrir = (g, sim) => { tD.querySelectorAll(`tr[data-p="${g}"]`).forEach(x => x.hidden = !sim); const tr = tD.querySelector(`tr[data-g="${g}"]`); tr.firstElementChild.textContent = (sim ? '▾ ' : '▸ ') + G1.find(x => x.id === g).nome; tr.dataset.aberto = sim ? '1' : ''; };
    tD.querySelectorAll('tr.grupo').forEach(tr => tr.onclick = () => abrir(tr.dataset.g, !tr.dataset.aberto));
    el.querySelector('#btAbrir').onclick = e => { const sim = e.target.textContent.startsWith('Expandir'); tD.querySelectorAll('tr.grupo').forEach(tr => abrir(tr.dataset.g, sim)); e.target.textContent = sim ? 'Recolher detalhes' : 'Expandir detalhes'; };
    el.querySelector('#fAno').onchange = e => { F.anoDre = e.target.value; render(el, { App }); };
    const fl = el.querySelector('#fLoja'); if (fl) fl.onchange = e => { F.lojaDre = e.target.value; render(el, { App }); };
    const gR = el.querySelector('#gRes');
    if (gR) G.divergente(gR, cs.map(c => { const x = valG(G1[8], c); return { rot: U.compCurta(c), ent: Math.max(0, x), sai: Math.max(0, -x), dica: `<b>${U.compLonga(c)}</b><br>Resultado ${U.reais(x)}` }; }), { fmtEixo: U.reaisCurto, altura: 220 });
  }

  MODULOS.push({ id: 'dre', pai: 'financeiro', nome: 'DRE', ordem: 3, papeis: ['admin'], render });
})();
