/* Gráficos em SVG puro, sem biblioteca. Cores vêm das variáveis do tema (--s1..--s8, --pos, --neg).
   Cada gráfico tem dica (tooltip) ao passar o mouse/tocar. Texto usa as cores de texto, nunca a da série. */
(function () {
  let dica;
  function mostrar(ev, html) {
    if (!dica) { dica = document.createElement('div'); dica.className = 'dica'; document.body.appendChild(dica); }
    dica.innerHTML = html; dica.style.display = 'block';
    const p = ev.touches ? ev.touches[0] : ev;
    const w = dica.offsetWidth, hh = dica.offsetHeight;
    let x = p.clientX + 14, y = p.clientY - hh - 10;
    if (x + w > innerWidth - 8) x = p.clientX - w - 14;
    if (y < 8) y = p.clientY + 16;
    dica.style.left = x + 'px'; dica.style.top = y + 'px';
  }
  function esconder() { if (dica) dica.style.display = 'none'; }
  addEventListener('scroll', esconder, { passive: true });

  function ligarDicas(el) {
    el.querySelectorAll('[data-dica]').forEach(n => {
      const h = n.getAttribute('data-dica');
      n.addEventListener('mousemove', e => mostrar(e, h));
      n.addEventListener('mouseleave', esconder);
      n.addEventListener('touchstart', e => mostrar(e, h), { passive: true });
    });
  }
  const esc = s => U.esc(s);
  // escala "bonita" para o eixo
  function passo(max) {
    if (max <= 0) return 1;
    const bruto = max / 4, mag = Math.pow(10, Math.floor(Math.log10(bruto)));
    const n = bruto / mag;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  }
  // arredonda só a ponta de dados (4px), base reta
  function barraV(x, y, w, h, r, cima) {
    r = Math.min(r, w / 2, Math.abs(h));
    if (h <= 0.5) return '';
    if (cima) return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
    return `M${x},${y}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + w - r}Q${x + w},${y + h} ${x + w},${y + h - r}V${y}Z`;
  }

  /* Barras verticais. itens: [{rot, valor, dica, cor}] ; op: {altura, fmt, fmtEixo, cor, rotulos:'todos'|'max'} */
  function barras(el, itens, op) {
    op = op || {};
    const W = Math.max(280, el.clientWidth || 600), H = op.altura || 220;
    const m = { t: 14, r: 8, b: 26, l: 52 };
    const max = Math.max(0, ...itens.map(i => i.valor)), st = passo(max), topo = Math.ceil(max / st) * st || 1;
    const iw = W - m.l - m.r, ih = H - m.t - m.b, n = itens.length || 1;
    const bw = Math.max(3, Math.min(48, iw / n * 0.68)), gap = iw / n;
    const y = v => m.t + ih - v / topo * ih;
    const fmtE = op.fmtEixo || (v => v.toLocaleString('pt-BR'));
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="${esc(op.titulo || 'gráfico de barras')}">`;
    for (let v = 0; v <= topo + 1e-9; v += st) s += `<line class="grade" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="eixo" x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${esc(fmtE(v))}</text>`;
    const cada = Math.ceil(n / Math.max(1, Math.floor(iw / 34)));
    itens.forEach((it, i) => {
      const x = m.l + gap * i + (gap - bw) / 2, h = Math.max(0, y(0) - y(it.valor));
      s += `<path d="${barraV(x, y(it.valor), bw, h, 4, true)}" fill="${it.cor || op.cor || 'var(--s1)'}"/>`;
      s += `<rect class="alvo" x="${m.l + gap * i}" y="${m.t}" width="${gap}" height="${ih}" data-dica="${esc(it.dica || `<b>${esc(it.rot)}</b><br>${esc((op.fmt || String)(it.valor))}`)}"/>`;
      if (i % cada === 0) s += `<text class="eixo" x="${x + bw / 2}" y="${H - 8}" text-anchor="middle">${esc(it.rot)}</text>`;
    });
    s += `<line class="base" x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}"/></svg>`;
    el.innerHTML = s; ligarDicas(el);
  }

  /* Barras divergentes (entradas para cima, saídas para baixo). itens: [{rot, ent, sai, dica}] */
  function divergente(el, itens, op) {
    op = op || {};
    const W = Math.max(280, el.clientWidth || 600), H = op.altura || 240;
    const m = { t: 12, r: 8, b: 26, l: 58 };
    const maxE = Math.max(0, ...itens.map(i => i.ent)), maxS = Math.max(0, ...itens.map(i => i.sai));
    const st = passo(Math.max(maxE, maxS, 1)), topoE = Math.ceil(maxE / st) * st, topoS = Math.ceil(maxS / st) * st || (topoE ? 0 : st);
    const iw = W - m.l - m.r, ih = H - m.t - m.b, n = itens.length || 1;
    const bw = Math.max(3, Math.min(30, iw / n * 0.66)), gap = iw / n;
    const y = v => m.t + (topoE - v) / (topoE + topoS) * ih;
    const fmtE = op.fmtEixo || (v => v.toLocaleString('pt-BR'));
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="entradas e saídas por dia">`;
    for (let v = -topoS; v <= topoE + 1e-9; v += st) s += `<line class="grade" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="eixo" x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${esc(fmtE(Math.abs(v)))}</text>`;
    const cada = Math.ceil(n / Math.max(1, Math.floor(iw / 30)));
    itens.forEach((it, i) => {
      const x = m.l + gap * i + (gap - bw) / 2;
      if (it.ent > 0) s += `<path d="${barraV(x, y(it.ent), bw, y(0) - y(it.ent), 4, true)}" fill="var(--pos)"/>`;
      if (it.sai > 0) s += `<path d="${barraV(x, y(0), bw, y(-it.sai) - y(0), 4, false)}" fill="var(--neg)"/>`;
      s += `<rect class="alvo" x="${m.l + gap * i}" y="${m.t}" width="${gap}" height="${ih}" data-dica="${esc(it.dica)}"/>`;
      if (i % cada === 0) s += `<text class="eixo" x="${x + bw / 2}" y="${H - 8}" text-anchor="middle">${esc(it.rot)}</text>`;
    });
    s += `<line class="base" x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}"/></svg>`;
    el.innerHTML = s; ligarDicas(el);
  }

  /* Ponte (cascata): passos [{rot, valor, total:bool}] */
  function ponte(el, passos, op) {
    op = op || {};
    const W = Math.max(300, el.clientWidth || 600), H = op.altura || 250;
    const m = { t: 22, r: 8, b: 40, l: 8 };
    let acc = 0; const barras = passos.map(p => {
      if (p.total) { const b = { ...p, de: 0, ate: p.valor }; acc = p.valor; return b; }
      const b = { ...p, de: acc, ate: acc + p.valor }; acc += p.valor; return b;
    });
    const max = Math.max(...barras.map(b => Math.max(b.de, b.ate))), min = Math.min(0, ...barras.map(b => Math.min(b.de, b.ate)));
    const iw = W - m.l - m.r, ih = H - m.t - m.b, n = barras.length;
    const gap = iw / n, bw = Math.min(64, gap * 0.62);
    const y = v => m.t + (max - v) / (max - min || 1) * ih;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="${esc(op.titulo || 'ponte de valores')}">`;
    s += `<line class="base" x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}"/>`;
    barras.forEach((b, i) => {
      const x = m.l + gap * i + (gap - bw) / 2, top = y(Math.max(b.de, b.ate)), h = Math.max(1, Math.abs(y(b.de) - y(b.ate)));
      const cor = b.total ? 'var(--s1)' : (b.valor >= 0 ? 'var(--pos-suave)' : 'var(--neg)');
      s += `<rect x="${x}" y="${top}" width="${bw}" height="${h}" rx="3" fill="${cor}"/>`;
      if (i < n - 1) s += `<line class="conector" x1="${x + bw}" x2="${x + gap}" y1="${y(b.ate)}" y2="${y(b.ate)}"/>`;
      const estreito = gap < 64;
      if (!estreito || b.total) s += `<text class="valor" x="${x + bw / 2}" y="${top - 6}" text-anchor="middle">${esc(U.reaisCurto(b.valor))}</text>`;
      const pal = String(estreito && b.curto ? b.curto : b.rot).split(' '), l1 = [], l2 = [];
      pal.forEach(w => ((l1.join(' ') + ' ' + w).length <= (estreito ? 8 : 14) && !l2.length ? l1 : l2).push(w));
      s += `<text class="eixo" x="${x + bw / 2}" y="${H - 22}" text-anchor="middle">${esc(l1.join(' '))}</text>`;
      if (l2.length) s += `<text class="eixo" x="${x + bw / 2}" y="${H - 9}" text-anchor="middle">${esc(l2.join(' '))}</text>`;
      s += `<rect class="alvo" x="${m.l + gap * i}" y="${m.t}" width="${gap}" height="${ih}" data-dica="${esc(`<b>${esc(b.rot)}</b><br>${esc(U.reais(b.valor))}${b.extra ? '<br>' + b.extra : ''}`)}"/>`;
    });
    s += `</svg>`;
    el.innerHTML = s; ligarDicas(el);
  }

  /* Linha única com cruz de leitura. pontos: [{rot, valor, dica}] */
  function linha(el, pontos, op) {
    op = op || {};
    const W = Math.max(280, el.clientWidth || 600), H = op.altura || 200;
    const m = { t: 14, r: 12, b: 26, l: 62 };
    const vals = pontos.map(p => p.valor);
    let max = Math.max(...vals), min = Math.min(0, ...vals);
    const st = passo(max - min); max = Math.ceil(max / st) * st || st; min = Math.floor(min / st) * st;
    const iw = W - m.l - m.r, ih = H - m.t - m.b, n = pontos.length;
    const x = i => m.l + (n <= 1 ? iw / 2 : i / (n - 1) * iw), y = v => m.t + (max - v) / (max - min || 1) * ih;
    const fmtE = op.fmtEixo || (v => v.toLocaleString('pt-BR'));
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="${esc(op.titulo || 'gráfico de linha')}">`;
    for (let v = min; v <= max + 1e-9; v += st) s += `<line class="${v === 0 ? 'base' : 'grade'}" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="eixo" x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${esc(fmtE(v))}</text>`;
    s += `<path d="${pontos.map((p, i) => (i ? 'L' : 'M') + x(i) + ',' + y(p.valor)).join('')}" fill="none" stroke="${op.cor || 'var(--s1)'}" stroke-width="2" stroke-linejoin="round"/>`;
    const cada = Math.ceil(n / Math.max(1, Math.floor(iw / 40)));
    pontos.forEach((p, i) => { if (i % cada === 0 || i === n - 1) s += `<text class="eixo" x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(p.rot)}</text>`; });
    s += `<line class="cruz" x1="0" x2="0" y1="${m.t}" y2="${m.t + ih}" style="display:none"/><circle class="ponto" r="4.5" cx="0" cy="0" fill="${op.cor || 'var(--s1)'}" style="display:none"/>`;
    s += `<rect class="alvo" x="${m.l}" y="${m.t}" width="${iw}" height="${ih}"/></svg>`;
    el.innerHTML = s;
    const svg = el.querySelector('svg'), cruz = svg.querySelector('.cruz'), pt = svg.querySelector('.ponto'), alvo = svg.querySelector('.alvo');
    const mover = ev => {
      const p0 = ev.touches ? ev.touches[0] : ev, r = svg.getBoundingClientRect();
      const px = (p0.clientX - r.left) / r.width * W;
      const i = Math.max(0, Math.min(n - 1, Math.round((px - m.l) / (iw / Math.max(1, n - 1)))));
      cruz.setAttribute('x1', x(i)); cruz.setAttribute('x2', x(i)); cruz.style.display = '';
      pt.setAttribute('cx', x(i)); pt.setAttribute('cy', y(pontos[i].valor)); pt.style.display = '';
      mostrar(ev, pontos[i].dica || `<b>${esc(pontos[i].rot)}</b><br>${esc((op.fmt || String)(pontos[i].valor))}`);
    };
    alvo.addEventListener('mousemove', mover); alvo.addEventListener('touchstart', mover, { passive: true });
    alvo.addEventListener('mouseleave', () => { cruz.style.display = 'none'; pt.style.display = 'none'; esconder(); });
  }


  /* Linhas (uma ou mais séries) com o valor escrito em cada ponto.
     rotulos: ['jan','fev',…]; series: [{nome, cor, v:[n|null…], tracejada}] ; op: {altura, fmt, fmtEixo, titulo} */
  function linhas(el, rotulos, series, op) {
    op = op || {};
    const W = Math.max(260, el.clientWidth || 600), H = op.altura || 190;
    const m = { t: 22, r: 14, b: 24, l: op.semEixo ? 10 : 46 };
    const vals = series.flatMap(s => s.v.filter(v => v != null));
    if (!vals.length) { el.innerHTML = '<p class="sub" style="margin:8px 0">Sem dados.</p>'; return; }
    let max = Math.max(...vals), min = Math.min(0, ...vals);
    const st = passo(max - min || 1); max = Math.ceil(max / st) * st || st; min = Math.floor(min / st) * st;
    const n = rotulos.length, iw = W - m.l - m.r, ih = H - m.t - m.b;
    const pad = 14, x = i => m.l + pad + (n <= 1 ? (iw - 2 * pad) / 2 : i / (n - 1) * (iw - 2 * pad)), y = v => m.t + (max - v) / (max - min || 1) * ih;
    const fmt = op.fmt || (v => v.toLocaleString('pt-BR')), fmtE = op.fmtEixo || fmt;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="${esc(op.titulo || 'evolução')}">`;
    if (!op.semEixo) for (let v = min; v <= max + 1e-9; v += st) s += `<line class="${v === 0 ? 'base' : 'grade'}" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="eixo" x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${esc(fmtE(v))}</text>`;
    else s += `<line class="base" x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}"/>`;
    rotulos.forEach((r, i) => { s += `<text class="eixo" x="${x(i)}" y="${H - 7}" text-anchor="middle">${esc(r)}</text>`; });
    series.forEach((se, k) => {
      let d = '', pen = false;
      se.v.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i) + ',' + y(v); pen = true; });
      s += `<path d="${d}" fill="none" stroke="${se.cor}" stroke-width="${se.tracejada ? 1.5 : 2}" ${se.tracejada ? 'stroke-dasharray="5 4"' : ''} stroke-linejoin="round"/>`;
      if (se.tracejada) return;
      se.v.forEach((v, i) => {
        if (v == null) return;
        const acima = k % 2 === 0;
        s += `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="${se.cor}" stroke="var(--surface)" stroke-width="1.5"/>`;
        s += `<text class="valor" x="${x(i)}" y="${acima ? y(v) - 8 : y(v) + 15}" text-anchor="middle" style="font-size:10.5px">${esc(fmt(v))}</text>`;
        s += `<rect class="alvo" x="${x(i) - 12}" y="${m.t}" width="24" height="${ih}" data-dica="${esc(`<b>${esc(rotulos[i])}</b>${series.filter(q => q.v[i] != null).map(q => `<br>${esc(q.nome)}: ${esc(fmt(q.v[i]))}`).join('')}`)}"/>`;
      });
    });
    el.innerHTML = s + '</svg>'; ligarDicas(el);
  }

  /* barrinha horizontal para dentro de tabelas */
  function mini(v, max, cor) {
    const w = max > 0 ? Math.max(0, Math.min(100, Math.abs(v) / max * 100)) : 0;
    return `<span class="mini"><i style="width:${w}%;background:${cor || 'var(--s1)'}"></i></span>`;
  }

  window.G = { barras, divergente, ponte, linha, linhas, mini, ligarDicas, esconder };
})();
