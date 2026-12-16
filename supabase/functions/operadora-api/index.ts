// Função "operadora-api": busca dados na API da operadora (TIM) e grava no banco no MESMO formato
// da importação por arquivo (tabelas extrato_* e, depois, vendas_dia). Pode rodar agendada (cron do Supabase).
//
// ESTADO: esqueleto. Falta a documentação da API (endereços, autenticação, formato da resposta).
//
// Segredos (Supabase > Edge Functions > Secrets), NUNCA no site:
//   OPERADORA_API_URL     endereço base da API
//   OPERADORA_API_TOKEN   token/credencial
//   (se for OAuth: OPERADORA_CLIENT_ID e OPERADORA_CLIENT_SECRET)
//
// Chamada: POST { empresa_id, competencia: 'AAAA-MM' }  (ou sem corpo, para todas as empresas com API ligada)
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

Deno.serve(async (req) => {
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const base = Deno.env.get('OPERADORA_API_URL'), token = Deno.env.get('OPERADORA_API_TOKEN');
  if (!base || !token) return new Response(JSON.stringify({ erro: 'API da operadora ainda não configurada.' }), { status: 501 });

  const { empresa_id, competencia } = await req.json().catch(() => ({}));

  // 1) Buscar na API (exemplo — ajustar quando a documentação chegar)
  // const r = await fetch(`${base}/comissao?competencia=${competencia}`, { headers: { Authorization: `Bearer ${token}` } });
  // const linhas = await r.json();

  // 2) Converter para o formato do adaptador (o mesmo de assets/adaptadores/tim-extrato.js):
  //    blocos por CNPJ do PDV e competência, com { resumo, rubricas, acessos, dias }.
  //    Telefone/contrato do cliente só são usados em memória para contar acessos únicos.

  // 3) Para cada bloco: achar a loja pelo CNPJ, apagar o que existir de (loja, competencia) nas tabelas
  //    extrato_* e inserir de novo — exatamente como a tela Importar dados faz.

  return new Response(JSON.stringify({ ok: false, aviso: 'Esqueleto: aguardando documentação da API.', empresa_id, competencia }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
