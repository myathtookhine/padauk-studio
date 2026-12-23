-- ============================================================================
-- Padauk Studio — Privacy-Friendly Aggregated Analytics Schema & RPCs
-- Migration: 20261224000001_studio_analytics.sql (Idempotent)
-- ============================================================================
-- Stores compact daily counters (no IPs, no cookies, no raw click logs).
-- Public visitors can only increment counters via validated SECURITY DEFINER
-- RPC functions. Only the authenticated studio owner can read analytics rows.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Daily Site Traffic, Language & Device Counters
-- ----------------------------------------------------------------------------
create table if not exists public.analytics_daily (
	day date primary key,
	page_views integer not null default 0 check (page_views >= 0),
	sessions integer not null default 0 check (sessions >= 0),
	gallery_views integer not null default 0 check (gallery_views >= 0),
	artwork_views integer not null default 0 check (artwork_views >= 0),
	lab_views integer not null default 0 check (lab_views >= 0),
	about_views integer not null default 0 check (about_views >= 0),
	lang_en integer not null default 0 check (lang_en >= 0),
	lang_my integer not null default 0 check (lang_my >= 0),
	device_mobile integer not null default 0 check (device_mobile >= 0),
	device_desktop integer not null default 0 check (device_desktop >= 0)
);

alter table public.analytics_daily enable row level security;

drop policy if exists "Owner can read daily analytics" on public.analytics_daily;
create policy "Owner can read daily analytics"
	on public.analytics_daily
	for select
	to authenticated
	using (public.is_studio_owner());

-- ----------------------------------------------------------------------------
-- 2. Daily Referrer Counts
-- ----------------------------------------------------------------------------
create table if not exists public.analytics_referrers_daily (
	day date not null,
	referrer text not null,
	visits integer not null default 0 check (visits >= 0),
	primary key (day, referrer)
);

create index if not exists idx_analytics_referrers_day
	on public.analytics_referrers_daily (day desc);

alter table public.analytics_referrers_daily enable row level security;

drop policy if exists "Owner can read referrer analytics" on public.analytics_referrers_daily;
create policy "Owner can read referrer analytics"
	on public.analytics_referrers_daily
	for select
	to authenticated
	using (public.is_studio_owner());

-- ----------------------------------------------------------------------------
-- 3. Daily Artwork Detail Views & Lightbox Zoom Opens
-- ----------------------------------------------------------------------------
create table if not exists public.analytics_artworks_daily (
	day date not null,
	artwork_id uuid not null references public.artworks (id) on delete cascade,
	views integer not null default 0 check (views >= 0),
	lightbox_opens integer not null default 0 check (lightbox_opens >= 0),
	primary key (day, artwork_id)
);

create index if not exists idx_analytics_artworks_day
	on public.analytics_artworks_daily (day desc);

alter table public.analytics_artworks_daily enable row level security;

drop policy if exists "Owner can read artwork analytics" on public.analytics_artworks_daily;
create policy "Owner can read artwork analytics"
	on public.analytics_artworks_daily
	for select
	to authenticated
	using (public.is_studio_owner());

-- ----------------------------------------------------------------------------
-- 4. Daily Category Filter Clicks & Category Artwork Views
-- ----------------------------------------------------------------------------
create table if not exists public.analytics_categories_daily (
	day date not null,
	category_id uuid not null references public.categories (id) on delete cascade,
	clicks integer not null default 0 check (clicks >= 0),
	artwork_views integer not null default 0 check (artwork_views >= 0),
	primary key (day, category_id)
);

create index if not exists idx_analytics_categories_day
	on public.analytics_categories_daily (day desc);

alter table public.analytics_categories_daily enable row level security;

drop policy if exists "Owner can read category analytics" on public.analytics_categories_daily;
create policy "Owner can read category analytics"
	on public.analytics_categories_daily
	for select
	to authenticated
	using (public.is_studio_owner());

-- ----------------------------------------------------------------------------
-- 5. Daily Lab Project Outbound Link Clicks
-- ----------------------------------------------------------------------------
create table if not exists public.analytics_lab_daily (
	day date not null,
	lab_item_id uuid not null references public.lab_items (id) on delete cascade,
	clicks integer not null default 0 check (clicks >= 0),
	primary key (day, lab_item_id)
);

create index if not exists idx_analytics_lab_day
	on public.analytics_lab_daily (day desc);

alter table public.analytics_lab_daily enable row level security;

drop policy if exists "Owner can read lab analytics" on public.analytics_lab_daily;
create policy "Owner can read lab analytics"
	on public.analytics_lab_daily
	for select
	to authenticated
	using (public.is_studio_owner());

-- ----------------------------------------------------------------------------
-- 6. Validated SECURITY DEFINER RPC Functions for Public Tracking
-- ----------------------------------------------------------------------------

-- Record a public page view (and optionally a new visitor session + referrer)
create or replace function public.record_page_view(
	p_page_type text,
	p_is_new_session boolean default false,
	p_locale text default 'en',
	p_device text default 'desktop',
	p_referrer text default 'Direct'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	v_day date := (now() at time zone 'utc')::date;
	v_locale text := case when p_locale = 'my' then 'my' else 'en' end;
	v_device text := case when p_device = 'mobile' then 'mobile' else 'desktop' end;
	v_ref text := left(coalesce(nullif(trim(p_referrer), ''), 'Direct'), 80);
begin
	if p_page_type not in ('gallery', 'artwork', 'lab', 'about') then
		return;
	end if;

	insert into public.analytics_daily (
		day,
		page_views,
		sessions,
		gallery_views,
		artwork_views,
		lab_views,
		about_views,
		lang_en,
		lang_my,
		device_mobile,
		device_desktop
	)
	values (
		v_day,
		1,
		case when p_is_new_session then 1 else 0 end,
		case when p_page_type = 'gallery' then 1 else 0 end,
		case when p_page_type = 'artwork' then 1 else 0 end,
		case when p_page_type = 'lab' then 1 else 0 end,
		case when p_page_type = 'about' then 1 else 0 end,
		case when p_is_new_session and v_locale = 'en' then 1 else 0 end,
		case when p_is_new_session and v_locale = 'my' then 1 else 0 end,
		case when p_is_new_session and v_device = 'mobile' then 1 else 0 end,
		case when p_is_new_session and v_device = 'desktop' then 1 else 0 end
	)
	on conflict (day) do update set
		page_views = public.analytics_daily.page_views + 1,
		sessions = public.analytics_daily.sessions + excluded.sessions,
		gallery_views = public.analytics_daily.gallery_views + excluded.gallery_views,
		artwork_views = public.analytics_daily.artwork_views + excluded.artwork_views,
		lab_views = public.analytics_daily.lab_views + excluded.lab_views,
		about_views = public.analytics_daily.about_views + excluded.about_views,
		lang_en = public.analytics_daily.lang_en + excluded.lang_en,
		lang_my = public.analytics_daily.lang_my + excluded.lang_my,
		device_mobile = public.analytics_daily.device_mobile + excluded.device_mobile,
		device_desktop = public.analytics_daily.device_desktop + excluded.device_desktop;

	if p_is_new_session then
		insert into public.analytics_referrers_daily (day, referrer, visits)
		values (v_day, v_ref, 1)
		on conflict (day, referrer) do update set
			visits = public.analytics_referrers_daily.visits + 1;
	end if;
end;
$$;

-- Record a published artwork detail view or lightbox zoom open
-- (also increments category artwork_views automatically on 'view')
create or replace function public.record_artwork_event(
	p_artwork_id uuid,
	p_event text default 'view'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	v_day date := (now() at time zone 'utc')::date;
begin
	if p_artwork_id is null or p_event not in ('view', 'lightbox') then
		return;
	end if;

	if not exists (
		select 1 from public.artworks where id = p_artwork_id and status = 'published'
	) then
		return;
	end if;

	insert into public.analytics_artworks_daily (day, artwork_id, views, lightbox_opens)
	values (
		v_day,
		p_artwork_id,
		case when p_event = 'view' then 1 else 0 end,
		case when p_event = 'lightbox' then 1 else 0 end
	)
	on conflict (day, artwork_id) do update set
		views = public.analytics_artworks_daily.views + excluded.views,
		lightbox_opens = public.analytics_artworks_daily.lightbox_opens + excluded.lightbox_opens;

	if p_event = 'view' then
		insert into public.analytics_categories_daily (day, category_id, clicks, artwork_views)
		select v_day, c.id, 0, 1
		from public.categories c
		where c.id in (
			select unnest(a.category_ids)
			from public.artworks a
			where a.id = p_artwork_id
			union
			select a.category_id
			from public.artworks a
			where a.id = p_artwork_id and a.category_id is not null
		)
		on conflict (day, category_id) do update set
			artwork_views = public.analytics_categories_daily.artwork_views + 1;
	end if;
end;
$$;

-- Record a category filter tab click on the public gallery
create or replace function public.record_category_click(p_category_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	v_day date := (now() at time zone 'utc')::date;
begin
	if p_category_id is null then
		return;
	end if;

	if not exists (select 1 from public.categories where id = p_category_id) then
		return;
	end if;

	insert into public.analytics_categories_daily (day, category_id, clicks, artwork_views)
	values (v_day, p_category_id, 1, 0)
	on conflict (day, category_id) do update set
		clicks = public.analytics_categories_daily.clicks + 1;
end;
$$;

-- Record an outbound click on a Lab project card
create or replace function public.record_lab_click(p_lab_item_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	v_day date := (now() at time zone 'utc')::date;
begin
	if p_lab_item_id is null then
		return;
	end if;

	if not exists (select 1 from public.lab_items where id = p_lab_item_id) then
		return;
	end if;

	insert into public.analytics_lab_daily (day, lab_item_id, clicks)
	values (v_day, p_lab_item_id, 1)
	on conflict (day, lab_item_id) do update set
		clicks = public.analytics_lab_daily.clicks + 1;
end;
$$;

revoke all on function public.record_page_view(text, boolean, text, text, text) from public;
grant execute on function public.record_page_view(text, boolean, text, text, text) to anon, authenticated;

revoke all on function public.record_artwork_event(uuid, text) from public;
grant execute on function public.record_artwork_event(uuid, text) to anon, authenticated;

revoke all on function public.record_category_click(uuid) from public;
grant execute on function public.record_category_click(uuid) to anon, authenticated;

revoke all on function public.record_lab_click(uuid) from public;
grant execute on function public.record_lab_click(uuid) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 7. Owner-Only Aggregated Analytics Summary RPC (Scales past 1,000-row cap)
-- ----------------------------------------------------------------------------
create or replace function public.get_analytics_summary(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
	v_cutoff date := case
		when p_days is null then null
		else (now() at time zone 'utc')::date - (greatest(1, p_days) - 1)
	end;
	v_daily jsonb;
	v_referrers jsonb;
	v_artworks jsonb;
	v_categories jsonb;
	v_lab jsonb;
begin
	if not public.is_studio_owner() then
		raise exception 'Forbidden' using errcode = '42501';
	end if;

	select coalesce(
		jsonb_agg(
			jsonb_build_object(
				'day', d.day,
				'page_views', d.page_views,
				'sessions', d.sessions,
				'gallery_views', d.gallery_views,
				'artwork_views', d.artwork_views,
				'lab_views', d.lab_views,
				'about_views', d.about_views,
				'lang_en', d.lang_en,
				'lang_my', d.lang_my,
				'device_mobile', d.device_mobile,
				'device_desktop', d.device_desktop
			)
			order by d.day asc
		),
		'[]'::jsonb
	)
	into v_daily
	from public.analytics_daily d
	where v_cutoff is null or d.day >= v_cutoff;

	select coalesce(
		jsonb_agg(
			jsonb_build_object('referrer', r.referrer, 'visits', r.visits)
			order by r.visits desc, r.referrer asc
		),
		'[]'::jsonb
	)
	into v_referrers
	from (
		select referrer, sum(visits)::integer as visits
		from public.analytics_referrers_daily
		where v_cutoff is null or day >= v_cutoff
		group by referrer
		having sum(visits) > 0
		order by sum(visits) desc, referrer asc
		limit 20
	) r;

	select coalesce(
		jsonb_agg(
			jsonb_build_object(
				'artwork_id', a.artwork_id,
				'views', a.views,
				'lightbox_opens', a.lightbox_opens
			)
			order by a.views desc, a.lightbox_opens desc
		),
		'[]'::jsonb
	)
	into v_artworks
	from (
		select
			artwork_id,
			sum(views)::integer as views,
			sum(lightbox_opens)::integer as lightbox_opens
		from public.analytics_artworks_daily
		where v_cutoff is null or day >= v_cutoff
		group by artwork_id
		having sum(views) > 0 or sum(lightbox_opens) > 0
	) a;

	select coalesce(
		jsonb_agg(
			jsonb_build_object(
				'category_id', c.category_id,
				'clicks', c.clicks,
				'artwork_views', c.artwork_views
			)
			order by (c.clicks + c.artwork_views) desc
		),
		'[]'::jsonb
	)
	into v_categories
	from (
		select
			category_id,
			sum(clicks)::integer as clicks,
			sum(artwork_views)::integer as artwork_views
		from public.analytics_categories_daily
		where v_cutoff is null or day >= v_cutoff
		group by category_id
		having sum(clicks) > 0 or sum(artwork_views) > 0
	) c;

	select coalesce(
		jsonb_agg(
			jsonb_build_object('lab_item_id', l.lab_item_id, 'clicks', l.clicks)
			order by l.clicks desc
		),
		'[]'::jsonb
	)
	into v_lab
	from (
		select lab_item_id, sum(clicks)::integer as clicks
		from public.analytics_lab_daily
		where v_cutoff is null or day >= v_cutoff
		group by lab_item_id
		having sum(clicks) > 0
	) l;

	return jsonb_build_object(
		'daily', v_daily,
		'referrers', v_referrers,
		'artworks', v_artworks,
		'categories', v_categories,
		'lab', v_lab
	);
end;
$$;

revoke all on function public.get_analytics_summary(integer) from public;
grant execute on function public.get_analytics_summary(integer) to authenticated;
