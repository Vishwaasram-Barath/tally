-- Room for the planned features. Only adds things, so the app and connector already in use keep working.
-- Photo files need a private storage bucket, which comes with the progress photos feature.

-- Nutrients beyond the five macros, e.g. {"iron_mg": 2.1}. A missing key means unknown, not zero.
alter table public.foods
  add column nutrients jsonb not null default '{}' check (jsonb_typeof(nutrients) = 'object'),
  add column icon text,
  add column basis text not null default 'g' check (basis in ('g', 'ml')),
  add column portion_name text,
  add column portion_count numeric check (portion_count > 0);

alter table public.diary_entries
  add column eaten_at time, -- local clock time; meal stays for the connector
  add column nutrients jsonb not null default '{}' check (jsonb_typeof(nutrients) = 'object');

alter table public.recipe_items
  add column nutrients jsonb not null default '{}' check (jsonb_typeof(nutrients) = 'object');

alter table public.recipes
  add column icon text,
  add column cooked_grams numeric check (cooked_grams > 0),
  add column prep_minutes int check (prep_minutes >= 0),
  add column cook_minutes int check (cook_minutes >= 0),
  add column link text,
  add column description text,
  add column steps jsonb not null default '[]' check (jsonb_typeof(steps) = 'array');

alter table public.days
  add column fasting boolean not null default false;

-- Day totals typed by hand. They replace the food log total for that day and leave the log alone.
create table public.day_totals (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  kcal numeric not null check (kcal >= 0),
  protein numeric check (protein >= 0),
  carbs numeric check (carbs >= 0),
  fat numeric check (fat >= 0),
  primary key (user_id, date)
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('lose', 'maintain', 'gain')),
  start_date date not null,
  end_date date check (end_date >= start_date), -- null while current
  start_kg numeric not null check (start_kg between 20 and 400),
  target_kg numeric check (target_kg between 20 and 400),
  percent_per_week numeric not null default 0 check (percent_per_week between -2 and 2)
);

-- One row per accepted version, so past weeks keep their old targets.
create table public.programs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  effective_date date not null,
  diet text not null check (diet in ('balanced', 'low_fat', 'low_carb', 'keto')),
  protein_level text not null check (protein_level in ('low', 'moderate', 'high', 'extra_high')),
  settings jsonb not null default '{}',
  days jsonb not null check (jsonb_typeof(days) = 'array' and jsonb_array_length(days) = 7) -- Monday first
);

create table public.notes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  body text not null,
  primary key (user_id, date)
);

create table public.body_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  metric text not null, -- e.g. body_fat_percent, neck_cm, steps
  value numeric not null check (value >= 0),
  unique (user_id, date, metric)
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  angle text not null check (angle in ('front', 'side', 'back')),
  path text not null,
  unique (user_id, date, angle)
);

create table public.preferences (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object')
);

create table public.favourites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  food_id uuid references public.foods (id) on delete cascade,
  recipe_id uuid references public.recipes (id) on delete cascade,
  check (num_nonnulls(food_id, recipe_id) = 1)
);

do $$
declare t text;
begin
  foreach t in array array['day_totals','goals','programs','notes','body_metrics','photos','preferences','favourites'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy own_rows on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- A favourite may only point at your own food or recipe.
create policy own_target on public.favourites as restrictive for all to authenticated
  using (true)
  with check (
    (food_id is null or exists (select 1 from public.foods f where f.id = food_id and f.user_id = (select auth.uid())))
    and (recipe_id is null or exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = (select auth.uid())))
  );
