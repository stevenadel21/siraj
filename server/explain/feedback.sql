-- SIRAJ: «الشرح فيه غلط» — ملاحظات على الشرح اللي كتبه الموديل.
-- يتنفذ مرة واحدة في Supabase → SQL Editor.

create table if not exists public.explain_feedback (
  id         uuid primary key default gen_random_uuid(),
  book       text not null default '',
  chapter    int  not null default 0,
  verse      int  not null default 0,
  kind       text not null default 'verse',
  device     text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists explain_feedback_book_idx
  on public.explain_feedback (book, chapter, verse);

alter table public.explain_feedback enable row level security;

-- التطبيق بيكتب بمفتاح anon، فلازم صلاحية إدخال صريحة
grant insert on public.explain_feedback to anon;

drop policy if exists feedback_insert on public.explain_feedback;
create policy feedback_insert on public.explain_feedback
  for insert to anon with check (
    length(book) <= 4 and length(kind) <= 12 and length(device) <= 80
  );
