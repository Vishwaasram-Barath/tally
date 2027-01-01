-- Which devices want reminders, and when. Times are on the device's own clock.
create table public.push_subscriptions (
  endpoint text primary key check (endpoint like 'https://%'),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  timezone text not null,
  weigh_at text check (weigh_at ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  log_at text check (log_at ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  checkin boolean not null default true,
  -- The local date each kind of reminder was last sent, so that each goes once a day.
  last_sent jsonb not null default '{}'
);
create index on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
create policy own_rows on public.push_subscriptions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.push_subscriptions to authenticated;
revoke all on public.push_subscriptions from anon;
