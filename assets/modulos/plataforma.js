/* Plataforma (só o dono): empresas clientes, empresa ativa e acesso do empresário de cada uma. */
(function () {
  async function render(el, { App }) {
    const emps = (await DB.listar('empresas')).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    const ativa = DB.sessao.empresa_id;
    const perfis = await DB.listar('perfis', { empresa_id: null }).catch(() => []);
    const lojas = await DB.listar('lojas', { empresa_id: null }).catch(() => []);
    el.innerHTML = `
      <div class="cabeca"><div><h1>Plataforma</h1><p>Empresas que usam o painel. Você entra em uma por vez: tudo o que importar e cadastrar vai para a empresa ativa.</p></div>
        <button class="btn pri" id="btNova">+ Nova empresa</button></div>
      <section class="cartao"><table class="t cartoes"><thead><tr><th>Empresa</th><th class="n">Lojas</th><th class="n">Acessos</th><th>Situação</th><th></th></tr></thead><tbody>
        ${emps.map(e => `<tr data-id="${e.id}"><td><b>${U.esc(e.nome)}</b></td><td class="n" data-r="Lojas">${lojas.filter(l => l.empresa_id === e.id).length}</td><td class="n" data-r="Acessos">${perfis.filter(p => p.empresa_id === e.id).length}</td>
          <td data-r="Situação">${e.id === ativa ? '<span class="etq ok">✓ Ativa agora</span>' : '<span class="etq cinza">—</span>'}</td>
          <td class="n">${e.id !== ativa ? '<button class="btn peq pri" data-entrar>Entrar</button> ' : ''}<button class="btn peq" data-conv>Convidar empresário</button></td></tr>`).join('') || '<tr><td colspan="5" class="sub">Nenhuma empresa ainda.</td></tr>'}
      </tbody></table></section>
      <div class="aviso">Para dar acesso: <b>Convidar empresário</b> gera um link para o dono da empresa criar a senha. Depois, ele mesmo cria os acessos de gerentes e vendedores em Cadastros › Acessos.</div>`;

    el.querySelector('#btNova').onclick = async () => {
      const nome = await App.modal('Nova empresa', '<div class="form"><label>Nome da empresa<input class="ent" id="eN" placeholder="Ex.: Azzurra Telecom"></label><p class="sub" style="margin:0">Já nasce com os indicadores da operadora e o plano de contas padrão.</p></div>',
        [{ rot: 'Cancelar', valor: null }, { rot: 'Criar', pri: true, valor: f => f.querySelector('#eN').value.trim() || false }]);
      if (!nome) return;
      try { const id = await DB.rpc('criar_empresa', { nome_empresa: nome }); DB.trocarEmpresa(id); Dados.invalidar(); App.toast('Empresa criada e ativada.'); await App.montar(); }
      catch (e) { App.toast(e.message || String(e), true); }
    };
    el.querySelectorAll('[data-entrar]').forEach(b => b.onclick = async () => {
      DB.trocarEmpresa(b.closest('tr').dataset.id); Dados.invalidar(); location.hash = '#visao'; await App.montar();
    });
    el.querySelectorAll('[data-conv]').forEach(b => b.onclick = async () => {
      const emp = emps.find(e => e.id === b.closest('tr').dataset.id);
      const d = await App.modal('Convidar empresário · ' + emp.nome, `<div class="form"><label>Nome<input class="ent" id="cN"></label><label>E-mail<input class="ent" type="email" id="cE"></label><div class="erro-msg" id="cErro"></div></div>`,
        [{ rot: 'Cancelar', valor: null }, { rot: 'Gerar convite', pri: true, valor: f => { const o = { nome: f.querySelector('#cN').value.trim(), email: f.querySelector('#cE').value.trim() }; if (!o.nome || !/@/.test(o.email)) { f.querySelector('#cErro').textContent = 'Informe nome e e-mail.'; return false; } return o; } }]);
      if (!d) return;
      try {
        const r = await DB.funcao('usuarios', { acao: 'criar', papel: 'admin', empresa_id: emp.id, ...d });
        await App.modal('Convite criado', `<p>Envie este link para <b>${U.esc(d.nome)}</b> criar a senha (vale uma vez):</p><input class="ent" style="width:100%" readonly value="${U.esc(r.link || '')}" onclick="this.select()">`);
        render(el, { App });
      } catch (e) { App.toast(e.message || String(e), true); }
    });
  }

  MODULOS.push({ id: 'plataforma', nome: 'Plataforma', icone: 'plataforma', ordem: 9, papeis: ['dono'], render });
})();
