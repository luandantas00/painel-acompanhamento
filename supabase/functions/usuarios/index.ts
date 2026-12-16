// Função "usuarios": cria acessos (empresário, gerente, vendedor) e gera o link para a pessoa criar a senha.
// Roda no servidor com a chave service_role (variável de ambiente do Supabase, nunca no site).
// Ações:
//   { acao: 'criar', nome, email, papel, loja_id, nome_vendas }  -> { ok, link }
//   { acao: 'link', email, tipo: 'recovery' }                     -> { ok, link }   (nova senha)
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const resp = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return resp({ ok: true });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    // quem está chamando?
    const jwt = (req.headers.get('authorization') || '').replace('Bearer ', '');
    const { data: u } = await admin.auth.getUser(jwt);
    if (!u?.user) return resp({ erro: 'Sessão inválida.' }, 401);
    const { data: eu } = await admin.from('perfis').select('*').eq('id', u.user.id).single();
    if (!eu || !eu.ativo || !['dono', 'admin'].includes(eu.papel)) return resp({ erro: 'Sem permissão.' }, 403);

    const b = await req.json();
    // endereço do painel para montar o link (SITE_URL fixo, se configurado; senão o endereço de quem chamou)
    const site = (Deno.env.get('SITE_URL') || String(b.site || '') || req.headers.get('origin') || '').replace(/[?#].*$/, '');
    const email = String(b.email || '').trim().toLowerCase();
    if (!/@/.test(email)) return resp({ erro: 'E-mail inválido.' }, 400);

    if (b.acao === 'criar') {
      if (!['admin', 'gerente', 'vendedor'].includes(b.papel)) return resp({ erro: 'Perfil inválido.' }, 400);
      if (b.papel !== 'admin' && !b.loja_id) return resp({ erro: 'Gerente e vendedor precisam de loja.' }, 400);
      // o dono da plataforma escolhe a empresa; o empresário só cria acessos na própria
      const empresa_id = eu.papel === 'dono' && b.empresa_id ? b.empresa_id : eu.empresa_id;
      if (!empresa_id) return resp({ erro: 'Escolha a empresa.' }, 400);
      if (b.loja_id) {
        const { data: l } = await admin.from('lojas').select('empresa_id').eq('id', b.loja_id).single();
        if (!l || l.empresa_id !== empresa_id) return resp({ erro: 'Loja de outra empresa.' }, 403);
      }
      const { data: g, error } = await admin.auth.admin.generateLink({ type: 'invite', email });
      if (error) return resp({ erro: error.message.includes('already') ? 'Este e-mail já tem cadastro.' : error.message }, 400);
      const { error: e2 } = await admin.from('perfis').insert({
        id: g.user.id, empresa_id, loja_id: b.loja_id || null, email, nome: b.nome, nome_vendas: b.nome_vendas || null, papel: b.papel, ativo: true,
      });
      if (e2) return resp({ erro: e2.message }, 400);
      return resp({ ok: true, link: `${site}?token=${g.properties.hashed_token}&tipo=invite` });
    }

    if (b.acao === 'link') {
      const { data: alvo } = await admin.from('perfis').select('empresa_id').eq('email', email).single();
      if (!alvo || (eu.papel !== 'dono' && alvo.empresa_id !== eu.empresa_id)) return resp({ erro: 'Usuário não encontrado.' }, 404);
      const { data: g, error } = await admin.auth.admin.generateLink({ type: 'recovery', email });
      if (error) return resp({ erro: error.message }, 400);
      return resp({ ok: true, link: `${site}?token=${g.properties.hashed_token}&tipo=recovery` });
    }
    return resp({ erro: 'Ação desconhecida.' }, 400);
  } catch (e) {
    return resp({ erro: String((e as Error).message || e) }, 500);
  }
});
