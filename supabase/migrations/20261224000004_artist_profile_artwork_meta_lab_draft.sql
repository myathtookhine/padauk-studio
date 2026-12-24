-- ============================================================================
-- Padauk Studio — Artist Profile, Artwork Metadata & Lab Draft Status
-- Migration: 20261224000004_artist_profile_artwork_meta_lab_draft.sql (Idempotent)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Studio Settings: Artist Profile + Default Currency
-- ----------------------------------------------------------------------------
alter table public.studio_settings
	add column if not exists artist_name_en text not null default '',
	add column if not exists artist_name_my text not null default '',
	add column if not exists artist_avatar_url text not null default '',
	add column if not exists artist_bio_en text not null default '',
	add column if not exists artist_bio_my text not null default '',
	add column if not exists default_currency text not null default 'MMK';

do $$
begin
	if not exists (
		select 1
		from pg_constraint
		where conrelid = 'public.studio_settings'::regclass
		  and conname = 'studio_settings_default_currency_check'
	) then
		alter table public.studio_settings
			add constraint studio_settings_default_currency_check
			check (default_currency in ('MMK', 'USD'));
	end if;
end $$;

-- ----------------------------------------------------------------------------
-- 2. Artworks: Availability, Artist Override, Price & Edition
-- ----------------------------------------------------------------------------
alter table public.artworks
	add column if not exists availability text,
	add column if not exists artist_name_en text not null default '',
	add column if not exists artist_name_my text not null default '',
	add column if not exists price_amount numeric(12, 2),
	add column if not exists price_currency text not null default 'MMK',
	add column if not exists show_price boolean not null default false,
	add column if not exists edition text not null default '';

do $$
begin
	if not exists (
		select 1
		from pg_constraint
		where conrelid = 'public.artworks'::regclass
		  and conname = 'artworks_availability_check'
	) then
		alter table public.artworks
			add constraint artworks_availability_check
			check (availability is null or availability in ('available', 'sold', 'not_for_sale', 'reserved'));
	end if;

	if not exists (
		select 1
		from pg_constraint
		where conrelid = 'public.artworks'::regclass
		  and conname = 'artworks_price_currency_check'
	) then
		alter table public.artworks
			add constraint artworks_price_currency_check
			check (price_currency in ('MMK', 'USD'));
	end if;
end $$;

-- ----------------------------------------------------------------------------
-- 3. Lab Items: Add 'draft' Status + Hide Drafts from Public RLS
-- ----------------------------------------------------------------------------
do $$
declare
	r record;
begin
	for r in
		select conname
		from pg_constraint
		where conrelid = 'public.lab_items'::regclass
		  and contype = 'c'
		  and pg_get_constraintdef(oid) ilike '%status%'
	loop
		execute format('alter table public.lab_items drop constraint %I', r.conname);
	end loop;

	alter table public.lab_items
		add constraint lab_items_status_check
		check (status in ('live', 'experiment', 'archived', 'draft'));
end $$;

drop policy if exists "Public can read lab items" on public.lab_items;
create policy "Public can read lab items"
	on public.lab_items
	for select
	using (status <> 'draft' or public.is_studio_owner());
