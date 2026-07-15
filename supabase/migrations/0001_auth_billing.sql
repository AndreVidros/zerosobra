-- Zero Sobra — Fase 3: auth + monetização (parte 1: tabelas + RLS).
-- Rodar no SQL Editor do painel Supabase. Depois rodar 0002_auth_billing_functions.sql.
--
-- Separado num arquivo próprio (sem nenhuma função com corpo $$...$$) porque
-- o editor SQL do painel Supabase tem uma proteção automática que tenta
-- detectar tabelas sem RLS e às vezes se confunde com nomes de variáveis
-- dentro de corpos de função, corrompendo o script. Rodar tabelas e funções
-- em arquivos separados evita esse problema.
--
-- Seguro rodar mais de uma vez (idempotente): tabelas usam "if not exists" e
-- as policies são recriadas via "drop ... if exists" antes de cada "create".

-- ─── profiles ──────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles: usuário vê o próprio perfil" on public.profiles;
create policy "profiles: usuário vê o próprio perfil"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles: usuário atualiza o próprio perfil" on public.profiles;
create policy "profiles: usuário atualiza o próprio perfil"
  on public.profiles for update
  using (auth.uid() = id);

-- ─── cut_plans (histórico) ─────────────────────────────────────────────────
create table if not exists public.cut_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  sheet jsonb not null,
  pieces jsonb not null,
  config jsonb not null,
  result jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.cut_plans enable row level security;

drop policy if exists "cut_plans: usuário vê os próprios planos" on public.cut_plans;
create policy "cut_plans: usuário vê os próprios planos"
  on public.cut_plans for select
  using (auth.uid() = user_id);

drop policy if exists "cut_plans: usuário insere os próprios planos" on public.cut_plans;
create policy "cut_plans: usuário insere os próprios planos"
  on public.cut_plans for insert
  with check (auth.uid() = user_id);

-- ─── usage_counters (free tier mensal) ─────────────────────────────────────
create table if not exists public.usage_counters (
  user_id uuid not null references public.profiles (id) on delete cascade,
  month_key text not null, -- formato 'YYYY-MM'
  plans_generated int not null default 0,
  primary key (user_id, month_key)
);

alter table public.usage_counters enable row level security;

drop policy if exists "usage_counters: usuário vê o próprio contador" on public.usage_counters;
create policy "usage_counters: usuário vê o próprio contador"
  on public.usage_counters for select
  using (auth.uid() = user_id);

-- Sem policy de insert/update direta: só via check_and_consume_quota()
-- (0002_auth_billing_functions.sql), pra ninguém incrementar/zerar o
-- próprio contador direto pelo client.

-- ─── subscriptions (assinatura ou pacote avulso) ───────────────────────────
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('subscription', 'package')),
  status text not null check (status in ('active', 'canceled', 'expired')),
  credits_remaining int,
  mercado_pago_id text unique,
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

drop policy if exists "subscriptions: usuário vê as próprias assinaturas" on public.subscriptions;
create policy "subscriptions: usuário vê as próprias assinaturas"
  on public.subscriptions for select
  using (auth.uid() = user_id);

-- Sem policy de insert/update: só o webhook (client admin, service role,
-- ignora RLS) escreve aqui — nenhum usuário deve poder se auto-conceder uma
-- assinatura ativa.
