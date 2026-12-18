-- SIRAJ: الإبلاغ عن تأمل في القائمة العامة.
-- الجدول كان موجود بالفعل في المشروع (اتعمل قبل كده وماكانش مستخدم في التطبيق).
-- الأعمدة الفعلية: id uuid, reflection_id uuid, device_id text, reason text, created_at, resolved boolean.
-- الملف ده بيظبط اللي ناقص بس: RLS وسياسة الكتابة. مايعيدش إنشاء الجدول.

alter table public.reflection_reports enable row level security;

-- التطبيق بيكتب بمفتاح anon، فلازم صلاحية إدخال صريحة
grant insert on public.reflection_reports to anon;

-- التطبيق (مفتاح anon) بيكتب بلاغ وبس. مفيش قراءة لأي حد —
-- ولا حتى صاحب البلاغ، عشان محدش يعرف مين اتبلّغ عنه ولا مين بلّغ.
drop policy if exists reports_insert on public.reflection_reports;
create policy reports_insert on public.reflection_reports
  for insert to anon with check (
    length(reason) <= 40 and length(device_id) <= 80
  );

-- إخفاء التأمل من القائمة لو اتبلّغ عنه ٣ مرات أو أكتر:
--   create or replace view public.reflections_feed as
--     select ... from public.reflections r
--     where (select count(*) from public.reflection_reports p
--             where p.reflection_id = r.id and p.resolved = false) < 3;
-- TODO للمالك: تعريف reflections_feed الأصلي مش في الريبو، فمانعدّلوش من غير ما نشوفه.
-- الخطوات: افتح تعريف الـview من لوحة Supabase، ضيف الشرط اللي فوق، وشيله من غير ما تغيّر أي عمود.
