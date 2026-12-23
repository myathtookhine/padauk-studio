-- ============================================================================
-- Padauk Studio — Initial Supabase Schema, RLS Policies & Storage Setup
-- Migration: 20261222000001_initial_schema.sql (Idempotent)
-- ============================================================================
-- After applying this migration:
-- 1. Create your owner account in Authentication -> Users -> Add user
--    (Disable "Allow new users to sign up" in Authentication -> Providers -> Email)
-- 2. Run once in SQL Editor:
--    INSERT INTO public.studio_owners (user_id) VALUES ('YOUR-USER-UUID-HERE');
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Single-owner allowlist + helper function
-- ----------------------------------------------------------------------------
create table if not exists public.studio_owners (
	user_id uuid primary key references auth.users (id) on delete cascade,
	created_at timestamptz not null default now()
);

alter table public.studio_owners enable row level security;

drop policy if exists "Owners can read own ownership row" on public.studio_owners;
create policy "Owners can read own ownership row"
	on public.studio_owners
	for select
	to authenticated
	using (auth.uid() = user_id);

create or replace function public.is_studio_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
	select exists (
		select 1 from public.studio_owners where user_id = auth.uid()
	);
$$;

-- ----------------------------------------------------------------------------
-- 2. Categories
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
	id uuid primary key default gen_random_uuid(),
	slug text not null unique,
	name_en text not null,
	name_my text not null default '',
	sort_order integer not null default 0,
	created_at timestamptz not null default now()
);

create index if not exists idx_categories_sort on public.categories (sort_order, created_at);

alter table public.categories enable row level security;

drop policy if exists "Public can read categories" on public.categories;
create policy "Public can read categories"
	on public.categories
	for select
	using (true);

drop policy if exists "Owner can manage categories" on public.categories;
create policy "Owner can manage categories"
	on public.categories
	for all
	to authenticated
	using (public.is_studio_owner())
	with check (public.is_studio_owner());

-- ----------------------------------------------------------------------------
-- 3. Artworks
-- ----------------------------------------------------------------------------
create table if not exists public.artworks (
	id uuid primary key default gen_random_uuid(),
	slug text not null unique,
	category_id uuid references public.categories (id) on delete set null,
	title_en text not null,
	title_my text not null default '',
	description_en text not null default '',
	description_my text not null default '',
	medium_en text not null default '',
	medium_my text not null default '',
	dimensions text not null default '',
	year integer,
	images jsonb not null default '[]'::jsonb,
	featured boolean not null default false,
	status text not null default 'published' check (status in ('published', 'draft')),
	sort_order integer not null default 0,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index if not exists idx_artworks_status_sort on public.artworks (status, sort_order, created_at desc);
create index if not exists idx_artworks_category on public.artworks (category_id);
create index if not exists idx_artworks_featured on public.artworks (featured) where status = 'published';

alter table public.artworks enable row level security;

drop policy if exists "Public can read published artworks" on public.artworks;
create policy "Public can read published artworks"
	on public.artworks
	for select
	using (status = 'published' or public.is_studio_owner());

drop policy if exists "Owner can manage artworks" on public.artworks;
create policy "Owner can manage artworks"
	on public.artworks
	for all
	to authenticated
	using (public.is_studio_owner())
	with check (public.is_studio_owner());

-- ----------------------------------------------------------------------------
-- 4. Lab Items (External Projects / Experiments Showcase)
-- ----------------------------------------------------------------------------
create table if not exists public.lab_items (
	id uuid primary key default gen_random_uuid(),
	slug text not null unique,
	title_en text not null,
	title_my text not null default '',
	summary_en text not null default '',
	summary_my text not null default '',
	cover_url text not null default '',
	live_url text not null,
	repo_url text not null default '',
	tags text[] not null default '{}',
	status text not null default 'live' check (status in ('live', 'experiment', 'archived')),
	featured boolean not null default false,
	sort_order integer not null default 0,
	created_at timestamptz not null default now()
);

create index if not exists idx_lab_items_sort on public.lab_items (sort_order, created_at desc);

alter table public.lab_items enable row level security;

drop policy if exists "Public can read lab items" on public.lab_items;
create policy "Public can read lab items"
	on public.lab_items
	for select
	using (true);

drop policy if exists "Owner can manage lab items" on public.lab_items;
create policy "Owner can manage lab items"
	on public.lab_items
	for all
	to authenticated
	using (public.is_studio_owner())
	with check (public.is_studio_owner());

-- ----------------------------------------------------------------------------
-- 5. Studio Settings (Singleton Row)
-- ----------------------------------------------------------------------------
create table if not exists public.studio_settings (
	id text primary key default 'default' check (id = 'default'),
	studio_name text not null default 'Padauk Studio',
	tagline_en text not null default 'Independent art studio and creative coding lab.',
	tagline_my text not null default 'တစ်ကိုယ်တော် ပန်းချီစတူဒီယိုနှင့် ဖန်တီးမှုစမ်းသပ်ခန်း။',
	about_en text not null default '',
	about_my text not null default '',
	email text not null default '',
	socials jsonb not null default '[]'::jsonb,
	enable_products boolean not null default false,
	updated_at timestamptz not null default now()
);

insert into public.studio_settings (id)
values ('default')
on conflict (id) do nothing;

alter table public.studio_settings enable row level security;

drop policy if exists "Public can read studio settings" on public.studio_settings;
create policy "Public can read studio settings"
	on public.studio_settings
	for select
	using (true);

drop policy if exists "Owner can update studio settings" on public.studio_settings;
create policy "Owner can update studio settings"
	on public.studio_settings
	for all
	to authenticated
	using (public.is_studio_owner())
	with check (public.is_studio_owner());

-- ----------------------------------------------------------------------------
-- 6. Storage Bucket (studio-media) — Public Read, Owner Write
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('studio-media', 'studio-media', true)
on conflict (id) do nothing;

drop policy if exists "Public can view studio media" on storage.objects;
drop policy if exists "Owner can view studio media" on storage.objects;
create policy "Owner can view studio media"
	on storage.objects
	for select
	to authenticated
	using (bucket_id = 'studio-media' and public.is_studio_owner());

drop policy if exists "Owner can upload studio media" on storage.objects;
create policy "Owner can upload studio media"
	on storage.objects
	for insert
	to authenticated
	with check (bucket_id = 'studio-media' and public.is_studio_owner());

drop policy if exists "Owner can update studio media" on storage.objects;
create policy "Owner can update studio media"
	on storage.objects
	for update
	to authenticated
	using (bucket_id = 'studio-media' and public.is_studio_owner());

drop policy if exists "Owner can delete studio media" on storage.objects;
create policy "Owner can delete studio media"
	on storage.objects
	for delete
	to authenticated
	using (bucket_id = 'studio-media' and public.is_studio_owner());
