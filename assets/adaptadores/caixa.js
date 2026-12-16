/* Adaptador: relatório "Movimento de Caixa" do sistema da loja (RelMovimentoCaixa.xls).
   Entrada: matriz de células (SheetJS, header:1). Saída: totais do dia + itens agregados
   (por grupo de produto, forma de pagamento e operação). Nome e CPF do cliente são ignorados.
   O arquivo não traz a data: ela é informada na importação (padrão = data do arquivo). */
(function () {
  const TOTAIS = {
    'saldo anterior': 'saldo_anterior', 'total de creditos': 'creditos', 'total de debitos': 'debitos',
    'total do caixa': 'total_caixa', 'total em dinheiro': 'dinheiro', 'dinheiro a depositar': 'a_depositar',
    'total malote em dinheiro': 'malote', 'saldo em dinheiro no caixa': 'saldo_dinheiro', 'total de vendas': 'vendas',
    'total de devolucoes': 'devolucoes', 'total doacoes': 'doacoes', 'total ecf emitido': 'ecf'
  };

  function lerCaixa(matriz) {
    const M = matriz.map(r => r.map(c => (c == null ? '' : c)));
    let h = M.findIndex(r => r.some(c => U.norm(c) === 'status') && r.some(c => U.norm(c) === 'documento'));
    if (h < 0) throw new Error('Não parece um relatório de movimento de caixa (cabeçalho Status/Documento não encontrado).');
    const cab = M[h].map(U.norm);
    const achar = (nome, depois) => cab.findIndex((c, i) => c === nome && i > (depois == null ? -1 : depois));
    const cSt = achar('status'), cDoc = achar('documento'), cOp = achar('operacao'), cDesc = achar('descricao do lancamento'), cVal = achar('valor movimento');
    const cGr = achar('grupo'), cCar = achar('cartao'), cMod1 = achar('modalidade'), cMod2 = achar('modalidade', cMod1);
    const cTot = achar('total');

    const titulo = String(M[h][0] || (M[0] || [])[0] || '').trim();
    const cidade = U.titulo(titulo.replace(/^caixa\s*/i, ''));
    const totais = {}, itens = new Map(), ops = new Map();
    const add = (map, tipo, nome, qtd, valor) => {
      const k = tipo + '|' + nome;
      if (!map.has(k)) map.set(k, { tipo, nome, qtd: 0, valor: 0 });
      const it = map.get(k); it.qtd += qtd; it.valor += valor;
    };
    let movimentos = 0;

    for (let i = h + 1; i < M.length; i++) {
      const r = M[i];
      // movimentos (linhas com documento)
      if (cDoc >= 0 && String(r[cDoc]).trim()) {
        movimentos++;
        const st = String(r[cSt] || '').trim() || '—', op = String(r[cOp] || '').trim() || '—';
        const v = U.num(r[cVal]);
        add(ops, 'operacao', `${st} · ${op}`, 1, v);
        if (cDesc >= 0 && String(r[cDesc]).trim()) add(ops, 'forma', String(r[cDesc]).trim(), 1, v);
      }
      // resumo por grupo: "CHIP (R$ 180.02 )" + Qtde ao lado
      if (cGr >= 0) {
        const g = String(r[cGr] || '').trim();
        const m = g.match(/^(.*?)\s*\(\s*R\$\s*([\d.,]+)\s*\)\s*$/);
        if (m) { const valor = parseFloat(m[2].replace(/,/g, '')); const q = U.num(r[cGr + 1]); if (valor || q) add(itens, 'grupo', U.titulo(m[1]), q, valor); }
      }
      // cartões: bandeira + valor
      if (cCar >= 0) {
        const c = String(r[cCar] || '').trim();
        if (c && !c.startsWith('**')) add(itens, 'cartao', c, 1, U.num(r[cCar + 1]));
      }
      // modalidades: "Dinheiro ( 11 )" + valor ao lado
      if (cMod1 >= 0) {
        const md = String(r[cMod1] || '').trim();
        const m = md.match(/^(.*?)\s*\(\s*(\d+)\s*\)\s*$/);
        if (m && !md.startsWith('**')) add(itens, 'modalidade', m[1].trim(), +m[2], U.num(r[cMod1 + 1]));
      }
      // totais do caixa: rótulo + valor
      const cRot = cMod2 >= 0 ? cMod2 : (cTot >= 0 ? cTot - 1 : -1);
      if (cRot >= 0) {
        const rot = U.norm(r[cRot]);
        if (TOTAIS[rot]) totais[TOTAIS[rot]] = U.num(r[cRot + 1]);
      }
    }
    // linhas soltas abaixo da tabela (ex.: "Total ECF Emitido") — varre a linha inteira
    for (let i = h + 1; i < M.length; i++) M[i].forEach((c, j) => { const k = TOTAIS[U.norm(c)]; if (k && totais[k] == null) totais[k] = U.num(M[i][j + 1]); });

    if (!movimentos && !Object.keys(totais).length) throw new Error('Relatório de caixa sem movimentos nem totais.');
    const lista = [...itens.values(), ...ops.values()].map(x => ({ ...x, valor: Math.round(x.valor * 100) / 100 }));
    if (!lista.some(x => x.tipo === 'modalidade')) lista.push(...[...ops.values()].filter(x => x.tipo === 'forma').map(x => ({ ...x, tipo: 'modalidade' })));
    return { titulo, cidade, totais, itens: lista.filter(x => x.tipo !== 'forma'), movimentos };
  }

  window.ADAPTADORES = window.ADAPTADORES || {};
  window.ADAPTADORES.caixa = { ler: lerCaixa };
})();
