-- ============================================================================
-- Escritório — Propostas comerciais, catálogo de serviços e conversão em
-- obra/contrato com geração de recebíveis (honorários).
-- Execute no Supabase: SQL Editor → New query → Run (ou via conexão Postgres).
-- Tabelas: propostas, escritorio_servicos; coluna proposta_id em honorarios.
-- Acesso: somente autenticados (RLS); anon bloqueado.
-- ============================================================================

create table if not exists public.propostas (
  id text primary key,
  empresa text not null default 'kathleen',
  cliente_id text,
  obra_id text,
  numero text,
  titulo text not null,
  descricao text,
  data date,
  validade date,
  status text not null default 'Rascunho',
  itens jsonb not null default '[]'::jsonb,
  parcelas jsonb not null default '[]'::jsonb,
  observacoes text,
  convertida boolean not null default false,
  convertida_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.escritorio_servicos (
  id text primary key,
  empresa text not null default 'kathleen',
  nome text not null,
  categoria text,
  unidade text,
  preco_unitario numeric not null default 0,
  descricao text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.honorarios add column if not exists proposta_id text;
alter table public.obras_lancamentos add column if not exists compra_id text;

alter table public.propostas enable row level security;
alter table public.escritorio_servicos enable row level security;

do $$
declare
  t text;
  arr text[] := array['propostas','escritorio_servicos'];
begin
  foreach t in array arr loop
    execute format('drop policy if exists "authenticated_all" on public.%I', t);
    execute format('create policy "authenticated_all" on public.%I for all to authenticated using (true) with check (true)', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('revoke all on table public.%I from anon', t);
  end loop;
end $$;

create index if not exists propostas_empresa_idx on public.propostas (empresa);
create index if not exists propostas_cliente_idx on public.propostas (cliente_id);
create index if not exists escritorio_servicos_empresa_idx on public.escritorio_servicos (empresa);
