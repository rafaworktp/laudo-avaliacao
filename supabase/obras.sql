-- ============================================================================
-- Fase 1 — Módulo Obras (cronograma, diário de obra/RDO e medições)
-- Execute no Supabase: SQL Editor → New query → Run (ou via conexão Postgres).
-- Tabelas: obras_etapas, obras_rdo, obras_medicoes.
-- Acesso: somente autenticados (RLS); anon bloqueado.
-- ============================================================================

create table if not exists public.obras_etapas (
  id text primary key,
  empresa text not null default 'kathleen',
  obra_id text not null,
  ordem integer not null default 1,
  nome text not null,
  peso numeric,
  valor numeric,
  data_inicio date,
  data_fim date,
  pct_executado numeric not null default 0,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.obras_rdo (
  id text primary key,
  empresa text not null default 'kathleen',
  obra_id text not null,
  data date,
  clima text,
  equipe text,
  equipamentos text,
  atividades text,
  ocorrencias text,
  fotos jsonb not null default '[]'::jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.obras_medicoes (
  id text primary key,
  empresa text not null default 'kathleen',
  obra_id text not null,
  numero integer not null default 1,
  data date,
  itens jsonb not null default '[]'::jsonb,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.obras_etapas enable row level security;
alter table public.obras_rdo enable row level security;
alter table public.obras_medicoes enable row level security;

do $$
declare
  t text;
  arr text[] := array['obras_etapas','obras_rdo','obras_medicoes'];
begin
  foreach t in array arr loop
    execute format('drop policy if exists "authenticated_all" on public.%I', t);
    execute format('create policy "authenticated_all" on public.%I for all to authenticated using (true) with check (true)', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('revoke all on table public.%I from anon', t);
  end loop;
end $$;

create index if not exists obras_etapas_obra_idx on public.obras_etapas (obra_id);
create index if not exists obras_etapas_empresa_idx on public.obras_etapas (empresa);
create index if not exists obras_rdo_obra_idx on public.obras_rdo (obra_id);
create index if not exists obras_rdo_empresa_idx on public.obras_rdo (empresa);
create index if not exists obras_medicoes_obra_idx on public.obras_medicoes (obra_id);
create index if not exists obras_medicoes_empresa_idx on public.obras_medicoes (empresa);
