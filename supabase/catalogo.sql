-- ============================================================================
-- Obras — Catálogo de composições (próprias, SINAPI, CUB, SBC)
-- Execute no Supabase: SQL Editor → New query → Run (ou via conexão Postgres).
-- Tabela: obras_catalogo (catálogo global do escritório, reutilizado no orçamento).
-- Acesso: somente autenticados (RLS); anon bloqueado.
-- ============================================================================

create table if not exists public.obras_catalogo (
  id text primary key,
  empresa text not null default 'kathleen',
  codigo text,
  descricao text not null,
  categoria text,
  unidade text,
  preco_unitario numeric not null default 0,
  fonte text,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.obras_catalogo enable row level security;
alter table public.obras_catalogo add column if not exists insumos jsonb not null default '[]'::jsonb;

drop policy if exists "authenticated_all" on public.obras_catalogo;
create policy "authenticated_all" on public.obras_catalogo for all to authenticated using (true) with check (true);
grant select, insert, update, delete on table public.obras_catalogo to authenticated;
revoke all on table public.obras_catalogo from anon;

create index if not exists obras_catalogo_empresa_idx on public.obras_catalogo (empresa);
