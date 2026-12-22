-- ============================================================================
-- Obras — Fase 2: Orçamento e Financeiro
-- Execute no Supabase: SQL Editor → New query → Run (ou via conexão Postgres).
-- Tabelas: obras_orcamento, obras_aditivos, obras_lancamentos.
-- Acesso: somente autenticados (RLS); anon bloqueado.
-- ============================================================================

create table if not exists public.obras_orcamento (
  id text primary key,
  empresa text not null default 'kathleen',
  obra_id text not null,
  etapa_id text,
  ordem integer not null default 1,
  codigo text,
  descricao text not null,
  categoria text,
  unidade text,
  quantidade numeric not null default 0,
  preco_unitario numeric not null default 0,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.obras_aditivos (
  id text primary key,
  empresa text not null default 'kathleen',
  obra_id text not null,
  numero integer not null default 1,
  tipo text,
  data date,
  descricao text,
  valor numeric not null default 0,
  dias integer not null default 0,
  status text,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.obras_lancamentos (
  id text primary key,
  empresa text not null default 'kathleen',
  obra_id text not null,
  etapa_id text,
  tipo text not null default 'Despesa',
  categoria text,
  descricao text not null,
  data date,
  valor numeric not null default 0,
  status text,
  forma_pagamento text,
  fornecedor text,
  documento text,
  origem text,
  medicao_id text,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.obras_lancamentos add column if not exists origem text;
alter table public.obras_lancamentos add column if not exists medicao_id text;

alter table public.obras_orcamento enable row level security;
alter table public.obras_aditivos enable row level security;
alter table public.obras_lancamentos enable row level security;

do $$
declare
  t text;
  arr text[] := array['obras_orcamento','obras_aditivos','obras_lancamentos'];
begin
  foreach t in array arr loop
    execute format('drop policy if exists "authenticated_all" on public.%I', t);
    execute format('create policy "authenticated_all" on public.%I for all to authenticated using (true) with check (true)', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('revoke all on table public.%I from anon', t);
  end loop;
end $$;

create index if not exists obras_orcamento_obra_idx on public.obras_orcamento (obra_id);
create index if not exists obras_orcamento_empresa_idx on public.obras_orcamento (empresa);
create index if not exists obras_aditivos_obra_idx on public.obras_aditivos (obra_id);
create index if not exists obras_aditivos_empresa_idx on public.obras_aditivos (empresa);
create index if not exists obras_lancamentos_obra_idx on public.obras_lancamentos (obra_id);
create index if not exists obras_lancamentos_empresa_idx on public.obras_lancamentos (empresa);
