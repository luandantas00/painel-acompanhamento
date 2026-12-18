/* Leitor da carta de metas da TIM (planilha "META RECEITA SISTEMA").
   Formato: um bloco "META LOJA" (com mês e código BSCS) e um bloco por vendedor (título = nome).
   Cada bloco tem a linha de cabeçalho "Meta | Pós-Pago | Controle | ..." e as linhas:
   Meta Gross (Volume) · Meta Receita Contratada · Gross Corporativo · Pré-Pago com recarga · Portabilidade · Conexão TIM.
   Saída: { competencia, bscs, blocos: [{ titulo, loja: bool, metas: [{ indicador, qtd, receita }] }] }
   Indicadores extras: PORTAB:<cod> (portabilidade), RECARGA:PRE (pré com recarga em 30 dias), CORP:<cod>, CONEXAO:<cod>. */
(function () {
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const nrm = s => U.norm(String(s == null ? '' : s)).replace(/\s+/g, ' ').trim();
  function competenciaDe(v, arquivo) {
    if (v instanceof Date) return v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0');
    if (typeof v === 'number' && v > 30000) { const d = new Date(Math.round((v - 25569) * 864e5)); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0'); }
    const m = String(v || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + '-' + m[2].padStart(2, '0');
    const a = nrm(arquivo).match(/(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*[ _-]*(\d{2,4})/);
    if (a) return (a[2].length === 2 ? '20' + a[2] : a[2]) + '-' + String(MESES.indexOf(a[1]) + 1).padStart(2, '0');
    return null;
  }
  window.lerCartaMetasTIM = function (mat, arquivo) {
    const R = CATALOGO.REGRAS_TIM, out = { competencia: null, bscs: null, blocos: [] };
    let bloco = null, cols = null, titulo = null;
    for (let i = 0; i < mat.length; i++) {
      const row = (mat[i] || []).map(c => c == null ? '' : c), cel = row.map(nrm), cheias = cel.map((c, j) => c ? j : -1).filter(j => j >= 0);
      if (!cheias.length) continue;
      const iMeta = cel.findIndex((c, j) => c === 'meta' && cel.slice(j + 1).some(x => R.carta.some(k => x === k.col)));
      if (iMeta >= 0) { // cabeçalho de bloco
        cols = {}; cel.forEach((c, j) => { const k = R.carta.find(k => c === k.col); if (k) cols[j] = k.cod; });
        bloco = { titulo: titulo || 'META LOJA', loja: /meta loja|^loja/.test(nrm(titulo || 'meta loja')), metas: new Map() }; out.blocos.push(bloco); titulo = null;
        // mês e BSCS na linha de baixo do cabeçalho da loja (antes de "Meta")
        for (let j = 0; j < iMeta; j++) { const v = (mat[i + 1] || [])[j]; if (v == null || v === '') continue; if (!out.competencia) out.competencia = competenciaDe(v); if (/^[A-Z0-9]+_[A-Z0-9_]+$/i.test(String(v))) out.bscs = String(v).trim(); }
        continue;
      }
      if (cheias.length === 1 && !/meta|gross|portab|conex|recarga/.test(cel[cheias[0]])) { titulo = String(row[cheias[0]]).trim(); bloco = null; continue; }
      if (!bloco) continue;
      const rot = cel.find(c => /meta|gross|portab|conex|recarga/.test(c)) || '';
      let tipo = null;
      if (/receita|faturamento/.test(rot)) tipo = /total/.test(rot) ? null : 'receita';
      else if (/corporativo/.test(rot)) tipo = 'CORP';
      else if (/recarga/.test(rot)) tipo = 'RECARGA';
      else if (/portab/.test(rot)) tipo = 'PORTAB';
      else if (/conex/.test(rot)) tipo = 'CONEXAO';
      else if (/gross|volume/.test(rot)) tipo = 'qtd';
      if (!tipo) continue;
      for (const j in cols) {
        const v = row[j]; if (v === '' || v == null) continue;
        const n = typeof v === 'number' ? v : U.num(v); if (!isFinite(n) || n === 0) continue;
        const cod = tipo === 'qtd' || tipo === 'receita' ? cols[j] : tipo + ':' + cols[j];
        if (!bloco.metas.has(cod)) bloco.metas.set(cod, { indicador: cod, qtd: null, receita: null });
        const m = bloco.metas.get(cod); if (tipo === 'receita') m.receita = n; else m.qtd = n;
      }
    }
    if (!out.competencia) out.competencia = competenciaDe(null, arquivo);
    out.blocos = out.blocos.map(b => ({ titulo: b.titulo, loja: b.loja, metas: [...b.metas.values()] })).filter(b => b.metas.length);
    if (!out.blocos.length) throw new Error('Não encontrei blocos de meta (linha "Meta | Pós-Pago | Controle ...") neste arquivo.');
    return out;
  };
})();
