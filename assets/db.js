/* Camada de dados. Os módulos só falam com DB.* — nunca com o Supabase direto.
   Dois motores com a mesma interface:
   - demo: guarda tudo neste navegador (para testar layout e leitura das bases)
   - supabase: login real; quem decide o que cada perfil vê são as regras (RLS) do banco.
   Nenhuma tabela guarda nome, CPF ou telefone de cliente: só números agregados. */
(function () {
  const CFG = window.APP_CONFIG || {};
  const MODO = CFG.supabaseUrl && CFG.supabaseAnonKey ? 'supabase' : 'demo';
  const COM_EMPRESA = ['lojas', 'perfis', 'indicadores', 'categorias', 'config', 'extrato_importacoes', 'extrato_rubricas',
    'extrato_acessos', 'extrato_dias', 'extrato_safra', 'caixa_dias', 'caixa_itens', 'lancamentos', 'vendedores', 'vendas_dia', 'metas'];

  let sessao = null, sb = null;

  /* ---------- motor demo ---------- */
  const CHAVE = 'painel-demo-v1', CHAVE_S = 'painel-demo-sessao';
  let mem = null;
  function memCarregar() {
    if (mem) return mem;
    try { mem = JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch (e) { mem = null; }
    if (!mem) {
      mem = { empresas: [{ id: 'demo', nome: 'Azzurra Telecom' }] };
      mem.indicadores = CATALOGO.INDICADORES_TIM.map(i => ({ ...i, empresa_id: 'demo', ativo: true }));
      mem.categorias = CATALOGO.CATEGORIAS.map(c => ({ ...c, empresa_id: 'demo', ativo: true }));
      mem.perfis = []; mem.lojas = []; mem.config = [];
      memGravar();
    }
    return mem;
  }
  function memGravar() { try { localStorage.setItem(CHAVE, JSON.stringify(mem)); } catch (e) { /* sem espaço ou bloqueado: segue só em memória */ } }
  const casa = (r, f) => Object.keys(f || {}).every(k => f[k] == null ? true : (Array.isArray(f[k]) ? f[k].includes(r[k]) : r[k] === f[k]));

  /* ---------- motor supabase ---------- */
  function carregarLib() {
    return new Promise((ok, erro) => {
      if (window.supabase) return ok();
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';
      s.onload = ok; s.onerror = () => erro(new Error('Não foi possível carregar a biblioteca do Supabase.'));
      document.head.appendChild(s);
    });
  }
  async function lerPerfil(uid) {
    const { data, error } = await sb.from('perfis').select('*').eq('id', uid).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Seu usuário ainda não tem perfil neste painel. Fale com o administrador.');
    if (data.ativo === false) throw new Error('Seu acesso está desativado.');
    // dono da plataforma: trabalha "dentro" de uma empresa por vez (escolhida em Plataforma)
    if (data.papel === 'dono') {
      let esc = null; try { esc = localStorage.getItem('painel-empresa'); } catch (e) { }
      const { data: emps } = await sb.from('empresas').select('id,nome').order('nome');
      const ok = (emps || []).find(e => e.id === esc) || (emps || [])[0];
      data.empresa_id = ok ? ok.id : null;
    }
    return data;
  }
  function aplicarFiltro(q, f) {
    for (const k of Object.keys(f || {})) {
      if (f[k] == null) continue;
      q = Array.isArray(f[k]) ? q.in(k, f[k]) : q.eq(k, f[k]);
    }
    return q;
  }

  const DB = {
    modo: MODO,
    get sessao() { return sessao; },

    async iniciar() {
      if (MODO === 'demo') {
        memCarregar();
        try { sessao = JSON.parse(localStorage.getItem(CHAVE_S) || 'null'); } catch (e) { sessao = null; }
        return sessao;
      }
      await carregarLib();
      sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey);
      const { data } = await sb.auth.getSession();
      if (data && data.session) {
        try { sessao = await lerPerfil(data.session.user.id); } catch (e) { await sb.auth.signOut(); sessao = null; }
      }
      return sessao;
    },

    async entrar(email, senha, papelDemo) {
      if (MODO === 'demo') {
        const m = memCarregar();
        let p = m.perfis.find(x => x.email === email.toLowerCase() && x.papel === papelDemo);
        if (!p) {
          p = { id: U.uid(), empresa_id: 'demo', email: email.toLowerCase(), nome: email.split('@')[0], papel: papelDemo || 'admin', loja_id: null, ativo: true };
          if (p.papel !== 'admin' && p.papel !== 'dono') p.loja_id = (m.lojas.find(l => l.empresa_id === 'demo') || {}).id || null;
          m.perfis.push(p); memGravar();
        }
        sessao = p; try { localStorage.setItem(CHAVE_S, JSON.stringify(p)); } catch (e) { }
        return sessao;
      }
      const { data, error } = await sb.auth.signInWithPassword({ email, password: senha });
      if (error) throw new Error(error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : error.message);
      sessao = await lerPerfil(data.user.id);
      return sessao;
    },

    /* link de convite/recuperação: ?token=...&tipo=invite|recovery (gerado pela função "usuarios") */
    async definirSenha(token, tipo, senha) {
      const { data, error } = await sb.auth.verifyOtp({ token_hash: token, type: tipo === 'recovery' ? 'recovery' : 'invite' });
      if (error) throw new Error('Link inválido ou vencido. Peça um novo ao administrador.');
      const r = await sb.auth.updateUser({ password: senha });
      if (r.error) throw r.error;
      sessao = await lerPerfil(data.user.id);
      return sessao;
    },

    async sair() {
      if (MODO === 'demo') { try { localStorage.removeItem(CHAVE_S); } catch (e) { } }
      else await sb.auth.signOut();
      sessao = null;
    },

    async listar(tabela, filtro) {
      const f = { ...(filtro || {}) };
      if (COM_EMPRESA.includes(tabela) && sessao && sessao.empresa_id && f.empresa_id === undefined) f.empresa_id = sessao.empresa_id;
      if (MODO === 'demo') return (memCarregar()[tabela] || []).filter(r => casa(r, f)).map(r => ({ ...r }));
      const todos = [];
      for (let de = 0; ; de += 1000) {
        const { data, error } = await aplicarFiltro(sb.from(tabela).select('*'), f).range(de, de + 999);
        if (error) throw error;
        todos.push(...data);
        if (data.length < 1000) break;
      }
      return todos;
    },

    async inserir(tabela, linhas) {
      const rows = (Array.isArray(linhas) ? linhas : [linhas]).map(r => {
        const x = { ...r };
        if (COM_EMPRESA.includes(tabela) && !x.empresa_id) x.empresa_id = sessao.empresa_id;
        if (MODO === 'demo' && !x.id) x.id = U.uid();
        return x;
      });
      if (!rows.length) return [];
      if (MODO === 'demo') { const m = memCarregar(); (m[tabela] = m[tabela] || []).push(...rows); memGravar(); return rows; }
      const out = [];
      for (let i = 0; i < rows.length; i += 500) {
        const { data, error } = await sb.from(tabela).insert(rows.slice(i, i + 500)).select();
        if (error) throw error;
        out.push(...data);
      }
      return out;
    },

    async salvar(tabela, linha, chaves) {
      const x = { ...linha };
      if (COM_EMPRESA.includes(tabela) && !x.empresa_id) x.empresa_id = sessao.empresa_id;
      const k = chaves || ['id'];
      if (MODO === 'demo') {
        const m = memCarregar(); const arr = (m[tabela] = m[tabela] || []);
        if (k[0] === 'id' && !x.id) x.id = U.uid();
        const i = arr.findIndex(r => k.every(c => r[c] === x[c]));
        if (i >= 0) arr[i] = { ...arr[i], ...x }; else arr.push(x);
        memGravar(); return x;
      }
      // atualiza se já existe; senão insere (assim tabelas que só permitem update, como perfis, funcionam)
      if (k.every(c => x[c] != null)) {
        let q = sb.from(tabela).update(x);
        for (const c of k) q = q.eq(c, x[c]);
        const { data, error } = await q.select();
        if (error) throw error;
        if (data && data.length) return data[0];
      }
      const { data, error } = await sb.from(tabela).insert(x).select().maybeSingle();
      if (error) throw error;
      return data;
    },

    async apagar(tabela, filtro) {
      const f = { ...(filtro || {}) };
      if (COM_EMPRESA.includes(tabela) && sessao && sessao.empresa_id && f.empresa_id === undefined) f.empresa_id = sessao.empresa_id;
      if (!Object.keys(f).length) throw new Error('Apagar sem filtro não é permitido.');
      if (MODO === 'demo') { const m = memCarregar(); m[tabela] = (m[tabela] || []).filter(r => !casa(r, f)); memGravar(); return; }
      const { error } = await aplicarFiltro(sb.from(tabela).delete(), f);
      if (error) throw error;
    },

    /* dono: troca a empresa em que está trabalhando */
    trocarEmpresa(id) {
      if (!sessao || sessao.papel !== 'dono') return;
      sessao.empresa_id = id; try { localStorage.setItem('painel-empresa', id); } catch (e) { }
      if (MODO === 'demo') { try { localStorage.setItem(CHAVE_S, JSON.stringify(sessao)); } catch (e) { } }
    },
    async rpc(nome, args) {
      if (MODO === 'demo') {
        if (nome === 'criar_empresa') {
          const m = memCarregar(), id = U.uid();
          m.empresas.push({ id, nome: args.nome_empresa });
          m.indicadores.push(...CATALOGO.INDICADORES_TIM.map(i => ({ ...i, empresa_id: id, ativo: true })));
          m.categorias.push(...CATALOGO.CATEGORIAS.map(c => ({ ...c, empresa_id: id, ativo: true })));
          memGravar(); return id;
        }
        throw new Error('Função disponível só com o Supabase ligado.');
      }
      const { data, error } = await sb.rpc(nome, args);
      if (error) throw new Error(error.message);
      return data;
    },

    /* configurações por empresa (chave -> valor json) */
    async lerConfig(chave, padrao) {
      const r = (await DB.listar('config', { chave }))[0];
      return r ? r.valor : padrao;
    },
    async gravarConfig(chave, valor) { return DB.salvar('config', { chave, valor }, ['empresa_id', 'chave']); },

    /* funções do servidor (usuarios, operadora-api). No demo, simula o essencial. */
    async funcao(nome, corpo) {
      if (MODO === 'demo') {
        if (nome === 'usuarios' && corpo.acao === 'criar') {
          const p = { id: U.uid(), empresa_id: corpo.empresa_id || sessao.empresa_id, email: corpo.email.toLowerCase(), nome: corpo.nome, papel: corpo.papel, loja_id: corpo.loja_id || null, ativo: true };
          memCarregar().perfis.push(p); memGravar();
          return { ok: true, link: '(no modo demonstração não há link: entre com este e-mail escolhendo o perfil)' };
        }
        throw new Error('Função disponível só com o Supabase ligado.');
      }
      const { data, error } = await sb.functions.invoke(nome, { body: { site: location.origin + location.pathname, empresa_id: sessao && sessao.empresa_id, ...corpo } });
      if (error) { let msg = error.message; try { const j = await error.context.json(); if (j && j.erro) msg = j.erro; } catch (e) { } throw new Error(msg); }
      if (data && data.erro) throw new Error(data.erro);
      return data;
    },

    /* só demo: apagar tudo para recomeçar */
    zerarDemo() { try { localStorage.removeItem(CHAVE); localStorage.removeItem(CHAVE_S); } catch (e) { } mem = null; sessao = null; }
  };

  window.DB = DB;
})();
