-- Direct AI chat (prototype, behind AI_DIRECT_CHAT=1) for the pocketedge project.
-- Applied to pocketedge (zweqxjeuwwfrlpbuuayg) on 2026-12-09 as migration "ai_direct_chat".
-- Copy into pocketedge/supabase/migrations so that repo's history matches.
--
-- Small normalized tables, one row per message, RLS per user. Replaces the
-- personal_agents_store JSON-blob rows for this path. Reads are always
-- (user_id, thread_id) + limit, served by the indexes below.

create table if not exists public.ai_chat_threads (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 120),
  advisor_id text check (advisor_id is null or char_length(advisor_id) <= 64),
  title text not null default 'New chat' check (char_length(title) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists ai_chat_threads_user_updated_idx
  on public.ai_chat_threads (user_id, updated_at desc);

create table if not exists public.ai_chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  thread_id text not null,
  role text not null check (role in ('user', 'assistant')),
  reply_to uuid references public.ai_chat_messages (id) on delete cascade,
  text text not null default '' check (char_length(text) <= 64000),
  blocks jsonb not null default '[]'::jsonb,
  actions jsonb not null default '[]'::jsonb,
  status text not null default 'completed' check (status in ('working', 'completed', 'failed')),
  error text,
  model text,
  input_tokens integer,
  output_tokens integer,
  cache_read_tokens integer,
  cache_write_tokens integer,
  cost_usd numeric(10, 6),
  latency_ms integer,
  first_token_ms integer,
  tool_calls integer,
  created_at timestamptz not null default now(),
  foreign key (user_id, thread_id) references public.ai_chat_threads (user_id, id) on delete cascade,
  -- Keep a single message row small; blocks hold at most a few tables/charts.
  constraint ai_chat_messages_blocks_size check (pg_column_size(blocks) <= 262144)
);

create index if not exists ai_chat_messages_thread_idx
  on public.ai_chat_messages (user_id, thread_id, created_at desc);
create index if not exists ai_chat_messages_reply_to_idx
  on public.ai_chat_messages (reply_to) where reply_to is not null;

create table if not exists public.ai_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  content text not null check (char_length(content) between 1 and 2000),
  kind text check (kind is null or char_length(kind) <= 40),
  importance smallint not null default 3 check (importance between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ai_memories_user_rank_idx
  on public.ai_memories (user_id, importance desc, updated_at desc);

alter table public.ai_chat_threads enable row level security;
alter table public.ai_chat_messages enable row level security;
alter table public.ai_memories enable row level security;

-- Owner-only access. (select auth.uid()) is evaluated once per statement.
drop policy if exists ai_chat_threads_owner on public.ai_chat_threads;
create policy ai_chat_threads_owner on public.ai_chat_threads
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists ai_chat_messages_owner on public.ai_chat_messages;
create policy ai_chat_messages_owner on public.ai_chat_messages
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists ai_memories_owner on public.ai_memories;
create policy ai_memories_owner on public.ai_memories
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.ai_chat_threads, public.ai_chat_messages, public.ai_memories from anon;
grant select, insert, update, delete on public.ai_chat_threads, public.ai_chat_messages, public.ai_memories to authenticated;
