-- ============================================================================
-- Portal público — links de acompanhamento e documentos (pareceres,
-- vistorias, propostas) acessados por token, sem login.
-- Inclui assinatura eletrônica simples das partes no portal.
-- Execute no Supabase: SQL Editor → New query → Run (ou via conexão Postgres).
-- Tabela: portal_links (somente autenticados escrevem); RPCs obter_portal(token)
-- e assinar_portal(token, nome, cpf, hash) liberadas para anon.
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
  assinaturas jsonb not null default '[]'::jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.portal_links add column if not exists assinaturas jsonb not null default '[]'::jsonb;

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
      'html', html, 'assinaturas', assinaturas, 'atualizado_em', atualizado_em
    )
  )
  from public.portal_links
  where token = p_token;
$$;

create or replace function public.assinar_portal(p_token text, p_nome text, p_cpf text, p_hash text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_assin jsonb;
  v_nome text := left(coalesce(nullif(trim(p_nome), ''), 'Signatário'), 120);
  v_cpf text := left(coalesce(p_cpf, ''), 20);
  v_hash text := left(coalesce(p_hash, ''), 80);
begin
  update public.portal_links
     set assinaturas = assinaturas || jsonb_build_array(jsonb_build_object('nome', v_nome, 'cpf', v_cpf, 'hash', v_hash, 'data', now())),
         atualizado_em = now()
   where token = p_token
  returning assinaturas into v_assin;
  if v_assin is null then
    return jsonb_build_object('ok', false, 'erro', 'link não encontrado');
  end if;
  return jsonb_build_object('ok', true, 'assinaturas', v_assin);
end;
$$;

grant execute on function public.obter_portal(text) to anon, authenticated;
grant execute on function public.assinar_portal(text, text, text, text) to anon, authenticated;
