-- شرح الأصحاح كله: صف واحد لكل أصحاح، وفيه عدد التوكِنز عشان نحسب التكلفة
create table if not exists public.chapter_explanations (
  book text not null,
  chapter int not null,
  body text not null,
  model text,
  source text default 'gemini',
  prompt_tokens int default 0,
  output_tokens int default 0,
  created_at timestamptz default now(),
  primary key (book, chapter)
);

alter table public.chapter_explanations enable row level security;

create policy "read chapter explanations" on public.chapter_explanations
  for select using (true);

grant usage on schema public to anon, authenticated, service_role;
grant select on public.chapter_explanations to anon, authenticated;
grant all on public.chapter_explanations to service_role;
