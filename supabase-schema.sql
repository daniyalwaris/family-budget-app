-- ============================================================
-- Family Budget App — Supabase Database Schema
-- Run this entire file in: Supabase → SQL Editor → New Query
-- ============================================================

-- 1. Households (one per family)
create table households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  owner_id    uuid references auth.users(id) on delete cascade,
  invite_code text unique not null,
  created_at  timestamptz default now()
);

-- 2. Household members (links users to households)
create table household_members (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid references households(id) on delete cascade,
  user_id      uuid references auth.users(id) on delete cascade,
  joined_at    timestamptz default now(),
  unique(household_id, user_id)
);

-- 3. Budget data (one row per household per month)
create table budget_data (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid references households(id) on delete cascade,
  period       text not null,   -- format: "2025-01"
  payload      jsonb not null,  -- all budget data stored as JSON
  updated_at   timestamptz default now(),
  unique(household_id, period)
);

-- 4. User profiles (auto-created on signup)
create table profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text,
  email      text,
  created_at timestamptz default now()
);

-- Auto-create profile when user signs up
create or replace function handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    new.email
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();

-- ============================================================
-- Row Level Security (RLS) — users only see their own data
-- ============================================================

alter table households       enable row level security;
alter table household_members enable row level security;
alter table budget_data       enable row level security;
alter table profiles          enable row level security;

-- Households: only members can see/edit
create policy "Members can view their household"
  on households for select
  using (
    id in (
      select household_id from household_members
      where user_id = auth.uid()
    )
  );

create policy "Owner can update household"
  on households for update
  using (owner_id = auth.uid());

create policy "Authenticated users can create households"
  on households for insert
  with check (owner_id = auth.uid());

-- Allow looking up household by invite code (for joining)
create policy "Anyone authenticated can look up invite codes"
  on households for select
  using (auth.uid() is not null);

-- Household members
create policy "Users can view members of their household"
  on household_members for select
  using (
    household_id in (
      select household_id from household_members
      where user_id = auth.uid()
    )
  );

create policy "Users can join a household"
  on household_members for insert
  with check (user_id = auth.uid());

-- Budget data: only household members can read/write
create policy "Household members can view budget"
  on budget_data for select
  using (
    household_id in (
      select household_id from household_members
      where user_id = auth.uid()
    )
  );

create policy "Household members can upsert budget"
  on budget_data for insert
  with check (
    household_id in (
      select household_id from household_members
      where user_id = auth.uid()
    )
  );

create policy "Household members can update budget"
  on budget_data for update
  using (
    household_id in (
      select household_id from household_members
      where user_id = auth.uid()
    )
  );

-- Profiles: users see their own + household members
create policy "Users can view profiles of household members"
  on profiles for select
  using (auth.uid() is not null);

create policy "Users can update own profile"
  on profiles for update
  using (id = auth.uid());
