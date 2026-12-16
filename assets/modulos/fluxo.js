/* Financeiro > Fluxo de caixa: o que entrou e saiu de verdade (caixa da loja + lançamentos) e o que está previsto. */
(function () {
  const td = (v, rot, cls) => `<td class="n ${cls || ''}" data-r="${U.esc(rot)}">${v}</td>`;
  const R = v => `<span class="${v < 0 ? 'neg' : ''}">${U.reais(v)}</span>`;
  const GRUPO_CAT = { chip: '1.3', aparelho: '1.2', aparelhos: '1.2', acessorio: '1.4', acessorios: '1.4' };
  const mesDe = d => String(d || '').slice(0, 7);

  /* movimentos do mês em formato único: {dia, loja_id, cat, nome, valor(+/-), prev} */
  async function movimentos() {
    const [cx, lan, cats] = await Promise.all([Dados.caixa(), Dados.lancamentos(), Dados.categorias()]);
    const cat = c => cats.find(x => x.codigo === c) || { nome: c, tipo: 'saida' };
    const out = [];
    for (const d of cx.dias) {
      const grupos = cx.itens.filter(i => i.loja_id === d.loja_id && i.dia === d.dia && i.tipo === 'grupo' && i.valor > 0);
      const somaG = U.soma(grupos, g => g.valor);
      for (const g of grupos) { const c = GRUPO_CAT[U.norm(g.nome)] || '1.5'; out.push({ dia: d.dia, loja_id: d.loja_id, cat: c, nome: cat(c).nome, valor: g.valor, prev: false, origem: 'Caixa da loja' }); }
      const resto = (d.creditos || 0) - somaG;
      if (resto > 0.005) out.push({ dia: d.dia, loja_id: d.loja_id, cat: '1.5', nome: 'Outros créditos do caixa', valor: resto, prev: false, origem: 'Caixa da loja' });
      if (d.debitos > 0) out.push({ dia: d.dia, loja_id: d.loja_id, cat: 'cx-', nome: 'Saídas registradas no caixa', valor: -d.debitos, prev: false, origem: 'Caixa da loja' });
    }
    for (const l of lan) {
      const c = cat(l.categoria);
      out.push({ dia: l.data, loja_id: l.loja_id, cat: l.categoria, nome: c.nome, valor: (c.tipo === 'entrada' ? 1 : -1) * Math.abs(l.valor), prev: l.status === 'previsto', origem: 'Lançamento', descricao: l.descricao });
    }
    return out;
  }

  async function render(el, { App }) {
    const [movs, lojas, ext, lan] = await Promise.all([movimentos(), Dados.lojas(), Dados.extrato(), Dados.lancamentos()]);
    const F = App.filtros;
    const meses = [...new Set(movs.map(m => mesDe(m.dia)).concat([U.hoje().slice(0, 7)]))].filter(Boolean).sort().reverse();
    if (!meses.includes(F.mesFluxo)) F.mesFluxo = movs.length ? [...new Set(movs.map(m => mesDe(m.dia)))].sort().pop() : meses[0];
    const naLoja = m => !F.lojaFluxo || m.loja_id === F.lojaFluxo;
    const doMes = movs.filter(m => mesDe(m.dia) === F.mesFluxo && naLoja(m));
    const saldos = await DB.lerConfig('saldo_inicial', {});
    const chaveSaldo = F.mesFluxo + '|' + (F.lojaFluxo || 'todas');
    const sIni = +saldos[chaveSaldo] || 0;
    const real = doMes.filter(m => !m.prev), prev = doMes.filter(m => m.prev);
    const ent = U.soma(real.filter(m => m.valor > 0), m => m.valor), sai = -U.soma(real.filter(m => m.valor < 0), m => m.valor);
    const aRec = U.soma(prev.filter(m => m.valor > 0), m => m.valor), aPag = -U.soma(prev.filter(m => m.valor < 0), m => m.valor);
    const sFim = sIni + ent - sai;

    // comissões do extrato ainda não lançadas como previsão
    const pend = ext.imps.filter(i => naLoja(i) && !lan.some(l => l.origem === `extrato:${i.loja_id}:${i.competencia}`));

    el.innerHTML = `
      <div class="cabeca"><div><h1>Fluxo de caixa</h1><p>Dinheiro que entrou e saiu (regime de caixa): fechamentos do caixa da loja mais os lançamentos. Previstos aparecem separados.</p></div>
        <a class="btn pri" href="#financeiro/lancamentos">+ Lançamento</a></div>
      <div class="filtros">
        <label class="campo">Mês <select id="fMes">${meses.map(m => `<option value="${m}" ${m === F.mesFluxo ? 'selected' : ''}>${U.compLonga(m)}</option>`).join('')}</select></label>
        ${lojas.length > 1 ? `<label class="campo">Loja <select id="fLoja"><option value="">Todas as lojas</option>${lojas.map(l => `<option value="${l.id}" ${l.id === F.lojaFluxo ? 'selected' : ''}>${U.esc(l.nome)}</option>`).join('')}</select></label>` : ''}
        <button class="btn peq" id="btSaldo" style="margin-left:auto">Saldo inicial: ${U.reais(sIni)}</button>
      </div>
      ${pend.length ? `<div class="aviso"><b>Comissão da operadora ainda não prevista no fluxo:</b> ${pend.map(i => `${U.compLonga(i.competencia)} (${U.esc(lojas.find(l => l.id === i.loja_id)?.nome || '—')}) ${U.reais(i.liquido)}`).join(' · ')}.
        <button class="btn peq" id="btPrev" style="margin-left:8px">Lançar como previsão</button></div>` : ''}
      <div class="grade-kpi">
        <div class="kpi"><div class="kpi-rot">Entradas</div><div class="kpi-val">${U.reais(ent)}</div><div class="kpi-det">${U.int(real.filter(m => m.valor > 0).length)} movimento(s)</div></div>
        <div class="kpi"><div class="kpi-rot">Saídas</div><div class="kpi-val neg">${U.reais(-sai)}</div><div class="kpi-det">${U.int(real.filter(m => m.valor < 0).length)} movimento(s)</div></div>
        <div class="kpi destaque"><div class="kpi-rot">Saldo no fim do período</div><div class="kpi-val">${U.reais(sFim)}</div><div class="kpi-det">saldo inicial ${U.reais(sIni)}</div></div>
        <div class="kpi"><div class="kpi-rot">A receber (previsto)</div><div class="kpi-val">${U.reais(aRec)}</div><div class="kpi-det">a pagar ${U.reais(aPag)}</div></div>
        <div class="kpi"><div class="kpi-rot">Saldo projetado</div><div class="kpi-val ${sFim + aRec - aPag < 0 ? 'neg' : ''}">${U.reais(sFim + aRec - aPag)}</div><div class="kpi-det">se os previstos se confirmarem</div></div>
      </div>
      ${doMes.length ? `
      <section class="cartao"><h2>Entradas e saídas por dia</h2><p class="sub">Só o realizado.</p>
        <div class="legenda"><span><i style="background:var(--pos)"></i>Entradas</span><span><i style="background:var(--neg)"></i>Saídas</span></div><div class="grafico" id="gDia"></div></section>
      <section class="cartao"><h2>Saldo dia a dia</h2><p class="sub">Começa no saldo inicial e soma realizados e previstos de cada dia.</p><div class="grafico" id="gSaldo"></div></section>
      <section class="cartao"><h2>Por categoria</h2><p class="sub">Realizado e previsto no mês.</p><div id="tCat"></div></section>
      <section class="cartao"><h2>Fechamentos de caixa importados</h2><p class="sub">Relatório de movimento de caixa da loja, dia a dia.</p><div id="tCx"></div></section>`
        : `<div class="cartao vazio"><h2>Nada neste mês</h2><p>Importe os relatórios de caixa ou registre lançamentos.</p><a class="btn" href="#importar">Importar caixa</a></div>`}`;

    el.querySelector('#fMes').onchange = e => { F.mesFluxo = e.target.value; render(el, { App }); };
    const fl = el.querySelector('#fLoja'); if (fl) fl.onchange = e => { F.lojaFluxo = e.target.value; render(el, { App }); };
    el.querySelector('#btSaldo').onclick = async () => {
      const v = await App.modal('Saldo inicial', `<div class="form"><p style="margin:0;color:var(--muted)">Saldo em conta + caixa no primeiro dia de ${U.compLonga(F.mesFluxo).toLowerCase()}${F.lojaFluxo ? ' (esta loja)' : ' (todas as lojas)'}.</p><label>Valor (R$)<input class="ent" id="vSaldo" inputmode="decimal" value="${sIni ? String(sIni).replace('.', ',') : ''}"></label></div>`,
        [{ rot: 'Cancelar', valor: null }, { rot: 'Salvar', pri: true, valor: f => f.querySelector('#vSaldo').value }]);
      if (v == null) return;
      saldos[chaveSaldo] = U.num(v); await DB.gravarConfig('saldo_inicial', saldos); App.toast('Saldo inicial salvo.'); render(el, { App });
    };
    const bp = el.querySelector('#btPrev');
    if (bp) bp.onclick = async () => {
      const p = await Dados.parametros();
      for (const i of pend) {
        const d = new Date((i.dt_referencia || U.hoje()) + 'T12:00'); d.setDate(d.getDate() + (+p.prazo_tim_dias || 0));
        await DB.inserir('lancamentos', { data: d.toISOString().slice(0, 10), competencia: i.competencia, loja_id: i.loja_id, categoria: '1.1', descricao: `Comissão ${(window.APP_CONFIG || {}).operadora || 'operadora'} ${U.compCurta(i.competencia)}`, valor: Math.max(0, i.liquido), status: 'previsto', origem: `extrato:${i.loja_id}:${i.competencia}` });
      }
      Dados.invalidar('lancamentos'); App.toast('Previsões lançadas. Ajuste a data em Lançamentos quando souber o dia do pagamento.'); render(el, { App });
    };
    if (!doMes.length) return;

    // ---- por dia
    const [a, m] = F.mesFluxo.split('-').map(Number), nd = new Date(a, m, 0).getDate();
    const itens = [], linha = []; let s = sIni;
    for (let d = 1; d <= nd; d++) {
      const k = `${F.mesFluxo}-${String(d).padStart(2, '0')}`, ms = doMes.filter(x => x.dia === k);
      const e = U.soma(ms.filter(x => !x.prev && x.valor > 0), x => x.valor), sa = -U.soma(ms.filter(x => !x.prev && x.valor < 0), x => x.valor);
      itens.push({ rot: String(d), ent: e, sai: sa, dica: `<b>${k.split('-').reverse().join('/')}</b><br>Entradas ${U.reais(e)}<br>Saídas ${U.reais(-sa)}` });
      s += U.soma(ms, x => x.valor);
      const pv = U.soma(ms.filter(x => x.prev), x => x.valor);
      linha.push({ rot: String(d), valor: s, dica: `<b>${k.split('-').reverse().join('/')}</b><br>Saldo ${U.reais(s)}${pv ? `<br>inclui previsto ${U.reais(pv)}` : ''}` });
    }
    G.divergente(el.querySelector('#gDia'), itens, { fmtEixo: U.reaisCurto });
    G.linha(el.querySelector('#gSaldo'), linha, { fmtEixo: U.reaisCurto, titulo: 'saldo dia a dia' });

    // ---- por categoria
    const pc = [...U.agrupar(doMes, 'cat')].map(([c, ms]) => ({ c, nome: ms[0].nome, r: U.soma(ms.filter(x => !x.prev), x => x.valor), p: U.soma(ms.filter(x => x.prev), x => x.valor) }))
      .sort((x, y) => (y.r + y.p > 0) - (x.r + x.p > 0) || Math.abs(y.r + y.p) - Math.abs(x.r + x.p));
    const linhaCat = x => `<tr><td>${U.esc(x.nome)}</td>${td(R(x.r), 'Realizado')}${td(x.p ? R(x.p) : '—', 'Previsto')}${td('<b>' + R(x.r + x.p) + '</b>', 'Total')}</tr>`;
    const entC = pc.filter(x => x.r + x.p > 0), saiC = pc.filter(x => x.r + x.p <= 0);
    el.querySelector('#tCat').innerHTML = `<table class="t cartoes"><thead><tr><th>Categoria</th><th class="n">Realizado</th><th class="n">Previsto</th><th class="n">Total</th></tr></thead><tbody>
      <tr class="grupo"><td>Entradas</td>${td(U.reais(U.soma(entC, x => x.r)), 'Realizado')}${td(U.reais(U.soma(entC, x => x.p)), 'Previsto')}${td(U.reais(U.soma(entC, x => x.r + x.p)), 'Total')}</tr>${entC.map(linhaCat).join('')}
      <tr class="grupo"><td>Saídas</td>${td(R(U.soma(saiC, x => x.r)), 'Realizado')}${td(R(U.soma(saiC, x => x.p)), 'Previsto')}${td(R(U.soma(saiC, x => x.r + x.p)), 'Total')}</tr>${saiC.map(linhaCat).join('')}
      <tr class="total"><td>Resultado do mês</td>${td(R(ent - sai), 'Realizado')}${td(R(aRec - aPag), 'Previsto')}${td(R(ent - sai + aRec - aPag), 'Total')}</tr></tbody></table>`;

    // ---- fechamentos de caixa
    const cx = await Dados.caixa();
    const fd = cx.dias.filter(d => mesDe(d.dia) === F.mesFluxo && naLoja(d)).sort((x, y) => x.dia.localeCompare(y.dia));
    const formas = it => cx.itens.filter(i => i.loja_id === it.loja_id && i.dia === it.dia && i.tipo === 'modalidade').map(i => `${U.esc(i.nome)} ${U.reais(i.valor)}`).join(' · ');
    el.querySelector('#tCx').innerHTML = fd.length ? `<table class="t cartoes"><thead><tr><th>Dia</th><th>Loja</th><th class="n">Movimentos</th><th class="n">Vendas</th><th class="n">Créditos</th><th class="n">Débitos</th><th class="n">Saldo do caixa</th><th>Formas de pagamento</th></tr></thead><tbody>
      ${fd.map(d => `<tr><td>${d.dia.split('-').reverse().join('/')}</td><td data-r="Loja">${U.esc(lojas.find(l => l.id === d.loja_id)?.nome || '—')}</td>${td(U.int(d.movimentos), 'Movimentos')}${td(U.reais(d.vendas || 0), 'Vendas')}${td(U.reais(d.creditos || 0), 'Créditos')}${td(R(-(d.debitos || 0)), 'Débitos')}${td(U.reais(d.total_caixa || 0), 'Saldo do caixa')}<td data-r="Formas">${formas(d) || '—'}</td></tr>`).join('')}
      <tr class="total"><td>Total</td><td></td>${td(U.int(U.soma(fd, d => d.movimentos)), 'Movimentos')}${td(U.reais(U.soma(fd, d => d.vendas)), 'Vendas')}${td(U.reais(U.soma(fd, d => d.creditos)), 'Créditos')}${td(R(-U.soma(fd, d => d.debitos)), 'Débitos')}<td></td><td></td></tr></tbody></table>`
      : '<p class="sub">Nenhum fechamento de caixa importado neste mês.</p>';
  }

  MODULOS.push({ id: 'fluxo', pai: 'financeiro', nome: 'Fluxo de caixa', ordem: 2, papeis: ['admin'], render });
  window.FluxoMovimentos = movimentos;
})();
