-- Zero Sobra — Fase 3: auth + monetização (parte 2: funções).
-- Rodar DEPOIS de 0001_auth_billing.sql (tabelas), no SQL Editor do painel Supabase.
--
-- Sem nenhum "create table" aqui de propósito — é o que evita a proteção
-- automática do editor de confundir variável com tabela (ver nota em
-- 0001_auth_billing.sql). Seguro rodar mais de uma vez.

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

-- Única função que decide se libera um plano. Ordem de prioridade:
-- assinatura ativa (ilimitado) > pacote avulso com créditos (consome 1) >
-- free tier mensal (até p_free_limit). Atômica.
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
