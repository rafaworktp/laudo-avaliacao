-- ============================================================================
-- Qualidade — FVS/FVM, não conformidades e plano de manutenção (NBR 5674)
-- Execute no Supabase: SQL Editor → New query → Run (ou via conexão Postgres).
-- Tabelas: obras_fvs, obras_nao_conformidades, plano_manutencao.
-- Acesso: somente autenticados (RLS); anon bloqueado.
-- ============================================================================

create table if not exists public.obras_fvs (
  id text primary key,
  empresa text not null default 'kathleen',
  obra_id text,
  tipo text,
  servico text,
  etapa_id text,
  data date,
  responsavel text,
  itens jsonb not null default '[]'::jsonb,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.obras_nao_conformidades (
  id text primary key,
  empresa text not null default 'kathleen',
  obra_id text,
  fvs_id text,
  descricao text not null,
  local text,
  responsavel text,
  prazo date,
  status text not null default 'Aberta',
  acao_corretiva text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.plano_manutencao (
  id text primary key,
  empresa text not null default 'kathleen',
  cliente_id text,
  imovel_id text,
  vistoria_id text,
  sistema text,
  atividade text not null,
  periodicidade text,
  responsavel text,
  ultima_execucao date,
  proxima_execucao date,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.obras_fvs enable row level security;
alter table public.obras_nao_conformidades enable row level security;
alter table public.plano_manutencao enable row level security;

do $$
declare
  t text;
  arr text[] := array['obras_fvs','obras_nao_conformidades','plano_manutencao'];
begin
  foreach t in array arr loop
    execute format('drop policy if exists "authenticated_all" on public.%I', t);
    execute format('create policy "authenticated_all" on public.%I for all to authenticated using (true) with check (true)', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('revoke all on table public.%I from anon', t);
  end loop;
end $$;

create index if not exists obras_fvs_empresa_idx on public.obras_fvs (empresa);
create index if not exists obras_fvs_obra_idx on public.obras_fvs (obra_id);
create index if not exists obras_nc_empresa_idx on public.obras_nao_conformidades (empresa);
create index if not exists obras_nc_obra_idx on public.obras_nao_conformidades (obra_id);
create index if not exists plano_manutencao_empresa_idx on public.plano_manutencao (empresa);
create index if not exists plano_manutencao_vistoria_idx on public.plano_manutencao (vistoria_id);
