-- ============================================================================
-- Financeiro do escritório — honorários, propostas, contratos, notas e recibos
-- Execute no Supabase: SQL Editor → New query → Run (ou via conexão Postgres).
-- Tabela: honorarios. Também acrescenta a coluna validade em documentos.
-- Acesso: somente autenticados (RLS); anon bloqueado.
-- ============================================================================

create table if not exists public.honorarios (
  id text primary key,
  empresa text not null default 'kathleen',
  cliente_id text,
  obra_id text,
  tipo text,
  numero text,
  descricao text not null,
  valor numeric not null default 0,
  data_emissao date,
  data_vencimento date,
  status text not null default 'Pendente',
  forma_pagamento text,
  data_pagamento date,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.honorarios enable row level security;

drop policy if exists "authenticated_all" on public.honorarios;
create policy "authenticated_all" on public.honorarios for all to authenticated using (true) with check (true);
grant select, insert, update, delete on table public.honorarios to authenticated;
revoke all on table public.honorarios from anon;

create index if not exists honorarios_empresa_idx on public.honorarios (empresa);
create index if not exists honorarios_cliente_idx on public.honorarios (cliente_id);
create index if not exists honorarios_obra_idx on public.honorarios (obra_id);

-- Controle de validade dos documentos (ART/RRT, certidões, contratos etc.)
alter table public.documentos add column if not exists validade date;
