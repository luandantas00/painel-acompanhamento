/* Financeiro > Lançamentos: contas a pagar e a receber, despesas e receitas manuais.
   Alimentam o fluxo de caixa (pela data) e o DRE (pela competência). Aceita planilha modelo. */
(function () {
  const td = (v, rot, cls) => `<td class="n ${cls || ''}" data-r="${U.esc(rot)}">${v}</td>`;
  const COLS = ['Data', 'Competência', 'Loja', 'Categoria', 'Descrição', 'Valor', 'Situação'];

  function formHtml(l, lojas, cats) {
    l = l || { data: U.hoje(), status: 'realizado' };
    const opt = tipo => cats.filter(c => c.tipo === tipo && c.ativo !== false).map(c => `<option value="${c.codigo}" ${c.codigo === l.categoria ? 'selected' : ''}>${c.codigo} · ${U.esc(c.nome)}</option>`).join('');
    return `<div class="form">
      <div class="linha"><label>Data do pagamento/recebimento<input class="ent" type="date" id="lData" value="${l.data || ''}" required></label>
        <label>Competência (mês do DRE)<input class="ent" type="month" id="lComp" value="${l.competencia || String(l.data || '').slice(0, 7)}"></label></div>
      <label>Categoria<select class="ent" id="lCat"><optgroup label="Saídas">${opt('saida')}</optgroup><optgroup label="Entradas">${opt('entrada')}</optgroup></select></label>
      <label>Descrição<input class="ent" id="lDesc" value="${U.esc(l.descricao || '')}" placeholder="Ex.: Aluguel loja centro"></label>
      <div class="linha"><label>Valor (R$)<input class="ent" id="lVal" inputmode="decimal" value="${l.valor ? String(l.valor).replace('.', ',') : ''}" required></label>
        <label>Loja<select class="ent" id="lLoja"><option value="">Empresa (geral)</option>${lojas.map(x => `<option value="${x.id}" ${x.id === l.loja_id ? 'selected' : ''}>${U.esc(x.nome)}</option>`).join('')}</select></label>
        <label>Situação<select class="ent" id="lSt"><option value="realizado" ${l.status !== 'previsto' ? 'selected' : ''}>Pago / recebido</option><option value="previsto" ${l.status === 'previsto' ? 'selected' : ''}>Previsto</option></select></label></div>
      <div class="erro-msg" id="lErro"></div></div>`;
  }
  function lerForm(f) {
    const v = U.num(f.querySelector('#lVal').value), d = f.querySelector('#lData').value;
    if (!d || !(v > 0)) { f.querySelector('#lErro').textContent = 'Informe a data e um valor maior que zero.'; return false; }
    return { data: d, competencia: f.querySelector('#lComp').value || d.slice(0, 7), categoria: f.querySelector('#lCat').value, descricao: f.querySelector('#lDesc').value.trim(), valor: v, loja_id: f.querySelector('#lLoja').value || null, status: f.querySelector('#lSt').value };
  }

  async function render(el, { App }) {
    const [lan, lojas, cats] = await Promise.all([Dados.lancamentos(), Dados.lojas(), Dados.categorias()]);
    const F = App.filtros;
    const meses = [...new Set(lan.map(l => String(l.data).slice(0, 7)).concat([U.hoje().slice(0, 7)]))].sort().reverse();
    if (F.mesLan === undefined) F.mesLan = meses[0];
    const cat = c => cats.find(x => x.codigo === c) || { nome: c, tipo: 'saida' };
    const lista = lan.filter(l => (!F.mesLan || String(l.data).startsWith(F.mesLan)) && (!F.stLan || l.status === F.stLan))
      .sort((a, b) => String(b.data).localeCompare(a.data));
    const sinal = l => (cat(l.categoria).tipo === 'entrada' ? 1 : -1) * Math.abs(l.valor);

    el.innerHTML = `
      <div class="cabeca"><div><h1>Lançamentos</h1><p>Despesas, receitas e contas previstas. A data define o fluxo de caixa; a competência define o mês no DRE.</p></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="btModelo">Baixar planilha modelo</button><button class="btn" id="btPlan">Importar planilha</button><button class="btn pri" id="btNovo">+ Novo lançamento</button></div></div>
      <input type="file" id="arqPlan" accept=".xlsx,.xls,.csv" hidden>
      <div class="filtros">
        <label class="campo">Mês <select id="fMes"><option value="">Todos</option>${meses.map(m => `<option value="${m}" ${m === F.mesLan ? 'selected' : ''}>${U.compLonga(m)}</option>`).join('')}</select></label>
        <label class="campo">Situação <select id="fSt"><option value="">Todas</option><option value="realizado" ${F.stLan === 'realizado' ? 'selected' : ''}>Pago / recebido</option><option value="previsto" ${F.stLan === 'previsto' ? 'selected' : ''}>Previsto</option></select></label>
        <span class="campo" style="margin-left:auto;font-weight:500">${lista.length} lançamento${lista.length === 1 ? '' : 's'} · entradas ${U.reais(U.soma(lista.filter(l => sinal(l) > 0), sinal))} · saídas ${U.reais(U.soma(lista.filter(l => sinal(l) < 0), sinal))}</span>
      </div>
      <section class="cartao">${lista.length ? `<table class="t cartoes"><thead><tr><th>Data</th><th>Categoria</th><th>Descrição</th><th>Loja</th><th class="n">Valor</th><th>Situação</th><th></th></tr></thead><tbody>
        ${lista.map(l => `<tr data-id="${l.id}"><td>${String(l.data).split('-').reverse().join('/')}<br><small style="color:var(--muted)">comp. ${U.compCurta(l.competencia || String(l.data).slice(0, 7))}</small></td>
          <td data-r="Categoria">${U.esc(l.categoria)} · ${U.esc(cat(l.categoria).nome)}</td><td data-r="Descrição">${U.esc(l.descricao || '—')}</td>
          <td data-r="Loja">${U.esc(lojas.find(x => x.id === l.loja_id)?.nome || 'Empresa')}</td>${td(`<b class="${sinal(l) < 0 ? 'neg' : 'pos'}">${U.reais(sinal(l))}</b>`, 'Valor')}
          <td data-r="Situação">${l.status === 'previsto' ? '<span class="etq alerta">Previsto</span>' : '<span class="etq ok">✓ Realizado</span>'}</td>
          <td class="n"><button class="btn peq" data-ed>Editar</button> <button class="btn peq perigo" data-rm>Excluir</button></td></tr>`).join('')}</tbody></table>`
        : '<div class="vazio"><h2>Nenhum lançamento</h2><p>Registre aqui aluguel, salários, custo dos aparelhos, impostos e outras contas.</p></div>'}</section>`;

    const re = () => { Dados.invalidar('lancamentos'); render(el, { App }); };
    el.querySelector('#fMes').onchange = e => { F.mesLan = e.target.value; render(el, { App }); };
    el.querySelector('#fSt').onchange = e => { F.stLan = e.target.value; render(el, { App }); };
    el.querySelector('#btNovo').onclick = async () => {
      const r = await App.modal('Novo lançamento', formHtml(null, lojas, cats), [{ rot: 'Cancelar', valor: null }, { rot: 'Salvar', pri: true, valor: lerForm }]);
      if (r) { await DB.inserir('lancamentos', { ...r, origem: 'manual' }); App.toast('Lançamento salvo.'); re(); }
    };
    el.querySelectorAll('[data-ed]').forEach(b => b.onclick = async () => {
      const id = b.closest('tr').dataset.id, l = lan.find(x => x.id === id);
      const r = await App.modal('Editar lançamento', formHtml(l, lojas, cats), [{ rot: 'Cancelar', valor: null }, { rot: 'Salvar', pri: true, valor: lerForm }]);
      if (r) { await DB.salvar('lancamentos', { ...l, ...r }); App.toast('Lançamento atualizado.'); re(); }
    });
    el.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => {
      const id = b.closest('tr').dataset.id;
      if (await App.confirmar('Excluir este lançamento? Não dá para desfazer.', 'Excluir', true)) { await DB.apagar('lancamentos', { id }); App.toast('Lançamento excluído.'); re(); }
    });
    el.querySelector('#btModelo').onclick = async () => {
      const X = await carregarXLSX();
      const ex = [['2026-12-05', '2026-12', lojas[0]?.nome || 'Empresa', '4.3', 'Aluguel loja', 2500, 'Pago'], ['2026-12-10', '2026-11', 'Empresa', '4.1', 'Folha de novembro', 8000, 'Previsto']];
      const wb = X.utils.book_new();
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([COLS, ...ex]), 'Lançamentos');
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Código', 'Categoria', 'Tipo'], ...cats.map(c => [c.codigo, c.nome, c.tipo === 'entrada' ? 'Entrada' : 'Saída'])]), 'Categorias');
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Lojas'], ['Empresa'], ...lojas.map(l => [l.nome])]), 'Lojas');
      X.writeFile(wb, 'modelo-lancamentos.xlsx');
    };
    const arq = el.querySelector('#arqPlan');
    el.querySelector('#btPlan').onclick = () => arq.click();
    arq.onchange = async () => {
      const f = arq.files[0]; if (!f) return;
      try {
        const X = await carregarXLSX();
        const wb = X.read(await f.arrayBuffer(), { cellDates: true });
        const rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' });
        const cab = rows[0].map(U.norm), ix = n => cab.indexOf(U.norm(n));
        const dataISO = v => v instanceof Date ? new Date(v.getTime() - v.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) : (U.dataBR(v) || String(v).slice(0, 10));
        const novos = [], erros = [];
        rows.slice(1).forEach((r, i) => {
          if (!r.some(c => String(c).trim())) return;
          const cRaw = String(r[ix('Categoria')]).trim(), c = cats.find(x => x.codigo === cRaw || U.norm(x.nome) === U.norm(cRaw));
          const lRaw = String(r[ix('Loja')]).trim(), loja = lojas.find(x => U.norm(x.nome) === U.norm(lRaw));
          const d = dataISO(r[ix('Data')]), v = U.num(r[ix('Valor')]);
          if (!c || !/^\d{4}-\d{2}-\d{2}$/.test(d) || !(Math.abs(v) > 0)) { erros.push(i + 2); return; }
          const comp = r[ix('Competência')] instanceof Date ? dataISO(r[ix('Competência')]).slice(0, 7) : (String(r[ix('Competência')]).trim().slice(0, 7) || d.slice(0, 7));
          novos.push({ data: d, competencia: /^\d{4}-\d{2}$/.test(comp) ? comp : d.slice(0, 7), categoria: c.codigo, descricao: String(r[ix('Descrição')] || '').trim(), valor: Math.abs(v), loja_id: loja ? loja.id : null, status: U.norm(r[ix('Situação')]).startsWith('prev') ? 'previsto' : 'realizado', origem: 'planilha' });
        });
        if (!novos.length) throw new Error('Nenhuma linha válida. Confira as colunas da planilha modelo.');
        const ok = await App.confirmar(`Importar ${novos.length} lançamento${novos.length > 1 ? 's' : ''}?${erros.length ? ` ${erros.length} linha(s) com erro serão ignoradas (linhas ${erros.slice(0, 10).join(', ')}${erros.length > 10 ? '…' : ''}).` : ''}`, 'Importar');
        if (ok) { await DB.inserir('lancamentos', novos); App.toast(novos.length + ' lançamentos importados.'); re(); }
      } catch (e) { App.toast(e.message || String(e), true); }
      arq.value = '';
    };
  }

  MODULOS.push({ id: 'lancamentos', pai: 'financeiro', nome: 'Lançamentos', ordem: 4, papeis: ['admin'], render });
})();
