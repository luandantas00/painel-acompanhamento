/* Adaptador: relatório "Demonstrativo de Vendas" do sistema da loja (relDemonstrativoVendasExport, DATASYS).
   Entrada: matriz de células (SheetJS, header:1). Uma linha por item de pedido.
   Saída: linhas agregadas por dia × loja × vendedor × indicador × movimento × plano.
   Nome, CPF, telefone e ICCID do cliente são ignorados; o CPF do vendedor também. */
(function () {
  /* Modalidade de venda / grupo de estoque -> indicador e movimento */
  function classificar(mod, grupo, tipoPedido, plano) {
    const m = U.norm(mod), g = U.norm(grupo), p = U.norm(plano);
    const ehAparelho = g.includes('aparel') || g.includes('celular') || g.includes('smart'), ehAcess = g.includes('acess');
    if (U.norm(tipoPedido).startsWith('devol')) return { indicador: ehAparelho ? 'APARELHO' : ehAcess ? 'ACESSORIO' : g.includes('chip') ? 'CHIP' : 'OUTROS', movimento: 'Devolução' };
    const mov = m.includes('portab') ? 'Portabilidade' : m.includes('migra') ? 'Migração' : m.includes('upgrade') ? 'Upgrade' : m.includes('troca') ? 'Troca' : m.includes('dependente') ? 'Dependente' : m.includes('ativa') ? 'Ativação' : 'Venda';
    // aparelho e acessório nunca contam como plano (o plano vem na linha do chip do mesmo pedido)
    if (ehAparelho) return { indicador: 'APARELHO', movimento: mov };
    if (ehAcess) return { indicador: 'ACESSORIO', movimento: 'Venda' };
    // troca de aparelho/chip na base não é venda de plano
    if (mov === 'Troca') return { indicador: 'CHIP', movimento: 'Troca' };
    if (m.includes('fibra') || m.includes('ultra') || m.includes('banda larga') || p.includes('fibra')) return { indicador: 'FIBRA', movimento: mov };
    if (m.includes('upgrade')) return { indicador: 'UPGRADE', movimento: mov };
    if (m.includes('pre-pago') || m.includes('pre pago') || / pre\b/.test(m)) return { indicador: 'PRE', movimento: mov };
    if (m.includes('migra')) return { indicador: 'MIGRACAO', movimento: mov };
    if (m.includes('pos') || m.includes('dependente') || p.includes('black')) return { indicador: 'POS', movimento: mov };
    if (m.includes('controle') || m.includes('express') || p.includes('controle')) return { indicador: 'CONTROLE', movimento: mov };
    if (g.includes('chip')) return { indicador: 'CHIP', movimento: 'Venda' };
    return { indicador: 'OUTROS', movimento: mov };
  }

  function dataDe(v) {
    if (v instanceof Date) return new Date(v.getTime() - v.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    if (typeof v === 'number' && v > 30000) { const d = new Date(Math.round((v - 25569) * 864e5)); return d.toISOString().slice(0, 10); }
    return U.dataBR(v) || (/^\d{4}-\d{2}-\d{2}/.test(String(v)) ? String(v).slice(0, 10) : null);
  }

  function lerVendas(matriz) {
    const M = matriz.filter(r => r && r.some(c => String(c == null ? '' : c).trim()));
    const h = M.findIndex(r => r.some(c => U.norm(c) === 'vendedor') && r.some(c => U.norm(c) === 'modalidade venda'));
    if (h < 0) throw new Error('Não parece o Demonstrativo de Vendas (faltam as colunas Vendedor e Modalidade Venda).');
    const cab = M[h].map(U.norm), ix = n => cab.indexOf(n), col = (r, n) => { const i = ix(n); return i < 0 ? '' : r[i]; };
    const ag = new Map(); let itens = 0, semData = 0, custoCorrigido = 0, exCusto = ''; const filiais = new Set(), vendedores = new Set();
    for (const r of M.slice(h + 1)) {
      const dia = dataDe(col(r, 'data pedido'));
      if (!dia) { semData++; continue; }
      itens++;
      const filial = String(col(r, 'filial') || '').trim(), vend = U.titulo(String(col(r, 'vendedor') || '').trim()) || '(sem vendedor)';
      filiais.add(filial); vendedores.add(vend);
      const plano = String(col(r, 'plano habilitacao') || '').trim();
      const cl = classificar(col(r, 'modalidade venda'), col(r, 'grupo estoque'), col(r, 'tipo de pedido'), plano);
      const qtd = U.num(col(r, 'qtde')) || 1;
      const k = [dia, filial, vend, cl.indicador, cl.movimento, plano].join('|');
      if (!ag.has(k)) ag.set(k, { dia, filial, vendedor: vend, indicador: cl.indicador, movimento: cl.movimento, plano: plano || null, qtd: 0, receita: 0, receita_contratada: 0, custo: 0, app: 0, esim: 0 });
      const a = ag.get(k);
      // custo: usa o custo do item; se vier fora do padrão (ex.: chip lançado a R$ 450 em vez de R$ 4,50), usa o custo padrão
      let cu = U.num(col(r, 'custo item')); const cp = U.num(col(r, 'custo padrao'));
      if (cp > 0 && cu > cp * 10) { cu = cp; custoCorrigido++; exCusto = exCusto || `${String(col(r, 'descricao') || '').trim()}: R$ ${U.num(col(r, 'custo item')).toLocaleString('pt-BR')} → R$ ${cp.toLocaleString('pt-BR')}`; }
      a.qtd += qtd; a.receita += U.num(col(r, 'valor total')); a.custo += cu * Math.sign(qtd);
      a.receita_contratada += U.num(col(r, 'receita contratada'));
      if (U.norm(col(r, 'origem venda')).includes('app tim')) a.app += qtd;
      if (U.norm(col(r, 'esim digital')) === 'sim' || U.norm(col(r, 'grupo estoque')).includes('e-sim')) a.esim += qtd;
    }
    if (!itens) throw new Error('Nenhuma venda com data encontrada.');
    const linhas = [...ag.values()].map(a => ({ ...a, receita: Math.round(a.receita * 100) / 100, receita_contratada: Math.round(a.receita_contratada * 100) / 100, custo: Math.round(a.custo * 100) / 100 }));
    const dias = linhas.map(l => l.dia).sort();
    return { linhas, itens, semData, custoCorrigido, exCusto, de: dias[0], ate: dias[dias.length - 1], filiais: [...filiais], vendedores: [...vendedores] };
  }

  window.ADAPTADORES = window.ADAPTADORES || {};
  window.ADAPTADORES.vendas = { ler: lerVendas, pronto: true, classificar };
})();
