-- ============================================================================
-- Obras / Vistorias — Tarefas e pendências (punch list)
-- Execute no Supabase: SQL Editor → New query → Run (ou via conexão Postgres).
-- Tabela: obras_tarefas (tarefas de obra e pendências geradas por vistorias).
-- Acesso: somente autenticados (RLS); anon bloqueado.
-- ============================================================================

create table if not exists public.obras_tarefas (
  id text primary key,
  empresa text not null default 'kathleen',
  obra_id text,
  vistoria_id text,
  titulo text not null,
  descricao text,
  responsavel text,
  prazo date,
  prioridade text,
  status text not null default 'Pendente',
  origem text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.obras_tarefas enable row level security;

drop policy if exists "authenticated_all" on public.obras_tarefas;
create policy "authenticated_all" on public.obras_tarefas for all to authenticated using (true) with check (true);
grant select, insert, update, delete on table public.obras_tarefas to authenticated;
revoke all on table public.obras_tarefas from anon;

create index if not exists obras_tarefas_empresa_idx on public.obras_tarefas (empresa);
create index if not exists obras_tarefas_obra_idx on public.obras_tarefas (obra_id);
create index if not exists obras_tarefas_vistoria_idx on public.obras_tarefas (vistoria_id);
