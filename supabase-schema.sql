-- Caixa Pessoal: estrutura do banco de dados
-- Rode este script uma única vez em: Supabase > SQL Editor > New query > Run.

-- Configurações de cada pessoa (contas, cartões, categorias, limites, metas, recorrências)
create table if not exists public.profiles (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  settings   jsonb not null,
  updated_at timestamptz not null default now()
);

-- Movimentações, agrupadas por mês (uma linha por pessoa e por mês)
create table if not exists public.months (
  user_id    uuid not null references auth.users(id) on delete cascade,
  month      text not null check (month ~ '^[0-9]{4}-[0-9]{2}$'),
  tx         jsonb not null default '[]'::jsonb check (jsonb_typeof(tx) = 'array'),
  updated_at timestamptz not null default now(),
  primary key (user_id, month)
);

-- Segurança: cada pessoa só lê e altera as próprias linhas
alter table public.profiles enable row level security;
alter table public.months   enable row level security;

drop policy if exists "dono le e altera o proprio perfil" on public.profiles;
create policy "dono le e altera o proprio perfil" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "dono le e altera os proprios meses" on public.months;
create policy "dono le e altera os proprios meses" on public.months
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Visitantes sem login não acessam nada
revoke all on public.profiles from anon;
revoke all on public.months   from anon;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.months   to authenticated;
