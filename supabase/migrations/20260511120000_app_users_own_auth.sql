-- Autenticação própria (sem Supabase Auth): tabela app_users + FKs.
-- O app Next.js usa apenas SUPABASE_SERVICE_ROLE_KEY no servidor e filtra por user_id.
--
-- ATENÇÃO: trunca categories, transactions e budgets para trocar FK de auth.users → app_users.
-- Se precisar preservar dados, migre user_ids para app_users antes e remova o TRUNCATE.

truncate table public.budgets, public.transactions, public.categories cascade;

create table public.app_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create index app_users_email_lower_idx on public.app_users (lower(email));

alter table public.categories drop constraint if exists categories_user_id_fkey;
alter table public.transactions drop constraint if exists transactions_user_id_fkey;
alter table public.budgets drop constraint if exists budgets_user_id_fkey;

alter table public.categories
  add constraint categories_user_id_fkey
  foreign key (user_id) references public.app_users (id) on delete cascade;

alter table public.transactions
  add constraint transactions_user_id_fkey
  foreign key (user_id) references public.app_users (id) on delete cascade;

alter table public.budgets
  add constraint budgets_user_id_fkey
  foreign key (user_id) references public.app_users (id) on delete cascade;

drop policy if exists "categories_select_own" on public.categories;
drop policy if exists "categories_insert_own" on public.categories;
drop policy if exists "categories_update_own" on public.categories;
drop policy if exists "categories_delete_own" on public.categories;

drop policy if exists "transactions_select_own" on public.transactions;
drop policy if exists "transactions_insert_own" on public.transactions;
drop policy if exists "transactions_update_own" on public.transactions;
drop policy if exists "transactions_delete_own" on public.transactions;

drop policy if exists "budgets_select_own" on public.budgets;
drop policy if exists "budgets_insert_own" on public.budgets;
drop policy if exists "budgets_update_own" on public.budgets;
drop policy if exists "budgets_delete_own" on public.budgets;

revoke all on table public.categories from anon, authenticated;
revoke all on table public.transactions from anon, authenticated;
revoke all on table public.budgets from anon, authenticated;

grant all on table public.categories to service_role;
grant all on table public.transactions to service_role;
grant all on table public.budgets to service_role;

alter table public.app_users enable row level security;

revoke all on table public.app_users from anon, authenticated;
grant all on table public.app_users to service_role;
