/* Visão financeira: uma tela só, para o empresário ver quanto está faturando, em qual loja e de onde vem a receita.
   Fonte hoje: extratos da operadora (receita de comissão). Vendas de loja e despesas entram aqui quando houver base.
   Regra do painel: toda variação mostra mês contra mês, ano contra ano e acumulado do ano. */
(function () {
  const COR_LOJA = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)'];
  const desloca = (c, m) => { const [a, mm] = c.split('-').map(Number); const d = new Date(a, mm - 1 + m, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const varia = (a, b) => (a == null || b == null || !b) ? null : a / b - 1;
  const seta = v => v == null ? '<span class="vf-var neutro">sem histórico</span>' : `<span class="vf-var ${v >= 0 ? 'sobe' : 'desce'}">${v >= 0 ? '▲' : '▼'} ${U.pct(Math.abs(v))}</span>`;

  function css() {
    if (document.getElementById('css-vf')) return;
    const s = document.createElement('style'); s.id = 'css-vf';
    s.textContent = `
    .vf { display: grid; gap: 12px; }
    .vf-topo { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; }
    .vf-topo h1 { font-size: 21px; font-weight: 600; }
    .vf-topo .vf-meses { flex: 1 1 460px; }
    .vf-seg { display: inline-flex; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 3px; gap: 2px; flex-wrap: wrap; }
    .vf-seg button { border: 0; background: none; padding: 6px 12px; border-radius: 9px; font-weight: 650; color: var(--muted); cursor: pointer; font-size: 13px; }
    .vf-seg button.ativo { background: var(--accent); color: var(--accent-ink); }
    .vf-meses { display: grid; grid-template-columns: auto repeat(12, minmax(0, 1fr)); align-items: end; gap: 3px; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 6px 8px 4px; box-shadow: var(--sombra); }
    .vf-ano { font: 700 13px var(--f-titulo); color: var(--muted); padding: 0 8px 4px 2px; align-self: center; }
    .vf-mes { border: 0; background: none; cursor: pointer; display: grid; gap: 4px; justify-items: center; padding: 2px 0; border-radius: 8px; color: var(--muted); font: 700 11px var(--f-corpo); text-transform: uppercase; }
    .vf-mes i { display: block; width: 70%; max-width: 34px; border-radius: 4px 4px 0 0; background: var(--pos-suave); min-height: 3px; }
    .vf-mes[disabled] { cursor: default; opacity: .4; }
    .vf-mes[disabled] i { background: var(--surface-3); }
    .vf-mes.ativo { color: var(--accent); }
    .vf-mes.ativo i { background: var(--accent); }
    .vf-mes:not([disabled]):hover { background: var(--surface-2); }
    .vf-grade { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr) minmax(0, 1.1fr); gap: 12px; align-items: start; }
    .vf-col { display: grid; gap: 12px; align-content: start; min-width: 0; }
    .vf-card { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 12px 14px; box-shadow: var(--sombra); min-width: 0; }
    .vf-card h2 { font-size: 14px; font-weight: 600; margin-bottom: 8px; display: flex; align-items: center; gap: 8px; }
    .vf-card h2 small { margin-left: auto; font: 600 11.5px var(--f-corpo); color: var(--muted); }
    .vf-hero { background: linear-gradient(140deg, var(--lat-1) 0%, var(--lat-2) 70%, var(--lat-3) 100%); color: #fff; border: 0; }
    .vf-hero .rot { font-size: 12px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; opacity: .8; }
    .vf-hero .val { font: 600 clamp(24px, 2.4vw, 34px)/1.1 var(--f-titulo); margin: 4px 0 8px; font-variant-numeric: tabular-nums; }
    .vf-comp { display: grid; gap: 4px; }
    .vf-comp div { display: flex; justify-content: space-between; gap: 8px; background: rgba(255,255,255,.12); border-radius: 9px; padding: 5px 9px; font-size: 12px; }
    .vf-comp b { font-size: 12.5px; text-align: right; }
    .vf-var { font-weight: 800; white-space: nowrap; }
    .vf-card.vf-hero .vf-var.sobe { color: #9ff0c2; } .vf-card.vf-hero .vf-var.desce { color: #ffc2c2; } .vf-card.vf-hero .vf-var.neutro { color: rgba(255,255,255,.7); font-weight: 600; }
    .vf-card:not(.vf-hero) .vf-var.sobe { color: var(--ok); } .vf-card:not(.vf-hero) .vf-var.desce { color: var(--ruim); } .vf-card:not(.vf-hero) .vf-var.neutro { color: var(--faint); font-weight: 600; }
    .vf-mini { display: grid; grid-template-columns: 1.25fr 1.25fr .8fr; gap: 8px; }
    .vf-mini div { min-width: 0; }
    .vf-mini span { display: block; font-size: 11px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .03em; }
    .vf-mini b { display: block; font: 600 14.5px/1.25 var(--f-titulo); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .vf-lojas { display: grid; gap: 9px; }
    .vf-loja { display: grid; grid-template-columns: 12px minmax(0, 1fr) auto; gap: 4px 10px; align-items: center; font-size: 13px; }
    .vf-loja .cor { width: 12px; height: 12px; border-radius: 4px; }
    .vf-loja .nome { font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .vf-loja .vl { font-weight: 800; font-variant-numeric: tabular-nums; text-align: right; }
    .vf-loja .vf-bar { grid-column: 2 / -1; height: 7px; background: var(--surface-3); border-radius: 4px; overflow: hidden; }
    .vf-loja .vf-bar i { display: block; height: 100%; border-radius: 0 4px 4px 0; }
    .vf-loja .det { grid-column: 2 / -1; font-size: 11.5px; color: var(--muted); margin-top: -2px; }
    .vf-donut { display: grid; grid-template-columns: 104px minmax(0, 1fr); gap: 12px; align-items: center; }
    .vf-leg { display: grid; gap: 6px; font-size: 12.5px; }
    .vf-leg div { display: grid; grid-template-columns: 10px minmax(0, 1fr) auto; gap: 2px 8px; align-items: center; }
    .vf-leg span { min-width: 0; line-height: 1.2; }
    .vf-leg i { width: 10px; height: 10px; border-radius: 3px; }
    .vf-leg b { font-variant-numeric: tabular-nums; }
    .vf-leg small { color: var(--muted); grid-column: 2 / -1; margin-top: -4px; }
    .vf-saude { display: grid; grid-template-columns: 132px minmax(0, 1fr); gap: 10px; align-items: center; }
    .vf-saude .nota { font: 700 24px/1 var(--f-titulo); text-align: center; margin-top: 4px; }
    .vf-saude .st { text-align: center; font-weight: 800; font-size: 13px; margin-top: 2px; }
    .vf-avisos { display: grid; gap: 6px; font-size: 12px; line-height: 1.3; }
    .vf-avisos div { padding: 6px 8px; border-radius: 9px; background: var(--surface-2); border-left: 3px solid var(--accent); }
    .vf-avisos div.alerta { border-left-color: var(--alerta); } .vf-avisos div.ruim { border-left-color: var(--ruim); } .vf-avisos div.ok { border-left-color: var(--ok); }
    .vf-nota { font-size: 11.5px; color: var(--muted); }
    @media (max-width: 1180px) { .vf-grade { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } .vf-col.c2 { grid-column: 1 / -1; order: 3; } }
    @media (max-width: 760px) {
      .vf-grade { grid-template-columns: minmax(0, 1fr); } .vf-col.c2 { order: 0; }
      .vf-meses { grid-template-columns: repeat(6, minmax(0, 1fr)); } .vf-ano { grid-column: 1 / -1; padding-bottom: 0; }
      .vf-donut, .vf-saude { grid-template-columns: 1fr; justify-items: center; } .vf-leg, .vf-avisos { width: 100%; }
    }`;
    document.head.appendChild(s);
  }

  /* barras empilhadas por loja, mês a mês */
  function empilhado(el, meses, series, ativo, op) {
    op = op || {};
    const W = Math.max(280, el.clientWidth || 600), H = op.altura || 196, m = { t: 12, r: 6, b: 24, l: op.fmtEixo ? 34 : 54 };
    const tot = meses.map(c => U.soma(series, s => Math.max(0, s.v[c] || 0)));
    const max = Math.max(1, ...tot), mag = Math.pow(10, Math.floor(Math.log10(max / 4)));
    const n = max / 4 / mag, st = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag, topo = Math.ceil(max / st) * st;
    const iw = W - m.l - m.r, ih = H - m.t - m.b, g = iw / meses.length, bw = Math.min(40, g * 0.62);
    const y = v => m.t + ih - v / topo * ih;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="receita mês a mês por loja">`;
    for (let v = 0; v <= topo + 1e-9; v += st) s += `<line class="grade" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="eixo" x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${U.esc((op.fmtEixo || U.reaisCurto)(v))}</text>`;
    const cada = Math.ceil(meses.length / Math.max(1, Math.floor(iw / 26)));
    meses.forEach((c, i) => {
      const x = m.l + g * i + (g - bw) / 2; let base = 0;
      const vis = series.filter(se => (se.v[c] || 0) > 0);
      vis.forEach((se, j) => {
        const v = se.v[c], y0 = y(base), y1 = y(base + v), topoSeg = j === vis.length - 1;
        const h = Math.max(0, y0 - y1 - (j ? 2 : 0)), r = topoSeg ? Math.min(4, h, bw / 2) : 0, yy = y1;
        s += `<path d="M${x},${yy + h}V${yy + r}${r ? `Q${x},${yy} ${x + r},${yy}H${x + bw - r}Q${x + bw},${yy} ${x + bw},${yy + r}` : `H${x + bw}`}V${yy + h}Z" fill="${se.cor}" opacity="${!ativo || c === ativo ? 1 : 0.55}"/>`;
        base += v;
      });
      const fv = op.fmt || U.reais, dica = `<b>${U.esc(op.titulo ? op.titulo(c) : U.compLonga(c))}</b><br>Total ${fv(tot[i])}${vis.map(se => `<br>${U.esc(se.nome)}: ${fv(se.v[c])}`).join('')}`;
      s += `<rect class="alvo" data-c="${c}" x="${m.l + g * i}" y="${m.t}" width="${g}" height="${ih}" data-dica="${U.esc(dica)}" style="cursor:pointer"/>`;
      if (i % cada === 0 || c === ativo) s += `<text class="eixo" x="${x + bw / 2}" y="${H - 7}" text-anchor="middle" ${c === ativo ? 'style="fill:var(--accent);font-weight:800"' : ''}>${U.esc(op.rotulo ? op.rotulo(c) : U.MES_CURTO[+c.slice(5) - 1])}</text>`;
    });
    s += `<line class="base" x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}"/></svg>`;
    el.innerHTML = s; G.ligarDicas(el);
  }

  function donut(itens) {
    const tot = U.soma(itens, i => Math.max(0, i.v)) || 1, R = 58, r = 38, cx = 66, cy = 66;
    let a0 = -Math.PI / 2, s = `<svg viewBox="0 0 132 132" width="104" height="104" role="img" aria-label="composição da receita">`;
    for (const it of itens) {
      if (it.v <= 0) continue;
      const fr = it.v / tot, a1 = a0 + fr * Math.PI * 2 - (fr < 1 ? 0.03 : 0), big = a1 - a0 > Math.PI ? 1 : 0;
      const p = (rad, ang) => `${cx + rad * Math.cos(ang)},${cy + rad * Math.sin(ang)}`;
      s += fr >= 0.999 ? `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="${it.cor}" stroke-width="${R - r}"/>`
        : `<path d="M${p(R, a0)}A${R},${R} 0 ${big} 1 ${p(R, a1)}L${p(r, a1)}A${r},${r} 0 ${big} 0 ${p(r, a0)}Z" fill="${it.cor}" data-dica="${U.esc(`<b>${U.esc(it.nome)}</b><br>${U.reais(it.v)} · ${U.pct(fr)}`)}"/>`;
      a0 += fr * Math.PI * 2;
    }
    return s + `<text x="66" y="62" text-anchor="middle" style="font:700 11px var(--f-corpo);fill:var(--muted)">TOTAL</text><text x="66" y="80" text-anchor="middle" style="font:700 14px var(--f-titulo);fill:var(--ink)">${U.esc(U.reaisCurto(tot))}</text></svg>`;
  }

  function gauge(v) {
    const cx = 75, cy = 72, R = 62, w = 14, arc = (f0, f1, cor) => {
      const a0 = Math.PI * (1 + f0), a1 = Math.PI * (1 + f1), p = (rr, a) => `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
      return `<path d="M${p(R, a0)}A${R},${R} 0 0 1 ${p(R, a1)}L${p(R - w, a1)}A${R - w},${R - w} 0 0 0 ${p(R - w, a0)}Z" fill="${cor}"/>`;
    };
    // escala 50% a 100% de aproveitamento
    const f = Math.max(0, Math.min(1, (v - 0.5) / 0.5)), a = Math.PI * (1 + f);
    return `<svg viewBox="0 0 150 82" width="132" height="72" role="img" aria-label="aproveitamento da comissão">
      ${arc(0, 0.4 - 0.01, 'var(--ruim)')}${arc(0.4, 0.6 - 0.01, 'var(--alerta)')}${arc(0.6, 1, 'var(--ok)')}
      <line x1="${cx}" y1="${cy}" x2="${cx + (R - 6) * Math.cos(a)}" y2="${cy + (R - 6) * Math.sin(a)}" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>
      <circle cx="${cx}" cy="${cy}" r="5" fill="var(--ink)"/></svg>`;
  }

  async function render(el, { App }) {
    css();
    const [ext, lojasTodas, vds] = await Promise.all([Dados.extrato(), Dados.lojas(), Dados.vendas()]);
    if (!ext.imps.length) {
      el.innerHTML = `<div class="cartao vazio"><h2>Sem dados financeiros ainda</h2><p>Importe os extratos de comissão da operadora (pode ser o ano inteiro de uma vez).</p><a class="btn pri" href="#importar">Importar dados</a></div>`;
      return;
    }
    const F = App.filtros;
    const comps = [...new Set(ext.imps.map(i => i.competencia))].sort();
    if (!comps.includes(F.compVF)) F.compVF = comps[comps.length - 1];
    const ano = F.compVF.slice(0, 4), anos = [...new Set(comps.map(c => c.slice(0, 4)))];
    const lojas = lojasTodas.filter(l => ext.imps.some(i => i.loja_id === l.id));
    if (F.lojaVF && !lojas.some(l => l.id === F.lojaVF)) F.lojaVF = '';
    const naLoja = r => !F.lojaVF || r.loja_id === F.lojaVF;
    const RES = window.ExtratoResumo;
    // índice (comp|loja) -> resumo
    const porCL = new Map();
    for (const [k, rs] of U.agrupar(ext.rubricas, r => r.competencia + '|' + r.loja_id)) porCL.set(k, RES(rs));
    const liq = (c, lojaId) => {
      const ids = lojaId ? [lojaId] : lojas.filter(l => !F.lojaVF || l.id === F.lojaVF).map(l => l.id);
      let t = 0, tem = false; for (const id of ids) { const r = porCL.get(c + '|' + id); if (r) { t += r.liquido; tem = true; } }
      return tem ? t : null;
    };
    const acum = (a, ate) => { let t = 0, ok = false; for (let m = 1; m <= +ate.slice(5); m++) { const v = liq(`${a}-${String(m).padStart(2, '0')}`); if (v != null) { t += v; ok = true; } } return ok ? t : null; };
    const rubs = ext.rubricas.filter(r => r.competencia === F.compVF && naLoja(r));
    const S = RES(rubs);
    const vMom = varia(S.liquido, liq(desloca(F.compVF, -1))), vYoy = varia(S.liquido, liq(desloca(F.compVF, -12)));
    const ac = acum(ano, F.compVF), vYtd = varia(ac, acum(String(+ano - 1), F.compVF));
    const acs = ext.acessos.filter(a => a.competencia === F.compVF && naLoja(a) && a.movimento !== 'Só incentivo');
    const nAc = U.soma(acs, a => a.acessos);
    const mesesAno = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`);
    const maxMes = Math.max(1, ...mesesAno.map(c => liq(c) || 0));

    // composição
    const pdv = U.soma(rubs.filter(r => r.grupo === 'canvass' && /canvass pdv/i.test(r.rubrica)), r => r.valor);
    const comp = [
      { nome: 'Comissão básica', v: S.basica, cor: 'var(--s1)', d: 'por plano ativado ou migrado' },
      { nome: 'Aceleradores', v: S.acelerador, cor: 'var(--s2)', d: 'meta de faturamento batida' },
      { nome: 'Canvass PDV', v: pdv, cor: 'var(--s3)', d: 'classificação da loja' },
      { nome: 'Outros incentivos', v: S.canvass - pdv, cor: 'var(--s4)', d: 'portabilidade, campanhas, apps' }
    ];
    // aproveitamento
    const aprov = S.bruto ? S.liquido / S.bruto : 0;
    const st = aprov >= 0.8 ? ['ok', 'Saudável'] : aprov >= 0.7 ? ['alerta', 'Atenção'] : ['ruim', 'Alerta'];
    // avisos
    const av = [];
    if (S.bruto && S.qualidade) av.push(['alerta', `Qualidade levou <b>${U.reais(-S.qualidade, 0)}</b> (${U.pct(-S.qualidade / S.bruto, 0)} do bruto).`]);
    if (S.recuperavel < 0) av.push(['ruim', `<b>${U.reais(-S.recuperavel, 0)}</b> em estornos de documentação (evitável).`]);
    const porLoja = lojas.map((l, i) => ({ l, cor: COR_LOJA[lojasTodas.indexOf(l) % COR_LOJA.length], v: liq(F.compVF, l.id), ant: liq(desloca(F.compVF, -1), l.id), yoy: liq(desloca(F.compVF, -12), l.id), ac: (() => { let t = 0, ok = false; for (let m = 1; m <= +F.compVF.slice(5); m++) { const x = liq(`${ano}-${String(m).padStart(2, '0')}`, l.id); if (x != null) { t += x; ok = true; } } return ok ? t : null; })() }));
    const caiu = porLoja.filter(x => x.v != null && x.ant).map(x => ({ ...x, d: x.v / x.ant - 1 })).sort((a, b) => a.d - b.d)[0];
    if (caiu && caiu.d < -0.1) av.push(['ruim', `<b>${U.esc(caiu.l.nome)}</b> caiu ${U.pct(-caiu.d, 0)} no mês.`]);
    const falta = porLoja.filter(x => x.v == null && comps.some(c => c < F.compVF && liq(c, x.l.id) != null));
    if (falta.length) av.unshift(['alerta', `Falta o extrato de ${U.compCurta(F.compVF)} de <b>${falta.map(x => U.esc(x.l.nome)).join(', ')}</b>: a comparação fica distorcida.`]);
    if (!av.length) av.push(['ok', 'Nenhum ponto de atenção neste mês.']);
    const totLojas = U.soma(porLoja, x => Math.max(0, x.v || 0)) || 1;

    el.innerHTML = `<div class="vf">
      <div class="vf-topo"><h1>Visão financeira</h1>
        <div class="vf-meses" id="meses"><span class="vf-ano">${ano}</span>${mesesAno.map((c, i) => { const v = liq(c); return `<button class="vf-mes ${c === F.compVF ? 'ativo' : ''}" data-c="${c}" ${v == null ? 'disabled' : ''} title="${v == null ? 'sem extrato' : U.reais(v)}"><i style="height:${v == null ? 3 : Math.max(4, v / maxMes * 22)}px"></i>${U.MES_CURTO[i]}</button>`; }).join('')}</div>
        ${lojas.length > 1 ? `<div class="vf-seg" id="segLoja"><button data-l="" class="${!F.lojaVF ? 'ativo' : ''}">Todas</button>${lojas.map(l => `<button data-l="${l.id}" class="${F.lojaVF === l.id ? 'ativo' : ''}">${U.esc(l.nome)}</button>`).join('')}</div>` : ''}
        ${anos.length > 1 ? `<div class="vf-seg" id="segAno">${anos.map(a => `<button data-a="${a}" class="${a === ano ? 'ativo' : ''}">${a}</button>`).join('')}</div>` : ''}
      </div>
      <div class="vf-grade">
        <div class="vf-col c1">
          <div class="vf-card vf-hero"><div class="rot">Receita líquida da operadora · ${U.compLonga(F.compVF)}</div><div class="val">${U.reais(S.liquido)}</div>
            <div class="vf-comp"><div>vs mês anterior<b>${seta(vMom)}</b></div><div>vs ano anterior<b>${seta(vYoy)}</b></div><div>acum. ${ano} · ${U.reaisCurto(ac || 0)}<b>${seta(vYtd)}</b></div></div></div>
          <div class="vf-card"><div class="vf-mini">
            <div><span>Bruto</span><b>${U.reaisCurto(S.bruto)}</b></div>
            <div><span>Descontos</span><b class="neg">${U.reaisCurto(S.qualidade + S.estorno + S.saldo)}</b></div>
            <div><span>Acessos</span><b>${U.int(nAc)}</b></div></div>
            ${(() => { const vm = vds.filter(v => v.dia.startsWith(F.compVF) && naLoja(v) && ['APARELHO', 'ACESSORIO', 'CHIP'].includes(v.indicador)); if (!vm.length) return ''; const r = U.soma(vm, v => v.receita), c = U.soma(vm, v => v.custo), ap = vm.filter(v => v.indicador === 'APARELHO');
              return `<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--line-2);font-size:12.5px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span style="color:var(--muted);font-weight:650">Vendas na loja</span><span><b>${U.reais(r, 0)}</b> · margem <b>${r ? U.pct((r - c) / r, 0) : '—'}</b>${ap.length ? ` · ${U.int(U.soma(ap, v => v.qtd))} aparelho(s)` : ''}</span></div>`; })()}</div>
          <div class="vf-card"><h2>Para onde foi o desconto</h2>
            <div class="vf-lojas">${[['Qualidade', S.qualidade, 'var(--neg)'], ['Estornos de documentação', S.recuperavel, 'var(--neg)'], ['Outros estornos', S.estorno - S.recuperavel, 'var(--neg)']].map(([n, v, c]) => `<div class="vf-loja"><span class="cor" style="background:${c}"></span><span class="nome">${n}</span><span class="vl neg">${U.reais(v, 0)}</span><span class="vf-bar"><i style="width:${S.bruto ? Math.min(100, -v / S.bruto * 100 * 4) : 0}%;background:${c}"></i></span></div>`).join('')}</div>
            <p class="vf-nota" style="margin:6px 0 0">Detalhe por rubrica em <a href="#financeiro/extrato">Financeiro › Comissão da operadora</a>.</p></div>
        </div>
        <div class="vf-col c2">
          <div class="vf-card"><h2>Receita mês a mês${lojas.length > 1 && !F.lojaVF ? ' por loja' : ''}<small>clique numa barra para ver o mês</small></h2>
            ${lojas.length > 1 && !F.lojaVF ? `<div class="legenda" style="margin:0 0 4px">${porLoja.map(x => `<span><i style="background:${x.cor}"></i>${U.esc(x.l.nome)}</span>`).join('')}</div>` : ''}
            <div class="grafico" id="gMes"></div></div>
          <div class="vf-card"><h2>Faturamento por loja<small>${U.compLonga(F.compVF)}</small></h2>
            <div class="vf-lojas">${porLoja.sort((a, b) => (b.v || 0) - (a.v || 0)).map(x => `<div class="vf-loja"><span class="cor" style="background:${x.cor}"></span><span class="nome">${U.esc(x.l.nome)}</span><span class="vl">${x.v == null ? '<span class="vf-var neutro">sem extrato</span>' : U.reais(x.v, 0)}</span>
              <span class="vf-bar"><i style="width:${Math.max(0, (x.v || 0) / totLojas * 100)}%;background:${x.cor}"></i></span>
              <span class="det">${x.v == null ? '' : `${U.pct((x.v || 0) / totLojas, 0)} do total · mês ${seta(varia(x.v, x.ant))} · ano ${seta(varia(x.v, x.yoy))} · acum. ${U.reaisCurto(x.ac || 0)}`}</span></div>`).join('')}</div></div>
        </div>
        <div class="vf-col c3">
          <div class="vf-card"><h2>De onde vem a receita<small>bruto do mês</small></h2>
            <div class="vf-donut"><div id="dnt">${donut(comp)}</div><div class="vf-leg">${comp.map(c => `<div><i style="background:${c.cor}"></i><span>${c.nome}</span><b>${U.reaisCurto(c.v)}</b><small>${S.bruto ? U.pct(c.v / S.bruto, 0) : '—'} · ${c.d}</small></div>`).join('')}</div></div></div>
          <div class="vf-card"><h2>Aproveitamento da comissão<small>líquido ÷ bruto</small></h2>
            <div class="vf-saude"><div>${gauge(aprov)}<div class="nota">${U.pct(aprov, 0)}</div><div class="st" style="color:var(--${st[0]})">${st[1]}</div></div>
            <div class="vf-avisos">${av.slice(0, 3).map(([t, x]) => `<div class="${t}">${x}</div>`).join('')}</div></div></div>
        </div>
      </div>
      <p class="vf-nota">Receita = comissão paga pela operadora no extrato do mês da venda. Vendas de aparelho/chip e despesas entram aqui quando as bases forem importadas.</p>
    </div>`;

    G.ligarDicas(el.querySelector('#dnt'));
    const series = (lojas.length > 1 && !F.lojaVF ? porLoja.map(x => x) : [{ l: { nome: F.lojaVF ? (lojas.find(l => l.id === F.lojaVF) || {}).nome : 'Total' }, cor: 'var(--s1)' }])
      .map(x => ({ nome: x.l.nome, cor: x.cor, v: Object.fromEntries(mesesAno.map(c => [c, lojas.length > 1 && !F.lojaVF ? liq(c, x.l.id) || 0 : liq(c) || 0])) }));
    empilhado(el.querySelector('#gMes'), mesesAno, series, F.compVF);
    const ir = c => { if (comps.includes(c)) { F.compVF = c; render(el, { App }); } };
    el.querySelectorAll('#gMes .alvo').forEach(r => r.addEventListener('click', () => ir(r.dataset.c)));
    el.querySelectorAll('#meses .vf-mes').forEach(b => b.onclick = () => ir(b.dataset.c));
    el.querySelectorAll('#segLoja button').forEach(b => b.onclick = () => { F.lojaVF = b.dataset.l; render(el, { App }); });
    el.querySelectorAll('#segAno button').forEach(b => b.onclick = () => { const cs = comps.filter(c => c.startsWith(b.dataset.a)); if (cs.length) ir(cs[cs.length - 1]); });
  }

  window.VF = { css, empilhado, donut, gauge, seta, varia, desloca, COR_LOJA };
  MODULOS.push({ id: 'visao', nome: 'Visão financeira', icone: 'visao', ordem: 0.5, papeis: ['admin'], render });
})();
