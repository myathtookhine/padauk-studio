-- ============================================================================
-- Padauk Studio — Multiple Categories per Artwork
-- Migration: 20261223000001_artwork_multi_categories.sql (Idempotent)
-- ============================================================================

alter table public.artworks
	add column if not exists category_ids uuid[] not null default '{}';

-- Backfill existing single category_id values into category_ids
update public.artworks
set category_ids = array[category_id]
where category_id is not null
	and cardinality(category_ids) = 0;

create index if not exists idx_artworks_category_ids
	on public.artworks using gin (category_ids);

-- Automatically remove deleted category IDs from artworks.category_ids
create or replace function public.cleanup_deleted_category_ids()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
	update public.artworks
	set
		category_ids = array_remove(category_ids, old.id),
		category_id = case
			when category_id = old.id then (array_remove(category_ids, old.id))[1]
			else category_id
		end
	where old.id = any(category_ids) or category_id = old.id;
	return old;
end;
$$;

drop trigger if exists trg_categories_cleanup_artwork_category_ids on public.categories;
create trigger trg_categories_cleanup_artwork_category_ids
	after delete on public.categories
	for each row
	execute function public.cleanup_deleted_category_ids();
