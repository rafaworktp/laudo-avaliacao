-- ============================================================================
-- Módulo CEF (Caixa Econômica Federal) — acompanhamento de obras financiadas
-- PCI (Proposta de Construção Individual) + PLS (Planilha de Levantamento de Serviços)
-- Execute no Supabase: SQL Editor → New query → Run.
-- Tabela: obras_cef (um registro por obra, com proposta/custos/cronograma/pls em JSONB).
-- ============================================================================

create table if not exists public.obras_cef (
  id text primary key,
  empresa text not null default 'kathleen',
  obra_id text not null,
  proposta jsonb not null default '{}'::jsonb,
  custos jsonb not null default '{}'::jsonb,
  cronograma jsonb not null default '[]'::jsonb,
  pls jsonb not null default '[]'::jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.obras_cef enable row level security;

drop policy if exists "authenticated_all" on public.obras_cef;
create policy "authenticated_all" on public.obras_cef for all to authenticated using (true) with check (true);
grant select, insert, update, delete on table public.obras_cef to authenticated;
revoke all on table public.obras_cef from anon;

create index if not exists obras_cef_obra_idx on public.obras_cef (obra_id);
create index if not exists obras_cef_empresa_idx on public.obras_cef (empresa);
