-- Specialist cloud agents + delegated tasks for direct AI chat (behind CURSOR_API_KEY).
-- Applied to pocketedge on 2026-12-10 as migrations "ai_agents" and "ai_agent_tasks_fk_indexes".
-- Copy into pocketedge/supabase/migrations to keep that repo in sync.

create table if not exists public.ai_agents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  cursor_agent_id text not null,
  title text not null default '' check (char_length(title) <= 200),
  summary text not null default '' check (char_length(summary) <= 2000),
  status text not null default 'idle' check (status in ('idle', 'running', 'expired', 'failed')),
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  unique (user_id, cursor_agent_id)
);

create index if not exists ai_agents_user_kind_last_used_idx
  on public.ai_agents (user_id, kind, last_used_at desc);

create table if not exists public.ai_agent_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  agent_id uuid not null references public.ai_agents (id) on delete cascade,
  thread_id text not null,
  assistant_message_id uuid not null references public.ai_chat_messages (id) on delete cascade,
  cursor_run_id text,
  task text not null check (char_length(task) <= 8000),
  status text not null default 'running' check (status in ('running', 'completed', 'failed', 'cancelled')),
  result text check (result is null or char_length(result) <= 60000),
  error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists ai_agent_tasks_thread_idx
  on public.ai_agent_tasks (user_id, thread_id, created_at desc);

create index if not exists ai_agent_tasks_running_thread_idx
  on public.ai_agent_tasks (user_id, thread_id)
  where status = 'running';

create index if not exists ai_agent_tasks_agent_idx on public.ai_agent_tasks (agent_id);
create index if not exists ai_agent_tasks_assistant_running_idx
  on public.ai_agent_tasks (assistant_message_id)
  where status = 'running';
create index if not exists ai_agent_tasks_assistant_idx on public.ai_agent_tasks (assistant_message_id);

alter table public.ai_agents enable row level security;
alter table public.ai_agent_tasks enable row level security;

drop policy if exists ai_agents_select on public.ai_agents;
create policy ai_agents_select on public.ai_agents
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists ai_agents_insert on public.ai_agents;
create policy ai_agents_insert on public.ai_agents
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists ai_agents_update on public.ai_agents;
create policy ai_agents_update on public.ai_agents
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists ai_agent_tasks_select on public.ai_agent_tasks;
create policy ai_agent_tasks_select on public.ai_agent_tasks
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists ai_agent_tasks_insert on public.ai_agent_tasks;
create policy ai_agent_tasks_insert on public.ai_agent_tasks
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists ai_agent_tasks_update on public.ai_agent_tasks;
create policy ai_agent_tasks_update on public.ai_agent_tasks
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.ai_agents, public.ai_agent_tasks from anon;
grant select, insert, update on public.ai_agents, public.ai_agent_tasks to authenticated;