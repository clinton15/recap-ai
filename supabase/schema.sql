-- Recap schema: run this in the Supabase SQL editor

create table if not exists public.interviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  company text not null,
  role text not null,
  interview_date date not null,
  raw_notes text not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.extracted_topics (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid references public.interviews(id) on delete cascade not null,
  topic text not null,
  summary text not null,
  confidence int not null check (confidence between 1 and 5),
  created_at timestamp with time zone default now() not null
);

alter table public.interviews enable row level security;
alter table public.extracted_topics enable row level security;

create policy "Users can manage their own interviews"
  on public.interviews
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can manage topics for their interviews"
  on public.extracted_topics
  for all
  using (
    exists (
      select 1
      from public.interviews
      where interviews.id = extracted_topics.interview_id
        and interviews.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.interviews
      where interviews.id = extracted_topics.interview_id
        and interviews.user_id = auth.uid()
    )
  );
