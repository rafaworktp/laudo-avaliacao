-- ============================================================================
-- Plataforma de engenharia — Fase 0 (cadastros compartilhados)
-- Execute no Supabase: Dashboard → SQL Editor → New query → Run.
-- Tabelas: clientes, imoveis, obras, documentos.
-- Acesso: somente usuários autenticados (RLS); anon não lê nem grava.
-- Todas as tabelas têm a coluna "empresa" (tenant) para o futuro multi-tenant.
-- ============================================================================

create table if not exists public.clientes (
  id text primary key,
  empresa text not null default 'kathleen',
  nome text not null,
  tipo text,
  documento text,
  email text,
  telefone text,
  cep text,
  endereco text,
  cidade text,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.imoveis (
  id text primary key,
  empresa text not null default 'kathleen',
  cliente_id text,
  apelido text not null,
  tipo text,
  cep text,
  endereco text,
  bairro text,
  cidade text,
  uf text,
  cib text,
  matricula text,
  area_terreno numeric,
  area_construida numeric,
  latitude numeric,
  longitude numeric,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.obras (
  id text primary key,
  empresa text not null default 'kathleen',
  cliente_id text,
  imovel_id text,
  nome text not null,
  tipo text,
  status text,
  endereco text,
  valor_contratado numeric,
  data_inicio date,
  data_fim date,
  responsavel text,
  art text,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.documentos (
  id text primary key,
  empresa text not null default 'kathleen',
  cliente_id text,
  imovel_id text,
  obra_id text,
  tipo text,
  nome text not null,
  numero text,
  data date,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Row Level Security: somente autenticados
alter table public.clientes enable row level security;
alter table public.imoveis enable row level security;
alter table public.obras enable row level security;
alter table public.documentos enable row level security;

do $$
declare
  t text;
  arr text[] := array['clientes','imoveis','obras','documentos'];
begin
  foreach t in array arr loop
    execute format('drop policy if exists "authenticated_all" on public.%I', t);
    execute format('create policy "authenticated_all" on public.%I for all to authenticated using (true) with check (true)', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('revoke all on table public.%I from anon', t);
  end loop;
end $$;

-- Índices úteis
create index if not exists clientes_empresa_idx on public.clientes (empresa);
create index if not exists imoveis_empresa_idx on public.imoveis (empresa);
create index if not exists imoveis_cliente_idx on public.imoveis (cliente_id);
create index if not exists obras_empresa_idx on public.obras (empresa);
create index if not exists obras_cliente_idx on public.obras (cliente_id);
create index if not exists documentos_empresa_idx on public.documentos (empresa);
