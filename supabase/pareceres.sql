-- ============================================================================
-- Laudos — métodos avançados e pareceres (Evolutivo, Rural NBR 14653-3, PTAM)
-- Execute no Supabase: SQL Editor → New query → Run (ou via conexão Postgres).
-- Tabela: pareceres (dados do cálculo e dos comparáveis em JSONB).
-- Acesso: somente autenticados (RLS); anon bloqueado.
-- ============================================================================

create table if not exists public.pareceres (
  id text primary key,
  empresa text not null default 'kathleen',
  tipo text not null,
  titulo text,
  cliente_id text,
  imovel_id text,
  data_base date,
  responsavel text,
  valor numeric,
  dados jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.pareceres enable row level security;

drop policy if exists "authenticated_all" on public.pareceres;
create policy "authenticated_all" on public.pareceres for all to authenticated using (true) with check (true);
grant select, insert, update, delete on table public.pareceres to authenticated;
revoke all on table public.pareceres from anon;

create index if not exists pareceres_empresa_idx on public.pareceres (empresa);
create index if not exists pareceres_cliente_idx on public.pareceres (cliente_id);
create index if not exists pareceres_imovel_idx on public.pareceres (imovel_id);
