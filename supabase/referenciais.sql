-- ============================================================================
-- Banco de comparáveis — polos valorizantes/desvalorizantes (mapa)
-- Os comparáveis em si continuam na tabela `comparaveis` já existente.
-- Execute no Supabase: SQL Editor → New query → Run (ou via conexão Postgres).
-- Tabela: polos. Acesso: somente autenticados (RLS); anon bloqueado.
-- ============================================================================

create table if not exists public.polos (
  id text primary key,
  empresa text not null default 'kathleen',
  nome text not null,
  tipo text,
  lat numeric,
  lon numeric,
  raio numeric,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.polos enable row level security;

drop policy if exists "authenticated_all" on public.polos;
create policy "authenticated_all" on public.polos for all to authenticated using (true) with check (true);
grant select, insert, update, delete on table public.polos to authenticated;
revoke all on table public.polos from anon;

create index if not exists polos_empresa_idx on public.polos (empresa);
