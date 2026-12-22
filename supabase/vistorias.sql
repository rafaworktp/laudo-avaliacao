-- ============================================================================
-- Módulo Vistorias e Inspeções
-- Execute no Supabase: SQL Editor → New query → Run (ou via conexão Postgres).
-- Tabela: vistorias (checklist, patologias e fotos com GPS em JSONB).
-- Acesso: somente autenticados (RLS); anon bloqueado.
-- ============================================================================

create table if not exists public.vistorias (
  id text primary key,
  empresa text not null default 'kathleen',
  cliente_id text,
  imovel_id text,
  obra_id text,
  tipo text,
  data date,
  endereco text,
  responsavel text,
  parecer text,
  observacoes text,
  itens jsonb not null default '[]'::jsonb,
  patologias jsonb not null default '[]'::jsonb,
  fotos jsonb not null default '[]'::jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.vistorias add column if not exists norma text;
alter table public.vistorias add column if not exists nivel text;
alter table public.vistorias add column if not exists anamnese text;
alter table public.vistorias add column if not exists documentos text;
alter table public.vistorias add column if not exists manutencao text;
alter table public.vistorias enable row level security;

drop policy if exists "authenticated_all" on public.vistorias;
create policy "authenticated_all" on public.vistorias for all to authenticated using (true) with check (true);
grant select, insert, update, delete on table public.vistorias to authenticated;
revoke all on table public.vistorias from anon;

create index if not exists vistorias_empresa_idx on public.vistorias (empresa);
create index if not exists vistorias_cliente_idx on public.vistorias (cliente_id);
create index if not exists vistorias_obra_idx on public.vistorias (obra_id);
