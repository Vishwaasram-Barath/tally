-- All tables are private to their owner through row-level security.

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  sex text check (sex in ('male', 'female')),
  birth_year int check (birth_year between 1900 and 2100),
  height_cm numeric check (height_cm between 50 and 260),
  activity numeric not null default 1.4 check (activity between 1 and 2.5),
  goal_rate_kg_per_week numeric not null default 0 check (goal_rate_kg_per_week between -2 and 2),
  protein_g_per_kg numeric not null default 1.8 check (protein_g_per_kg between 0 and 4),
  usda_api_key text
);

create table public.foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  brand text,
  barcode text,
  source text not null default 'custom',
  -- nutrients are per 100 g
  kcal numeric not null check (kcal >= 0),
  protein numeric not null default 0 check (protein >= 0),
  carbs numeric not null default 0 check (carbs >= 0),
  fat numeric not null default 0 check (fat >= 0),
  fiber numeric not null default 0 check (fiber >= 0),
  serving_g numeric check (serving_g > 0),
  serving_label text
);

create table public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  meal text not null check (meal in ('breakfast', 'lunch', 'dinner', 'snacks')),
  name text not null,
  grams numeric check (grams > 0),
  -- nutrients are totals for this entry, copied so later food edits do not rewrite history
  kcal numeric not null check (kcal >= 0),
  protein numeric not null default 0 check (protein >= 0),
  carbs numeric not null default 0 check (carbs >= 0),
  fat numeric not null default 0 check (fat >= 0),
  fiber numeric not null default 0 check (fiber >= 0),
  source text not null default 'food' check (source in ('food', 'quick', 'recipe', 'ai')),
  created_at timestamptz not null default now()
);
create index on public.diary_entries (user_id, date);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  servings numeric not null default 1 check (servings > 0)
);

create table public.recipe_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  name text not null,
  grams numeric check (grams > 0),
  kcal numeric not null check (kcal >= 0),
  protein numeric not null default 0,
  carbs numeric not null default 0,
  fat numeric not null default 0,
  fiber numeric not null default 0
);

create table public.weights (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  kg numeric not null check (kg between 20 and 400),
  primary key (user_id, date)
);

create table public.days (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  incomplete boolean not null default false,
  primary key (user_id, date)
);

create table public.targets (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null, -- effective from this day
  kcal numeric not null check (kcal > 0),
  protein numeric not null check (protein >= 0),
  carbs numeric not null check (carbs >= 0),
  fat numeric not null check (fat >= 0),
  primary key (user_id, date)
);

do $$
declare t text;
begin
  foreach t in array array['profiles','foods','diary_entries','recipes','recipe_items','weights','days','targets'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy own_rows on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- A recipe item may only be attached to your own recipe.
create policy own_recipe on public.recipe_items as restrictive for all to authenticated
  using (true)
  with check (exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = (select auth.uid())));
