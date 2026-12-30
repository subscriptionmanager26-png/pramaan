-- News desk notes: published by the desk automation (scripts/desk-publish.ts ->
-- POST /api/desk/publish) instead of committing to src/lib/desk-notes.ts and redeploying.
-- Pages read this table through cached, tag-revalidated queries.
-- Applied to pocketedge on 2026-12-30 as migrations "desk_notes" and
-- "desk_notes_slug_allow_uppercase".
-- Hero images live in the public storage bucket "desk-heroes" as {slug}.jpg.

create table if not exists public.desk_notes (
  slug text primary key check (slug ~ '^[A-Za-z0-9][A-Za-z0-9-]{0,199}$'),
  title text not null check (char_length(title) <= 400),
  summary text not null check (char_length(summary) <= 4000),
  category text not null default 'company' check (category in ('industry', 'company')),
  company_or_sector text not null default '',
  topic text not null default 'markets' check (topic in ('markets', 'economy', 'companies', 'policy')),
  published_at timestamptz not null,
  read_minutes integer not null default 2 check (read_minutes between 1 and 120),
  image text not null default '',
  key_takeaways text[] not null default '{}',
  body text[] not null default '{}',
  source_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists desk_notes_published_at_idx on public.desk_notes (published_at desc);
create index if not exists desk_notes_topic_published_at_idx on public.desk_notes (topic, published_at desc);

create or replace function public.desk_notes_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists desk_notes_touch_updated_at on public.desk_notes;
create trigger desk_notes_touch_updated_at
  before update on public.desk_notes
  for each row execute function public.desk_notes_touch_updated_at();

-- Published editorial content: anyone may read; only the service role writes.
alter table public.desk_notes enable row level security;

drop policy if exists "desk notes are public" on public.desk_notes;
create policy "desk notes are public"
  on public.desk_notes for select
  to anon, authenticated
  using (true);

-- Public bucket for hero images (served from the Supabase CDN, not from Vercel deployments).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('desk-heroes', 'desk-heroes', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
