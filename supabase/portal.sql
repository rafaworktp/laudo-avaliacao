-- ============================================================================
-- Portal público — links de acompanhamento de obra e documentos (pareceres,
-- vistorias, propostas) acessados por token, sem login.
-- Execute no Supabase: SQL Editor → New query → Run (ou via conexão Postgres).
-- Tabela: portal_links (somente autenticados escrevem); RPC obter_portal(token)
-- liberada para anon (leitura apenas do conteúdo do token).
-- ============================================================================

create table if not exists public.portal_links (
  token text primary key,
  empresa text not null default 'kathleen',
  tipo text not null,
  ref_id text,
  titulo text,
  marca text,
  subtitulo text,
  html text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.portal_links enable row level security;

drop policy if exists "authenticated_all" on public.portal_links;
create policy "authenticated_all" on public.portal_links for all to authenticated using (true) with check (true);
grant select, insert, update, delete on table public.portal_links to authenticated;
revoke all on table public.portal_links from anon;

create or replace function public.obter_portal(p_token text)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'ok', true,
    'item', jsonb_build_object(
      'token', token, 'tipo', tipo, 'titulo', titulo, 'marca', marca, 'subtitulo', subtitulo,
      'html', html, 'atualizado_em', atualizado_em
    )
  )
  from public.portal_links
  where token = p_token;
$$;

grant execute on function public.obter_portal(text) to anon, authenticated;
