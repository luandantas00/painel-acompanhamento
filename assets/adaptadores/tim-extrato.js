/* Adaptador: extrato de comissão da TIM ("espelho", CSV separado por ponto e vírgula).
   Entrada: texto do CSV. Saída: blocos agregados por loja (CNPJ do PDV) e competência.
   O número da linha do cliente (GSM) é usado só aqui, em memória, para contar acessos únicos;
   não é devolvido nem gravado. Quando a API da operadora estiver ligada, ela deve devolver
   o mesmo formato (ver supabase/functions/operadora-api). */
(function () {
  function separar(linha) {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < linha.length; i++) {
      const c = linha[i];
      if (c === '"') { if (q && linha[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if (c === ';' && !q) { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur);
    return out;
  }

  const OBRIG = ['produto', 'valorpagar', 'desc_tipocomissao', 'ano', 'mes'];

  /* CSV (texto) ou planilha (matriz de células do Excel, 1ª linha = cabeçalho) — mesmo layout do espelho */
  function lerExtratoTIM(entrada) {
    let cabRaw, linhasRaw;
    if (Array.isArray(entrada)) {
      const M = entrada.filter(r => r && r.some(c => String(c == null ? '' : c).trim()));
      if (M.length < 2) throw new Error('Planilha vazia.');
      cabRaw = M[0].map(c => String(c == null ? '' : c)); linhasRaw = M.slice(1).map(r => r.map(c => c == null ? '' : String(c)));
    } else {
      const linhas = String(entrada).replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
      if (linhas.length < 2) throw new Error('Arquivo vazio.');
      cabRaw = separar(linhas[0]); linhasRaw = linhas.slice(1).map(separar);
    }
    const cab = cabRaw.map(U.norm);
    const ix = {}; cab.forEach((c, i) => { if (c && ix[c] == null) ix[c] = i; });
    const falta = OBRIG.filter(c => ix[c] == null);
    if (falta.length) throw new Error('Não parece um extrato de comissão da TIM (faltam as colunas: ' + falta.join(', ') + ').');
    const col = (r, n) => (ix[n] == null ? '' : String(r[ix[n]] == null ? '' : r[ix[n]]).trim());

    const blocos = new Map();
    for (const r of linhasRaw) {
      if (r.length < 5) continue;
      const mes = U.MESES.indexOf(U.norm(col(r, 'mes'))) + 1 || parseInt(col(r, 'mes'), 10);
      const ano = parseInt(col(r, 'ano'), 10);
      if (!mes || !ano) continue;
      const competencia = `${ano}-${String(mes).padStart(2, '0')}`;
      const cnpj = (col(r, 'cnpj_pdv') || col(r, 'cnpj_parceiro')).replace(/\D/g, '');
      const k = cnpj + '|' + competencia;
      if (!blocos.has(k)) blocos.set(k, {
        cnpj, competencia, custcode: col(r, 'custcode'), cidade: U.titulo(col(r, 'info1')), razao: col(r, 'rzsocial'),
        grupo_economico: col(r, 'grupo_economico'), cod_espelho: col(r, 'cod_espelho'), dt_referencia: U.dataBR(col(r, 'dt_referencia')),
        linhas: [], ignoradas: 0
      });
      const b = blocos.get(k);
      const desc = col(r, 'desc_tipocomissao');
      const cl = CATALOGO.classificarRubrica(desc);
      b.linhas.push({
        produto: col(r, 'produto') || 'SEM PRODUTO', tipo: col(r, 'tipocomissao'), desc, ...cl,
        contab: col(r, 'contabilizacao'), plano: col(r, 'plano') || '—', gsm: col(r, 'gsm'),
        dia: U.dataBR(col(r, 'dt_ativacao')), valor: U.num(col(r, 'valorpagar')), receita: U.num(col(r, 'receita contratada'))
      });
    }
    if (!blocos.size) throw new Error('Nenhuma linha válida encontrada no extrato.');
    return [...blocos.values()].map(agregar);
  }

  function agregar(b) {
    const L = b.linhas;
    // rubricas
    const rub = new Map();
    for (const x of L) {
      const k = [x.produto, x.desc, x.contab].join('|');
      if (!rub.has(k)) rub.set(k, { produto: x.produto, tipo: x.tipo, rubrica: x.desc, base: x.base, grupo: x.grupo, motivo: x.motivo, recuperavel: x.recuperavel, contabilizacao: x.contab, linhas: 0, valor: 0, _g: new Set() });
      const r = rub.get(k); r.linhas++; r.valor += x.valor; if (x.gsm) r._g.add(x.gsm);
    }
    const rubricas = [...rub.values()].map(r => { const { _g, ...o } = r; o.acessos = _g.size; o.valor = Math.round(o.valor * 100) / 100; return o; });

    // acessos: um por número que recebeu crédito no mês
    const porGsm = new Map();
    for (const x of L) {
      if (!x.gsm || !CATALOGO.GRUPOS_RUBRICA[x.grupo].credito || x.valor <= 0) continue;
      if (!porGsm.has(x.gsm)) porGsm.set(x.gsm, { produto: x.produto, plano: x.plano, mov: null, dia: null, receita: 0 });
      const g = porGsm.get(x.gsm);
      if (x.grupo === 'basica' && !g.mov) {
        const t = U.norm(x.tipo);
        g.mov = t.includes('migra') ? 'Migração' : t.includes('fibra') ? 'Instalação fibra' : 'Ativação';
        g.dia = x.dia; g.produto = x.produto; g.plano = x.plano;
      }
      g.receita = Math.max(g.receita, x.receita || 0);
    }
    const ac = new Map(), dias = new Map();
    for (const g of porGsm.values()) {
      const mov = g.mov || 'Só incentivo';
      const k = [g.produto, g.plano, mov].join('|');
      if (!ac.has(k)) ac.set(k, { produto: g.produto, plano: g.plano, movimento: mov, acessos: 0, receita_contratada: 0 });
      const a = ac.get(k); a.acessos++; a.receita_contratada += g.receita;
      if (g.mov && g.dia) {
        const kd = [g.dia, g.produto, mov].join('|');
        if (!dias.has(kd)) dias.set(kd, { dia: g.dia, produto: g.produto, movimento: mov, acessos: 0 });
        dias.get(kd).acessos++;
      }
    }
    const credito = U.soma(rubricas.filter(r => CATALOGO.GRUPOS_RUBRICA[r.grupo].credito), r => r.valor);
    const resumo = {
      bruto: credito,
      qualidade: U.soma(rubricas.filter(r => r.grupo === 'qualidade'), r => r.valor),
      estorno: U.soma(rubricas.filter(r => r.grupo === 'estorno'), r => r.valor),
      saldo: U.soma(rubricas.filter(r => r.grupo === 'saldo'), r => r.valor),
      liquido: U.soma(rubricas, r => r.valor),
      acessos: [...porGsm.values()].filter(g => g.mov).length,
      linhas: L.length
    };
    // ---- diagnóstico pelas regras (só números, sem dado de cliente)
    const R = CATALOGO.REGRAS_TIM, moda = arr => { const c = new Map(); arr.forEach(v => c.set(v, (c.get(v) || 0) + 1)); return [...c].sort((a, b) => b[1] - a[1])[0]; };
    const unit = new Map();
    for (const x of L) {
      if (x.contab && !U.norm(x.contab).includes('comissao do mes')) continue;
      if (x.valor <= 0 || !['basica', 'acelerador'].includes(x.grupo) || /instala/i.test(x.desc)) continue;
      const k = x.grupo + '|' + x.plano;
      if (!unit.has(k)) unit.set(k, { grupo: x.grupo, produto: x.produto, plano: x.plano, vals: [] });
      unit.get(k).vals.push(Math.round(x.valor * 100) / 100);
    }
    const unitarios = [...unit.values()].map(u => {
      const [v, n] = moda(u.vals), ref = R.referencia[R.familia(u.plano)];
      return { grupo: u.grupo, produto: u.produto, plano: u.plano, unitario: v, acessos: u.vals.length, referencia: ref || null, fator: ref ? Math.round(v / ref * 1000) / 1000 : null };
    });
    // safra (mês de ativação) dos estornos
    const est = new Map();
    for (const x of L) if (x.grupo === 'estorno' && x.dia) {
      const k = x.dia.slice(0, 7) + '|' + (x.motivo || 'Outros');
      if (!est.has(k)) est.set(k, { mes: x.dia.slice(0, 7), motivo: x.motivo || 'Outros', linhas: 0, valor: 0 });
      const e = est.get(k); e.linhas++; e.valor += x.valor;
    }
    // unitários de cada canvass/incentivo (faixa paga por acesso)
    const cv = new Map();
    for (const x of L) {
      if (x.grupo !== 'canvass' || x.valor <= 0) continue;
      if (!cv.has(x.base)) cv.set(x.base, []);
      cv.get(x.base).push(Math.round(x.valor * 100) / 100);
    }
    const canvass = [...cv].map(([base, vs]) => ({ base, linhas: vs.length, min: Math.min(...vs), max: Math.max(...vs), moda: moda(vs)[0], soma: Math.round(U.soma(vs) * 100) / 100 }));
    const diagnostico = { canvass, unitarios, estornos_safra: [...est.values()].map(e => ({ ...e, valor: Math.round(e.valor * 100) / 100 })) };

    // safra: valor por dia de ativação × plano × família × grupo (sem número de cliente) — serve para atribuir ao vendedor
    const sf = new Map();
    for (const x of L) {
      const t = U.norm(x.tipo), pr = U.norm(x.produto);
      const fam = t.includes('migra') ? 'MIGRACAO' : pr.includes('banda') || t.includes('fibra') ? 'FIBRA' : pr.includes('pos') ? 'POS' : pr.includes('pre') ? 'PRE' : pr.includes('controle') ? 'CONTROLE' : 'OUTROS';
      const k = [x.dia || '', x.plano, fam, x.grupo, x.recuperavel ? 1 : 0].join('|');
      if (!sf.has(k)) sf.set(k, { dia: x.dia || null, plano: x.plano, familia: fam, grupo: x.grupo, recuperavel: !!x.recuperavel, linhas: 0, valor: 0, _g: new Set() });
      const o = sf.get(k); o.linhas++; o.valor += x.valor; if (x.gsm) o._g.add(x.gsm);
    }
    const safra = [...sf.values()].map(o => { const { _g, ...r } = o; r.acessos = _g.size; r.valor = Math.round(r.valor * 100) / 100; return r; });

    return {
      diagnostico, safra,
      cnpj: b.cnpj, competencia: b.competencia, custcode: b.custcode, cidade: b.cidade, razao: b.razao,
      grupo_economico: b.grupo_economico, cod_espelho: b.cod_espelho, dt_referencia: b.dt_referencia,
      resumo, rubricas, acessos: [...ac.values()], dias: [...dias.values()]
    };
  }

  window.ADAPTADORES = window.ADAPTADORES || {};
  window.ADAPTADORES.timExtrato = { ler: lerExtratoTIM };
})();
