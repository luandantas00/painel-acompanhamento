-- =====================================================================
-- Painel (operadora TIM) — estrutura do banco no Supabase
-- Rodar uma vez no SQL Editor de um projeto NOVO (separado de qualquer outro painel).
-- Regras de acesso (RLS) por empresa e por perfil:
--   dono     = dono da plataforma (vê e mexe em todas as empresas)
--   admin    = empresário (tudo da própria empresa)
--   gerente  = só a própria loja; sem financeiro
--   vendedor = só o próprio resultado e a própria comissão
-- Nenhuma tabela guarda nome, CPF ou telefone de cliente.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- empresas, lojas, perfis ----------
create table if not exists empresas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  operadora text not null default 'TIM',
  criado_em timestamptz not null default now()
);

create table if not exists lojas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  nome text not null,
  cidade text,
  cnpj text,
  codigo_operadora text,
  ativa boolean not null default true
);
create index if not exists lojas_empresa on lojas(empresa_id);

create table if not exists perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  empresa_id uuid references empresas(id) on delete cascade,   -- nulo só para o dono da plataforma
  loja_id uuid references lojas(id) on delete set null,
  email text,
  nome text,
  nome_vendas text,                                            -- como o vendedor aparece no relatório de vendas
  papel text not null check (papel in ('dono','admin','gerente','vendedor')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- ---------- funções de apoio às regras ----------
create or replace function meu_papel() returns text language sql stable security definer set search_path = public as
$$ select papel from perfis where id = auth.uid() and ativo $$;
create or replace function minha_empresa() returns uuid language sql stable security definer set search_path = public as
$$ select empresa_id from perfis where id = auth.uid() and ativo $$;
create or replace function minha_loja() returns uuid language sql stable security definer set search_path = public as
$$ select loja_id from perfis where id = auth.uid() and ativo $$;
-- é gestão (dono ou empresário) desta empresa?
create or replace function e_gestao(emp uuid) returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select papel = 'dono' or (papel = 'admin' and empresa_id = emp) from perfis where id = auth.uid() and ativo), false) $$;
revoke execute on function meu_papel(), minha_empresa(), minha_loja(), e_gestao(uuid) from public, anon;
grant execute on function meu_papel(), minha_empresa(), minha_loja(), e_gestao(uuid) to authenticated;

-- ---------- catálogo por empresa ----------
create table if not exists indicadores (
  empresa_id uuid not null references empresas(id) on delete cascade,
  codigo text not null,
  nome text not null,
  grupo text,
  produto_extrato text,
  ordem int not null default 99,
  ativo boolean not null default true,
  regra jsonb,                                  -- reservado para regras de comissão/meta do indicador
  primary key (empresa_id, codigo)
);

create table if not exists categorias (
  empresa_id uuid not null references empresas(id) on delete cascade,
  codigo text not null,
  nome text not null,
  tipo text not null check (tipo in ('entrada','saida')),
  dre text not null check (dre in ('receita','deducao','custo','despesa','financeiro','fora')),
  ordem numeric not null default 99,
  ativo boolean not null default true,
  primary key (empresa_id, codigo)
);

create table if not exists config (
  empresa_id uuid not null references empresas(id) on delete cascade,
  chave text not null,
  valor jsonb,
  primary key (empresa_id, chave)
);

-- ---------- extrato da operadora (agregado) ----------
create table if not exists extrato_importacoes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  loja_id uuid not null references lojas(id) on delete cascade,
  competencia text not null,                    -- AAAA-MM (mês da venda)
  arquivo text, cod_espelho text, dt_referencia date,
  linhas int, acessos int, bruto numeric(14,2), liquido numeric(14,2),
  diagnostico jsonb,                            -- unitários por plano e safra dos estornos (sem dado de cliente)
  importado_em timestamptz default now(), importado_por text,
  unique (empresa_id, loja_id, competencia)
);
create table if not exists extrato_rubricas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  loja_id uuid not null references lojas(id) on delete cascade,
  competencia text not null,
  produto text, tipo text, rubrica text, base text,
  grupo text check (grupo in ('basica','acelerador','canvass','qualidade','estorno','saldo')),
  motivo text, recuperavel boolean default false, contabilizacao text,
  linhas int, acessos int, valor numeric(14,2)
);
create index if not exists extrato_rubricas_k on extrato_rubricas(empresa_id, loja_id, competencia);
create table if not exists extrato_acessos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  loja_id uuid not null references lojas(id) on delete cascade,
  competencia text not null,
  produto text, plano text, movimento text, acessos int, receita_contratada numeric(14,2)
);
create index if not exists extrato_acessos_k on extrato_acessos(empresa_id, loja_id, competencia);
create table if not exists extrato_dias (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  loja_id uuid not null references lojas(id) on delete cascade,
  competencia text not null,
  dia date, produto text, movimento text, acessos int
);
create index if not exists extrato_dias_k on extrato_dias(empresa_id, loja_id, competencia);

-- ---------- caixa da loja (agregado) ----------
create table if not exists caixa_dias (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  loja_id uuid not null references lojas(id) on delete cascade,
  dia date not null,
  arquivo text, movimentos int,
  saldo_anterior numeric(14,2), creditos numeric(14,2), debitos numeric(14,2), total_caixa numeric(14,2),
  vendas numeric(14,2), devolucoes numeric(14,2),
  importado_em timestamptz default now(),
  unique (empresa_id, loja_id, dia)
);
create table if not exists caixa_itens (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  loja_id uuid not null references lojas(id) on delete cascade,
  dia date not null,
  tipo text,                                    -- grupo | modalidade | cartao | operacao
  nome text, qtd numeric, valor numeric(14,2)
);
create index if not exists caixa_itens_k on caixa_itens(empresa_id, loja_id, dia);

-- ---------- lançamentos financeiros ----------
create table if not exists lancamentos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  loja_id uuid references lojas(id) on delete set null,
  data date not null,                           -- dia do pagamento/recebimento (fluxo de caixa)
  competencia text,                             -- AAAA-MM (DRE)
  categoria text not null,
  descricao text,
  valor numeric(14,2) not null check (valor >= 0),
  status text not null default 'realizado' check (status in ('realizado','previsto')),
  origem text,
  criado_em timestamptz default now()
);
create index if not exists lancamentos_k on lancamentos(empresa_id, data);

-- ---------- equipe (vendedores e gerentes de loja; não precisam ter acesso ao painel) ----------
create table if not exists vendedores (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  loja_id uuid references lojas(id) on delete set null,
  login text,                                   -- código da pessoa nos sistemas da operadora (ex.: T3794186)
  nome text not null,
  cargo text,
  perfil_id uuid references perfis(id) on delete set null,   -- se a pessoa também tem acesso ao painel
  ativo boolean not null default true
);
create index if not exists vendedores_k on vendedores(empresa_id, loja_id);

-- ---------- vendas (pronto para quando o relatório chegar) ----------
create table if not exists vendas_dia (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  loja_id uuid not null references lojas(id) on delete cascade,
  dia date not null,
  vendedor text,                                -- nome como vem no relatório
  vendedor_id uuid,                             -- vendedores.id (ligado pelo nome ou login)
  indicador text not null,                      -- CONTROLE, POS, MIGRACAO, FIBRA, PRE, CHIP, APARELHO…
  movimento text,                               -- Ativação, Portabilidade, Migração, Dependente, Venda, Devolução
  plano text, modelo text,
  qtd numeric not null default 0,
  receita numeric(14,2) not null default 0,     -- valor cobrado na loja
  receita_contratada numeric(14,2) default 0,   -- mensalidade dos planos vendidos
  custo numeric(14,2) default 0,
  app numeric default 0,                        -- itens vendidos pelo APP TIM Vendas
  esim numeric default 0,
  arquivo text
);
create index if not exists vendas_dia_k on vendas_dia(empresa_id, loja_id, dia);

create table if not exists metas (
  empresa_id uuid not null references empresas(id) on delete cascade,
  competencia text not null,
  loja_id uuid references lojas(id) on delete cascade,
  vendedor_id uuid references vendedores(id) on delete cascade,   -- nulo = meta da loja
  indicador text not null,
  qtd numeric, receita numeric(14,2),
  unique nulls not distinct (empresa_id, competencia, loja_id, vendedor_id, indicador)
);

-- comissão calculada por vendedor e mês (o vendedor só lê a própria linha)
create table if not exists comissao_vendedor (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  loja_id uuid references lojas(id) on delete set null,
  vendedor_id uuid not null references vendedores(id) on delete cascade,
  competencia text not null,
  detalhe jsonb,                                -- por indicador: qtd, meta, faixa, valor
  total numeric(14,2),
  fechado boolean not null default false,
  atualizado_em timestamptz default now(),
  unique (empresa_id, vendedor_id, competencia)
);

-- =====================================================================
-- RLS
-- =====================================================================
alter table empresas enable row level security;
alter table lojas enable row level security;
alter table perfis enable row level security;
alter table indicadores enable row level security;
alter table categorias enable row level security;
alter table config enable row level security;
alter table extrato_importacoes enable row level security;
alter table extrato_rubricas enable row level security;
alter table extrato_acessos enable row level security;
alter table extrato_dias enable row level security;
alter table caixa_dias enable row level security;
alter table caixa_itens enable row level security;
alter table lancamentos enable row level security;
alter table vendas_dia enable row level security;
alter table vendedores enable row level security;
alter table metas enable row level security;
alter table comissao_vendedor enable row level security;

-- empresas: membro lê a sua; dono tudo
create policy empresas_ler on empresas for select to authenticated using (meu_papel() = 'dono' or id = minha_empresa());
create policy empresas_dono on empresas for all to authenticated using (meu_papel() = 'dono') with check (meu_papel() = 'dono');
-- empresário pode renomear a própria empresa (nome que aparece no painel)
create policy empresas_admin_nome on empresas for update to authenticated using (e_gestao(id)) with check (e_gestao(id));

-- lojas: todos da empresa leem; gestão escreve
create policy lojas_ler on lojas for select to authenticated using (meu_papel() = 'dono' or empresa_id = minha_empresa());
create policy lojas_gestao on lojas for all to authenticated using (e_gestao(empresa_id)) with check (e_gestao(empresa_id));

-- perfis: cada um lê o próprio; gestão lê/edita os da empresa (criação só pela função "usuarios")
create policy perfis_proprio on perfis for select to authenticated using (id = auth.uid());
create policy perfis_gestao_ler on perfis for select to authenticated using (e_gestao(empresa_id));
create policy perfis_gerente_ler on perfis for select to authenticated using (meu_papel() = 'gerente' and loja_id = minha_loja());
create policy perfis_gestao_editar on perfis for update to authenticated
  using (e_gestao(empresa_id) and papel <> 'dono') with check (e_gestao(empresa_id) and papel <> 'dono');

-- catálogo: todos da empresa leem; gestão escreve
create policy ind_ler on indicadores for select to authenticated using (meu_papel() = 'dono' or empresa_id = minha_empresa());
create policy ind_gestao on indicadores for all to authenticated using (e_gestao(empresa_id)) with check (e_gestao(empresa_id));
create policy cat_gestao on categorias for all to authenticated using (e_gestao(empresa_id)) with check (e_gestao(empresa_id));
create policy cfg_gestao on config for all to authenticated using (e_gestao(empresa_id)) with check (e_gestao(empresa_id));

-- financeiro (extrato, caixa, lançamentos): só gestão
create policy ext_imp on extrato_importacoes for all to authenticated using (e_gestao(empresa_id)) with check (e_gestao(empresa_id));
create policy ext_rub on extrato_rubricas for all to authenticated using (e_gestao(empresa_id)) with check (e_gestao(empresa_id));
create policy ext_ac on extrato_acessos for all to authenticated using (e_gestao(empresa_id)) with check (e_gestao(empresa_id));
create policy ext_dia on extrato_dias for all to authenticated using (e_gestao(empresa_id)) with check (e_gestao(empresa_id));
create policy cx_dia on caixa_dias for all to authenticated using (e_gestao(empresa_id)) with check (e_gestao(empresa_id));
create policy cx_it on caixa_itens for all to authenticated using (e_gestao(empresa_id)) with check (e_gestao(empresa_id));
create policy lanc on lancamentos for all to authenticated using (e_gestao(empresa_id)) with check (e_gestao(empresa_id));

-- equipe: gestão tudo; gerente lê a própria loja; vendedor lê o próprio registro
create policy vend_gestao on vendedores for all to authenticated using (e_gestao(empresa_id)) with check (e_gestao(empresa_id));
create policy vend_gerente on vendedores for select to authenticated using (meu_papel() = 'gerente' and loja_id = minha_loja());
create policy vend_proprio on vendedores for select to authenticated using (perfil_id = auth.uid());

-- vendas e metas: gestão tudo; gerente a própria loja; vendedor só as próprias linhas
create policy vendas_gestao on vendas_dia for all to authenticated using (e_gestao(empresa_id)) with check (e_gestao(empresa_id));
create policy vendas_gerente on vendas_dia for select to authenticated using (meu_papel() = 'gerente' and loja_id = minha_loja());
create policy vendas_vendedor on vendas_dia for select to authenticated using (meu_papel() = 'vendedor' and vendedor_id in (select id from vendedores where perfil_id = auth.uid()));
create policy metas_gestao on metas for all to authenticated using (e_gestao(empresa_id)) with check (e_gestao(empresa_id));
create policy metas_gerente on metas for select to authenticated using (meu_papel() = 'gerente' and loja_id = minha_loja());
create policy metas_vendedor on metas for select to authenticated using (meu_papel() = 'vendedor' and (vendedor_id in (select id from vendedores where perfil_id = auth.uid()) or (vendedor_id is null and loja_id = minha_loja())));

-- comissão: gestão tudo; vendedor SÓ a própria (gerente não lê — liberar aqui se a empresa quiser)
create policy com_gestao on comissao_vendedor for all to authenticated using (e_gestao(empresa_id)) with check (e_gestao(empresa_id));
create policy com_vendedor on comissao_vendedor for select to authenticated using (vendedor_id in (select id from vendedores where perfil_id = auth.uid()));

-- =====================================================================
-- Carga inicial de uma empresa nova (troque o nome) — indicadores e plano de contas padrão.
-- O dono da plataforma: crie o usuário em Authentication > Users e depois:
--   insert into perfis (id, papel, email, nome) values ('<uuid do auth.users>', 'dono', 'seu@email', 'Seu nome');
-- =====================================================================
create or replace function semear_empresa(emp uuid) returns void language sql security definer set search_path = public as $$
  insert into indicadores (empresa_id, codigo, nome, grupo, produto_extrato, ordem) values
    (emp,'CONTROLE','Controle','Móvel','CONTROLE',1),(emp,'POS','Pós / Black','Móvel','POS-PAGO',2),
    (emp,'FIBRA','Fibra','Residencial','BANDA LARGA',3),(emp,'PRE','Pré-pago','Móvel','PRE-PAGO',4),
    (emp,'MIGRACAO','Migração Pré → Controle','Móvel',null,5),(emp,'PORTAB','Portabilidade','Serviços',null,6),
    (emp,'UPGRADE','Upgrade','Serviços',null,7),(emp,'DACC','Débito automático','Serviços',null,8),
    (emp,'MEUTIM','Meu TIM','Serviços',null,9),(emp,'APARELHO','Aparelho','Loja',null,10),
    (emp,'CHIP','Chip','Loja',null,11),(emp,'ACESSORIO','Acessório','Loja',null,12)
  on conflict do nothing;
  insert into categorias (empresa_id, codigo, nome, tipo, dre, ordem) values
    (emp,'1.1','Comissão da operadora','entrada','receita',11),(emp,'1.2','Venda de aparelhos','entrada','receita',12),
    (emp,'1.3','Venda de chip','entrada','receita',13),(emp,'1.4','Venda de acessórios','entrada','receita',14),
    (emp,'1.5','Outras receitas','entrada','receita',15),(emp,'2.1','Impostos sobre a receita','saida','deducao',21),
    (emp,'3.1','Custo dos aparelhos vendidos','saida','custo',31),(emp,'3.2','Custo de chip e acessórios','saida','custo',32),
    (emp,'4.1','Salários e encargos','saida','despesa',41),(emp,'4.2','Comissão de vendedores','saida','despesa',42),
    (emp,'4.3','Aluguel e condomínio','saida','despesa',43),(emp,'4.4','Energia, água e internet','saida','despesa',44),
    (emp,'4.5','Marketing','saida','despesa',45),(emp,'4.6','Sistemas e tarifas','saida','despesa',46),
    (emp,'4.7','Contabilidade','saida','despesa',47),(emp,'4.8','Outras despesas','saida','despesa',48),
    (emp,'5.1','Taxas de cartão e juros','saida','financeiro',51),(emp,'6.1','Retirada dos sócios','saida','fora',61),
    (emp,'6.2','Investimentos','saida','fora',62),(emp,'6.3','Empréstimos recebidos','entrada','fora',63)
  on conflict do nothing;
$$;
revoke execute on function semear_empresa(uuid) from public, anon, authenticated;

-- dono da plataforma cria uma empresa nova já com indicadores e plano de contas
create or replace function criar_empresa(nome_empresa text) returns uuid language plpgsql security definer set search_path = public as $$
declare novo uuid;
begin
  if coalesce(meu_papel(), '') <> 'dono' then raise exception 'Só o dono da plataforma cria empresas.'; end if;
  insert into empresas (nome) values (trim(nome_empresa)) returning id into novo;
  perform semear_empresa(novo);
  return novo;
end $$;
revoke execute on function criar_empresa(text) from public, anon;
grant execute on function criar_empresa(text) to authenticated;

-- valor do extrato por dia de ativação e plano (sem dado de cliente): atribui comissão e estorno ao vendedor
create table if not exists extrato_safra (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  loja_id uuid not null references lojas(id) on delete cascade,
  competencia text not null,
  dia date, plano text, familia text, grupo text, recuperavel boolean default false, linhas int, acessos int, valor numeric(14,2)
);
create index if not exists extrato_safra_k on extrato_safra(empresa_id, loja_id, competencia);
alter table extrato_safra enable row level security;
drop policy if exists ext_safra on extrato_safra;
create policy ext_safra on extrato_safra for all to authenticated using (e_gestao(empresa_id)) with check (e_gestao(empresa_id));

-- gerente e vendedor podem LER as regras de comissão e os parâmetros (dias úteis) da própria empresa
drop policy if exists cfg_leitura on config;
create policy cfg_leitura on config for select to authenticated using (empresa_id = minha_empresa() and chave in ('parametros', 'comissao_regras'));
