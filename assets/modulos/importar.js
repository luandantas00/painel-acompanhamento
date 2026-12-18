/* Importar dados: cada fonte tem seu leitor (adaptador). Mostra uma prévia antes de gravar.
   Regra: reimportar a mesma loja + período substitui o que existia (não duplica). */
(function () {
  async function lerTexto(arq) {
    const buf = await arq.arrayBuffer();
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return new TextDecoder('windows-1252').decode(buf); }
  }
  const dl = pares => `<dl>${pares.map(([k, v]) => `<div><dt>${U.esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  function soltar(zona, input, fn) {
    zona.onclick = () => input.click();
    zona.ondragover = e => { e.preventDefault(); zona.classList.add('sobre'); };
    zona.ondragleave = () => zona.classList.remove('sobre');
    zona.ondrop = e => { e.preventDefault(); zona.classList.remove('sobre'); fn([...e.dataTransfer.files]); };
    input.onchange = () => { fn([...input.files]); input.value = ''; };
  }
  const selLoja = (lojas, sel, nova) => `<select class="ent" data-loja>${nova ? `<option value="__nova" selected>Nova loja: ${U.esc(nova)}</option>` : ''}${lojas.map(l => `<option value="${l.id}" ${l.id === sel ? 'selected' : ''}>${U.esc(l.nome)}</option>`).join('')}</select>`;

  async function garantirLoja(valor, dadosNova) {
    if (valor !== '__nova') return valor;
    const [l] = await DB.inserir('lojas', { ...dadosNova, ativa: true });
    Dados.invalidar('lojas');
    return l.id;
  }

  /* ---------- extrato da operadora ---------- */
  async function previaExtrato(arqs, caixa, App, recarregar) {
    caixa.innerHTML = '<p class="sub">Lendo…</p>';
    const lojas = await Dados.lojas(), ext = await Dados.extrato();
    const blocos = [];
    for (const a of arqs) {
      try {
        let entrada;
        if (/\.xlsx?$/i.test(a.name)) {
          const X = await carregarXLSX(), wb = X.read(await a.arrayBuffer(), { type: 'array' });
          entrada = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' });
        } else entrada = await lerTexto(a);
        for (const b of ADAPTADORES.timExtrato.ler(entrada)) blocos.push({ ...b, arquivo: a.name });
      }
      catch (e) { caixa.innerHTML = `<div class="aviso ruim"><b>${U.esc(a.name)}:</b> ${U.esc(e.message)}</div>`; return; }
    }
    blocos.sort((a, b) => a.competencia.localeCompare(b.competencia) || a.cnpj.localeCompare(b.cnpj));
    const novasLojas = new Map();
    caixa.innerHTML = blocos.map((b, i) => {
      const l = lojas.find(x => x.cnpj && x.cnpj.replace(/\D/g, '') === b.cnpj);
      const existe = l && ext.imps.some(x => x.loja_id === l.id && x.competencia === b.competencia);
      return `<div class="previa" data-i="${i}">${dl([
        ['Arquivo', U.esc(b.arquivo)], ['Competência', U.compLonga(b.competencia)], ['Empresa', U.esc(b.razao || '—')],
        ['Loja', selLoja(lojas, l && l.id, l ? null : (b.cidade || 'CNPJ ' + b.cnpj))], ['Linhas', U.int(b.resumo.linhas)], ['Acessos comissionados', U.int(b.resumo.acessos)],
        ['Comissão bruta', U.reais(b.resumo.bruto)], ['Descontos', `<span class="neg">${U.reais(b.resumo.qualidade + b.resumo.estorno + b.resumo.saldo)}</span>`], ['Líquido', '<b>' + U.reais(b.resumo.liquido) + '</b>']
      ])}${existe ? '<div class="aviso alerta" style="margin:0 0 10px">Já existe extrato desta loja nesta competência: ele será substituído.</div>' : ''}</div>`;
    }).join('') + `<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn" data-x>Cancelar</button><button class="btn pri" data-ok>Gravar ${blocos.length > 1 ? blocos.length + ' extratos' : 'extrato'}</button></div>`;
    caixa.querySelector('[data-x]').onclick = () => caixa.innerHTML = '';
    caixa.querySelector('[data-ok]').onclick = async e => {
      e.target.disabled = true; e.target.textContent = 'Gravando…';
      try {
        for (const [i, b] of blocos.entries()) {
          const v = caixa.querySelector(`.previa[data-i="${i}"] [data-loja]`).value;
          const loja_id = v === '__nova' && novasLojas.has(b.cnpj) ? novasLojas.get(b.cnpj) : await garantirLoja(v, { nome: b.cidade || 'Loja ' + b.cnpj.slice(-4), cidade: b.cidade, cnpj: b.cnpj, codigo_operadora: b.custcode });
          if (v === '__nova') novasLojas.set(b.cnpj, loja_id);
          const lj = (await Dados.lojas()).find(x => x.id === loja_id);
          if (lj && !lj.cnpj) await DB.salvar('lojas', { ...lj, cnpj: b.cnpj, codigo_operadora: lj.codigo_operadora || b.custcode });
          const chave = { loja_id, competencia: b.competencia };
          for (const t of ['extrato_rubricas', 'extrato_acessos', 'extrato_dias', 'extrato_safra', 'extrato_importacoes']) await DB.apagar(t, chave).catch(e => { if (t !== 'extrato_safra') throw e; });
          await DB.inserir('extrato_importacoes', { ...chave, arquivo: b.arquivo, cod_espelho: b.cod_espelho, dt_referencia: b.dt_referencia, linhas: b.resumo.linhas, acessos: b.resumo.acessos, bruto: b.resumo.bruto, liquido: b.resumo.liquido, diagnostico: b.diagnostico, importado_em: new Date().toISOString(), importado_por: DB.sessao.email || DB.sessao.nome });
          await DB.inserir('extrato_rubricas', b.rubricas.map(r => ({ ...chave, ...r })));
          await DB.inserir('extrato_acessos', b.acessos.map(r => ({ ...chave, ...r })));
          await DB.inserir('extrato_dias', b.dias.map(r => ({ ...chave, ...r })));
          if (b.safra && b.safra.length) try { await DB.inserir('extrato_safra', b.safra.map(r => ({ ...chave, ...r }))); } catch (e) { console.warn('extrato_safra indisponível', e); }
        }
        Dados.invalidar('extrato', 'lojas');
        App.toast('Extrato gravado.'); recarregar();
      } catch (err) { console.error(err); App.toast('Erro ao gravar: ' + (err.message || err), true); e.target.disabled = false; e.target.textContent = 'Tentar de novo'; }
    };
  }

  /* ---------- caixa da loja ---------- */
  async function previaCaixa(arqs, caixa, App, recarregar) {
    caixa.innerHTML = '<p class="sub">Lendo…</p>';
    const X = await carregarXLSX(), lojas = await Dados.lojas(), cx = await Dados.caixa();
    const lidos = [];
    for (const a of arqs) {
      try {
        const wb = X.read(await a.arrayBuffer(), { type: 'array' });
        const m = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' });
        const r = ADAPTADORES.caixa.ler(m);
        const dt = new Date(a.lastModified || Date.now());
        r.diaSugerido = new Date(dt.getTime() - dt.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
        lidos.push({ ...r, arquivo: a.name });
      } catch (e) { lidos.push({ erro: e.message, arquivo: a.name }); }
    }
    caixa.innerHTML = lidos.map((r, i) => {
      if (r.erro) return `<div class="aviso ruim"><b>${U.esc(r.arquivo)}:</b> ${U.esc(r.erro)}</div>`;
      const l = lojas.find(x => U.norm(x.cidade || x.nome) === U.norm(r.cidade)) || null;
      const formas = r.itens.filter(x => x.tipo === 'modalidade').map(x => `${U.esc(x.nome)} ${U.reais(x.valor)}`).join(' · ') || '—';
      const grupos = r.itens.filter(x => x.tipo === 'grupo').map(x => `${U.esc(x.nome)}: ${U.int(x.qtd)} · ${U.reais(x.valor)}`).join(' · ') || '—';
      return `<div class="previa" data-i="${i}">${dl([
        ['Arquivo', U.esc(r.arquivo)], ['Dia do caixa', `<input class="ent" type="date" data-dia value="${r.diaSugerido}">`],
        ['Loja', selLoja(lojas, l && l.id, l ? null : (r.cidade || 'Loja do caixa'))], ['Movimentos', U.int(r.movimentos)],
        ['Vendas', U.reais(r.totais.vendas || 0)], ['Créditos / Débitos', `${U.reais(r.totais.creditos || 0)} / <span class="neg">${U.reais(-(r.totais.debitos || 0))}</span>`],
        ['Saldo do caixa', U.reais(r.totais.total_caixa || 0)], ['Por produto', grupos], ['Formas de pagamento', formas]
      ])}<p class="sub" style="margin:0">O relatório não traz a data: confira o dia acima (sugestão: data do arquivo). Nome e CPF dos clientes não são gravados.</p></div>`;
    }).join('') + (lidos.some(r => !r.erro) ? `<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn" data-x>Cancelar</button><button class="btn pri" data-ok>Gravar caixa${lidos.filter(r => !r.erro).length > 1 ? 's' : ''}</button></div>` : '');
    const bx = caixa.querySelector('[data-x]'); if (bx) bx.onclick = () => caixa.innerHTML = '';
    const bo = caixa.querySelector('[data-ok]');
    if (bo) bo.onclick = async e => {
      e.target.disabled = true; e.target.textContent = 'Gravando…';
      try {
        let subst = 0;
        for (const [i, r] of lidos.entries()) {
          if (r.erro) continue;
          const p = caixa.querySelector(`.previa[data-i="${i}"]`), dia = p.querySelector('[data-dia]').value;
          if (!dia) throw new Error('Informe o dia de cada caixa.');
          const loja_id = await garantirLoja(p.querySelector('[data-loja]').value, { nome: r.cidade || 'Loja', cidade: r.cidade });
          const chave = { loja_id, dia };
          if (cx.dias.some(d => d.loja_id === loja_id && d.dia === dia)) subst++;
          await DB.apagar('caixa_itens', chave); await DB.apagar('caixa_dias', chave);
          const t = r.totais;
          await DB.inserir('caixa_dias', { ...chave, arquivo: r.arquivo, movimentos: r.movimentos, saldo_anterior: t.saldo_anterior || 0, creditos: t.creditos || 0, debitos: t.debitos || 0, total_caixa: t.total_caixa || 0, vendas: t.vendas || 0, devolucoes: t.devolucoes || 0, importado_em: new Date().toISOString() });
          await DB.inserir('caixa_itens', r.itens.map(x => ({ ...chave, tipo: x.tipo, nome: x.nome, qtd: x.qtd, valor: x.valor })));
        }
        Dados.invalidar('caixa', 'lojas');
        App.toast('Caixa gravado.' + (subst ? ` ${subst} dia(s) substituído(s).` : '')); recarregar();
      } catch (err) { console.error(err); App.toast('Erro ao gravar: ' + (err.message || err), true); e.target.disabled = false; e.target.textContent = 'Tentar de novo'; }
    };
  }

  /* ---------- cadastro de vendedores (planilha LOJA, LOGIN, COLABORADOR, CARGO) ---------- */
  async function previaVendedores(arqs, caixa, App, recarregar) {
    const X = await carregarXLSX(), lojas = await Dados.lojas();
    const a = arqs[0], wb = X.read(await a.arrayBuffer(), { type: 'array' });
    const M = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
    const cab = (M[0] || []).map(U.norm), ix = n => cab.indexOf(n);
    if (ix('loja') < 0 || ix('colaborador') < 0) { caixa.innerHTML = '<div class="aviso ruim">A planilha precisa das colunas LOJA, LOGIN, COLABORADOR e CARGO.</div>'; return; }
    const pessoas = M.slice(1).filter(r => String(r[ix('colaborador')]).trim()).map(r => ({ loja: String(r[ix('loja')]).trim(), login: String(r[ix('login')] || '').trim().toUpperCase(), nome: U.titulo(String(r[ix('colaborador')]).trim()), cargo: U.titulo(String(r[ix('cargo')] || '').trim()) }));
    const sigla = n => U.norm(n).split(' ').filter(w => w.length > 2 || w === 'da').map(w => w[0]).join('').replace(/d/g, '');
    const ALIAS = { vca: 'vitoria da conquista', vdc: 'vitoria da conquista', fsa: 'feira de santana', ssa: 'salvador' };
    const acha = t => lojas.find(l => ALIAS[U.norm(t)] && [l.nome, l.cidade].some(x => U.norm(x) === ALIAS[U.norm(t)])) || lojas.find(l => [l.nome, l.cidade].some(x => x && (U.norm(x) === U.norm(t) || sigla(x) === U.norm(t).replace(/\s/g, '') || U.norm(x).startsWith(U.norm(t)))));
    const grupos = [...new Set(pessoas.map(p => p.loja))];
    caixa.innerHTML = `<div class="previa"><p class="sub" style="margin-top:0">${pessoas.length} pessoas em ${grupos.length} loja(s). Confira a qual loja cada nome da planilha corresponde:</p>
      <div class="form">${grupos.map(g => { const l = acha(g); return `<label>${U.esc(g)}<select class="ent" data-g="${U.esc(g)}">${lojas.map(x => `<option value="${x.id}" ${l && l.id === x.id ? 'selected' : ''}>${U.esc(x.nome)}</option>`).join('')}</select></label>`; }).join('')}</div>
      <table class="t cartoes" style="margin-top:10px"><thead><tr><th>Nome</th><th>Login</th><th>Cargo</th><th>Loja (planilha)</th></tr></thead><tbody>${pessoas.map(p => `<tr><td>${U.esc(p.nome)}</td><td data-r="Login">${U.esc(p.login)}</td><td data-r="Cargo">${U.esc(p.cargo)}</td><td data-r="Loja">${U.esc(p.loja)}</td></tr>`).join('')}</tbody></table>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn" data-x>Cancelar</button><button class="btn pri" data-ok>Gravar vendedores</button></div></div>`;
    if (!lojas.length) { caixa.innerHTML = '<div class="aviso alerta">Cadastre ou importe as lojas antes (o extrato cria as lojas automaticamente).</div>'; return; }
    caixa.querySelector('[data-x]').onclick = () => caixa.innerHTML = '';
    caixa.querySelector('[data-ok]').onclick = async () => {
      const mapa = {}; caixa.querySelectorAll('[data-g]').forEach(s => mapa[s.dataset.g] = s.value);
      const atuais = await DB.listar('vendedores');
      for (const p of pessoas) {
        const ex = atuais.find(v => (p.login && v.login === p.login) || U.norm(v.nome) === U.norm(p.nome));
        await DB.salvar('vendedores', { ...(ex || {}), loja_id: mapa[p.loja], login: p.login || null, nome: p.nome, cargo: p.cargo, ativo: true });
      }
      Dados.invalidar('vendedores'); App.toast(pessoas.length + ' vendedores gravados.'); recarregar();
    };
  }

  /* ---------- demonstrativo de vendas (DATASYS) ---------- */
  // mesmo primeiro nome e (todos os outros nomes batem ou pelo menos mais um sobrenome igual) — tolera erro de digitação
  const casaNome = (a, b) => { const A = U.norm(a).split(' ').filter(w => w.length > 2), B = U.norm(b).split(' ').filter(w => w.length > 2); if (!A.length || !B.length || A[0] !== B[0]) return false; const [m, M] = A.length <= B.length ? [A, B] : [B, A]; return m.every(w => M.includes(w)) || m.slice(1).filter(w => M.includes(w)).length >= 1; };
  async function previaVendas(arqs, caixa, App, recarregar) {
    caixa.innerHTML = '<p class="sub">Lendo…</p>';
    const X = await carregarXLSX(), lojas = await Dados.lojas(), vends = await Dados.vendedores(), vendas = await Dados.vendas();
    const lidos = [];
    for (const a of arqs) {
      try { const wb = X.read(await a.arrayBuffer(), { type: 'array', cellDates: true }); lidos.push({ ...ADAPTADORES.vendas.ler(X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' })), arquivo: a.name }); }
      catch (e) { caixa.innerHTML = `<div class="aviso ruim"><b>${U.esc(a.name)}:</b> ${U.esc(e.message)}</div>`; return; }
    }
    const linhas = lidos.flatMap(l => l.linhas.map(x => ({ ...x, arquivo: l.arquivo })));
    const filiais = [...new Set(linhas.map(l => l.filial))];
    const achaLoja = f => lojas.find(l => [l.nome, l.cidade].some(x => x && U.norm(f).includes(U.norm(x))));
    const nomes = [...new Set(linhas.map(l => l.vendedor))];
    const achaVend = n => vends.find(v => casaNome(v.nome, n));
    const de = linhas.map(l => l.dia).sort()[0], ate = linhas.map(l => l.dia).sort().pop();
    const porInd = [...U.agrupar(linhas, 'indicador')].map(([k, xs]) => `${k}: ${U.int(U.soma(xs, x => x.qtd))}`).join(' · ');
    caixa.innerHTML = `<div class="previa">
      <dl><div><dt>Arquivos</dt><dd>${lidos.map(l => U.esc(l.arquivo)).join('<br>')}</dd></div><div><dt>Período</dt><dd>${de.split('-').reverse().join('/')} a ${ate.split('-').reverse().join('/')}</dd></div>
      <div><dt>Itens</dt><dd>${U.int(U.soma(lidos, l => l.itens))}</dd></div><div><dt>Valor na loja</dt><dd>${U.reais(U.soma(linhas, l => l.receita))}</dd></div><div><dt>Por indicador</dt><dd style="font-weight:500">${porInd}</dd></div></dl>
      <div class="form">${filiais.map(f => { const l = achaLoja(f); return `<label>Filial no relatório: ${U.esc(f)}<select class="ent" data-f="${U.esc(f)}">${lojas.map(x => `<option value="${x.id}" ${l && l.id === x.id ? 'selected' : ''}>${U.esc(x.nome)}</option>`).join('')}</select></label>`; }).join('')}</div>
      <p class="sub" style="margin:12px 0 4px">Vendedores no arquivo:</p>
      <ul class="leitura">${nomes.map(n => { const v = achaVend(n); return `<li><span class="ic ${v ? 'ok' : 'alerta'}">${v ? '✓' : '!'}</span><span><b>${U.esc(n)}</b> — ${v ? `ligado a ${U.esc(v.nome)}${v.login ? ' (' + U.esc(v.login) + ')' : ''}` : 'não está na equipe cadastrada (entra só pelo nome; cadastre em Cadastros › Equipe para ligar)'}</span></li>`; }).join('')}</ul>
      ${!lojas.length ? '<div class="aviso alerta" style="margin-top:10px">Importe os extratos (ou cadastre as lojas) antes.</div>' : ''}
      ${U.soma(lidos, l => l.custoCorrigido) ? `<div class="aviso alerta" style="margin-top:10px"><b>${U.int(U.soma(lidos, l => l.custoCorrigido))} itens com custo fora do padrão</b> no sistema da loja (ex.: ${U.esc(lidos.find(l => l.exCusto).exCusto)}). Usei o custo padrão do produto para não distorcer o DRE. Vale corrigir o cadastro da nota de compra no sistema.</div>` : ''}
      ${vendas.some(v => v.dia >= de && v.dia <= ate) ? '<div class="aviso alerta" style="margin:10px 0 0">Já existem vendas destas lojas neste período: serão substituídas.</div>' : ''}
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn" data-x>Cancelar</button><button class="btn pri" data-ok ${lojas.length ? '' : 'disabled'}>Gravar vendas</button></div></div>`;
    caixa.querySelector('[data-x]').onclick = () => caixa.innerHTML = '';
    caixa.querySelector('[data-ok]').onclick = async e => {
      e.target.disabled = true; e.target.textContent = 'Gravando…';
      try {
        const mapa = {}; caixa.querySelectorAll('[data-f]').forEach(s => mapa[s.dataset.f] = s.value);
        for (const loja_id of new Set(Object.values(mapa))) {
          const antigas = vendas.filter(v => v.loja_id === loja_id && v.dia >= de && v.dia <= ate);
          for (const d of new Set(antigas.map(v => v.dia))) await DB.apagar('vendas_dia', { loja_id, dia: d });
        }
        await DB.inserir('vendas_dia', linhas.map(l => { const v = achaVend(l.vendedor); const { filial, ...r } = l; return { ...r, loja_id: mapa[filial], vendedor: v ? v.nome : l.vendedor, vendedor_id: v ? v.id : null }; }));
        Dados.invalidar('vendas'); App.toast('Vendas gravadas.'); recarregar();
      } catch (err) { console.error(err); App.toast('Erro ao gravar: ' + (err.message || err), true); e.target.disabled = false; e.target.textContent = 'Tentar de novo'; }
    };
  }

  async function render(el, { App }) {
    const [ext, cx, lojas] = await Promise.all([Dados.extrato(), Dados.caixa(), Dados.lojas()]);
    const nome = id => U.esc(lojas.find(l => l.id === id)?.nome || '—');
    const op = (window.APP_CONFIG || {}).operadora || 'operadora';
    el.innerHTML = `
      <div class="cabeca"><div><h1>Importar dados</h1><p>Cada arquivo passa por uma prévia antes de gravar. Reimportar a mesma loja e período substitui o que existia. Só números agregados são guardados: nada de nome, CPF ou telefone de cliente.</p></div></div>
      <div class="duas">
        <section class="cartao"><h2>Extrato de comissão ${U.esc(op)}</h2><p class="sub">Espelho de comissão em CSV ou Excel. Pode soltar o ano inteiro de uma vez, de todas as lojas.</p>
          <div class="solta" id="zExt"><b>Solte os extratos aqui</b><span>ou clique para escolher</span></div><input type="file" id="aExt" accept=".csv,.txt,.xlsx,.xls" multiple hidden><div id="pExt"></div></section>
        <section class="cartao"><h2>Movimento de caixa da loja</h2><p class="sub">Relatório RelMovimentoCaixa (.xls) do sistema da loja, um arquivo por dia.</p>
          <div class="solta" id="zCx"><b>Solte os arquivos de caixa aqui</b><span>ou clique para escolher (vários de uma vez)</span></div><input type="file" id="aCx" accept=".xls,.xlsx" multiple hidden><div id="pCx"></div></section>
      </div>
      <div class="duas">
        <section class="cartao"><h2>Equipe (vendedores e gerentes)</h2><p class="sub">Planilha com LOJA, LOGIN, COLABORADOR e CARGO. O login liga a pessoa às vendas quando o relatório de vendas chegar.</p>
          <div class="solta" id="zVend"><b>Solte a planilha da equipe aqui</b><span>ou clique para escolher</span></div><input type="file" id="aVend" accept=".xlsx,.xls,.csv" hidden><div id="pVend"></div></section>
        <section class="cartao"><h2>Demonstrativo de vendas</h2><p class="sub">Relatório de vendas do sistema da loja (RelDemonstrativoVendas, .xls). Alimenta o acompanhamento diário, por loja e por vendedor. Pode soltar vários meses de uma vez.</p>
          <div class="solta" id="zVen"><b>Solte o relatório de vendas aqui</b><span>ou clique para escolher</span></div><input type="file" id="aVen" accept=".xls,.xlsx" multiple hidden><div id="pVen"></div></section>
        <section class="cartao bloqueado"><h2>Conexão por API (${U.esc(op)})</h2><p class="sub">A operadora fornece a API. Quando houver acesso, os dados entram sozinhos, sem subir arquivo.</p>
          <ul class="leitura"><li><span class="ic info">1</span><span>O token fica guardado só no servidor (Supabase), nunca no site.</span></li>
          <li><span class="ic info">2</span><span>Uma função agendada busca os dados e grava no mesmo formato desta importação.</span></li>
          <li><span class="ic alerta">!</span><span>Falta: documentação da API (endereços e forma de autenticação) e as credenciais.</span></li></ul></section>
      </div>
      <section class="cartao"><h2>Histórico</h2><p class="sub">O que já está gravado.</p><div id="hist"></div></section>`;

    const recarregar = () => render(el, { App });
    soltar(el.querySelector('#zExt'), el.querySelector('#aExt'), a => a.length && previaExtrato(a, el.querySelector('#pExt'), App, recarregar));
    soltar(el.querySelector('#zVen'), el.querySelector('#aVen'), a => a.length && previaVendas(a, el.querySelector('#pVen'), App, recarregar));
    soltar(el.querySelector('#zVend'), el.querySelector('#aVend'), a => a.length && previaVendedores(a, el.querySelector('#pVend'), App, recarregar));
    soltar(el.querySelector('#zCx'), el.querySelector('#aCx'), a => a.length && previaCaixa(a, el.querySelector('#pCx'), App, recarregar));

    const vds = await Dados.vendas();
    const vMes = [...U.agrupar(vds, v => v.loja_id + '|' + v.dia.slice(0, 7))].map(([k, xs]) => ({ loja_id: xs[0].loja_id, mes: xs[0].dia.slice(0, 7), n: U.soma(xs, x => x.qtd), de: xs.map(x => x.dia).sort()[0], ate: xs.map(x => x.dia).sort().pop() }));
    const imps = [...ext.imps].sort((a, b) => b.competencia.localeCompare(a.competencia));
    const dias = [...cx.dias].sort((a, b) => b.dia.localeCompare(a.dia));
    el.querySelector('#hist').innerHTML = (imps.length || dias.length || vMes.length) ? `<table class="t cartoes"><thead><tr><th>Fonte</th><th>Período</th><th>Loja</th><th class="n">Linhas</th><th class="n">Valor</th><th>Gravado em</th><th></th></tr></thead><tbody>
      ${imps.map(i => `<tr><td>Extrato ${U.esc(op)}</td><td data-r="Período">${U.compLonga(i.competencia)}</td><td data-r="Loja">${nome(i.loja_id)}</td><td class="n" data-r="Linhas">${U.int(i.linhas)}</td><td class="n" data-r="Líquido">${U.reais(i.liquido)}</td><td data-r="Gravado em">${i.importado_em ? new Date(i.importado_em).toLocaleString('pt-BR') : '—'}</td>
        <td class="n"><button class="btn peq perigo" data-rmext="${i.loja_id}|${i.competencia}">Remover</button></td></tr>`).join('')}
      ${vMes.map(v => `<tr><td>Vendas</td><td data-r="Período">${v.de.split('-').reverse().join('/')} a ${v.ate.split('-').reverse().join('/')}</td><td data-r="Loja">${nome(v.loja_id)}</td><td class="n" data-r="Itens">${U.int(v.n)}</td><td class="n"></td><td></td>
        <td class="n"><button class="btn peq perigo" data-rmvd="${v.loja_id}|${v.mes}">Remover</button></td></tr>`).join('')}
      ${dias.map(d => `<tr><td>Caixa</td><td data-r="Dia">${d.dia.split('-').reverse().join('/')}</td><td data-r="Loja">${nome(d.loja_id)}</td><td class="n" data-r="Movimentos">${U.int(d.movimentos)}</td><td class="n" data-r="Créditos">${U.reais(d.creditos)}</td><td data-r="Gravado em">${d.importado_em ? new Date(d.importado_em).toLocaleString('pt-BR') : '—'}</td>
        <td class="n"><button class="btn peq perigo" data-rmcx="${d.loja_id}|${d.dia}">Remover</button></td></tr>`).join('')}</tbody></table>`
      : '<p class="sub">Nada importado ainda.</p>';
    el.querySelectorAll('[data-rmext]').forEach(b => b.onclick = async () => {
      const [loja_id, competencia] = b.dataset.rmext.split('|');
      if (!await App.confirmar(`Remover o extrato de ${U.compLonga(competencia)}? Os números somem dos painéis até você importar de novo.`, 'Remover', true)) return;
      for (const t of ['extrato_rubricas', 'extrato_acessos', 'extrato_dias', 'extrato_safra', 'extrato_importacoes']) await DB.apagar(t, { loja_id, competencia }).catch(e => { if (t !== 'extrato_safra') throw e; });
      Dados.invalidar('extrato'); App.toast('Extrato removido.'); recarregar();
    });
    el.querySelectorAll('[data-rmvd]').forEach(b => b.onclick = async () => {
      const [loja_id, mes] = b.dataset.rmvd.split('|');
      if (!await App.confirmar(`Remover as vendas de ${U.compLonga(mes)} desta loja?`, 'Remover', true)) return;
      for (const d of new Set(vds.filter(v => v.loja_id === loja_id && v.dia.startsWith(mes)).map(v => v.dia))) await DB.apagar('vendas_dia', { loja_id, dia: d });
      Dados.invalidar('vendas'); App.toast('Vendas removidas.'); recarregar();
    });
    el.querySelectorAll('[data-rmcx]').forEach(b => b.onclick = async () => {
      const [loja_id, dia] = b.dataset.rmcx.split('|');
      if (!await App.confirmar(`Remover o caixa de ${dia.split('-').reverse().join('/')}?`, 'Remover', true)) return;
      await DB.apagar('caixa_itens', { loja_id, dia }); await DB.apagar('caixa_dias', { loja_id, dia });
      Dados.invalidar('caixa'); App.toast('Caixa removido.'); recarregar();
    });
  }

  MODULOS.push({ id: 'importar', nome: 'Importar dados', icone: 'importar', ordem: 5, papeis: ['admin'], render });
})();
