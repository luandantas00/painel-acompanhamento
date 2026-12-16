/* Financeiro > Comissão da operadora: leitura do extrato (espelho) importado. */
(function () {
  MODULOS.push({ id: 'financeiro', nome: 'Financeiro', icone: 'financeiro', ordem: 3, papeis: ['admin'], render: () => { } });

  const GR = () => CATALOGO.GRUPOS_RUBRICA;
  const td = (v, rot, cls) => `<td class="n ${cls || ''}" data-r="${U.esc(rot)}">${v}</td>`;
  const R = v => `<span class="${v < 0 ? 'neg' : ''}">${U.reais(v)}</span>`;

  function resumo(rubs) {
    const s = g => U.soma(rubs.filter(r => r.grupo === g), r => r.valor);
    const o = { basica: s('basica'), acelerador: s('acelerador'), canvass: s('canvass'), qualidade: s('qualidade'), estorno: s('estorno'), saldo: s('saldo') };
    o.bruto = o.basica + o.acelerador + o.canvass; o.liquido = o.bruto + o.qualidade + o.estorno + o.saldo;
    o.recuperavel = U.soma(rubs.filter(r => r.grupo === 'estorno' && r.recuperavel), r => r.valor);
    return o;
  }

  async function render(el, { App }) {
    const [ext, lojas, inds] = await Promise.all([Dados.extrato(), Dados.lojas(), Dados.indicadores()]);
    if (!ext.imps.length) {
      el.innerHTML = `<div class="cartao vazio"><h2>Nenhum extrato importado</h2><p>Importe o extrato de comissão da operadora (arquivo CSV) para ver esta tela.</p>
        ${App.pode('admin') ? '<a class="btn pri" href="#importar">Importar dados</a>' : ''}</div>`;
      return;
    }
    const comps = [...new Set(ext.imps.map(i => i.competencia))].sort().reverse();
    const F = App.filtros;
    if (!comps.includes(F.compExt)) F.compExt = comps[0];
    const lojasExt = lojas.filter(l => ext.imps.some(i => i.loja_id === l.id));
    if (F.lojaExt && !lojasExt.some(l => l.id === F.lojaExt)) F.lojaExt = '';
    const naLoja = r => !F.lojaExt || r.loja_id === F.lojaExt;
    const rubs = ext.rubricas.filter(r => r.competencia === F.compExt && naLoja(r));
    const acs = ext.acessos.filter(r => r.competencia === F.compExt && naLoja(r));
    const dias = ext.dias.filter(r => r.competencia === F.compExt && naLoja(r));
    const imps = ext.imps.filter(r => r.competencia === F.compExt && naLoja(r));
    const S = resumo(rubs);
    const nAc = U.soma(acs.filter(a => a.movimento !== 'Só incentivo'), a => a.acessos);
    const porMov = U.agrupar(acs, 'movimento');
    const iAnt = comps.indexOf(F.compExt) + 1, compAnt = comps[iAnt];
    const Sant = compAnt ? resumo(ext.rubricas.filter(r => r.competencia === compAnt && naLoja(r))) : null;
    const nomeProd = p => { if (U.norm(p) === 'sem produto') return 'Bônus da loja (sem produto)'; const i = inds.find(x => x.produto_extrato && U.norm(x.produto_extrato) === U.norm(p)); return i ? i.nome : U.titulo(p); };

    // ---- variações (regra: mês contra mês, ano contra ano e acumulado do ano)
    const liqDe = c => { const rs = ext.rubricas.filter(r => r.competencia === c && naLoja(r)); return rs.length ? resumo(rs).liquido : null; };
    const desloca = (c, m) => { const [a, mm] = c.split('-').map(Number); const d = new Date(a, mm - 1 + m, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
    const varTxt = (a, b) => (a == null || b == null || !b) ? 'sem histórico' : (a >= b ? '▲ ' : '▼ ') + U.pct(Math.abs(a / b - 1));
    const ano = F.compExt.slice(0, 4), anoAnt = String(+ano - 1);
    const acum = (y, ate) => { let t = 0, ok = false; for (let m = 1; m <= +ate.slice(5); m++) { const v = liqDe(`${y}-${String(m).padStart(2, '0')}`); if (v != null) { t += v; ok = true; } } return ok ? t : null; };
    const VAR = { mom: varTxt(S.liquido, liqDe(desloca(F.compExt, -1))), yoy: varTxt(S.liquido, liqDe(desloca(F.compExt, -12))), ytd: varTxt(acum(ano, F.compExt), acum(anoAnt, F.compExt)), acum: acum(ano, F.compExt) };

    // ---- leituras automáticas
    const lei = [];
    if (S.bruto > 0) {
      const pq = -S.qualidade / S.bruto;
      if (pq > 0.001) lei.push([pq > 0.1 ? 'alerta' : 'info', `Os descontos de qualidade levaram ${U.reais(-S.qualidade)} (${U.pct(pq)} da comissão bruta). Cada rubrica paga tem um desconto proporcional ligado ao indicador de qualidade da loja.`]);
      if (S.recuperavel < 0) lei.push(['ruim', `${U.reais(-S.recuperavel)} foram estornados por documentação (anomalia ou envio fora do prazo). É o desconto mais evitável: conferir e enviar os documentos no prazo.`]);
      const outrosEst = S.estorno - S.recuperavel;
      if (outrosEst < 0) lei.push(['alerta', `${U.reais(-outrosEst)} em estornos por downgrade ou penalidade.`]);
      const porBase = [...U.agrupar(rubs.filter(r => GR()[r.grupo].credito), 'base')].map(([b, rs]) => [b, U.soma(rs, r => r.valor)]).sort((a, b) => b[1] - a[1]);
      if (porBase[0] && porBase[0][1] / S.bruto > 0.2) lei.push(['info', `A rubrica "${porBase[0][0]}" sozinha respondeu por ${U.pct(porBase[0][1] / S.bruto)} da comissão bruta (${U.reais(porBase[0][1])}). Vale entender a regra dela no manual: se depender de classificação ou meta, ela pesa muito no mês.`]);

    }

    el.innerHTML = `
      <div class="cabeca"><div><h1>Comissão da operadora</h1><p>Leitura do extrato de comissão (espelho): de onde veio o dinheiro, o que foi descontado e por quê.</p></div></div>
      <div class="filtros">
        <label class="campo">Competência <select id="fComp">${comps.map(c => `<option value="${c}" ${c === F.compExt ? 'selected' : ''}>${U.compLonga(c)}</option>`).join('')}</select></label>
        ${lojasExt.length > 1 ? `<label class="campo">Loja <select id="fLoja"><option value="">Todas as lojas</option>${lojasExt.map(l => `<option value="${l.id}" ${l.id === F.lojaExt ? 'selected' : ''}>${U.esc(l.nome)}</option>`).join('')}</select></label>` : `<span class="campo">Loja: ${U.esc((lojasExt[0] || {}).nome || '—')}</span>`}
        <span class="campo" style="margin-left:auto;font-weight:500">${imps.length} extrato${imps.length > 1 ? 's' : ''} · gerado${imps.length > 1 ? 's' : ''} em ${[...new Set(imps.map(i => i.dt_referencia).filter(Boolean))].map(d => d.split('-').reverse().join('/')).join(', ') || '—'}</span>
      </div>
      <div class="grade-kpi">
        <div class="kpi destaque"><div class="kpi-rot">Líquido a receber</div><div class="kpi-val">${U.reais(S.liquido)}</div><div class="kpi-det">${S.bruto ? U.pct(S.liquido / S.bruto) + ' da comissão bruta' : ''}</div><div class="kpi-det">vs mês ant.: ${VAR.mom} · vs ano ant.: ${VAR.yoy} · acum. ano: ${U.reaisCurto(VAR.acum || 0)} (${VAR.ytd})</div></div>
        <div class="kpi"><div class="kpi-rot">Comissão bruta</div><div class="kpi-val">${U.reais(S.bruto)}</div><div class="kpi-det">${nAc ? U.reais(S.bruto / nAc) + ' por acesso' : ''}</div></div>
        <div class="kpi"><div class="kpi-rot">Descontos de qualidade</div><div class="kpi-val neg">${U.reais(S.qualidade)}</div><div class="kpi-det">${S.bruto ? U.pct(-S.qualidade / S.bruto) + ' do bruto' : ''}</div></div>
        <div class="kpi"><div class="kpi-rot">Estornos</div><div class="kpi-val neg">${U.reais(S.estorno)}</div><div class="kpi-det">${U.reais(-S.recuperavel)} por documentação</div></div>
        <div class="kpi"><div class="kpi-rot">Acessos comissionados</div><div class="kpi-val">${U.int(nAc)}</div><div class="kpi-det">${['Ativação', 'Migração', 'Instalação fibra'].filter(m => porMov.has(m)).map(m => `${U.soma(porMov.get(m), a => a.acessos)} ${m.toLowerCase()}`).join(' · ')}</div></div>
      </div>
      <div class="duas">
        <section class="cartao"><h2>Do bruto ao líquido</h2><p class="sub">Créditos do mês, descontos e o que sobra para receber.</p><div class="grafico" id="gPonte"></div></section>
        <section class="cartao"><h2>Leitura do mês</h2><p class="sub">Pontos de atenção gerados a partir do extrato.</p>
          <ul class="leitura">${lei.map(([t, x]) => `<li><span class="ic ${t}">${t === 'ok' ? '✓' : t === 'info' ? 'i' : '!'}</span><span>${U.esc(x)}</span></li>`).join('') || '<li><span class="ic info">i</span><span>Sem pontos de atenção.</span></li>'}</ul></section>
      </div>
      <section class="cartao"><h2>Diagnóstico pelas regras da TIM</h2><p class="sub">O que o extrato revela quando lido com o Regulamento Operacional (${U.esc(CATALOGO.REGRAS_TIM.fonte)}).</p><div id="diag"></div></section>
      <section class="cartao"><h2>Canvass e incentivos em detalhe</h2><p class="sub">Cada incentivo do mês: quanto pagou, por acesso, quanto a qualidade e os estornos levaram, e a regra que está por trás. Quando chegar a carta meta, entram as faixas de atingimento.</p>
        <div class="grade-kpi" id="cvKpi" style="margin-bottom:12px"></div><div id="cvTab"></div></section>
      <section class="cartao"><h2>Por produto</h2><p class="sub">Quanto cada produto gerou e quanto foi descontado.</p><div id="tProd"></div></section>
      <section class="cartao"><h2>Rubricas</h2><p class="sub">Cada linha junta o crédito da rubrica com os descontos de qualidade e estornos ligados a ela. Clique no grupo para abrir ou fechar.</p><div id="tRub"></div></section>
      <div class="duas">
        <section class="cartao"><h2>Estornos por motivo</h2><p class="sub">Documentação é o que dá para evitar.</p><div id="tEst"></div></section>
        <section class="cartao"><h2>Acessos por dia de ativação</h2><p class="sub">Ativações, migrações e instalações comissionadas no mês.</p><div class="grafico" id="gDias"></div></section>
      </div>
      <section class="cartao"><h2>Mix de planos</h2><p class="sub">Acessos comissionados por plano e valor médio contratado (quando o extrato informa).</p><div id="tPlanos"></div></section>
      ${comps.length > 1 ? '<section class="cartao"><h2>Evolução do líquido</h2><p class="sub">Comissão líquida por competência.</p><div class="grafico" id="gEvo"></div></section>' : ''}
      ${!F.lojaExt && lojasExt.length > 1 ? '<section class="cartao"><h2>Por loja</h2><p class="sub">Competência selecionada.</p><div id="tLojas"></div></section>' : ''}`;

    el.querySelector('#fComp').onchange = e => { F.compExt = e.target.value; render(el, { App }); };
    const fl = el.querySelector('#fLoja'); if (fl) fl.onchange = e => { F.lojaExt = e.target.value; render(el, { App }); };

    // ---- diagnóstico
    {
      const RG = CATALOGO.REGRAS_TIM, li = [];
      // qualidade total derivada: desconto de qualidade / crédito das rubricas que sofreram desconto
      const qt = [...U.agrupar(rubs, 'produto')].map(([p, rs]) => {
        const comQ = new Set(rs.filter(r => r.grupo === 'qualidade').map(r => r.base));
        const cred = U.soma(rs.filter(r => GR()[r.grupo].credito && comQ.has(r.base)), r => r.valor), q = -U.soma(rs.filter(r => r.grupo === 'qualidade'), r => r.valor);
        return { p, cred, q, qt: cred ? 1 - q / cred : null };
      }).filter(x => x.qt != null && x.cred > 0).sort((a, b) => b.cred - a.cred);
      if (qt.length) {
        const credT = U.soma(qt, x => x.cred);
        li.push(['info', `<b>Qualidade Total aplicada</b> (safra de ${U.compLonga(desloca(F.compExt, -RG.safra_qualidade_meses)).toLowerCase()}, M−6): ${qt.map(x => `${U.esc(nomeProd(x.p))} <b>${U.pct(x.qt)}</b>`).join(' · ')}. Cada 1 ponto de qualidade vale cerca de <b>${U.reais(credT * 0.01)}</b> por mês neste volume. Abaixo de ${U.pct(RG.qt_minima_canvass, 0)} no Pós Total, a loja perde o Canvass PDV.`]);
      }
      const dg = imps.map(i => i.diagnostico).filter(Boolean);
      const uni = dg.flatMap(d => d.unitarios || []).filter(u => u.fator);
      const fatorDe = (g, pr) => { const xs = uni.filter(u => u.grupo === g && u.produto === pr); if (!xs.length) return null; const t = U.soma(xs, u => u.acessos); return U.soma(xs, u => u.fator * u.acessos) / t; };
      const prods = [...new Set(uni.map(u => u.produto))];
      const fb = prods.map(p => [p, fatorDe('basica', p)]).filter(x => x[1]), fa = prods.map(p => [p, fatorDe('acelerador', p)]).filter(x => x[1]);
      if (fb.length) li.push(['info', `<b>Multiplicador da comissão básica</b> (pago ÷ valor de referência do plano): ${fb.map(([p, f]) => `${U.esc(nomeProd(p))} <b>${f.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}</b>`).join(' · ')}. Reúne o fator de segmentação do grupo e os deflatores (inadimplência 120 dias, DATASYS e DRE no sistema da TIM). Se ficou abaixo do fator do segmento, algum deflator foi aplicado.`]);
      if (fa.length) li.push(['ok', `<b>Acelerador de atingimento pago</b> com fator ${fa.map(([p, f]) => `${U.esc(nomeProd(p))} <b>${f.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}</b>`).join(' · ')}: o grupo cumpriu ≥${U.pct(RG.acelerador_min_meta_fat, 0)} da meta de faturamento e ≥${U.pct(RG.acelerador_min_gross_produto, 0)} do gross nesses produtos. Produto sem acelerador = gross abaixo de 80% da meta dele.`]);
      else if (S.bruto) li.push(['ruim', `<b>Sem acelerador de atingimento</b> neste mês: o grupo ficou abaixo de ${U.pct(RG.acelerador_min_meta_fat, 0)} da meta de faturamento ou do gross mínimo por produto.`]);
      const es = dg.flatMap(d => d.estornos_safra || []);
      if (es.length) {
        const pm = [...U.agrupar(es, 'mes')].sort((a, b) => b[0].localeCompare(a[0])).map(([m, xs]) => `${U.compCurta(m)}: ${U.reais(U.soma(xs, x => x.valor))}`);
        li.push(['alerta', `<b>Estornos vêm de vendas antigas</b> (${pm.join(' · ')}). Documentação: prazo de ${RG.prazo_doc_dias} dias para enviar, corrigir e liberar; o estorno cai no espelho no corte de ${RG.corte_estorno_doc_dias} dias. Downgrade é medido em ${RG.corte_downgrade_dias} dias. O estorno leva junto o acelerador e os canvass daquele acesso.`]);
      }
      const pdv = rubs.filter(r => /canvass pdv/i.test(r.rubrica) && GR()[r.grupo].credito);
      if (pdv.length) {
        const cls = (pdv[0].rubrica.match(/PDV\s+(A\+|A|B|C)\b/i) || [])[1];
        li.push(['info', `<b>Canvass PDV ${U.esc(cls || '')}</b>: ${U.reais(U.soma(pdv, r => r.valor))}. ${cls === 'B' ? `Fator por faixa de faturamento do Pós Total × faturamento de gross e migração × qualidade; teto de ${U.reais(RG.canvass_pdv_teto.B, 0)}.` : cls === 'C' ? `Fator por faixa de faturamento do Pós Total; teto de ${U.reais(RG.canvass_pdv_teto.C, 0)}.` : 'Percentual do aluguel + condomínio conforme atingimento da meta de faturamento do Pós Total.'} Exige qualidade do Pós Total acima de ${U.pct(RG.qt_minima_canvass, 0)}; com uso do APP TIM Vendas abaixo de ${U.pct(RG.app_tim_vendas_min, 0)} perde ${U.pct(RG.deflator_app_tim_vendas, 0)}.`]);
      }
      li.push(['info', `<b>Prazos</b>: espelho publicado até o dia 30 do mês seguinte à venda; contestação em até ${RG.contestacao_dias} dias corridos após a publicação no TIMForma Plus.`]);
      el.querySelector('#diag').innerHTML = `<ul class="leitura">${li.map(([t, x]) => `<li><span class="ic ${t}">${t === 'ok' ? '✓' : t === 'info' ? 'i' : '!'}</span><span>${x}</span></li>`).join('')}</ul>
        <p class="sub" style="margin:10px 0 0">Valores de referência e fatores do RO de 2025. O extrato de 2026 já mostra canvass e fatores diferentes: atualizar com o RO vigente.</p>`;
    }

    // ---- canvass em detalhe
    {
      const RG = CATALOGO.REGRAS_TIM;
      const REGRA = [
        [/pdv\s*a\+?\b/i, 'PDV A/A+: percentual do aluguel + condomínio (CADTIM, foto do dia 20) conforme o atingimento da meta de faturamento do Pós Total. A partir de 60%; acima de 80% só com ECA e APP TIM Vendas ≥85%. Teto A: R$ 35 mil.', 'Carta meta (faturamento Pós Total), aluguel no CADTIM, ECA'],
        [/pdv\s*b\b/i, `PDV B: fator pela faixa de faturamento do Pós Total (0,75 a 1,29 no RO 2025) × faturamento de gross e migração × qualidade. Teto ${U.reais(RG.canvass_pdv_teto.B, 0)}; −20% se APP TIM Vendas <85%; exige qualidade do Pós Total >50%.`, 'Faturamento Pós Total do mês e % de uso do APP TIM Vendas'],
        [/pdv\s*c\b/i, `PDV C: fator pela faixa de faturamento do Pós Total (0,05 a 0,33) × faturamento × qualidade. Teto ${U.reais(RG.canvass_pdv_teto.C, 0)}.`, 'Faturamento Pós Total do mês'],
        [/extra acelerador/i, 'Campanha extra paga sobre os acessos que receberam acelerador; sofre desconto de qualidade. Não consta no RO de 2025 (campanha de 2026).', 'Regulamento da campanha'],
        [/conven/i, 'Campanha de convenção atrelada ao acelerador de atingimento; sofre desconto de qualidade. Não consta no RO de 2025.', 'Regulamento da campanha'],
        [/extra upgrade/i, 'Campanha extra por upgrade de plano; sofre desconto de qualidade. Não consta no RO de 2025.', 'Regulamento da campanha'],
        [/portabilidade/i, 'Unitário por acesso portado (efetivado até o dia 10 do mês seguinte). Exige ≥80% da meta do Pós Total e % de portabilidade acima da média dos dois meses anteriores. Sem desconto de qualidade, mas estorna em 5 meses se o acesso cair em não qualidade. RO 2025: R$ 10.', 'Gross e portados de M−1 e M−2, meta do Pós Total'],
        [/meu tim/i, `Unitário por acesso que usou o app Meu TIM em até 3 dias; o valor sobe com o % de uso no grupo (mínimo ${U.pct(RG.meu_tim_min, 0)}). RO 2025: R$ 2,00 a R$ 10,00 por faixa.`, '—'],
        [/dacc|debito autom|débito autom/i, 'Unitário por acesso com débito automático efetivado no mesmo mês. RO 2025: R$ 5,00.', '—'],
        [/ativou ganhou/i, 'Pré (Visitor e Pré Top) com recarga em até 3 dias: multiplicador sobre a soma das recargas (0,25 a 0,75), maior com a meta de pré bruto batida.', 'Meta de pré bruto'],
        [/price/i, 'Canvass Price: 10% sobre o reembolso do aparelho em planos Pós fidelizados; só para lucro real ou presumido.', '—']
      ];
      const regra = b => REGRA.find(([re]) => re.test(b)) || [null, 'Incentivo sem regra cadastrada: conferir no regulamento vigente.', '—'];
      const dgc = imps.flatMap(i => (i.diagnostico && i.diagnostico.canvass) || []);
      const bases = new Map();
      for (const r of rubs) {
        const cred = GR()[r.grupo].credito;
        if (cred && r.grupo !== 'canvass') continue;
        if (!cred && !rubs.some(x => x.grupo === 'canvass' && x.base === r.base)) continue;
        if (!bases.has(r.base)) bases.set(r.base, { base: r.base, credito: 0, qualidade: 0, estorno: 0, acessos: 0, est: 0 });
        const b = bases.get(r.base);
        if (cred) { b.credito += r.valor; b.acessos += r.acessos; } else if (r.grupo === 'qualidade') b.qualidade += r.valor; else if (r.grupo === 'estorno') { b.estorno += r.valor; b.est += r.linhas; }
      }
      // estornos de canvass sem crédito no mês (venda antiga)
      for (const r of rubs.filter(x => x.grupo === 'estorno' && /canvass/i.test(x.base) && !rubs.some(c => c.grupo === 'canvass' && c.base === x.base))) {
        if (!bases.has(r.base)) bases.set(r.base, { base: r.base, credito: 0, qualidade: 0, estorno: 0, acessos: 0, est: 0 });
        const b = bases.get(r.base); b.estorno += r.valor; b.est += r.linhas;
      }
      const lista = [...bases.values()].map(b => {
        const d = dgc.filter(x => x.base === b.base);
        return { ...b, liquido: b.credito + b.qualidade + b.estorno, min: d.length ? Math.min(...d.map(x => x.min)) : null, max: d.length ? Math.max(...d.map(x => x.max)) : null, moda: d[0] ? d[0].moda : null };
      }).sort((a, b) => b.liquido - a.liquido);
      const tC = U.soma(lista, x => x.credito), tL = U.soma(lista, x => x.liquido), tQ = U.soma(lista, x => x.qualidade), tE = U.soma(lista, x => x.estorno);
      const nBase = nAc || 1, uso = re => { const x = lista.find(l => re.test(l.base)); return x ? x.acessos / nBase : null; };
      const uMeu = uso(/meu tim/i), uDacc = uso(/dacc|d[eé]bito autom/i), uPort = uso(/portabilidade/i);
      el.querySelector('#cvKpi').innerHTML = `
        <div class="kpi"><div class="kpi-rot">Canvass líquido</div><div class="kpi-val">${U.reais(tL)}</div><div class="kpi-det">${S.liquido ? U.pct(tL / S.liquido) + ' do líquido do mês' : ''}</div></div>
        <div class="kpi"><div class="kpi-rot">Perdido em qualidade e estornos</div><div class="kpi-val neg">${U.reais(tQ + tE)}</div><div class="kpi-det">${tC ? U.pct(-(tQ + tE) / tC) + ' do crédito de canvass' : ''}</div></div>
        <div class="kpi"><div class="kpi-rot">Uso do Meu TIM</div><div class="kpi-val">${uMeu != null ? U.pct(uMeu) : '—'}</div><div class="kpi-det">dos acessos comissionados · mínimo ${U.pct(RG.meu_tim_min, 0)}</div></div>
        <div class="kpi"><div class="kpi-rot">Portabilidade · Débito automático</div><div class="kpi-val">${uPort != null ? U.pct(uPort, 0) : '—'} · ${uDacc != null ? U.pct(uDacc, 0) : '—'}</div><div class="kpi-det">sobre os acessos comissionados</div></div>`;
      const maxL = Math.max(...lista.map(x => Math.abs(x.liquido)), 1);
      const faixa = x => x.min == null ? '—' : (x.min === x.max ? U.reais(x.min) : `${U.reais(x.min)} a ${U.reais(x.max)}`);
      el.querySelector('#cvTab').innerHTML = lista.length ? `<table class="t cartoes"><thead><tr><th>Incentivo</th><th class="n">Acessos</th><th class="n">Por acesso</th><th class="n">Crédito</th><th class="n">Qualidade</th><th class="n">Estornos</th><th class="n">Líquido</th><th></th></tr></thead><tbody>
        ${lista.map((x, i) => { const [, txt, falta] = regra(x.base); return `<tr class="cv" data-i="${i}" style="cursor:pointer"><td><b>▸ ${U.esc(x.base)}</b></td>${td(x.acessos ? U.int(x.acessos) : '—', 'Acessos')}${td(faixa(x), 'Por acesso')}${td(U.reais(x.credito), 'Crédito')}${td(R(x.qualidade), 'Qualidade')}${td(R(x.estorno), 'Estornos')}${td('<b>' + R(x.liquido) + '</b>', 'Líquido')}<td class="n">${G.mini(x.liquido, maxL, x.liquido < 0 ? 'var(--neg)' : 'var(--s1)')}</td></tr>
          <tr class="sub" data-p="${i}" hidden><td colspan="8" style="white-space:normal;color:var(--ink)"><div style="display:grid;gap:4px;padding:4px 0 6px">
            <span><b>Regra:</b> ${U.esc(txt)}</span>
            ${x.credito ? `<span><b>Peso:</b> ${U.pct(x.credito / (S.bruto || 1))} da comissão bruta${x.qualidade ? ` · qualidade levou ${U.pct(-x.qualidade / x.credito)}` : ' · sem desconto de qualidade'}${x.est ? ` · ${x.est} estorno(s)` : ''}</span>` : '<span><b>Sem crédito neste mês:</b> só estorno de venda anterior.</span>'}
            <span><b>Para conferir o valor:</b> ${U.esc(falta)}</span></div></td></tr>`; }).join('')}
        <tr class="total"><td>Total</td><td></td><td></td>${td(U.reais(tC), 'Crédito')}${td(R(tQ), 'Qualidade')}${td(R(tE), 'Estornos')}${td('<b>' + R(tL) + '</b>', 'Líquido')}<td></td></tr></tbody></table>` : '<p class="sub">Nenhum canvass nesta competência.</p>';
      el.querySelectorAll('#cvTab tr.cv').forEach(tr => tr.onclick = () => {
        const d = el.querySelector(`#cvTab tr[data-p="${tr.dataset.i}"]`), ab = d.hidden; d.hidden = !ab;
        const b = tr.querySelector('b'); b.textContent = (ab ? '▾ ' : '▸ ') + b.textContent.slice(2);
      });
    }

    // ---- ponte
    const passos = [
      { rot: 'Comissão básica', curto: 'Básica', valor: S.basica }, { rot: 'Aceleradores', curto: 'Acel.', valor: S.acelerador }, { rot: 'Canvass e incentivos', curto: 'Canvass', valor: S.canvass },
      { rot: 'Bruto', valor: S.bruto, total: true }, { rot: 'Qualidade', curto: 'Qualid.', valor: S.qualidade }, { rot: 'Estornos', curto: 'Estorno', valor: S.estorno }
    ];
    if (Math.abs(S.saldo) > 0.005) passos.push({ rot: 'Saldos anteriores', curto: 'Saldos', valor: S.saldo });
    passos.push({ rot: 'Líquido', valor: S.liquido, total: true });
    G.ponte(el.querySelector('#gPonte'), passos.filter(p => p.total || Math.abs(p.valor) > 0.005), { titulo: 'ponte do bruto ao líquido' });

    // ---- por produto
    const prods = [...U.agrupar(rubs, 'produto')].map(([p, rs]) => {
      const s = resumo(rs); const a = U.soma(acs.filter(x => x.produto === p && x.movimento !== 'Só incentivo'), x => x.acessos);
      const so = U.soma(acs.filter(x => x.produto === p && x.movimento === 'Só incentivo'), x => x.acessos);
      return { p, s, a, so };
    }).sort((a, b) => b.s.liquido - a.s.liquido);
    const maxL = Math.max(...prods.map(x => Math.abs(x.s.liquido)), 1);
    el.querySelector('#tProd').innerHTML = `<table class="t cartoes"><thead><tr><th>Produto</th><th class="n">Acessos</th><th class="n">Bruto</th><th class="n">Qualidade</th><th class="n">Estornos</th><th class="n">Líquido</th><th class="n">Por acesso</th><th></th></tr></thead><tbody>
      ${prods.map(x => `<tr><td>${U.esc(nomeProd(x.p))}</td>${td(U.int(x.a) + (x.so ? ` <small style="color:var(--muted)">+${x.so} só incentivo</small>` : ''), 'Acessos')}${td(U.reais(x.s.bruto), 'Bruto')}${td(R(x.s.qualidade), 'Qualidade')}${td(R(x.s.estorno), 'Estornos')}${td('<b>' + R(x.s.liquido) + '</b>', 'Líquido')}${td(x.a ? U.reais(x.s.liquido / x.a) : '—', 'Por acesso')}<td class="n">${G.mini(x.s.liquido, maxL, x.s.liquido < 0 ? 'var(--neg)' : 'var(--s1)')}</td></tr>`).join('')}
      <tr class="total"><td>Total</td>${td(U.int(nAc), 'Acessos')}${td(U.reais(S.bruto), 'Bruto')}${td(R(S.qualidade), 'Qualidade')}${td(R(S.estorno), 'Estornos')}${td(R(S.liquido), 'Líquido')}${td(nAc ? U.reais(S.liquido / nAc) : '—', 'Por acesso')}<td></td></tr></tbody></table>`;

    // ---- rubricas (agrupadas por base)
    const bases = new Map();
    for (const r of rubs) {
      if (r.grupo === 'saldo') continue;
      if (!bases.has(r.base)) bases.set(r.base, { base: r.base, grupo: null, credito: 0, qualidade: 0, estorno: 0, acessos: 0 });
      const b = bases.get(r.base);
      if (GR()[r.grupo].credito) { b.grupo = r.grupo; b.credito += r.valor; b.acessos = Math.max(b.acessos, r.acessos); }
      else b[r.grupo] += r.valor;
    }
    const lb = [...bases.values()].map(b => ({ ...b, grupo: b.grupo || 'basica', liquido: b.credito + b.qualidade + b.estorno }));
    const ordemG = ['basica', 'acelerador', 'canvass'];
    let hr = `<table class="t cartoes"><thead><tr><th>Rubrica</th><th class="n">Acessos</th><th class="n">Crédito</th><th class="n">Qualidade</th><th class="n">Estornos</th><th class="n">Líquido</th></tr></thead><tbody>`;
    for (const g of ordemG) {
      const it = lb.filter(b => b.grupo === g).sort((a, b) => b.liquido - a.liquido);
      if (!it.length) continue;
      const t = k => U.soma(it, x => x[k]);
      hr += `<tr class="grupo" data-g="${g}"><td>▾ ${U.esc(GR()[g].nome)}</td>${td('', '')}${td(U.reais(t('credito')), 'Crédito')}${td(R(t('qualidade')), 'Qualidade')}${td(R(t('estorno')), 'Estornos')}${td(R(t('liquido')), 'Líquido')}</tr>`;
      hr += it.map(b => `<tr class="sub" data-p="${g}"><td>${U.esc(b.base)}</td>${td(U.int(b.acessos), 'Acessos')}${td(U.reais(b.credito), 'Crédito')}${td(R(b.qualidade), 'Qualidade')}${td(R(b.estorno), 'Estornos')}${td('<b>' + R(b.liquido) + '</b>', 'Líquido')}</tr>`).join('');
    }
    if (Math.abs(S.saldo) > 0.005) hr += `<tr><td>Saldos e débitos anteriores</td>${td('', '')}${td('', '')}${td('', '')}${td('', '')}${td(R(S.saldo), 'Líquido')}</tr>`;
    hr += `<tr class="total"><td>Total</td>${td('', '')}${td(U.reais(S.bruto), 'Crédito')}${td(R(S.qualidade), 'Qualidade')}${td(R(S.estorno), 'Estornos')}${td(R(S.liquido), 'Líquido')}</tr></tbody></table>`;
    const tR = el.querySelector('#tRub'); tR.innerHTML = hr;
    tR.querySelectorAll('tr.grupo').forEach(tr => tr.onclick = () => {
      const g = tr.dataset.g, fech = !tr.classList.toggle('fechado');
      tr.firstElementChild.textContent = (fech ? '▾ ' : '▸ ') + GR()[g].nome;
      tR.querySelectorAll(`tr[data-p="${g}"]`).forEach(x => x.hidden = !fech);
    });

    // ---- estornos por motivo
    const est = [...U.agrupar(rubs.filter(r => r.grupo === 'estorno'), 'motivo')].map(([m, rs]) => ({ m, n: U.soma(rs, r => r.linhas), v: U.soma(rs, r => r.valor), rec: rs[0].recuperavel })).sort((a, b) => a.v - b.v);
    el.querySelector('#tEst').innerHTML = est.length ? `<table class="t cartoes"><thead><tr><th>Motivo</th><th class="n">Lançamentos</th><th class="n">Valor</th><th>Tipo</th></tr></thead><tbody>
      ${est.map(e => `<tr><td>${U.esc(e.m)}</td>${td(U.int(e.n), 'Lançamentos')}${td(R(e.v), 'Valor')}<td data-r="Tipo">${e.rec ? '<span class="etq alerta">! Evitável</span>' : '<span class="etq cinza">Regra comercial</span>'}</td></tr>`).join('')}
      <tr class="total"><td>Total</td>${td(U.int(U.soma(est, e => e.n)), 'Lançamentos')}${td(R(S.estorno), 'Valor')}<td></td></tr></tbody></table>` : '<p class="sub">Nenhum estorno nesta competência.</p>';

    // ---- dias
    const porDia = U.agrupar(dias, 'dia'), ds = [...porDia.keys()].sort();
    if (ds.length) {
      const ini = new Date(ds[0] + 'T12:00'), fim = new Date(ds[ds.length - 1] + 'T12:00'), itens = [];
      for (let d = new Date(ini); d <= fim; d.setDate(d.getDate() + 1)) {
        const k = d.toISOString().slice(0, 10), rs = porDia.get(k) || [];
        const tot = U.soma(rs, r => r.acessos), pm = U.agrupar(rs, 'movimento');
        itens.push({ rot: String(d.getDate()), valor: tot, dica: `<b>${k.split('-').reverse().join('/')}</b><br>${tot} acesso${tot === 1 ? '' : 's'}${[...pm].map(([m, x]) => `<br>${U.esc(m)}: ${U.soma(x, r => r.acessos)}`).join('')}` });
      }
      G.barras(el.querySelector('#gDias'), itens, { altura: 220, fmt: v => v + ' acessos', titulo: 'acessos por dia' });
    } else el.querySelector('#gDias').innerHTML = '<p class="sub">Sem datas de ativação no extrato.</p>';

    // ---- planos
    const pl = [...U.agrupar(acs.filter(a => a.movimento !== 'Só incentivo' || a.produto === 'PRE-PAGO'), a => a.produto + '|' + a.plano)].map(([k, rs]) => ({ prod: rs[0].produto, plano: rs[0].plano, a: U.soma(rs, r => r.acessos), rc: U.soma(rs, r => r.receita_contratada) })).sort((a, b) => b.a - a.a);
    const totPl = U.soma(pl, x => x.a) || 1, maxPl = Math.max(...pl.map(x => x.a), 1);
    el.querySelector('#tPlanos').innerHTML = `<table class="t cartoes"><thead><tr><th>Plano</th><th>Produto</th><th class="n">Acessos</th><th class="n">Participação</th><th class="n">Valor médio contratado</th><th></th></tr></thead><tbody>
      ${pl.map(x => `<tr><td>${U.esc(U.titulo(x.plano).replace(/\bTim\b/g, 'TIM').replace(/(\d) (\d)\b/g, '$1.$2'))}</td><td data-r="Produto">${U.esc(nomeProd(x.prod))}</td>${td(U.int(x.a), 'Acessos')}${td(U.pct(x.a / totPl), 'Participação')}${td(x.rc > 0 ? U.reais(x.rc / x.a) : '—', 'Valor médio')}<td class="n">${G.mini(x.a, maxPl)}</td></tr>`).join('')}</tbody></table>`;

    // ---- evolução
    const gE = el.querySelector('#gEvo');
    if (gE) {
      const cs = [...comps].reverse().slice(-12);
      G.barras(gE, cs.map(c => { const s = resumo(ext.rubricas.filter(r => r.competencia === c && naLoja(r))); return { rot: U.compCurta(c), valor: Math.max(0, s.liquido), cor: c === F.compExt ? 'var(--s1)' : 'var(--pos-suave)', dica: `<b>${U.compLonga(c)}</b><br>Líquido ${U.reais(s.liquido)}<br>Bruto ${U.reais(s.bruto)}` }; }), { altura: 220, fmt: U.reais, fmtEixo: U.reaisCurto });
    }
    // ---- por loja
    const tL = el.querySelector('#tLojas');
    if (tL) {
      const ls = lojasExt.map(l => ({ l, s: resumo(ext.rubricas.filter(r => r.competencia === F.compExt && r.loja_id === l.id)), a: U.soma(ext.acessos.filter(a => a.competencia === F.compExt && a.loja_id === l.id && a.movimento !== 'Só incentivo'), a => a.acessos) })).sort((a, b) => b.s.liquido - a.s.liquido);
      tL.innerHTML = `<table class="t cartoes"><thead><tr><th>Loja</th><th class="n">Acessos</th><th class="n">Bruto</th><th class="n">Qualidade</th><th class="n">Estornos</th><th class="n">Líquido</th></tr></thead><tbody>
        ${ls.map(x => `<tr><td>${U.esc(x.l.nome)}</td>${td(U.int(x.a), 'Acessos')}${td(U.reais(x.s.bruto), 'Bruto')}${td(R(x.s.qualidade), 'Qualidade')}${td(R(x.s.estorno), 'Estornos')}${td('<b>' + R(x.s.liquido) + '</b>', 'Líquido')}</tr>`).join('')}</tbody></table>`;
    }
  }

  MODULOS.push({ id: 'extrato', pai: 'financeiro', nome: 'Comissão da operadora', ordem: 1, papeis: ['admin'], render });
  window.ExtratoResumo = resumo;
})();
