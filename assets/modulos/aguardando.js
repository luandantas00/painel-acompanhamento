/* Módulos que dependem da base de vendas (ainda não recebida). Já registrados com perfis e lugar no menu;
   quando o leitor de vendas ficar pronto, cada render passa a montar os painéis. */
(function () {
  function tela(el, o) {
    el.innerHTML = `
      <div class="cabeca"><div><h1>${U.esc(o.titulo)}</h1><p>${U.esc(o.desc)}</p></div><span class="etq alerta">Aguardando base de vendas</span></div>
      <div class="duas">
        <section class="cartao"><h2>O que esta tela vai mostrar</h2><p class="sub">Estrutura já definida; entra no ar quando a base chegar.</p>
          <ul class="leitura">${o.mostra.map(x => `<li><span class="ic info">•</span><span>${U.esc(x)}</span></li>`).join('')}</ul></section>
        <section class="cartao"><h2>O que falta para ligar</h2><p class="sub">Material a pedir à empresa.</p>
          <ul class="leitura">${o.falta.map(x => `<li><span class="ic alerta">!</span><span>${U.esc(x)}</span></li>`).join('')}</ul></section>
      </div>`;
  }
  const BASE = 'Relatório de vendas do sistema da loja (vendedor, loja, data, produto/plano, valor), de preferência com 3 meses ou mais';

  MODULOS.push({
    id: 'vendas', nome: 'Vendas', icone: 'vendas', ordem: 1, papeis: ['admin'],
    render: el => tela(el, {
      titulo: 'Vendas por indicador', desc: 'Visão do empresário: resultado de cada indicador por loja, com meta, projeção e histórico.',
      mostra: ['Realizado, projeção do mês e meta por indicador (Controle, Pós, Fibra, Pré, Migração, Portabilidade, Upgrade, DACC, Meu TIM)',
        'Aparelho e chip: quantidade, receita e ticket médio por loja', 'Ranking de lojas e vendedores, com variação sobre o mês anterior',
        'Evolução mensal e mapa loja × indicador', 'Cruzamento com o extrato TIM: quanto da venda virou comissão'],
      falta: [BASE, 'Metas por indicador e loja (se já existirem)', 'Calendário de dias úteis da empresa (feriados locais)']
    })
  });
  MODULOS.push({
    id: 'equipe', nome: 'Acompanhamento', icone: 'equipe', ordem: 2, papeis: ['admin', 'gerente', 'vendedor'],
    render: el => tela(el, {
      titulo: App.papel === 'vendedor' ? 'Minha meta' : 'Acompanhamento da equipe',
      desc: App.papel === 'vendedor' ? 'Seu resultado do mês, simples e direto.' : 'Visão simples para gerentes e vendedores: ritmo do mês por indicador.',
      mostra: ['Meta, realizado e quanto falta por dia útil, por indicador', 'Gerente vê a própria loja e cada vendedor; vendedor vê só o próprio resultado',
        'Recado automático: no ritmo, atenção ou abaixo', 'Feito primeiro para o celular'],
      falta: [BASE, 'Lista de vendedores com a loja de cada um', 'Metas por vendedor (ou regra para dividir a meta da loja)']
    })
  });
  MODULOS.push({
    id: 'comissao', nome: () => App.papel === 'vendedor' ? 'Minha comissão' : 'Comissão', icone: 'comissao', ordem: 4, papeis: ['admin', 'gerente', 'vendedor'],
    render: el => tela(el, {
      titulo: App.papel === 'vendedor' ? 'Minha comissão' : 'Comissão dos vendedores',
      desc: 'Visibilidade restrita: cada vendedor vê só a própria comissão. A restrição é feita no banco, não só na tela.',
      mostra: ['Comissão prevista do mês, por indicador, com faixas e travas', 'Simulador: "se eu vender mais X, quanto ganho"',
        'Empresário vê todos e o custo total de comissão; gerente vê a própria loja (opcional)', 'Fechamento mensal salvo, para conferência'],
      falta: [BASE, 'Regra de comissão dos vendedores (percentuais, faixas, metas, travas)', 'Manual de comissionamento da TIM (para a conferência do extrato)']
    })
  });
})();
