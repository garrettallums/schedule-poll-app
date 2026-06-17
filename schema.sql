create table polls (
  id text primary key,
  title text not null,
  dates jsonb not null,
  responses jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table polls enable row level security;

create policy "anyone can read polls"
  on polls for select
  using (true);

create policy "anyone can create polls"
  on polls for insert
  with check (true);

create policy "anyone can update polls"
  on polls for update
  using (true);
