/* Casca do painel: login, topo com módulos, rotas (#modulo/subaba), avisos e janelas.
   Módulos se registram em window.MODULOS:
   { id, nome, icone, ordem, papeis:[...], pai?:'id do módulo', render(el, ctx) } */
(function () {
  const CFG = window.APP_CONFIG || {};
  const raiz = document.getElementById('raiz');
  const PAPEIS = { dono: 'Dono da plataforma', admin: 'Empresário', gerente: 'Gerente', vendedor: 'Vendedor' };
  const ICONES = {
    plataforma: '<path d="M3 21h18M5 21V7l7-4 7 4v14"/><path d="M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4"/>',
    visao: '<path d="M12 3a9 9 0 109 9h-9z"/><path d="M15 2.5A7 7 0 0121.5 9H15z"/>',
    vendas: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
    equipe: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.5a3 3 0 010 6M21 20c0-2.6-1.6-4.9-4-5.7"/>',
    financeiro: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/>',
    comissao: '<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2c-.5-1-1.5-1.5-2.8-1.5-1.6 0-2.8.8-2.8 2.1 0 3 5.8 1.5 5.8 4.4 0 1.3-1.2 2.1-3 2.1-1.4 0-2.5-.6-3-1.6M12 6v1.7M12 16.3V18"/>',
    importar: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2"/>',
    cadastros: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>'
  };
  const LOGO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19V11M10 19V6M15 19v-5M20 19V9"/></svg>';
  const ico = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[n] || ''}</svg>`;

  const App = {
    papel: null,
    filtros: {},           // filtros compartilhados entre telas (competência, loja, mês)
    pode(...p) { return App.papel === 'dono' || p.includes(App.papel); },

    toast(msg, erro) {
      const t = document.createElement('div'); t.className = 'toast' + (erro ? ' erro' : ''); t.textContent = msg;
      document.body.appendChild(t); setTimeout(() => t.remove(), erro ? 6000 : 3200);
    },
    modal(titulo, html, botoes) {
      return new Promise(ok => {
        const f = document.createElement('div'); f.className = 'fundo-modal';
        f.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><h2>${U.esc(titulo)}</h2><div class="corpo">${html}</div><div class="acoes"></div></div>`;
        const ac = f.querySelector('.acoes');
        (botoes || [{ rot: 'Fechar', valor: null }]).forEach(b => {
          const bt = document.createElement('button'); bt.className = 'btn' + (b.pri ? ' pri' : '') + (b.perigo ? ' perigo' : ''); bt.textContent = b.rot;
          bt.onclick = () => { const v = typeof b.valor === 'function' ? b.valor(f) : b.valor; if (v === false) return; f.remove(); ok(v); };
          ac.appendChild(bt);
        });
        f.addEventListener('click', e => { if (e.target === f) { f.remove(); ok(null); } });
        document.body.appendChild(f);
        const foco = f.querySelector('input,select,textarea'); if (foco) foco.focus();
      });
    },
    confirmar(texto, rotSim, perigo) { return App.modal('Confirmar', `<p>${texto}</p>`, [{ rot: 'Cancelar', valor: false }, { rot: rotSim || 'Confirmar', valor: true, pri: !perigo, perigo }]).then(v => v === true); },

    trocarTema() {
      const atual = document.documentElement.getAttribute('data-tema') === 'escuro' ? '' : 'escuro';
      if (atual) document.documentElement.setAttribute('data-tema', atual); else document.documentElement.removeAttribute('data-tema');
      try { localStorage.setItem('painel-tema', atual); } catch (e) { }
      App.render();
    },

    modulos() {
      return (window.MODULOS || []).filter(m => !m.pai && m.papeis.some(p => App.pode(p)) && (!m.soPara || m.soPara.includes(App.papel))).sort((a, b) => a.ordem - b.ordem);
    },
    subs(id) { return (window.MODULOS || []).filter(m => m.pai === id && m.papeis.some(p => App.pode(p)) && (!m.soPara || m.soPara.includes(App.papel))).sort((a, b) => a.ordem - b.ordem); },

    rota() {
      const [m, s] = location.hash.replace(/^#\/?/, '').split('/');
      const mods = App.modulos();
      const mod = mods.find(x => x.id === m) || mods[0];
      const subs = mod ? App.subs(mod.id) : [];
      const sub = subs.length ? (subs.find(x => x.id === s) || subs[0]) : null;
      return { mod, sub, subs };
    },

    async montar() {
      const s = DB.sessao; App.papel = s.papel;
      const ini = (s.nome || s.email || '?').trim()[0].toUpperCase();
      let emp = null; try { emp = await Dados.empresa(); } catch (e) { }
      App.empresa = emp;
      const nomeEmp = emp ? emp.nome : '';
      raiz.innerHTML = `
        <div class="app">
          <aside class="lateral" id="lateral" aria-label="Menu">
            <div class="lat-marca">
              <div class="lat-icone">${LOGO}</div>
              <div class="lat-txt"><b>${U.esc(CFG.nome || 'Painel de Acompanhamento')}</b>${nomeEmp ? `<span>${U.esc(nomeEmp)}</span>` : ''}</div>
            </div>
            <nav class="lat-nav" id="nav"></nav>
            <div class="lat-pe">
              <button class="lat-item" id="btTema"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/></svg><span>Tema claro / escuro</span></button>
              <div class="lat-user"><div class="avatar">${U.esc(ini)}</div><div class="lat-user-txt"><b>${U.esc(s.nome || s.email)}</b><span>${U.esc(PAPEIS[s.papel] || s.papel)}</span></div>
                <button class="lat-sair" id="btSair" title="Sair" aria-label="Sair"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3M10 17l5-5-5-5M15 12H4"/></svg></button></div>
            </div>
          </aside>
          <div class="sombra-lat" id="sombraLat"></div>
          <div class="principal">
            ${DB.modo === 'demo' ? '<div class="faixa-demo">Modo demonstração: os dados ficam só neste navegador.</div>' : ''}
            <header class="barra" id="topo">
              <button class="btn-icone menu-btn" id="btMenu" aria-label="Abrir menu"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
              <div class="trilha" id="trilha"></div>
              ${nomeEmp ? `<span class="chip-emp">${U.esc(nomeEmp)}</span>` : ''}
            </header>
            <main class="conteudo" id="conteudo"></main>
          </div>
        </div>`;
      document.getElementById('btTema').onclick = App.trocarTema;
      document.getElementById('btSair').onclick = async () => { await DB.sair(); Dados.invalidar(); location.hash = ''; App.iniciar(); };
      const lat = document.getElementById('lateral'), sombra = document.getElementById('sombraLat');
      const fechar = () => { lat.classList.remove('aberta'); sombra.classList.remove('aberta'); };
      document.getElementById('btMenu').onclick = () => { lat.classList.add('aberta'); sombra.classList.add('aberta'); };
      sombra.onclick = fechar; lat.addEventListener('click', e => { if (e.target.closest('a')) fechar(); });
      const ajustaTopo = () => { const t = document.getElementById('topo'); if (t) document.documentElement.style.setProperty('--topo-h', (t.getBoundingClientRect().bottom + 10) + 'px'); };
      ajustaTopo(); addEventListener('resize', ajustaTopo);
      App.render();
    },

    async render() {
      const nav = document.getElementById('nav'), el = document.getElementById('conteudo');
      if (!nav || !el) return;
      const { mod, sub, subs } = App.rota();
      const nm = m => typeof m.nome === 'function' ? m.nome() : m.nome;
      nav.innerHTML = App.modulos().map(m => `<a href="#${m.id}" class="lat-item ${m === mod ? 'ativo' : ''}" title="${U.esc(nm(m))}">${ico(m.icone || m.id)}<span>${U.esc(nm(m))}</span></a>`).join('');
      if (!mod) { el.innerHTML = '<div class="vazio"><h2>Sem módulos liberados</h2><p>Seu perfil ainda não tem acesso a nenhuma tela.</p></div>'; return; }
      document.title = nm(mod) + ' · ' + (CFG.nome || 'Painel');
      document.getElementById('trilha').innerHTML = `<b>${U.esc(nm(mod))}</b>${sub && subs.length > 1 ? `<span class="tr-sub">›</span><span class="tr-sub">${U.esc(nm(sub))}</span>` : ''}`;
      const alvo = sub || mod;
      let html = '';
      if (subs.length > 1) html += `<div class="subabas" role="tablist">${subs.map(x => `<button role="tab" data-s="${x.id}" class="${x === sub ? 'ativo' : ''}">${U.esc(nm(x))}</button>`).join('')}</div>`;
      el.innerHTML = html + '<div id="tela"></div>';
      el.querySelectorAll('.subabas button').forEach(b => b.onclick = () => { location.hash = mod.id + '/' + b.dataset.s; });
      const tela = document.getElementById('tela');
      try { await alvo.render(tela, { App, mod, sub }); }
      catch (e) { console.error(e); tela.innerHTML = `<div class="aviso ruim"><b>Não foi possível abrir esta tela.</b><br>${U.esc(e.message || e)}</div>`; }
    },

    telaLogin(erro) {
      const demo = DB.modo === 'demo';
      raiz.innerHTML = `
        <div class="login">
          <section class="login-marca">
            <div class="marca"><div class="lat-icone">${LOGO}</div><div class="marca-nome">${U.esc(CFG.nome || 'Painel')}</div></div>
            <div><h1>Vendas, caixa e comissão num lugar só.</h1>
              <p>Acompanhamento por indicador, financeiro com fluxo de caixa e DRE, e a comissão de cada vendedor com acesso restrito.</p>
              <ul><li>Extrato da operadora lido e explicado</li><li>Fluxo de caixa e DRE por loja</li><li>Cada perfil vê só o que precisa</li></ul></div>
            <p style="font-size:12px;opacity:.7">${U.esc(CFG.subtitulo || '')}</p>
          </section>
          <section class="login-form">
            <form id="fLogin" class="form" autocomplete="on">
              <div><h2>Entrar</h2><p style="color:var(--muted);margin:2px 0 6px">${demo ? 'Modo demonstração: use qualquer e-mail e escolha o perfil para ver o que cada um enxerga.' : 'Use o e-mail e a senha do seu convite.'}</p></div>
              <label>E-mail<input class="ent" type="email" name="email" required autocomplete="username" placeholder="nome@empresa.com.br"></label>
              ${demo ? `<label>Perfil<div class="papeis">${['admin', 'gerente', 'vendedor', 'dono'].map((p, i) => `<label><input type="radio" name="papel" value="${p}" ${i ? '' : 'checked'}>${PAPEIS[p]}</label>`).join('')}</div></label>`
          : '<label>Senha<input class="ent" type="password" name="senha" required autocomplete="current-password" minlength="8"></label>'}
              <div class="erro-msg">${U.esc(erro || '')}</div>
              <button class="btn pri" type="submit">Entrar</button>
            </form>
          </section>
        </div>`;
      document.getElementById('fLogin').onsubmit = async e => {
        e.preventDefault();
        const f = new FormData(e.target), bt = e.target.querySelector('button[type=submit]');
        bt.disabled = true; bt.textContent = 'Entrando…';
        try { await DB.entrar(String(f.get('email')).trim(), f.get('senha'), f.get('papel')); await App.montar(); }
        catch (err) { App.telaLogin(err.message || String(err)); }
      };
    },

    telaNovaSenha(token, tipo) {
      raiz.innerHTML = `<div class="login"><section class="login-marca"><div class="marca-nome">${U.esc(CFG.nome || 'Painel')}</div><div><h1>${tipo === 'invite' ? 'Bem-vindo!' : 'Nova senha'}</h1><p>Crie sua senha para acessar o painel.</p></div><span></span></section>
        <section class="login-form"><form id="fSenha" class="form"><h2>Criar senha</h2>
          <label>Nova senha (mínimo 8 caracteres)<input class="ent" type="password" name="s1" minlength="8" required autocomplete="new-password"></label>
          <label>Repita a senha<input class="ent" type="password" name="s2" minlength="8" required autocomplete="new-password"></label>
          <div class="erro-msg" id="erroSenha"></div><button class="btn pri" type="submit">Salvar e entrar</button></form></section></div>`;
      document.getElementById('fSenha').onsubmit = async e => {
        e.preventDefault(); const f = new FormData(e.target);
        if (f.get('s1') !== f.get('s2')) { document.getElementById('erroSenha').textContent = 'As senhas não são iguais.'; return; }
        try { await DB.definirSenha(token, tipo, f.get('s1')); history.replaceState(null, '', location.pathname); await App.montar(); }
        catch (err) { document.getElementById('erroSenha').textContent = err.message || String(err); }
      };
    },

    async iniciar() {
      try {
        const q = new URLSearchParams(location.search);
        await DB.iniciar();
        if (q.get('token') && DB.modo !== 'demo') return App.telaNovaSenha(q.get('token'), q.get('tipo') || 'invite');
        if (DB.sessao) await App.montar(); else App.telaLogin();
      } catch (e) { raiz.innerHTML = `<div class="conteudo"><div class="aviso ruim"><b>Erro ao iniciar.</b><br>${U.esc(e.message || e)}</div></div>`; }
    }
  };

  addEventListener('hashchange', () => App.render());
  let larg = innerWidth, t;
  addEventListener('resize', () => { if (Math.abs(innerWidth - larg) < 40) return; larg = innerWidth; clearTimeout(t); t = setTimeout(() => App.render(), 250); });

  window.App = App;
  App.iniciar();
})();
