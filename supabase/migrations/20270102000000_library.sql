-- When each food and recipe was made, so the library can list the newest first.
alter table public.foods add column created_at timestamptz not null default now();
alter table public.recipes add column created_at timestamptz not null default now();
