-- كاش شرح الآيات: نفس الآية مش بتتسأل مرتين
create table if not exists public.verse_explanations (
  book text not null,
  chapter int not null,
  verse int not null,
  body text not null,
  model text,
  source text default 'gemini',
  created_at timestamptz default now(),
  primary key (book, chapter, verse)
);

alter table public.verse_explanations enable row level security;

-- القراية من التطبيق مسموحة، والكتابة بس من الدالة بمفتاح الخدمة
create policy "read explanations" on public.verse_explanations
  for select using (true);

-- الصلاحيات: القراية للتطبيق، والكتابة للدالة بمفتاح الخدمة
grant usage on schema public to anon, authenticated, service_role;
grant select on public.verse_explanations to anon, authenticated;
grant all on public.verse_explanations to service_role;
