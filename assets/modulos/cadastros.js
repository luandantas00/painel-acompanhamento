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
    const [ls, vs, inds, vds] = await Promise.all([Dados.lojas(), Dados.vendedores(), Dados.indicadores(), Dados.vendas()]);
    const COD = ['CONTROLE', 'POS', 'MIGRACAO', 'FIBRA', 'UPGRADE', 'PRE', 'CHIP', 'APARELHO', 'ACESSORIO'];
    const usados = new Set(vds.map(v => v.indicador));
    const cods = inds.filter(i => COD.includes(i.codigo) && i.ativo !== false && (usados.has(i.codigo) || ['CONTROLE', 'POS', 'MIGRACAO'].includes(i.codigo))).map(i => i.codigo);
    const nome = c => (inds.find(i => i.codigo === c) || {}).nome || c;
    const F = App.filtros;
    if (!F.mesMeta) { const ult = vds.map(v => v.dia.slice(0, 7)).sort().pop(); F.mesMeta = U.hoje().slice(0, 7) > (ult || '') ? U.hoje().slice(0, 7) : ult; }
    const mes = F.mesMeta;
    const todas = await DB.listar('metas');
    const doMes = todas.filter(m => m.competencia === mes);
    const val = (lojaId, vendId, c, lista) => { const x = (lista || doMes).find(m => m.loja_id === lojaId && (m.vendedor_id || null) === (vendId || null) && m.indicador === c); return x ? x.qtd : ''; };
    const ativos = vs.filter(v => v.ativo !== false && v.loja_id);
    const inp = (lojaId, vendId, c, v) => `<input class="ent" inputmode="numeric" style="width:64px;text-align:right" data-l="${lojaId}" data-v="${vendId || ''}" data-c="${c}" value="${v === '' || v == null ? '' : v}">`;
    const cab = `<tr><th></th>${cods.map(c => `<th class="n">${U.esc(nome(c))}</th>`).join('')}</tr>`;
    el.innerHTML = `<section class="cartao"><div class="cabeca" style="margin:0 0 10px"><div><h2>Metas</h2><p class="sub" style="margin:2px 0 0">Quantidade por indicador no mês. A meta da loja vale para a loja inteira; a de cada vendedor aparece no acompanhamento dele.</p></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><label class="campo">Mês <input class="ent" type="month" id="mMes" value="${mes}"></label>
        <button class="btn peq" id="mCopiar">Copiar do mês anterior</button><button class="btn peq" id="mDividir">Dividir a meta da loja entre os vendedores</button><button class="btn pri peq" id="mSalvar">Salvar metas</button></div></div>
      <h3 style="font-size:14px;margin:6px 0">Lojas</h3>
      <div style="overflow-x:auto"><table class="t" id="tLojas"><thead>${cab}</thead><tbody>${ls.map(l => `<tr><td><b>${U.esc(l.nome)}</b></td>${cods.map(c => `<td class="n">${inp(l.id, null, c, val(l.id, null, c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <h3 style="font-size:14px;margin:16px 0 6px">Vendedores</h3>
      ${ativos.length ? `<div style="overflow-x:auto"><table class="t" id="tVend"><thead>${cab}</thead><tbody>${ls.map(l => { const vl = ativos.filter(v => v.loja_id === l.id); return vl.length ? `<tr class="grupo"><td colspan="${cods.length + 1}">${U.esc(l.nome)}</td></tr>` + vl.map(v => `<tr><td>${U.esc(v.nome)}<br><small style="color:var(--muted)">${U.esc(v.cargo || '')}</small></td>${cods.map(c => `<td class="n">${inp(l.id, v.id, c, val(l.id, v.id, c))}</td>`).join('')}</tr>`).join('') : ''; }).join('')}</tbody></table></div>` : '<p class="sub">Cadastre a equipe (Cadastros › Equipe) para lançar metas por vendedor.</p>'}
    </section>`;
    el.querySelector('#mMes').onchange = e => { F.mesMeta = e.target.value; metas(el, { App }); };
    el.querySelector('#mCopiar').onclick = () => {
      const [a, m] = mes.split('-').map(Number), d = new Date(a, m - 2, 1), ant = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      const lista = todas.filter(x => x.competencia === ant);
      if (!lista.length) return App.toast('O mês anterior não tem metas.', true);
      el.querySelectorAll('input[data-c]').forEach(i => { const v = val(i.dataset.l, i.dataset.v || null, i.dataset.c, lista); if (v !== '') i.value = v; });
      App.toast('Metas copiadas. Confira e clique em Salvar.');
    };
    el.querySelector('#mDividir').onclick = () => {
      for (const l of ls) {
        const vl = ativos.filter(v => v.loja_id === l.id && !/gerente/i.test(v.cargo || ''));
        if (!vl.length) continue;
        for (const c of cods) {
          const tot = U.num(el.querySelector(`#tLojas input[data-l="${l.id}"][data-c="${c}"]`).value);
          if (!tot) continue;
          vl.forEach(v => { const i = el.querySelector(`#tVend input[data-l="${l.id}"][data-v="${v.id}"][data-c="${c}"]`); if (i) i.value = Math.ceil(tot / vl.length); });
        }
      }
      App.toast('Meta dividida igualmente entre os vendedores (gerentes fora). Ajuste e salve.');
    };
    el.querySelector('#mSalvar').onclick = async e => {
      e.target.disabled = true;
      try {
        const linhas = [...el.querySelectorAll('input[data-c]')].filter(i => i.value.trim() !== '').map(i => ({ competencia: mes, loja_id: i.dataset.l, vendedor_id: i.dataset.v || null, indicador: i.dataset.c, qtd: U.num(i.value) }));
        await DB.apagar('metas', { competencia: mes });
        await DB.inserir('metas', linhas);
        App.toast(`Metas de ${U.compLonga(mes)} salvas (${linhas.length}).`);
      } catch (err) { App.toast(err.message || String(err), true); }
      e.target.disabled = false;
    };
  }

  async function parametros(el, { App }) {
    const p = await Dados.parametros();
    el.innerHTML = `<section class="cartao"><h2>Parâmetros</h2><p class="sub">Valores usados nos cálculos do financeiro.</p>
      <div class="form" style="max-width:520px">
        <label>Alíquota de impostos sobre a receita (%)<input class="ent" id="pA" inputmode="decimal" value="${String(p.aliquota || 0).replace('.', ',')}"><small style="font-weight:500">Ex.: alíquota efetiva do Simples Nacional. Com 0, o DRE usa só os impostos lançados.</small></label>
        <label>Prazo de pagamento da comissão (dias após a data do extrato)<input class="ent" id="pP" inputmode="numeric" value="${p.prazo_tim_dias || 0}"><small style="font-weight:500">Usado para sugerir a data da previsão no fluxo de caixa.</small></label>
        <label style="flex-direction:row;display:flex;gap:8px;align-items:center"><input type="checkbox" id="pSab" ${(p.dias_semana || [1, 2, 3, 4, 5, 6]).includes(6) ? 'checked' : ''}> Sábado conta como dia útil (ritmo e projeção de vendas)</label>
        <div><button class="btn pri" id="pS">Salvar parâmetros</button></div></div></section>
      ${DB.modo === 'demo' ? `<section class="cartao"><h2>Modo demonstração</h2><p class="sub">Apaga tudo o que foi importado e cadastrado neste navegador.</p><button class="btn perigo" id="pZ">Apagar dados de demonstração</button></section>` : ''}`;
    el.querySelector('#pS').onclick = async () => {
      await DB.gravarConfig('parametros', { ...p, aliquota: U.num(el.querySelector('#pA').value), prazo_tim_dias: parseInt(el.querySelector('#pP').value, 10) || 0, dias_semana: el.querySelector('#pSab').checked ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5] });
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
