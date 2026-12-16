/* Configuração pública do painel.
   - Com supabaseUrl e supabaseAnonKey vazios, o painel roda em MODO DEMONSTRAÇÃO:
     os dados ficam só neste navegador e qualquer e-mail entra (escolhendo o perfil).
   - Com os dois preenchidos, usa o Supabase (login real + regras de acesso no banco).
   - A chave "anon" é pública por desenho. NUNCA coloque aqui a chave service_role
     nem o token da API da operadora (esses ficam só nas funções do Supabase).
   - Aumente "versao" a cada publicação para furar o cache dos navegadores. */
window.APP_CONFIG = {
  nome: "Painel de Acompanhamento",          // nome do app; o nome da empresa vem do banco (Cadastros > Empresa)
  subtitulo: "Gestão comercial e financeira para revendas",
  operadora: "TIM",
  supabaseUrl: "https://khiboajdwdorstxaycya.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtoaWJvYWpkd2RvcnN0eGF5Y3lhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0MjgxMjgsImV4cCI6MjExMzAwNDEyOH0.nLe7IovZbgoXZ4Ba2UKvLYDfQ0oBObujTscr6L5yo3I",
  versao: "2026-12-16-6"
};
