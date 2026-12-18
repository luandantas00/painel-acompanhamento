# Painel de Acompanhamento (TIM) — documento de passagem

Projeto do Luan Sadraque Dantas. Primeiro cliente: a empresa de um amigo (Azzurra Telecom, revenda TIM, Vitória da Conquista/BA).
A ideia é fornecer o mesmo painel a outros empresários: o nome do app é fixo ("Painel de Acompanhamento", em config.js) e o nome de cada empresa vem do banco (Cadastros > Empresa), aparecendo no menu e no topo.
Mesmo molde do Painel Unificado da LIGCEL, mas **totalmente separado** dele: outro repositório, outro projeto Supabase e outro e-mail de administrador.

## Arquitetura

Site estático (JavaScript puro, sem build) + Supabase (login e banco). Pensado para trocar peças sem mexer no resto:

```
index.html            carrega os arquivos na ordem, com ?v=versao (fura cache)
config.js             nome, operadora, Supabase (vazio = modo demonstração), versao
assets/
  tema.css            identidade visual (só variáveis no topo)
  catalogo.js         utilitários + regras da operadora (indicadores, plano de contas, classificação das rubricas)
  db.js               camada de dados: motor "demo" (navegador) e motor "supabase" com a mesma interface
  graficos.js         gráficos em SVG (barras, divergente, ponte, linha) com dica ao passar o mouse
  adaptadores/        UM LEITOR POR FONTE — trocar de operadora/sistema = trocar aqui
    tim-extrato.js    extrato de comissão TIM (CSV "espelho") -> blocos agregados por loja/competência
    caixa.js          RelMovimentoCaixa.xls do sistema da loja -> totais do dia + itens agregados
    vendas.js         AGUARDANDO arquivo de exemplo (formato de saída já definido no comentário)
  modulos/            telas; cada uma se registra em window.MODULOS com os perfis que podem ver
    dados.js          leitura com cache (Dados.extrato(), Dados.caixa()…) + carregarXLSX()
    extrato.js        Financeiro > Comissão da operadora
    fluxo.js          Financeiro > Fluxo de caixa
    dre.js            Financeiro > DRE
    lancamentos.js    Financeiro > Lançamentos (com planilha modelo)
    importar.js       Importar dados (prévia antes de gravar; reimportar substitui)
    cadastros.js      Lojas, Acessos, Indicadores, Plano de contas, Parâmetros
    aguardando.js     Vendas, Acompanhamento e Comissão (esperando a base de vendas)
  app.js              casca: login, topo com módulos, subabas, rotas (#modulo/subaba), avisos
supabase/
  schema.sql          tabelas + regras de acesso (RLS) + semear_empresa()
  functions/usuarios        cria acessos e gera link de convite/nova senha
  functions/operadora-api   esqueleto da integração por API (aguardando documentação)
```

Layout (pedido do Luan, 13/12): menu lateral vertical estilo aplicativo, em azul próximo ao da operadora (variáveis --lat-1/2/3 em tema.css), com o nome da empresa logo abaixo do nome do app; subdivisões de cada módulo em abas (pílulas) dentro da tela; barra superior com trilha (módulo › subaba) e nome da empresa. No celular o menu vira gaveta (botão ☰) e as tabelas viram cartões. Tema claro e escuro. Sem logotipo da operadora: o ícone é genérico.

## Perfis

| Perfil | Vê |
|---|---|
| dono (Luan) | tudo, todas as empresas |
| admin = Empresário | tudo da empresa: vendas, financeiro, comissão de todos, importação, cadastros |
| gerente | Acompanhamento da própria loja (financeiro bloqueado no banco) |
| vendedor | só o próprio resultado e a própria comissão (bloqueado no banco, não só na tela) |

## Bases recebidas (dez/2026)

- **relatorio.csv** — extrato de comissão TIM, competência jul/2026, gerado em 07/12/2026, 1.137 linhas, 1 PDV (CNPJ …0003-39).
  Líquido R$ 21.572,75 = R$ 29.304,71 de comissão do mês − R$ 4.718,06 de qualidade − R$ 3.013,90 de estornos (conferido contra o arquivo).
  Colunas de nome/CPF do cliente vêm vazias. `info4` traz 2 nomes de pessoa (vendedor? responsável?) — **a confirmar**; hoje não é usado.
  "Canvass PDV B" (R$ 7.418,03, 25% do bruto) vem com produto vazio: aparece como "Bônus da loja (sem produto)".
- **RelMovimentoCaixa.xls** — fechamento de caixa de um dia (11 vendas de chip, R$ 180,02, saldo do caixa R$ 29.311,18).
  **Não traz a data**: ela é informada na importação (sugestão = data do arquivo). Traz nome e CPF de cliente, que são ignorados.

## Regras decididas

- Só números agregados no banco. O telefone (GSM) do extrato é usado em memória para contar acessos únicos e descartado.
- Reimportar mesma loja + competência (extrato) ou mesma loja + dia (caixa) substitui.
- Loja do extrato = CNPJ do PDV; loja do caixa = cidade no título "CAIXA …". Se não achar, a prévia propõe criar a loja.
- Rubricas do extrato: básica, aceleradores, canvass (créditos); qualidade e estornos (descontos); saldos anteriores.
  Estorno por "DOC COM ANOMALIA" ou "DOC NAO ENVIADA NO PRAZO" = evitável; downgrade e penalidade = regra comercial.
- DRE por competência: comissão entra no mês do extrato (mês da venda). Lançamentos da categoria 1.1 (recebimento da comissão) ficam fora do DRE para não contar em dobro.
  Não lançar vendas à mão em loja que importa o caixa (contaria duas vezes).
- Fluxo de caixa pela data: créditos e débitos do caixa + lançamentos. Botão "Lançar como previsão" cria a entrada prevista da comissão de cada extrato.

## Banco de dados (produção) — já criado em 16/12/2026

- Supabase, conta "AutoGestão" (plano gratuito), projeto **painel-acompanhamento** (ref `khiboajdwdorstxaycya`, região São Paulo). O projeto `autogestao-oficina` foi **pausado** para liberar a vaga do plano gratuito (os dados dele continuam guardados; reativar pelo painel do Supabase quando precisar, desde que outro seja pausado).
- Estrutura aplicada (`supabase/schema.sql`, migração `estrutura_inicial`), função `usuarios` publicada, empresa **Azzurra Telecom** criada com indicadores e plano de contas.
- `config.js` já aponta para o projeto (só a chave pública "anon"). A prévia no Claude usa uma cópia do config sem Supabase (modo demonstração), porque a página de prévia não pode acessar servidores externos.
- **Plataforma para vários clientes**: um banco só; cada empresa separada pelas regras de acesso. O dono (Luan) tem o módulo **Plataforma**: cria empresas, entra em uma por vez e gera o convite do empresário de cada uma. O empresário cria gerentes e vendedores em Cadastros › Acessos.

### Primeiro acesso (dono)
1. Supabase › Authentication › Users › Add user › Create new user: e-mail e senha do Luan, marcar "Auto Confirm User".
2. Passar o e-mail para o Claude ligar como dono (SQL: `insert into perfis (id, email, nome, papel) select id, email, 'Luan', 'dono' from auth.users where email = '…';`).
3. Authentication › Sign In / Providers › Email: desligar "Allow new users to sign up" (só entra por convite).

### Publicar o site
GitHub Pages: repositório próprio, enviar o conteúdo da pasta (index.html na raiz), Settings › Pages › branch main, pasta /. A cada versão nova, subir os arquivos alterados (o `config.js` traz o número da versão para furar o cache).

## Pendências

- Demonstrativo de vendas dos outros meses e das lojas Itapetinga e Itabuna; metas por loja/indicador (tabela metas já existe; falta a tela de lançamento).
- RO vigente de 2026 (os recebidos são de mar/2025) e carta meta mensal → conferência das faixas de acelerador e canvass.
- Regra de comissão dos vendedores.
- Extratos de outros meses e outras lojas; 5 a 10 dias de caixa para validar o leitor.
- Documentação e credenciais da API (a própria TIM fornece) → completar `functions/operadora-api`.
- Confirmar o que é o campo `info4` do extrato.
- Alíquota de impostos (Cadastros > Parâmetros) e despesas fixas (Lançamentos) para o DRE ficar completo.
- Página "Esqueci a senha" (hoje o empresário gera o link pela função `usuarios`, ação `link`).


## Novidades 16/12/2026 (v4)
- **Acompanhamento diário**: cartões por indicador (realizado, meta, atingimento, projeção, variação mês/ano), matriz dia × indicador, tabelas por loja e por vendedor com meta e %, drive diário por vendedor **com seletor de produto** (total de planos, Controle, Pós, Migração, Chip etc.), qualidade da venda e histórico do ano em gráficos de linha com números.
- **Cadastros › Metas**: meta por loja e por vendedor, por indicador; copiar do mês anterior; dividir a meta da loja entre os vendedores.
- **Visão financeira**: evolução mensal em linhas; "Remuneração em detalhe" com oportunidades (documentação, qualidade, APP TIM Vendas, Meu TIM, débito automático, acelerador), tabela mês a mês por tipo e um gráfico de linha por tipo.
- **Celular**: títulos quebram linha, colunas de nomes fixas ao rolar tabelas, cores fixas por indicador.

## Novidades 16/12/2026 (v5) — Acompanhamento diário comercial
O módulo agora tem três telas:
- **Painel do mês**: base da variação (projeção contra o mês fechado ou real até o mesmo dia), ordenação (ranking, % de atingimento, nome), um cartão por indicador e a **Abertura por indicador**: clique no indicador para abrir por loja e na loja para ver os vendedores. Colunas: real, projeção, meta, % de atingimento, variação do mês, variação do ano, acumulado do ano e necessidade por dia.
- **Venda diária e conversão**: escolha loja e indicador; barras por dia com média e meta do dia; conversão em plano (planos ÷ linhas vendidas), portabilidade, migração, APP TIM Vendas, eSIM e ticket por loja e vendedor; drive diário por vendedor; histórico do ano.
- **Metas do vendedor** (o vendedor só vê esta, com o nome "Minha meta"): todas as lojas, abre a loja e escolhe o vendedor; "Se seguir assim" (projeção ÷ meta) ou "Como estou hoje" (real ÷ meta); um cartão por indicador com meta por dia, ritmo e quanto falta por dia.
- O vendedor é ligado ao acesso dele em Cadastros › Equipe (campo de acesso do vendedor).

## Novidades 17/12/2026 — receita e estorno por vendedor
O extrato da TIM não traz o vendedor. Na importação o painel guarda o valor por dia de ativação e plano (tabela `extrato_safra`, sem dado de cliente) e cruza com o relatório de vendas: o valor vai para quem vendeu aquele plano naquele dia; se mais de um vendeu, divide pela quantidade. Estorno vai para quem fez a venda original.
Na Visão financeira: toque na loja (Faturamento por loja) ou no item de desconto para abrir por vendedor; tabela "Receita por vendedor" com bruto, qualidade, estornos, líquido, % da loja, % do total, R$ por plano, variação do mês, do ano e acumulado.
Extratos importados antes desta versão precisam ser importados de novo para abrir por vendedor.

## Novidades 17/12/2026 (2) — metas no formato da carta da TIM
- Cadastros › Metas: por loja, no formato da carta de metas (Gross, Receita contratada, Portabilidade, Pré com recarga × Pós, Controle, Dados, Fixo, Pré, TIM Casa Internet, Live TIM/Fibra, Upgrade), para a loja e cada vendedor; soma dos vendedores x loja; botão **Importar carta de metas (Excel)** (identifica a loja pelo código BSCS e casa os nomes da carta com a equipe).
- Indicadores extras guardados na tabela `metas`: `PORTAB:<produto>`, `RECARGA:PRE`, `CORP:<produto>`, `CONEXAO:<produto>`; a receita contratada vai na coluna `receita`.
- Acompanhamento: linha **Faturamento (receita contratada)** e **Portabilidade**; quadro do **acelerador de atingimento** (multiplicador pela faixa da meta total de faturamento e gross mínimo de 80% por produto); cartões de faturamento e portabilidade nas metas do vendedor.
- Parâmetro: migração pré → controle conta na meta de Controle (padrão ligado, como na carta da TIM).

## Novidades 17/12/2026 (4) — módulo Comissão
- Regra da empresa (planilha Comissão Vendedor): receita gerada = qtd × franquia TNE da família do plano (pré R$ 30); atingimento = receita ÷ meta de receita do vendedor (Cadastros › Metas; sem meta usa a meta padrão); faixas 80% → 1% da franquia e R$ 0,50/pré, 100% → 2% e R$ 1,00, 120% → 3% e R$ 1,20. Fibra: R$ 30 ao vendedor e R$ 20 ao gerente por fibra da loja.
- Abas: Visão gerencial (KPIs, insights automáticos e comissão por vendedor), Comissão do vendedor / Minha comissão, Simulador do empresário (receita do mês dividida pela média por serviço, loja e vendedor; pode gravar como meta) e Regras (tudo editável, gravado em config "comissao_regras").
- Política `cfg_leitura`: gerente e vendedor leem "parametros" e "comissao_regras".
