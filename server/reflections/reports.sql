-- SIRAJ: الإبلاغ عن تأمل في القائمة العامة.
-- يتنفذ مرة واحدة في Supabase → SQL Editor.
-- ملاحظة: نوع reflection_id لازم يطابق نوع reflections.id بالظبط.
--   (اتأكدنا منه من قاعدة البيانات نفسها قبل التنفيذ — uuid)

create table if not exists public.reflection_reports (
  id            uuid primary key default gen_random_uuid(),
  reflection_id uuid not null,
  reason        text not null default '',
  device        text not null default '',
  created_at    timestamptz not null default now()
);

create index if not exists reflection_reports_ref_idx
  on public.reflection_reports (reflection_id);

alter table public.reflection_reports enable row level security;

-- التطبيق (مفتاح anon) بيكتب بلاغ وبس. مفيش قراءة لأي حد —
-- ولا حتى صاحب البلاغ، عشان محدش يعرف مين اتبلّغ عنه ولا مين بلّغ.
drop policy if exists reports_insert on public.reflection_reports;
create policy reports_insert on public.reflection_reports
  for insert to anon with check (
    length(reason) <= 40 and length(device) <= 80
  );

-- إخفاء التأمل من القائمة لو اتبلّغ عنه ٣ مرات أو أكتر:
--   create or replace view public.reflections_feed as
--     select r.*, ... from public.reflections r
--     where (select count(*) from public.reflection_reports p where p.reflection_id = r.id) < 3;
-- TODO للمالك: تعريف reflections_feed الأصلي مش في الريبو، فمانعدّلوش من غير ما نشوفه.
-- الخطوات: افتح تعريف الـview من لوحة Supabase، وضيف الشرط اللي فوق، وشيله من غير ما تغيّر أي عمود.
