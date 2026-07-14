-- Zero Sobra — Fase 3: auth + monetização.
-- Rodar no SQL Editor do painel Supabase do projeto (Project > SQL Editor).

-- ─── profiles ──────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: usuário vê o próprio perfil"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles: usuário atualiza o próprio perfil"
  on public.profiles for update
  using (auth.uid() = id);

-- Cria a linha em profiles automaticamente quando alguém se cadastra.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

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

create policy "cut_plans: usuário vê os próprios planos"
  on public.cut_plans for select
  using (auth.uid() = user_id);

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

create policy "usage_counters: usuário vê o próprio contador"
  on public.usage_counters for select
  using (auth.uid() = user_id);

-- Sem policy de insert/update direta: só via check_and_consume_quota() abaixo,
-- pra ninguém incrementar/zerar o próprio contador direto pelo client.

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

create policy "subscriptions: usuário vê as próprias assinaturas"
  on public.subscriptions for select
  using (auth.uid() = user_id);

-- Sem policy de insert/update: só o webhook (client admin, service role,
-- ignora RLS) escreve aqui — nenhum usuário deve poder se auto-conceder uma
-- assinatura ativa.

-- ─── check_and_consume_quota: única função que decide se libera um plano ───
-- Ordem de prioridade: assinatura ativa (ilimitado) > pacote avulso com
-- créditos (consome 1) > free tier mensal (até p_free_limit). Atômica —
-- todo o "conferir + consumir" acontece numa transação só.
create or replace function public.check_and_consume_quota(p_month_key text, p_free_limit int default 3)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_has_sub boolean;
  v_package_id uuid;
  v_monthly_count int;
begin
  select exists (
    select 1 from public.subscriptions
    where user_id = auth.uid()
      and type = 'subscription'
      and status = 'active'
      and (current_period_end is null or current_period_end > now())
  ) into v_has_sub;

  if v_has_sub then
    return jsonb_build_object('allowed', true, 'reason', 'subscription');
  end if;

  select id into v_package_id
  from public.subscriptions
  where user_id = auth.uid() and type = 'package' and status = 'active' and credits_remaining > 0
  order by created_at asc
  limit 1
  for update skip locked;

  if v_package_id is not null then
    update public.subscriptions
    set credits_remaining = credits_remaining - 1,
        status = case when credits_remaining - 1 <= 0 then 'expired' else 'active' end
    where id = v_package_id;

    return jsonb_build_object('allowed', true, 'reason', 'package');
  end if;

  insert into public.usage_counters (user_id, month_key, plans_generated)
  values (auth.uid(), p_month_key, 0)
  on conflict (user_id, month_key) do nothing;

  select plans_generated into v_monthly_count
  from public.usage_counters
  where user_id = auth.uid() and month_key = p_month_key
  for update;

  if v_monthly_count >= p_free_limit then
    return jsonb_build_object('allowed', false, 'reason', 'limit_reached');
  end if;

  update public.usage_counters
  set plans_generated = plans_generated + 1
  where user_id = auth.uid() and month_key = p_month_key;

  return jsonb_build_object('allowed', true, 'reason', 'free_tier');
end;
$$;

grant execute on function public.check_and_consume_quota(text, int) to authenticated;
