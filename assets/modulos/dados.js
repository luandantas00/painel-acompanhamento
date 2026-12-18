/* Leitura dos dados com cache por sessão. Depois de importar ou editar, chame Dados.invalidar(). */
(function () {
  const cache = {};
  async function pega(nome, fn) { if (!cache[nome]) cache[nome] = fn(); try { return await cache[nome]; } catch (e) { delete cache[nome]; throw e; } }
  const Dados = {
    lojas: () => pega('lojas', async () => (await DB.listar('lojas')).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))),
    indicadores: () => pega('indicadores', async () => (await DB.listar('indicadores')).sort((a, b) => a.ordem - b.ordem)),
    categorias: () => pega('categorias', async () => (await DB.listar('categorias')).sort((a, b) => a.ordem - b.ordem)),
    empresa: () => pega('empresa', async () => DB.sessao && DB.sessao.empresa_id ? (await DB.listar('empresas', { id: DB.sessao.empresa_id }))[0] || null : null),
    vendas: () => pega('vendas', () => DB.listar('vendas_dia')),
    vendedores: () => pega('vendedores', () => DB.listar('vendedores')),
    perfis: () => pega('perfis', () => DB.listar('perfis')),
    extrato: () => pega('extrato', async () => {
      const [imps, rubricas, acessos, dias, safra] = await Promise.all(['extrato_importacoes', 'extrato_rubricas', 'extrato_acessos', 'extrato_dias', 'extrato_safra'].map(t => DB.listar(t).catch(() => [])));
      return { imps, rubricas, acessos, dias, safra };
    }),
    caixa: () => pega('caixa', async () => {
      const [dias, itens] = await Promise.all([DB.listar('caixa_dias'), DB.listar('caixa_itens')]);
      return { dias, itens };
    }),
    lancamentos: () => pega('lancamentos', () => DB.listar('lancamentos')),
    parametros: () => pega('parametros', () => DB.lerConfig('parametros', { aliquota: 0, prazo_tim_dias: 0 })),
    invalidar(...nomes) { (nomes.length ? nomes : Object.keys(cache)).forEach(n => delete cache[n]); },
    async nomeLoja(id) { const l = (await Dados.lojas()).find(x => x.id === id); return l ? l.nome : '—'; }
  };
  /* Atribuição da comissão da operadora ao vendedor.
     O extrato da TIM não traz o vendedor. Cada valor do extrato vem com o dia de ativação e o plano; ele vai para quem
     vendeu aquele plano naquele dia na loja (relatório de vendas). Se mais de um vendedor vendeu, divide pela quantidade.
     Níveis: 1 = mesmo dia e mesmo plano · 2 = mesmo dia e mesma família (controle, migração, pós, fibra, pré) ·
     3 = mesmo dia, qualquer venda de linha · sem venda no dia = "Não identificado". */
  const PL = ['CONTROLE', 'POS', 'MIGRACAO', 'FIBRA', 'UPGRADE', 'PRE', 'CHIP'];
  const FAM = { CONTROLE: ['CONTROLE', 'MIGRACAO', 'UPGRADE'], MIGRACAO: ['MIGRACAO', 'CONTROLE', 'UPGRADE'], POS: ['POS', 'UPGRADE'], FIBRA: ['FIBRA'], PRE: ['PRE', 'CHIP', 'MIGRACAO'] };
  const NP = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  window.Rateio = {
    NAO: 'Não identificado',
    // safra: linhas do extrato_safra (de uma loja); vendas: vendas_dia da mesma loja → { vendedor: { bruto, qualidade, estorno, outros, liquido, exato } }
    atribuir(safra, vendas) {
      const porDia = new Map();
      for (const v of vendas) if (PL.includes(v.indicador) && v.qtd > 0) { if (!porDia.has(v.dia)) porDia.set(v.dia, []); porDia.get(v.dia).push(v); }
      const R = {}, qual = { exato: 0, rateio: 0, nao: 0 };
      const soma = (n, g, val, peso, tipo, doc) => {
        const o = R[n] || (R[n] = { bruto: 0, qualidade: 0, estorno: 0, estornoDoc: 0, outros: 0, liquido: 0, exato: 0 });
        const v = val * peso, k = CATALOGO.GRUPOS_RUBRICA[g] && CATALOGO.GRUPOS_RUBRICA[g].credito ? 'bruto' : g === 'qualidade' ? 'qualidade' : g === 'estorno' ? 'estorno' : 'outros';
        o[k] += v; o.liquido += v; if (k === 'estorno' && doc) o.estornoDoc += v; if (tipo === 'exato') o.exato += Math.abs(v);
      };
      for (const r of safra) {
        const cand = r.dia ? porDia.get(String(r.dia).slice(0, 10)) || [] : [];
        let xs = [];
        if (cand.length) {
          if (r.plano && !/^OUTROS$|^—$/.test(r.plano)) xs = cand.filter(v => NP(v.plano) === NP(r.plano));
          if (!xs.length && FAM[r.familia]) xs = cand.filter(v => FAM[r.familia].includes(v.indicador));
          if (!xs.length) xs = cand;
        }
        if (!xs.length) { soma(this.NAO, r.grupo, r.valor, 1, 'nao', r.recuperavel); qual.nao += Math.abs(r.valor); continue; }
        const pesos = new Map(); xs.forEach(v => pesos.set(v.vendedor, (pesos.get(v.vendedor) || 0) + v.qtd));
        const tot = [...pesos.values()].reduce((a, b) => a + b, 0), tipo = pesos.size === 1 ? 'exato' : 'rateio';
        pesos.forEach((q, n) => soma(n, r.grupo, r.valor, q / tot, tipo, r.recuperavel));
        qual[tipo] += Math.abs(r.valor);
      }
      const t = qual.exato + qual.rateio + qual.nao || 1;
      return { porVendedor: R, qualidade: { exato: qual.exato / t, rateio: qual.rateio / t, nao: qual.nao / t } };
    }
  };

  /* SheetJS (leitura e escrita de Excel), carregado só quando precisa */
  let xlsxP = null;
  window.carregarXLSX = () => xlsxP || (xlsxP = new Promise((ok, erro) => {
    if (window.XLSX) return ok(window.XLSX);
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    s.onload = () => ok(window.XLSX); s.onerror = () => { xlsxP = null; erro(new Error('Não foi possível carregar o leitor de Excel.')); };
    document.head.appendChild(s);
  }));

  window.Dados = Dados;
  window.MODULOS = window.MODULOS || [];
})();
