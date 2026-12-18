-- SIRAJ: حد لعدد الطلبات لكل IP على دالة الشرح.
-- يتنفذ مرة واحدة في Supabase → SQL Editor.

create table if not exists public.explain_rate (
  id       bigserial primary key,
  ip_hash  text not null,
  bucket   text not null default 'verse',
  at       timestamptz not null default now()
);

create index if not exists explain_rate_lookup_idx
  on public.explain_rate (ip_hash, bucket, at desc);

alter table public.explain_rate enable row level security;

-- الجداول اللي بتتعمل من SQL Editor مابتاخدش صلاحيات service_role تلقائيًا،
-- فمن غير السطرين دول الدالة بتفشل في القراءة والكتابة وحد الطلبات بيبقى مش شغال
-- (اتأكدنا من ده على المشروع نفسه ١٨ ديسمبر ٢٠٢٦).
grant select, insert, delete on public.explain_rate to service_role;
grant usage, select on sequence public.explain_rate_id_seq to service_role;
-- مفيش أي سياسة: anon ما يقدرش يقرا ولا يكتب. الدالة بتوصل بالـservice role بس.

-- تنضيف دوري (اختياري): سجّل job بيمسح اللي أقدم من يومين كل ساعة.
--   select cron.schedule('siraj-rate-clean', '7 * * * *',
--     $$ delete from public.explain_rate where at < now() - interval '2 days' $$);
