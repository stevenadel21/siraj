-- SIRAJ push: اشتراك الجهاز + إعداد وقت الآية.
-- بيتنفذ مرة واحدة في Supabase → SQL Editor.

create table if not exists public.push_subscriptions (
  endpoint    text primary key,
  p256dh      text not null default '',
  auth        text not null default '',
  tz          text not null default 'Africa/Cairo',
  hour        int  not null default 7,
  minute      int  not null default 0,
  enabled     boolean not null default true,
  ua          text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  last_sent_at timestamptz,
  fail_count  int not null default 0
);

alter table public.push_subscriptions enable row level security;

-- التطبيق (مفتاح anon) بيكتب اشتراكه وبس. مفيش قراءة، فمحدش يقدر يسحب
-- اشتراكات حد تاني من المتصفح.
drop policy if exists push_insert on public.push_subscriptions;
create policy push_insert on public.push_subscriptions
  for insert to anon with check (true);

drop policy if exists push_update on public.push_subscriptions;
create policy push_update on public.push_subscriptions
  for update to anon using (true) with check (true);

-- تحديث updated_at تلقائيًا
create or replace function public.push_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists push_touch_trg on public.push_subscriptions;
create trigger push_touch_trg before update on public.push_subscriptions
  for each row execute function public.push_touch();
