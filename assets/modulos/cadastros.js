/* Cadastros: lojas, acessos (usuários), indicadores, plano de contas e parâmetros. */
(function () {
  const PAPEIS = { admin: 'Empresário', gerente: 'Gerente', vendedor: 'Vendedor' };
  MODULOS.push({ id: 'cadastros', nome: 'Cadastros', icone: 'cadastros', ordem: 6, papeis: ['admin'], render: () => { } });

  /* tabela editável genérica: colunas [{c, rot, tipo:'txt'|'num'|'sel'|'chk', ops}] */
  function editavel(el, App, { titulo, sub, tabela, linhas, colunas, chaves, novo, aoSalvar }) {
    el.innerHTML = `<section class="cartao"><div class="cabeca" style="margin:0 0 10px"><div><h2>${titulo}</h2><p class="sub" style="margin:2px 0 0">${sub}</p></div>
      ${novo ? '<button class="btn pri peq" data-novo>+ Adicionar</button>' : ''}</div>
      <table class="t cartoes"><thead><tr>${colunas.map(c => `<th>${c.rot}</th>`).join('')}<th></th></tr></thead><tbody>
      ${linhas.map((l, i) => `<tr data-i="${i}">${colunas.map(c => `<td data-r="${U.esc(c.rot)}">${campo(c, l[c.c])}</td>`).join('')}<td class="n"><button class="btn peq" data-salvar hidden>Salvar</button></td></tr>`).join('') || `<tr><td colspan="${colunas.length + 1}" class="sub">Nada cadastrado.</td></tr>`}
      </tbody></table></section>`;
    function campo(c, v) {
      if (c.tipo === 'chk') return `<input type="checkbox" data-c="${c.c}" ${v !== false ? 'checked' : ''}>`;
      if (c.tipo === 'sel') return `<select class="ent" data-c="${c.c}">${c.ops.map(([k, r]) => `<option value="${U.esc(k)}" ${k === (v ?? '') ? 'selected' : ''}>${U.esc(r)}</option>`).join('')}</select>`;
      return `<input class="ent" data-c="${c.c}" ${c.tipo === 'num' ? 'inputmode="decimal"' : ''} value="${U.esc(v ?? '')}" style="width:100%;min-width:${c.larg || 80}px" ${c.ro ? 'readonly' : ''}>`;
    }
    el.querySelectorAll('tbody tr[data-i]').forEach(tr => {
      const bt = tr.querySelector('[data-salvar]');
      tr.querySelectorAll('[data-c]').forEach(inp => inp.addEventListener(inp.type === 'checkbox' || inp.tagName === 'SELECT' ? 'change' : 'input', () => bt.hidden = false));
      bt.onclick = async () => {
        const l = { ...linhas[+tr.dataset.i] };
        tr.querySelectorAll('[data-c]').forEach(inp => { const c = colunas.find(x => x.c === inp.dataset.c); l[c.c] = c.tipo === 'chk' ? inp.checked : c.tipo === 'num' ? U.num(inp.value) : (inp.value.trim() || null); });
        try { await DB.salvar(tabela, l, chaves); bt.hidden = true; App.toast('Salvo.'); aoSalvar && aoSalvar(); } catch (e) { App.toast(e.message || String(e), true); }
      };
    });
    const bn = el.querySelector('[data-novo]'); if (bn) bn.onclick = novo;
  }

  async function empresa(el, { App }) {
    const e = await Dados.empresa();
    if (!e) { el.innerHTML = '<div class="aviso">Seu usuário não está ligado a uma empresa.</div>'; return; }
    el.innerHTML = `<section class="cartao"><h2>Empresa</h2><p class="sub">O nome aparece no menu e no topo do painel para todos os acessos desta empresa.</p>
      <div class="form" style="max-width:520px"><label>Nome da empresa<input class="ent" id="eN" value="${U.esc(e.nome || '')}"></label>
      <div><button class="btn pri" id="eS">Salvar</button></div></div></section>
      <section class="cartao" style="margin-top:14px"><div class="cabeca" style="margin:0 0 8px"><div><h2>Empresário</h2><p class="sub" style="margin:2px 0 0">Quem vê tudo desta empresa, inclusive o financeiro.</p></div>
        <button class="btn pri peq" id="eEmp">+ Cadastrar empresário</button></div><div id="eLista" class="sub">carregando…</div></section>`;
    DB.listar('perfis').then(ps => { const a = ps.filter(p => p.papel === 'admin');
      el.querySelector('#eLista').innerHTML = a.length ? a.map(p => `<div style="padding:6px 0;border-bottom:1px solid var(--line-2)"><b>${U.esc(p.nome || '—')}</b> · ${U.esc(p.email || '')} ${p.ativo === false ? '<span class="etq cinza">Desativado</span>' : '<span class="etq ok">✓ Ativo</span>'}</div>`).join('') : 'Nenhum empresário cadastrado ainda.'; }).catch(() => { el.querySelector('#eLista').textContent = ''; });
    el.querySelector('#eEmp').onclick = () => { window._abrirEmp = true; location.hash = 'cadastros/usuarios'; };
    el.querySelector('#eS').onclick = async () => {
      const nome = el.querySelector('#eN').value.trim(); if (!nome) return App.toast('Informe o nome.', true);
      await DB.salvar('empresas', { id: e.id, nome }); Dados.invalidar('empresa'); App.toast('Nome salvo.'); App.montar();
    };
  }

  async function lojas(el, { App }) {
    const ls = await Dados.lojas();
    editavel(el, App, {
      titulo: 'Lojas', sub: 'O CNPJ liga a loja ao extrato da operadora; a cidade liga ao relatório de caixa.', tabela: 'lojas', linhas: ls,
      colunas: [{ c: 'nome', rot: 'Nome', larg: 160 }, { c: 'cidade', rot: 'Cidade', larg: 140 }, { c: 'cnpj', rot: 'CNPJ', larg: 140 }, { c: 'codigo_operadora', rot: 'Código na operadora', larg: 170 }, { c: 'ativa', rot: 'Ativa', tipo: 'chk' }],
      aoSalvar: () => Dados.invalidar('lojas'),
      novo: async () => {
        const n = await App.modal('Nova loja', '<div class="form"><label>Nome<input class="ent" id="nN"></label><label>Cidade<input class="ent" id="nC"></label><label>CNPJ<input class="ent" id="nJ"></label></div>',
          [{ rot: 'Cancelar', valor: null }, { rot: 'Criar', pri: true, valor: f => f.querySelector('#nN').value.trim() ? { nome: f.querySelector('#nN').value.trim(), cidade: f.querySelector('#nC').value.trim(), cnpj: f.querySelector('#nJ').value.replace(/\D/g, '') } : false }]);
        if (n) { await DB.inserir('lojas', { ...n, ativa: true }); Dados.invalidar('lojas'); lojas(el, { App }); }
      }
    });
  }

  async function equipe(el, { App }) {
    const [vs, ls] = await Promise.all([DB.listar('vendedores'), Dados.lojas()]);
    editavel(el, App, {
      titulo: 'Equipe', sub: 'Vendedores e gerentes de cada loja. O login é o código da pessoa nos sistemas da operadora e liga as vendas a ela. Para dar acesso ao painel, use a aba Acessos.', tabela: 'vendedores',
      linhas: vs.sort((a, b) => (a.loja_id || '').localeCompare(b.loja_id || '') || a.nome.localeCompare(b.nome)),
      colunas: [{ c: 'nome', rot: 'Nome', larg: 200 }, { c: 'login', rot: 'Login', larg: 100 }, { c: 'cargo', rot: 'Cargo', larg: 100 }, { c: 'loja_id', rot: 'Loja', tipo: 'sel', ops: ls.map(l => [l.id, l.nome]) }, { c: 'ativo', rot: 'Ativo', tipo: 'chk' }],
      aoSalvar: () => Dados.invalidar('vendedores'),
      novo: async () => {
        const n = await App.modal('Nova pessoa', `<div class="form"><label>Nome<input class="ent" id="vN"></label><div class="linha"><label>Login<input class="ent" id="vL"></label><label>Cargo<select class="ent" id="vC"><option>Vendedor</option><option>Vendedora</option><option>Gerente</option></select></label></div>
          <label>Loja<select class="ent" id="vJ">${ls.map(l => `<option value="${l.id}">${U.esc(l.nome)}</option>`).join('')}</select></label></div>`,
          [{ rot: 'Cancelar', valor: null }, { rot: 'Criar', pri: true, valor: f => f.querySelector('#vN').value.trim() ? { nome: f.querySelector('#vN').value.trim(), login: f.querySelector('#vL').value.trim().toUpperCase() || null, cargo: f.querySelector('#vC').value, loja_id: f.querySelector('#vJ').value } : false }]);
        if (n) { await DB.inserir('vendedores', { ...n, ativo: true }); Dados.invalidar('vendedores'); equipe(el, { App }); }
      }
    });
  }

  async function usuarios(el, { App }) {
    const [ps, ls] = await Promise.all([DB.listar('perfis'), Dados.lojas()]);
    const nomeLoja = id => ls.find(l => l.id === id)?.nome || (id ? '—' : 'Todas');
    el.innerHTML = `<section class="cartao"><div class="cabeca" style="margin:0 0 10px"><div><h2>Acessos</h2><p class="sub" style="margin:2px 0 0"><b>Empresário</b> vê tudo, inclusive o financeiro. <b>Gerente</b> vê só vendas e metas da própria loja, sem financeiro. <b>Vendedor</b> vê só a própria meta e a própria comissão.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri peq" id="btEmp">+ Empresário</button><button class="btn peq" id="btNovo">+ Gerente ou vendedor</button></div></div>
      <table class="t cartoes"><thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Loja</th><th>Situação</th><th></th></tr></thead><tbody>
      ${ps.sort((a, b) => (a.nome || '').localeCompare(b.nome || '')).map(p => `<tr data-id="${p.id}"><td>${U.esc(p.nome || '—')}</td><td data-r="E-mail">${U.esc(p.email || '—')}</td><td data-r="Perfil">${U.esc(PAPEIS[p.papel] || p.papel)}</td><td data-r="Loja">${U.esc(nomeLoja(p.loja_id))}</td>
        <td data-r="Situação">${p.ativo === false ? '<span class="etq cinza">Desativado</span>' : '<span class="etq ok">✓ Ativo</span>'}</td>
        <td class="n">${p.id !== DB.sessao.id && p.papel !== 'dono' ? `<button class="btn peq" data-at>${p.ativo === false ? 'Reativar' : 'Desativar'}</button>` : ''}</td></tr>`).join('')}</tbody></table></section>`;
    el.querySelectorAll('[data-at]').forEach(b => b.onclick = async () => {
      const p = ps.find(x => x.id === b.closest('tr').dataset.id);
      await DB.salvar('perfis', { ...p, ativo: p.ativo === false }); App.toast('Acesso atualizado.'); usuarios(el, { App });
    });
    const abrir = async papelIni => {
      const emp = papelIni === 'admin';
      const d = await App.modal(emp ? 'Novo empresário (vê tudo)' : 'Novo gerente ou vendedor', `<div class="form"><label>Nome<input class="ent" id="uN"></label><label>E-mail<input class="ent" type="email" id="uE"></label>
        <div class="linha"><label>Perfil<select class="ent" id="uP">${Object.entries(PAPEIS).map(([k, r]) => `<option value="${k}" ${k === papelIni ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
        <label>Loja<select class="ent" id="uL"><option value="">Todas (empresário)</option>${ls.map(l => `<option value="${l.id}">${U.esc(l.nome)}</option>`).join('')}</select></label></div>
        <label ${emp ? 'style="display:none"' : ''}>Nome como aparece no relatório de vendas<input class="ent" id="uV" placeholder="para ligar o vendedor às vendas dele"></label><div class="erro-msg" id="uErro"></div></div>`,
        [{ rot: 'Cancelar', valor: null }, { rot: 'Criar acesso', pri: true, valor: f => {
          const o = { nome: f.querySelector('#uN').value.trim(), email: f.querySelector('#uE').value.trim(), papel: f.querySelector('#uP').value, loja_id: f.querySelector('#uL').value || null, nome_vendas: f.querySelector('#uV').value.trim() || null };
          if (!o.nome || !/@/.test(o.email)) { f.querySelector('#uErro').textContent = 'Informe nome e e-mail.'; return false; }
          if (o.papel !== 'admin' && !o.loja_id) { f.querySelector('#uErro').textContent = 'Gerente e vendedor precisam de uma loja.'; return false; }
          return o;
        } }]);
      if (!d) return;
      try {
        const r = await DB.funcao('usuarios', { acao: 'criar', ...d });
        await App.modal('Acesso criado', `<p>Envie este link para <b>${U.esc(d.nome)}</b> criar a senha (vale uma vez):</p><input class="ent" style="width:100%" readonly value="${U.esc(r.link || '')}" onclick="this.select()">`);
        Dados.invalidar('perfis'); usuarios(el, { App });
      } catch (e) { App.toast(e.message || String(e), true); }
    };
    el.querySelector('#btEmp').onclick = () => abrir('admin');
    if (window._abrirEmp) { window._abrirEmp = false; abrir('admin'); }
    el.querySelector('#btNovo').onclick = () => abrir('vendedor');
    // perfil empresário: loja "Todas"; gerente/vendedor: obriga escolher loja
    if (!window._ligaUP) window._ligaUP = document.addEventListener('change', function (e) { if (e.target && e.target.id === 'uP') { const l = document.getElementById('uL'); if (l && e.target.value === 'admin') l.value = ''; } }) || 1;
  }

  async function indicadores(el, { App }) {
    const is = await Dados.indicadores();
    editavel(el, App, {
      titulo: 'Indicadores', sub: 'Lista de indicadores da operadora. "Produto no extrato" é como o indicador aparece na coluna produto do extrato.', tabela: 'indicadores', linhas: is, chaves: ['empresa_id', 'codigo'],
      colunas: [{ c: 'codigo', rot: 'Código', ro: true, larg: 90 }, { c: 'nome', rot: 'Nome', larg: 170 }, { c: 'grupo', rot: 'Grupo', larg: 110 }, { c: 'produto_extrato', rot: 'Produto no extrato', larg: 130 }, { c: 'ordem', rot: 'Ordem', tipo: 'num', larg: 50 }, { c: 'ativo', rot: 'Ativo', tipo: 'chk' }],
      aoSalvar: () => Dados.invalidar('indicadores'),
      novo: async () => {
        const n = await App.modal('Novo indicador', '<div class="form"><label>Código (sem espaço)<input class="ent" id="iC"></label><label>Nome<input class="ent" id="iN"></label></div>',
          [{ rot: 'Cancelar', valor: null }, { rot: 'Criar', pri: true, valor: f => { const c = f.querySelector('#iC').value.trim().toUpperCase().replace(/\s+/g, '_'); return c ? { codigo: c, nome: f.querySelector('#iN').value.trim() || c } : false; } }]);
        if (n) { await DB.salvar('indicadores', { ...n, grupo: 'Outros', ordem: is.length + 1, ativo: true }, ['empresa_id', 'codigo']); Dados.invalidar('indicadores'); indicadores(el, { App }); }
      }
    });
  }

  async function plano(el, { App }) {
    const cs = await Dados.categorias();
    const DRE = [['receita', 'Receita'], ['deducao', 'Dedução'], ['custo', 'Custo'], ['despesa', 'Despesa'], ['financeiro', 'Financeiro'], ['fora', 'Só fluxo de caixa']];
    editavel(el, App, {
      titulo: 'Plano de contas', sub: 'Categorias dos lançamentos e onde cada uma cai no DRE. "Só fluxo de caixa" fica fora do resultado (ex.: retirada de sócios).', tabela: 'categorias', linhas: cs, chaves: ['empresa_id', 'codigo'],
      colunas: [{ c: 'codigo', rot: 'Código', ro: true, larg: 60 }, { c: 'nome', rot: 'Nome', larg: 200 }, { c: 'tipo', rot: 'Tipo', tipo: 'sel', ops: [['entrada', 'Entrada'], ['saida', 'Saída']] }, { c: 'dre', rot: 'No DRE', tipo: 'sel', ops: DRE }, { c: 'ativo', rot: 'Ativa', tipo: 'chk' }],
      aoSalvar: () => Dados.invalidar('categorias'),
      novo: async () => {
        const n = await App.modal('Nova categoria', `<div class="form"><label>Código (ex.: 4.9)<input class="ent" id="cC"></label><label>Nome<input class="ent" id="cN"></label>
          <div class="linha"><label>Tipo<select class="ent" id="cT"><option value="saida">Saída</option><option value="entrada">Entrada</option></select></label><label>No DRE<select class="ent" id="cD">${DRE.map(([k, r]) => `<option value="${k}" ${k === 'despesa' ? 'selected' : ''}>${r}</option>`).join('')}</select></label></div></div>`,
          [{ rot: 'Cancelar', valor: null }, { rot: 'Criar', pri: true, valor: f => { const c = f.querySelector('#cC').value.trim(), nm = f.querySelector('#cN').value.trim(); return c && nm ? { codigo: c, nome: nm, tipo: f.querySelector('#cT').value, dre: f.querySelector('#cD').value } : false; } }]);
        if (n) {
          if (cs.some(x => x.codigo === n.codigo)) return App.toast('Já existe uma categoria com esse código.', true);
          await DB.salvar('categorias', { ...n, ordem: parseFloat(n.codigo) * 10 || 99, ativo: true }, ['empresa_id', 'codigo']); Dados.invalidar('categorias'); plano(el, { App });
        }
      }
    });
  }

  /* Metas do mês: por loja e por vendedor, para cada indicador */
  async function metas(el, { App }) {
    const [ls, vs, vds] = await Promise.all([Dados.lojas(), Dados.vendedores(), Dados.vendas()]);
    const R = CATALOGO.REGRAS_TIM;
    const LIN = [['qtd', 'Gross (volume)', ''], ['receita', 'Receita contratada (R$)', ''], ['PORTAB', 'Portabilidade', 'PORTAB:'], ['RECARGA', 'Pré com recarga em 30 dias', 'RECARGA:']];
    const INTERNAS = [['MIGRACAO', 'Migração pré → controle'], ['CHIP', 'Chip'], ['APARELHO', 'Aparelho'], ['ACESSORIO', 'Acessório']];
    const F = App.filtros;
    if (!F.mesMeta) { const ult = vds.map(v => v.dia.slice(0, 7)).sort().pop(); F.mesMeta = U.hoje().slice(0, 7) > (ult || '') ? U.hoje().slice(0, 7) : ult; }
    if (!ls.length) { el.innerHTML = '<section class="cartao"><h2>Metas</h2><p class="sub">Cadastre as lojas primeiro.</p></section>'; return; }
    if (!ls.some(l => l.id === F.lojaMeta)) F.lojaMeta = ls[0].id;
    const mes = F.mesMeta, loja = ls.find(l => l.id === F.lojaMeta);
    const todas = await DB.listar('metas');
    const doMes = todas.filter(m => m.competencia === mes && m.loja_id === loja.id);
    if (window.VF && VF.css) VF.css();
    const usados = new Set(doMes.map(m => String(m.indicador).split(':').pop()));
    const PROD = F.mtTodos ? R.carta : R.carta.filter(p => ['POS', 'CONTROLE', 'PRE', 'UPGRADE'].includes(p.cod) || usados.has(p.cod));
    const pega = (vendId, cod, k, lista) => { const x = (lista || doMes).find(m => (m.vendedor_id || null) === (vendId || null) && m.indicador === cod); return x && x[k] != null && x[k] !== '' ? x[k] : ''; };
    const equipe = vs.filter(v => v.ativo !== false && v.loja_id === loja.id).sort((a, b) => /gerente/i.test(a.cargo || '') - /gerente/i.test(b.cargo || '') || a.nome.localeCompare(b.nome));
    const inp = (vendId, cod, k, v) => `<input class="ent mt" inputmode="decimal" data-v="${vendId || ''}" data-c="${cod}" data-k="${k}" value="${v === '' ? '' : String(v).replace('.', ',')}" placeholder="—">`;
    const tabela = vendId => `<div style="overflow-x:auto"><table class="t mt-t"><thead><tr><th>Meta</th>${PROD.map(p => `<th class="n">${p.nome}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>
      ${LIN.map(([k, nome, pre]) => `<tr><td>${nome}</td>${PROD.map(p => `<td class="n">${inp(vendId, pre + p.cod, k === 'receita' ? 'receita' : 'qtd', pega(vendId, pre + p.cod, k === 'receita' ? 'receita' : 'qtd'))}</td>`).join('')}<td class="n tot" data-tot="${k}"></td></tr>`).join('')}
      </tbody></table></div>
      <details class="mt-int"><summary>Metas internas (opcional): ${INTERNAS.map(x => x[1]).join(', ')}</summary><div class="mt-int-g">${INTERNAS.map(([c, n]) => `<label>${n}${inp(vendId, c, 'qtd', pega(vendId, c, 'qtd'))}</label>`).join('')}</div></details>`;
    el.innerHTML = `<section class="cartao"><div class="cabeca" style="margin:0 0 10px"><div><h2>Metas</h2><p class="sub" style="margin:2px 0 0">No formato da carta de metas da TIM: gross, receita contratada, portabilidade e pré com recarga por produto, para a loja e para cada vendedor.</p></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><label class="campo">Mês <input class="ent" type="month" id="mMes" value="${mes}"></label>
        <button class="btn peq" id="mTodos">${F.mtTodos ? 'Só produtos com meta' : 'Mostrar todos os produtos'}</button><button class="btn pri peq" id="mImp">Importar carta de metas (Excel)</button><input type="file" id="mArq" accept=".xlsx,.xls" hidden></div></div>
      <div class="vf-seg" id="mLojas" style="margin-bottom:12px">${ls.map(l => `<button data-l="${l.id}" class="${l.id === loja.id ? 'ativo' : ''}">${U.esc(l.nome)}</button>`).join('')}</div>
      <div class="mt-bloco"><div class="mt-cab"><h3>Meta da loja · ${U.esc(loja.nome)}</h3><small>${U.esc(loja.codigo_operadora || '')} · ${U.compLonga(mes)}</small><span class="mt-fat" data-fat=""></span></div>${tabela(null)}</div>
      ${equipe.length ? equipe.map(v => `<div class="mt-bloco"><div class="mt-cab"><h3>${U.esc(v.nome)}</h3><small>${U.esc(v.cargo || '')}</small><span class="mt-fat" data-fat="${v.id}"></span></div>${tabela(v.id)}</div>`).join('') : '<p class="sub">Cadastre a equipe desta loja (Cadastros › Equipe) para lançar a meta de cada vendedor.</p>'}
      <div class="mt-soma" id="mSoma"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn peq" id="mCopiar">Repetir e aplicar crescimento</button><button class="btn peq" id="mDividir">Dividir a meta da loja entre os vendedores</button><button class="btn pri" id="mSalvar">Salvar metas de ${U.esc(loja.nome)}</button></div>
      <p class="sub" style="margin:10px 0 0">Meta total de faturamento = soma da receita contratada. É ela que define o multiplicador do acelerador de atingimento (a partir de 80%); o acelerador de cada produto ainda exige 80% do gross de Pós, Controle, Dados e Fixo.</p>
    </section>`;
    if (!document.getElementById('css-mt')) { const st = document.createElement('style'); st.id = 'css-mt'; st.textContent = `
      .mt-bloco { border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; margin-bottom: 12px; }
      .mt-cab { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; margin-bottom: 6px; }
      .mt-cab h3 { margin: 0; font-size: 15px; } .mt-cab small { color: var(--muted); }
      .mt-fat { margin-left: auto; font-size: 13px; font-weight: 700; }
      .mt-t td:first-child { white-space: nowrap; font-weight: 650; } .mt-t th { white-space: nowrap; }
      .mt-t input.mt { width: 70px; text-align: right; padding: 6px 8px; }
      .mt-t th { font-size: 10.5px; }
      .mt-t td.tot { font-weight: 800; white-space: nowrap; }
      .mt-int summary { cursor: pointer; font-size: 12.5px; color: var(--muted); margin-top: 8px; }
      .mt-int-g { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; } .mt-int-g label { display: flex; flex-direction: column; font-size: 12px; gap: 4px; color: var(--muted); }
      .mt-int-g input.mt { width: 90px; }
      .mt-soma { font-size: 13px; padding: 10px 12px; border-radius: 10px; background: var(--surface-2); }
      .mt-soma.ruim { background: color-mix(in srgb, var(--alerta) 14%, var(--surface)); }`; document.head.appendChild(st); }
    const num = v => v === '' ? 0 : U.num(v);
    const totais = () => {
      const vals = vid => [...el.querySelectorAll(`input.mt[data-v="${vid}"]`)];
      const fat = vid => U.soma(vals(vid).filter(i => i.dataset.k === 'receita'), i => num(i.value));
      el.querySelectorAll('.mt-bloco').forEach(b => {
        const vid = b.querySelector('.mt-fat').dataset.fat;
        b.querySelectorAll('td.tot').forEach(td => { const k = td.dataset.tot, pre = k === 'PORTAB' ? 'PORTAB:' : k === 'RECARGA' ? 'RECARGA:' : '';
          const xs = vals(vid).filter(i => k === 'receita' ? i.dataset.k === 'receita' : i.dataset.k === 'qtd' && PROD.some(p => i.dataset.c === pre + p.cod));
          const t = U.soma(xs, i => num(i.value)); td.textContent = t ? (k === 'receita' ? U.reais(t) : U.int(t)) : '—'; });
        const f = fat(vid); b.querySelector('.mt-fat').innerHTML = f ? `Meta de faturamento: <b>${U.reais(f)}</b>` : '';
      });
      if (equipe.length) {
        const lojaF = fat(''), somaF = U.soma(equipe, v => fat(v.id));
        const lojaG = U.soma([...el.querySelectorAll('input.mt[data-v=""][data-k="qtd"]')].filter(i => PROD.some(p => i.dataset.c === p.cod)), i => num(i.value));
        const somaG = U.soma(equipe, v => U.soma(vals(v.id).filter(i => i.dataset.k === 'qtd' && PROD.some(p => i.dataset.c === p.cod)), i => num(i.value)));
        const ok = Math.abs(lojaF - somaF) < 1 && lojaG === somaG, box = el.querySelector('#mSoma');
        box.className = 'mt-soma' + (ok || !lojaF ? '' : ' ruim');
        box.innerHTML = `Soma dos vendedores: gross <b>${U.int(somaG)}</b> de ${U.int(lojaG)} da loja · faturamento <b>${U.reais(somaF)}</b> de ${U.reais(lojaF)}${ok || !lojaF ? '' : ' · <b>não bate com a meta da loja</b>'}`;
      }
    };
    if (el._mtIn) el.removeEventListener('input', el._mtIn);
    el._mtIn = e => { if (e.target.classList && e.target.classList.contains('mt')) totais(); }; el.addEventListener('input', el._mtIn);
    totais();
    const re = () => metas(el, { App });
    el.querySelector('#mMes').onchange = e => { F.mesMeta = e.target.value; re(); };
    el.querySelector('#mTodos').onclick = () => { F.mtTodos = !F.mtTodos; re(); };
    el.querySelectorAll('#mLojas button').forEach(b => b.onclick = () => { F.lojaMeta = b.dataset.l; re(); });
    el.querySelector('#mCopiar').onclick = async () => {
      const [a, m] = mes.split('-').map(Number), d = new Date(a, m - 2, 1), ant = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      const meses = [...new Set(todas.filter(x => x.loja_id === loja.id && x.competencia !== mes).map(x => x.competencia))].sort().reverse();
      const r = await App.modal('Repetir e aplicar crescimento', `
        <label class="campo">Base<select class="ent" id="rBase"><option value="atual">Valores que estão na tela</option>${meses.map(c => `<option value="${c}" ${c === ant ? 'selected' : ''}>Metas de ${U.compLonga(c)}</option>`).join('')}</select></label>
        <label class="campo" style="margin-top:10px">Crescimento (%)<input class="ent" id="rPct" inputmode="decimal" value="0" placeholder="ex.: 10 ou -5"></label>
        <label class="campo" style="margin-top:10px">Aplicar em<select class="ent" id="rOnde"><option value="tudo">Loja e vendedores</option><option value="loja">Só a meta da loja</option><option value="vend">Só os vendedores</option></select></label>
        <label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-size:13px"><input type="checkbox" id="rRec" checked> Aplicar também na receita contratada (R$)</label>
        <p class="sub" style="margin-top:10px">Quantidades arredondam para cima. Nada é salvo até você clicar em Salvar.</p>`,
        [{ rot: 'Cancelar', valor: null }, { rot: 'Aplicar', pri: true, valor: md => ({ base: md.querySelector('#rBase').value, pct: U.num(md.querySelector('#rPct').value || '0'), onde: md.querySelector('#rOnde').value, rec: md.querySelector('#rRec').checked }) }]);
      if (!r) return;
      const lista = r.base === 'atual' ? null : todas.filter(x => x.competencia === r.base && x.loja_id === loja.id);
      if (lista && !lista.length) return App.toast('Esse mês não tem metas para esta loja.', true);
      const fator = 1 + (isFinite(r.pct) ? r.pct : 0) / 100; let n = 0;
      el.querySelectorAll('input.mt').forEach(i => {
        const ehLoja = !i.dataset.v; if ((r.onde === 'loja' && !ehLoja) || (r.onde === 'vend' && ehLoja)) return;
        const v = lista ? pega(i.dataset.v || null, i.dataset.c, i.dataset.k, lista) : (i.value.trim() === '' ? '' : U.num(i.value));
        if (v === '' || v == null) { if (lista) i.value = ''; return; }
        const rec = i.dataset.k === 'receita', f = rec && !r.rec ? 1 : fator;
        const nv = rec ? Math.round(+v * f * 100) / 100 : Math.ceil(+v * f - 1e-9);
        i.value = String(nv).replace('.', ','); n++;
      });
      totais(); App.toast(`${n} metas preenchidas${r.pct ? ` com ${r.pct > 0 ? '+' : ''}${String(r.pct).replace('.', ',')}%` : ''}. Confira e clique em Salvar.`);
    };
    el.querySelector('#mDividir').onclick = () => {
      const vl = equipe.filter(v => !/gerente/i.test(v.cargo || '')); if (!vl.length) return App.toast('Nenhum vendedor (fora gerentes) nesta loja.', true);
      el.querySelectorAll('input.mt[data-v=""]').forEach(i => { const t = num(i.value); if (!t) return;
        vl.forEach(v => { const x = el.querySelector(`input.mt[data-v="${v.id}"][data-c="${i.dataset.c}"][data-k="${i.dataset.k}"]`); if (x) x.value = String(i.dataset.k === 'receita' ? Math.round(t / vl.length * 100) / 100 : Math.ceil(t / vl.length)).replace('.', ','); }); });
      totais(); App.toast('Meta dividida igualmente entre os vendedores (gerentes fora). Ajuste e salve.');
    };
    const salvarLinhas = async (competencia, lojaId, linhas) => { await DB.apagar('metas', { competencia, loja_id: lojaId }); if (linhas.length) await DB.inserir('metas', linhas); };
    el.querySelector('#mSalvar').onclick = async e => {
      e.target.disabled = true;
      try {
        const m = new Map();
        el.querySelectorAll('input.mt').forEach(i => { if (i.value.trim() === '') return; const k = (i.dataset.v || '') + '|' + i.dataset.c;
          if (!m.has(k)) m.set(k, { competencia: mes, loja_id: loja.id, vendedor_id: i.dataset.v || null, indicador: i.dataset.c, qtd: null, receita: null });
          m.get(k)[i.dataset.k] = U.num(i.value); });
        await salvarLinhas(mes, loja.id, [...m.values()]);
        App.toast(`Metas de ${loja.nome} em ${U.compLonga(mes)} salvas.`);
      } catch (err) { App.toast(err.message || String(err), true); }
      e.target.disabled = false;
    };
    // importar carta da TIM
    el.querySelector('#mImp').onclick = () => el.querySelector('#mArq').click();
    el.querySelector('#mArq').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try {
        const X = await carregarXLSX(), wb = X.read(await f.arrayBuffer(), { type: 'array' });
        const carta = lerCartaMetasTIM(X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' }), f.name);
        const lj = ls.find(l => carta.bscs && l.codigo_operadora && U.norm(l.codigo_operadora) === U.norm(carta.bscs)) || ls.find(l => U.norm(f.name).includes(U.norm(l.nome))) || loja;
        const eq = vs.filter(v => v.ativo !== false && v.loja_id === lj.id);
        const casa = t => { const a = U.norm(t).split(/\s+/)[0]; return eq.find(v => U.norm(v.nome).split(/\s+/)[0] === a) || eq.find(v => U.norm(v.nome).startsWith(a.slice(0, 3))) || eq.find(v => U.norm(v.nome).includes(a)); };
        const vb = carta.blocos.filter(b => !b.loja);
        const fat = b => U.soma(b.metas, m => m.receita || 0);
        const html = `<p>Carta de <b>${U.compLonga(carta.competencia || mes)}</b>${carta.bscs ? ` · BSCS ${U.esc(carta.bscs)}` : ''}</p>
          <label class="campo">Loja <select class="ent" id="cLoja">${ls.map(l => `<option value="${l.id}" ${l.id === lj.id ? 'selected' : ''}>${U.esc(l.nome)}</option>`).join('')}</select></label>
          <p style="margin:10px 0 4px">Meta da loja: faturamento <b>${U.reais(fat(carta.blocos.find(b => b.loja) || { metas: [] }))}</b></p>
          ${vb.length ? '<p style="margin:10px 0 4px">Vendedores da carta → equipe:</p>' + vb.map((b, i) => `<label class="campo" style="margin-bottom:6px">${U.esc(b.titulo)} · ${U.reais(fat(b))}<select class="ent" data-b="${i}"><option value="">(não importar)</option>${vs.filter(v => v.ativo !== false).map(v => `<option value="${v.id}" ${casa(b.titulo) && casa(b.titulo).id === v.id ? 'selected' : ''}>${U.esc(v.nome)}</option>`).join('')}</select></label>`).join('') : ''}
          <p class="sub" style="margin-top:10px">As metas desta loja neste mês serão substituídas pelas da carta.</p>`;
        const ok = await App.modal('Importar carta de metas', html, [{ rot: 'Cancelar', valor: null }, { rot: 'Importar', pri: true, valor: md => ({ loja: md.querySelector('#cLoja').value, map: [...md.querySelectorAll('select[data-b]')].map(s => s.value) }) }]);
        if (!ok) return;
        const comp = carta.competencia || mes, linhas = [];
        carta.blocos.forEach(b => { let vid = null; if (!b.loja) { vid = ok.map[vb.indexOf(b)]; if (!vid) return; }
          b.metas.forEach(m => linhas.push({ competencia: comp, loja_id: ok.loja, vendedor_id: vid, indicador: m.indicador, qtd: m.qtd, receita: m.receita })); });
        await salvarLinhas(comp, ok.loja, linhas);
        F.mesMeta = comp; F.lojaMeta = ok.loja; App.toast(`Carta importada: ${linhas.length} metas em ${U.compLonga(comp)}.`); re();
      } catch (err) { App.toast(err.message || String(err), true); }
    };
  }

  async function parametros(el, { App }) {
    const p = await Dados.parametros();
    el.innerHTML = `<section class="cartao"><h2>Parâmetros</h2><p class="sub">Valores usados nos cálculos do financeiro.</p>
      <div class="form" style="max-width:520px">
        <label>Alíquota de impostos sobre a receita (%)<input class="ent" id="pA" inputmode="decimal" value="${String(p.aliquota || 0).replace('.', ',')}"><small style="font-weight:500">Ex.: alíquota efetiva do Simples Nacional. Com 0, o DRE usa só os impostos lançados.</small></label>
        <label>Prazo de pagamento da comissão (dias após a data do extrato)<input class="ent" id="pP" inputmode="numeric" value="${p.prazo_tim_dias || 0}"><small style="font-weight:500">Usado para sugerir a data da previsão no fluxo de caixa.</small></label>
        <label style="flex-direction:row;display:flex;gap:8px;align-items:center"><input type="checkbox" id="pSab" ${(p.dias_semana || [1, 2, 3, 4, 5, 6]).includes(6) ? 'checked' : ''}> Sábado conta como dia útil (ritmo e projeção de vendas)</label>
        <label style="flex-direction:row;display:flex;gap:8px;align-items:center"><input type="checkbox" id="pMig" ${p.controle_com_migracao !== false ? 'checked' : ''}> Migração pré → controle conta na meta de Controle (como na carta de metas da TIM)</label>
        <div><button class="btn pri" id="pS">Salvar parâmetros</button></div></div></section>
      ${DB.modo === 'demo' ? `<section class="cartao"><h2>Modo demonstração</h2><p class="sub">Apaga tudo o que foi importado e cadastrado neste navegador.</p><button class="btn perigo" id="pZ">Apagar dados de demonstração</button></section>` : ''}`;
    el.querySelector('#pS').onclick = async () => {
      await DB.gravarConfig('parametros', { ...p, aliquota: U.num(el.querySelector('#pA').value), prazo_tim_dias: parseInt(el.querySelector('#pP').value, 10) || 0, dias_semana: el.querySelector('#pSab').checked ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5], controle_com_migracao: el.querySelector('#pMig').checked });
      Dados.invalidar('parametros'); App.toast('Parâmetros salvos.');
    };
    const z = el.querySelector('#pZ');
    if (z) z.onclick = async () => { if (await App.confirmar('Apagar todos os dados de demonstração deste navegador?', 'Apagar', true)) { DB.zerarDemo(); location.hash = ''; location.reload(); } };
  }

  MODULOS.push(
    { id: 'empresa', pai: 'cadastros', nome: 'Empresa', ordem: 0, papeis: ['admin'], render: empresa },
    { id: 'lojas', pai: 'cadastros', nome: 'Lojas', ordem: 1, papeis: ['admin'], render: lojas },
    { id: 'equipe', pai: 'cadastros', nome: 'Equipe', ordem: 1.5, papeis: ['admin'], render: equipe },
    { id: 'usuarios', pai: 'cadastros', nome: 'Acessos', ordem: 2, papeis: ['admin'], render: usuarios },
    { id: 'metas', pai: 'cadastros', nome: 'Metas', ordem: 1.8, papeis: ['admin'], render: metas },
    { id: 'indicadores', pai: 'cadastros', nome: 'Indicadores', ordem: 3, papeis: ['admin'], render: indicadores },
    { id: 'plano', pai: 'cadastros', nome: 'Plano de contas', ordem: 4, papeis: ['admin'], render: plano },
    { id: 'parametros', pai: 'cadastros', nome: 'Parâmetros', ordem: 5, papeis: ['admin'], render: parametros }
  );
})();
