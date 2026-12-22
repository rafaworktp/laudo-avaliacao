-- ============================================================================
-- Compras, cotações (mapa comparativo), estoque e importação de NF-e (XML)
-- Execute no Supabase: SQL Editor → New query → Run (ou via conexão Postgres).
-- Tabelas: obras_compras, obras_estoque.
-- Acesso: somente autenticados (RLS); anon bloqueado.
-- ============================================================================

create table if not exists public.obras_compras (
  id text primary key,
  empresa text not null default 'kathleen',
  obra_id text,
  descricao text not null,
  categoria text,
  unidade text,
  quantidade numeric not null default 1,
  estoque boolean not null default true,
  data date,
  status text not null default 'Cotação',
  fornecedores jsonb not null default '[]'::jsonb,
  fornecedor_escolhido text,
  valor_aprovado numeric,
  itens jsonb not null default '[]'::jsonb,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.obras_estoque (
  id text primary key,
  empresa text not null default 'kathleen',
  obra_id text,
  descricao text not null,
  unidade text,
  quantidade numeric not null default 0,
  minimo numeric not null default 0,
  local text,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.obras_compras enable row level security;
alter table public.obras_estoque enable row level security;

do $$
declare
  t text;
  arr text[] := array['obras_compras','obras_estoque'];
begin
  foreach t in array arr loop
    execute format('drop policy if exists "authenticated_all" on public.%I', t);
    execute format('create policy "authenticated_all" on public.%I for all to authenticated using (true) with check (true)', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('revoke all on table public.%I from anon', t);
  end loop;
end $$;

create index if not exists obras_compras_empresa_idx on public.obras_compras (empresa);
create index if not exists obras_compras_obra_idx on public.obras_compras (obra_id);
create index if not exists obras_estoque_empresa_idx on public.obras_estoque (empresa);
create index if not exists obras_estoque_obra_idx on public.obras_estoque (obra_id);
