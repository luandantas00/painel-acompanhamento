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
    details.vf-ab > summary { list-style: none; cursor: pointer; }
    details.vf-ab > summary::-webkit-details-marker { display: none; }
    .vf-ab .car { font-style: normal; font-size: 11px; font-weight: 700; color: var(--accent); margin-left: 8px; white-space: nowrap; }
    details.vf-ab[open] .car { opacity: .6; }
    .vf-vds { margin: 8px 0 6px 22px; padding: 8px 10px; border-left: 2px solid var(--line); background: var(--surface-2); border-radius: 0 10px 10px 0; display: grid; gap: 7px; }
    .vf-vd { display: grid; grid-template-columns: minmax(0, 1fr) auto 36px; gap: 2px 10px; align-items: center; font-size: 12.5px; }
    .vf-vd.cab { font-size: 10.5px; font-weight: 800; letter-spacing: .05em; text-transform: uppercase; color: var(--muted); }
    .vf-vd.cab span:not(:first-child) { text-align: right; }
    .vf-vd .nome { font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .vf-vd .nome small { font-weight: 500; color: var(--muted); margin-left: 6px; }
    .vf-vd .vl { font-weight: 800; text-align: right; font-variant-numeric: tabular-nums; }
    .vf-vd .pc { text-align: right; color: var(--muted); font-weight: 700; font-variant-numeric: tabular-nums; }
    .vf-vd .vf-bar { grid-column: 1 / -1; height: 5px; background: var(--surface-3); border-radius: 3px; overflow: hidden; }
    .vf-vd .vf-bar i { display: block; height: 100%; border-radius: 3px; }
    .vf-vd .det { grid-column: 1 / -1; font-size: 11px; color: var(--muted); margin-top: -2px; }
    .vf-vd.nao .nome { color: var(--muted); font-style: italic; }
    .vf-mbar { display: inline-block; width: 46px; height: 5px; border-radius: 3px; background: var(--surface-3); margin-left: 6px; vertical-align: middle; overflow: hidden; }
    .vf-mbar i { display: block; height: 100%; background: var(--s1); }
    .vf-hist { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 12px; }
    .vf-hist .vf-card h2 { gap: 8px; }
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
    const W = Math.max(280, el.clientWidth || 600), H = op.altura || 196, m = { t: op.totais ? 20 : 12, r: 6, b: 24, l: op.fmtEixo ? 34 : 54 };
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
      if (op.totais && tot[i] > 0) s += `<text class="valor" x="${x + bw / 2}" y="${y(tot[i]) - 5}" text-anchor="middle" style="font-size:${bw < 14 ? 9 : 10.5}px">${U.esc((op.fmtTotal || op.fmt || U.reaisCurto)(tot[i]))}</text>`;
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
    // ---- atribuição ao vendedor (extrato × relatório de vendas, por dia de ativação e plano)
    const safra = ext.safra || [];
    const atrCache = new Map();
    const atr = (c, lojaId) => { const k = c + '|' + lojaId; if (!atrCache.has(k)) { const sf = safra.filter(r => r.competencia === c && r.loja_id === lojaId); atrCache.set(k, sf.length ? Rateio.atribuir(sf, vds.filter(v => v.loja_id === lojaId)) : null); } return atrCache.get(k); };
    const lojasSel = lojas.filter(l => !F.lojaVF || l.id === F.lojaVF);
    const temSafra = lojasSel.some(l => atr(F.compVF, l.id));
    const curto = n => n === Rateio.NAO ? n : (w => w.length > 1 ? w[0] + ' ' + w[w.length - 1] : w[0])(String(n).split(' '));
    const linhasV = []; // { loja, n, o }
    for (const l of lojasSel) { const a = atr(F.compVF, l.id); if (a) for (const [n, o] of Object.entries(a.porVendedor)) linhasV.push({ l, n, o }); }
    const precisao = (() => { let e = 0, r = 0, n = 0; for (const l of lojasSel) { const a = atr(F.compVF, l.id); if (!a) continue; const pv = U.soma(Object.values(a.porVendedor), o => Math.abs(o.bruto) + Math.abs(o.qualidade) + Math.abs(o.estorno) + Math.abs(o.outros)); e += a.qualidade.exato * pv; r += a.qualidade.rateio * pv; n += a.qualidade.nao * pv; } const t = e + r + n || 1; return { e: e / t, r: r / t, n: n / t }; })();
    const notaPrec = temSafra ? `Atribuição pelo dia de ativação e plano do extrato cruzados com o relatório de vendas: ${U.pct(precisao.e, 0)} com vendedor único, ${U.pct(precisao.r, 0)} dividido entre quem vendeu o mesmo plano no dia, ${U.pct(precisao.n, 0)} sem venda correspondente. Estorno vai para quem fez a venda original (safra).` : '';
    const semSafra = '<p class="vf-nota" style="margin:6px 0 0">Para abrir por vendedor, importe de novo os extratos deste mês (a abertura por vendedor usa uma informação nova da importação) e o relatório de vendas do período.</p>';
    const listaVend = (rows, campo, base) => {
      rows = rows.filter(x => Math.abs(x.v) >= 0.5).sort((a, b) => campo === 'liquido' ? b.v - a.v : a.v - b.v);
      if (!rows.length) return '<p class="vf-nota" style="margin:6px 0">Nada atribuído neste recorte.</p>';
      const mx = Math.max(...rows.map(x => Math.abs(x.v)));
      return rows.map(x => `<div class="vf-vd ${x.n === Rateio.NAO ? 'nao' : ''}"><span class="nome" title="${U.esc(x.n)}">${U.esc(curto(x.n))}${x.loja ? `<small>${U.esc(x.loja)}</small>` : ''}</span><span class="vl ${x.v < 0 ? 'neg' : ''}">${U.reais(x.v, 0)}</span><span class="pc">${base ? U.pct(Math.abs(x.v) / Math.abs(base), 0) : '—'}</span>
        <span class="vf-bar"><i style="width:${Math.abs(x.v) / mx * 100}%;background:${x.v < 0 ? 'var(--neg)' : 'var(--s1)'}"></i></span>${x.det ? `<span class="det">${x.det}</span>` : ''}</div>`).join('');
    };
    const vendLoja = l => { const a = atr(F.compVF, l.id); if (!a) return semSafra; if (!vds.some(v => v.loja_id === l.id && v.dia.slice(0, 7) <= F.compVF)) return '<p class="vf-nota" style="margin:6px 0 0 22px">Sem relatório de vendas desta loja: importe o Demonstrativo de Vendas para abrir por vendedor.</p>'; const tot = U.soma(Object.values(a.porVendedor), o => o.liquido);
      return `<div class="vf-vds"><div class="vf-vd cab"><span>Vendedor</span><span>Líquido</span><span>%</span></div>${listaVend(Object.entries(a.porVendedor).map(([n, o]) => ({ n, v: o.liquido, det: `bruto ${U.reaisCurto(o.bruto)} · estornos ${U.reaisCurto(o.estorno)} · qualidade ${U.reaisCurto(o.qualidade)}` })), 'liquido', tot)}</div>`; };
    const vendDesc = campo => { if (!temSafra) return semSafra; const m = new Map(); linhasV.forEach(({ l, n, o }) => { const v = campo === 'outrosEst' ? o.estorno - o.estornoDoc : o[campo]; const k = n; m.set(k, (m.get(k) || 0) + v); });
      const rows = [...m].map(([n, v]) => ({ n, v })), tot = U.soma(rows, x => x.v); return `<div class="vf-vds"><div class="vf-vd cab"><span>Vendedor da venda</span><span>Valor</span><span>%</span></div>${listaVend(rows, campo, tot)}</div>`; };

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
            <div class="vf-lojas">${[['Qualidade', S.qualidade, 'var(--neg)', 'qualidade'], ['Estornos de documentação', S.recuperavel, 'var(--neg)', 'estornoDoc'], ['Outros estornos', S.estorno - S.recuperavel, 'var(--neg)', 'outrosEst']].map(([n, v, c, k]) => `<details class="vf-ab"><summary><div class="vf-loja"><span class="cor" style="background:${c}"></span><span class="nome">${n}<em class="car">▸ por vendedor</em></span><span class="vl neg">${U.reais(v, 0)}</span><span class="vf-bar"><i style="width:${S.bruto ? Math.min(100, -v / S.bruto * 100 * 4) : 0}%;background:${c}"></i></span></div></summary>${vendDesc(k)}</details>`).join('')}</div>
            <p class="vf-nota" style="margin:6px 0 0">Detalhe por rubrica em <a href="#financeiro/extrato">Financeiro › Comissão da operadora</a>.</p></div>
        </div>
        <div class="vf-col c2">
          <div class="vf-card"><h2>Receita mês a mês${lojas.length > 1 && !F.lojaVF ? ' por loja' : ''}<small>clique numa barra para ver o mês</small></h2>
            ${lojas.length > 1 && !F.lojaVF ? `<div class="legenda" style="margin:0 0 4px">${porLoja.map(x => `<span><i style="background:${x.cor}"></i>${U.esc(x.l.nome)}</span>`).join('')}</div>` : ''}
            <div class="grafico" id="gMes"></div></div>
          <div class="vf-card"><h2>Faturamento por loja<small>${U.compLonga(F.compVF)}</small></h2>
            <div class="vf-lojas">${porLoja.sort((a, b) => (b.v || 0) - (a.v || 0)).map(x => `<details class="vf-ab" ${lojas.length === 1 || F.lojaVF === x.l.id ? 'open' : ''}><summary><div class="vf-loja"><span class="cor" style="background:${x.cor}"></span><span class="nome">${U.esc(x.l.nome)}${x.v == null ? '' : '<em class="car">▸ vendedores</em>'}</span><span class="vl">${x.v == null ? '<span class="vf-var neutro">sem extrato</span>' : U.reais(x.v, 0)}</span>
              <span class="vf-bar"><i style="width:${Math.max(0, (x.v || 0) / totLojas * 100)}%;background:${x.cor}"></i></span>
              <span class="det">${x.v == null ? '' : `${U.pct((x.v || 0) / totLojas, 0)} do total · mês ${seta(varia(x.v, x.ant))} · ano ${seta(varia(x.v, x.yoy))} · acum. ${U.reaisCurto(x.ac || 0)}`}</span></div></summary>${x.v == null ? '' : vendLoja(x.l)}</details>`).join('')}</div>
            ${temSafra ? `<p class="vf-nota" style="margin:8px 0 0">Toque na loja para ver quanto cada vendedor gerou de comissão. <a href="#vf-vend">Tabela completa abaixo</a>.</p>` : ''}</div>
        </div>
        <div class="vf-col c3">
          <div class="vf-card"><h2>De onde vem a receita<small>bruto do mês</small></h2>
            <div class="vf-donut"><div id="dnt">${donut(comp)}</div><div class="vf-leg">${comp.map(c => `<div><i style="background:${c.cor}"></i><span>${c.nome}</span><b>${U.reaisCurto(c.v)}</b><small>${S.bruto ? U.pct(c.v / S.bruto, 0) : '—'} · ${c.d}</small></div>`).join('')}</div></div></div>
          <div class="vf-card"><h2>Aproveitamento da comissão<small>líquido ÷ bruto</small></h2>
            <div class="vf-saude"><div>${gauge(aprov)}<div class="nota">${U.pct(aprov, 0)}</div><div class="st" style="color:var(--${st[0]})">${st[1]}</div></div>
            <div class="vf-avisos">${av.slice(0, 3).map(([t, x]) => `<div class="${t}">${x}</div>`).join('')}</div></div></div>
        </div>
      </div>
      <div class="vf-card" id="vf-vend"><h2>Receita por vendedor<small>${U.compLonga(F.compVF)} · ${F.lojaVF ? U.esc((lojas.find(l => l.id === F.lojaVF) || {}).nome || '') : 'todas as lojas'}</small></h2>
        ${temSafra ? `<div style="overflow-x:auto" id="tVend"></div><p class="vf-nota" style="margin:8px 0 0">${notaPrec}</p>` : semSafra}</div>
      <div class="vf-card"><h2>Evolução mensal ${ano}<small>valores em R$ mil</small></h2>
        <div class="legenda" style="margin:0 0 4px"><span><i style="background:var(--s2)"></i>Comissão bruta</span><span><i style="background:var(--s1)"></i>Comissão líquida</span>${vds.length ? '<span><i style="background:var(--s3)"></i>Vendas na loja</span>' : ''}</div>
        <div class="grafico" id="gEvo"></div></div>
      <h2 class="ad-sec" style="font:600 15px var(--f-titulo);margin:6px 0 -2px;color:var(--muted);text-transform:uppercase;letter-spacing:.05em">Remuneração em detalhe · ${ano}</h2>
      <div class="vf-card"><h2>Oportunidades<small>${U.compLonga(F.compVF)} · o que dá para recuperar ou proteger</small></h2><div class="vf-avisos" id="oport"></div></div>
      <div class="vf-card"><h2>Remuneração mês a mês<small>em R$ · competência da venda</small></h2><div style="overflow-x:auto" id="tRem"></div></div>
      <div class="vf-hist" id="hRem"></div>
      <p class="vf-nota">Receita = comissão paga pela operadora no extrato do mês da venda. Vendas de aparelho/chip e despesas entram aqui quando as bases forem importadas.</p>
    </div>`;

    G.ligarDicas(el.querySelector('#dnt'));
    const series = (lojas.length > 1 && !F.lojaVF ? porLoja.map(x => x) : [{ l: { nome: F.lojaVF ? (lojas.find(l => l.id === F.lojaVF) || {}).nome : 'Total' }, cor: 'var(--s1)' }])
      .map(x => ({ nome: x.l.nome, cor: x.cor, v: Object.fromEntries(mesesAno.map(c => [c, lojas.length > 1 && !F.lojaVF ? liq(c, x.l.id) || 0 : liq(c) || 0])) }));
    empilhado(el.querySelector('#gMes'), mesesAno, series, F.compVF, { totais: true, fmtTotal: v => (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'k' });
    // evolução em linhas (com valores)
    const ate = mesesAno.filter(c => c <= comps[comps.length - 1]);
    const brutoDe = c => { const rs = ext.rubricas.filter(r => r.competencia === c && naLoja(r)); return rs.length ? RES(rs).bruto : null; };
    const lojaVend = c => { const xs = vds.filter(v => v.dia.startsWith(c) && naLoja(v) && ['APARELHO', 'ACESSORIO', 'CHIP'].includes(v.indicador)); return xs.length ? U.soma(xs, v => v.receita) : null; };
    const sEvo = [{ nome: 'Comissão bruta', cor: 'var(--s2)', v: ate.map(brutoDe) }, { nome: 'Comissão líquida', cor: 'var(--s1)', v: ate.map(c => liq(c)) }];
    if (ate.some(c => lojaVend(c) != null)) sEvo.push({ nome: 'Vendas na loja', cor: 'var(--s3)', v: ate.map(lojaVend) });
    // ---- remuneração por tipo, mês a mês
    const resMes = c => { const rs = ext.rubricas.filter(r => r.competencia === c && naLoja(r)); if (!rs.length) return null; const o = RES(rs); o.pdv = U.soma(rs.filter(r => r.grupo === 'canvass' && /canvass pdv/i.test(r.rubrica)), r => r.valor); o.outros = o.canvass - o.pdv; o.rs = rs; return o; };
    const RM = ate.map(resMes);
    const TIPOS = [['basica', 'Comissão básica', 'var(--s1)'], ['acelerador', 'Aceleradores', 'var(--s2)'], ['pdv', 'Canvass PDV', 'var(--s3)'], ['outros', 'Outros incentivos', 'var(--s4)'], ['qualidade', 'Desconto de qualidade', 'var(--neg)'], ['estorno', 'Estornos', 'var(--neg)'], ['liquido', 'Líquido', 'var(--s7)']];
    const kfmt = v => Math.abs(v) < 1000 ? Math.round(v).toLocaleString('pt-BR') : (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'k';
    el.querySelector('#tRem').innerHTML = `<table class="t" style="min-width:${120 + ate.length * 74}px"><thead><tr><th>Tipo</th>${ate.map(c => `<th class="n">${U.compCurta(c)}</th>`).join('')}<th class="n">Acum.</th></tr></thead><tbody>
      ${TIPOS.map(([k, n, cor]) => `<tr class="${k === 'liquido' ? 'total' : ''}"><td><span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${cor};margin-right:6px"></span>${n}</td>${RM.map(o => `<td class="n ${o && o[k] < 0 ? 'neg' : ''}">${o ? U.reais(o[k], 0) : '—'}</td>`).join('')}<td class="n ${U.soma(RM, o => o ? o[k] : 0) < 0 ? 'neg' : ''}"><b>${U.reais(U.soma(RM, o => o ? o[k] : 0), 0)}</b></td></tr>`).join('')}
      <tr><td style="color:var(--muted)">Aproveitamento (líquido ÷ bruto)</td>${RM.map(o => `<td class="n" style="color:var(--muted)">${o && o.bruto ? U.pct(o.liquido / o.bruto, 0) : '—'}</td>`).join('')}<td></td></tr></tbody></table>`;
    el.querySelector('#hRem').innerHTML = TIPOS.map(([k, n, cor], i) => `<div class="vf-card"><h2><span style="width:10px;height:10px;border-radius:3px;display:inline-block;background:${cor}"></span>${n}<small>acum. ${U.reaisCurto(U.soma(RM, o => o ? o[k] : 0))}</small></h2><div class="grafico" id="hr${i}"></div></div>`).join('');
    TIPOS.forEach(([k, n, cor], i) => G.linhas(el.querySelector('#hr' + i), ate.map(c => U.MES_CURTO[+c.slice(5) - 1]), [{ nome: n, cor, v: RM.map(o => o ? o[k] : null) }], { altura: 160, fmt: kfmt, fmtEixo: U.reaisCurto, titulo: n }));

    // ---- oportunidades
    {
      const RG = CATALOGO.REGRAS_TIM, op = [];
      const anoRM = RM.filter(Boolean);
      if (S.recuperavel < 0) op.push(['ruim', `<b>${U.reais(-S.recuperavel, 0)}</b> estornados por documentação no mês (<b>${U.reais(-U.soma(rubs.length ? anoRM : [], o => o.recuperavel), 0)}</b> no ano). Prazo de ${RG.prazo_doc_dias} dias para enviar e liberar; o estorno aparece 120 dias depois. Conferir a documentação toda semana evita essa perda.`]);
      const comQ = new Set(rubs.filter(r => r.grupo === 'qualidade').map(r => r.base));
      const credQ = U.soma(rubs.filter(r => CATALOGO.GRUPOS_RUBRICA[r.grupo].credito && comQ.has(r.base)), r => r.valor);
      if (credQ > 0) { const qt = 1 - (-S.qualidade) / credQ; op.push([qt < 0.8 ? 'alerta' : 'info', `Qualidade aplicada de <b>${U.pct(qt, 0)}</b>: cada ponto a mais vale cerca de <b>${U.reais(credQ * 0.01, 0)}</b> por mês.${qt < 0.85 ? ` Chegando a 85%, o mês renderia mais <b>${U.reais((0.85 - qt) * credQ, 0)}</b>.` : ''} A nota vem das vendas de 6 meses antes: inadimplência, cancelamento e troca para plano menor.`]); }
      const vm = vds.filter(v => v.dia.startsWith(F.compVF) && naLoja(v) && ['CONTROLE', 'POS', 'MIGRACAO', 'FIBRA', 'UPGRADE'].includes(v.indicador));
      const nPl = U.soma(vm, v => v.qtd);
      if (nPl) { const app = U.soma(vm, v => v.app) / nPl; op.push([app >= RG.app_tim_vendas_min ? 'ok' : 'ruim', app >= RG.app_tim_vendas_min ? `APP TIM Vendas em <b>${U.pct(app, 0)}</b> das vendas: Canvass PDV protegido (mínimo ${U.pct(RG.app_tim_vendas_min, 0)}).` : `APP TIM Vendas em só <b>${U.pct(app, 0)}</b>: abaixo de ${U.pct(RG.app_tim_vendas_min, 0)} o Canvass PDV perde 20% (<b>${U.reais(S.pdv ? S.pdv * 0.2 : pdv * 0.2, 0)}</b> neste mês).`]); }
      const meu = rubs.filter(r => /meu tim/i.test(r.rubrica) && CATALOGO.GRUPOS_RUBRICA[r.grupo].credito), nMeu = U.soma(meu, r => r.acessos);
      const teveAno = re => ext.rubricas.some(r => r.competencia.startsWith(ano) && naLoja(r) && re.test(r.rubrica) && CATALOGO.GRUPOS_RUBRICA[r.grupo].credito);
      if (nAc && !nMeu && teveAno(/meu tim/i)) op.push(['alerta', 'Nenhum acesso pago por <b>Meu TIM</b> neste mês, mas em outros meses do ano houve. Vale conferir se o app está sendo instalado na hora da venda.']);
      else if (nAc && nMeu) { const u = nMeu / nAc; op.push([u >= 0.4 ? 'ok' : 'alerta', `Meu TIM instalado em <b>${U.pct(u, 0)}</b> dos acessos (${U.int(nMeu)} de ${U.int(nAc)}). ${u >= 0.4 ? 'Na faixa mais alta.' : 'O valor por acesso sobe por faixa de uso; acima de 40% fica na faixa mais alta. Instalar na loja, na hora da venda.'}`]); }
      const dacc = rubs.filter(r => /dacc|d[eé]bito autom/i.test(r.rubrica) && CATALOGO.GRUPOS_RUBRICA[r.grupo].credito), nD = U.soma(dacc, r => r.acessos);
      if (nAc && !nD && teveAno(/dacc|d[eé]bito autom/i)) op.push(['alerta', 'Nenhum <b>débito automático</b> pago neste mês, mas em outros meses houve.']);
      else if (nAc && nD) op.push(['info', `Débito automático em <b>${U.pct(nD / nAc, 0)}</b> dos acessos (${U.int(nD)}). Cada adesão paga um valor fixo e ainda ajuda a qualidade (menos inadimplência).`]);
      if (!S.acelerador && S.bruto) op.push(['ruim', 'Sem acelerador de atingimento neste mês: o grupo não chegou a 80% da meta de faturamento ou do gross de algum produto.']);
      if (falta.length) op.push(['alerta', `Falta o extrato de ${U.compCurta(F.compVF)} de <b>${falta.map(x => U.esc(x.l.nome)).join(', ')}</b>.`]);
      el.querySelector('#oport').innerHTML = op.map(([t, x]) => `<div class="${t}">${x}</div>`).join('') || '<div class="ok">Nenhuma oportunidade identificada neste mês.</div>';
    }
    if (temSafra) {
      const totGeral = U.soma(linhasV, x => x.o.liquido);
      const totLoja = new Map(); linhasV.forEach(x => totLoja.set(x.l.id, (totLoja.get(x.l.id) || 0) + x.o.liquido));
      const planos = (l, n, c) => U.soma(vds.filter(v => v.loja_id === l.id && v.vendedor === n && v.dia.startsWith(c) && ['CONTROLE', 'POS', 'MIGRACAO', 'FIBRA', 'UPGRADE'].includes(v.indicador)), v => v.qtd);
      const liqV = (c, l, n) => { const a = atr(c, l.id); return a && a.porVendedor[n] ? a.porVendedor[n].liquido : null; };
      const acV = (l, n, a0) => { let t = 0, ok = false; for (let m = 1; m <= +F.compVF.slice(5); m++) { const v = liqV(`${a0}-${String(m).padStart(2, '0')}`, l, n); if (v != null) { t += v; ok = true; } } return ok ? t : null; };
      const rows = linhasV.map(x => ({ ...x, pl: x.n === Rateio.NAO ? null : planos(x.l, x.n, F.compVF), mom: varia(x.o.liquido, liqV(desloca(F.compVF, -1), x.l, x.n)), yoy: varia(x.o.liquido, liqV(desloca(F.compVF, -12), x.l, x.n)), ac: acV(x.l, x.n, ano), acAnt: acV(x.l, x.n, String(+ano - 1)) }))
        .sort((a, b) => (a.n === Rateio.NAO) - (b.n === Rateio.NAO) || b.o.liquido - a.o.liquido);
      const multi = lojasSel.length > 1, T = k => U.soma(rows, x => x.o[k]);
      el.querySelector('#tVend').innerHTML = `<table class="t" style="min-width:${multi ? 1060 : 960}px"><thead><tr><th>Vendedor</th>${multi ? '<th>Loja</th>' : ''}<th class="n">Planos</th><th class="n">Bruto</th><th class="n">Qualidade</th><th class="n">Estornos</th><th class="n">Líquido</th><th class="n">% da loja</th><th class="n">% do total</th><th class="n">R$/plano</th><th class="n">Var. mês</th><th class="n">Var. ano</th><th class="n">Acum. ${ano}</th></tr></thead><tbody>
        ${rows.map(x => `<tr style="${x.n === Rateio.NAO ? 'color:var(--muted)' : ''}"><td><b>${U.esc(curto(x.n))}</b></td>${multi ? `<td>${U.esc(x.l.nome)}</td>` : ''}<td class="n">${x.pl == null ? '—' : U.int(x.pl)}</td><td class="n">${U.reais(x.o.bruto, 0)}</td><td class="n neg">${U.reais(x.o.qualidade, 0)}</td><td class="n neg">${U.reais(x.o.estorno, 0)}</td><td class="n"><b>${U.reais(x.o.liquido, 0)}</b></td>
          <td class="n">${totLoja.get(x.l.id) ? U.pct(x.o.liquido / totLoja.get(x.l.id), 0) : '—'}<span class="vf-mbar"><i style="width:${Math.max(0, Math.min(100, x.o.liquido / (totLoja.get(x.l.id) || 1) * 100))}%"></i></span></td><td class="n">${totGeral ? U.pct(x.o.liquido / totGeral, 0) : '—'}</td><td class="n">${x.pl ? U.reais(x.o.liquido / x.pl, 0) : '—'}</td><td class="n">${seta(x.mom)}</td><td class="n">${seta(x.yoy)}</td><td class="n">${x.ac == null ? '—' : U.reaisCurto(x.ac)} ${x.acAnt ? seta(varia(x.ac, x.acAnt)) : ''}</td></tr>`).join('')}
        <tr class="total"><td>Total</td>${multi ? '<td></td>' : ''}<td class="n">${U.int(U.soma(rows, x => x.pl || 0))}</td><td class="n">${U.reais(T('bruto'), 0)}</td><td class="n neg">${U.reais(T('qualidade'), 0)}</td><td class="n neg">${U.reais(T('estorno'), 0)}</td><td class="n">${U.reais(totGeral, 0)}</td><td></td><td class="n">100%</td><td></td><td></td><td></td><td></td></tr></tbody></table>`;
    }
    G.linhas(el.querySelector('#gEvo'), ate.map(c => U.MES_CURTO[+c.slice(5) - 1]), sEvo, { altura: 230, fmt: v => (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'k', fmtEixo: U.reaisCurto, titulo: 'evolução mensal' });
    const ir = c => { if (comps.includes(c)) { F.compVF = c; render(el, { App }); } };
    el.querySelectorAll('#gMes .alvo').forEach(r => r.addEventListener('click', () => ir(r.dataset.c)));
    el.querySelectorAll('#meses .vf-mes').forEach(b => b.onclick = () => ir(b.dataset.c));
    el.querySelectorAll('#segLoja button').forEach(b => b.onclick = () => { F.lojaVF = b.dataset.l; render(el, { App }); });
    el.querySelectorAll('#segAno button').forEach(b => b.onclick = () => { const cs = comps.filter(c => c.startsWith(b.dataset.a)); if (cs.length) ir(cs[cs.length - 1]); });
  }

  window.VF = { css, empilhado, donut, gauge, seta, varia, desloca, COR_LOJA };
  MODULOS.push({ id: 'visao', nome: 'Visão financeira', icone: 'visao', ordem: 0.5, papeis: ['admin'], render });
})();
