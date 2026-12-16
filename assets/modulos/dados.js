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
      const [imps, rubricas, acessos, dias] = await Promise.all(['extrato_importacoes', 'extrato_rubricas', 'extrato_acessos', 'extrato_dias'].map(t => DB.listar(t)));
      return { imps, rubricas, acessos, dias };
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
