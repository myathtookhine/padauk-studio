-- ============================================================================
-- Padauk Studio — Real Unique Visitors, Devices, New vs Returning
-- Migration: 20261224000003_unique_visitors.sql (Idempotent)
-- ============================================================================
-- Replaces per-tab "session" counting with real unique visitors:
--   * Each browser keeps an anonymous random UUID in localStorage.
--   * The server stores only a SHA-256 hash of it, once per visitor per day,
--     together with device type, OS, browser, and UI language.
--   * No IPs, no cookies, no personal data.
--
-- ONE-TIME RESET: on first run this wipes the old session-based traffic data
-- (analytics_daily + analytics_referrers_daily) and drops the session /
-- language / device columns. Re-running the migration does NOT wipe data again.
-- Artwork, category, and lab analytics are kept.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. One-time reset of legacy session-based traffic data
-- ----------------------------------------------------------------------------
do $$
begin
	if exists (
		select 1 from information_schema.columns
		where table_schema = 'public'
			and table_name = 'analytics_daily'
			and column_name = 'sessions'
	) then
		truncate table public.analytics_daily;
		truncate table public.analytics_referrers_daily;

		alter table public.analytics_daily
			drop column if exists sessions,
			drop column if exists lang_en,
			drop column if exists lang_my,
			drop column if exists device_mobile,
			drop column if exists device_desktop;
	end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. Daily unique visitors (one row per anonymous visitor per day)
-- ----------------------------------------------------------------------------
create table if not exists public.analytics_visitors_daily (
	day date not null,
	visitor_hash text not null check (visitor_hash ~ '^[0-9a-f]{64}$'),
	device text not null default 'other'
		check (device in ('mobile', 'tablet', 'desktop', 'tv', 'other')),
	os text not null default 'other'
		check (os in ('ios', 'ipados', 'android', 'harmonyos', 'windows', 'macos', 'linux', 'chromeos', 'other')),
	browser text not null default 'other'
		check (browser in (
			'chrome', 'safari', 'firefox', 'edge', 'samsung', 'opera', 'uc', 'brave',
			'facebook', 'messenger', 'instagram', 'tiktok', 'telegram', 'viber', 'line', 'other'
		)),
	locale text not null default 'en' check (locale in ('en', 'my')),
	created_at timestamptz not null default now(),
	primary key (day, visitor_hash)
);

-- Used to find each visitor's first-ever day (new vs returning)
create index if not exists idx_analytics_visitors_hash_day
	on public.analytics_visitors_daily (visitor_hash, day);

alter table public.analytics_visitors_daily enable row level security;

drop policy if exists "Owner can read visitor analytics" on public.analytics_visitors_daily;
create policy "Owner can read visitor analytics"
	on public.analytics_visitors_daily
	for select
	to authenticated
	using (public.is_studio_owner());

-- ----------------------------------------------------------------------------
-- 3. Public RPC: record a unique visitor (idempotent per visitor per day)
-- ----------------------------------------------------------------------------
create or replace function public.record_visit(
	p_visitor_id uuid,
	p_device text default 'other',
	p_os text default 'other',
	p_browser text default 'other',
	p_locale text default 'en'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	-- Anti-spam: max visitor rows stored per day
	c_max_visitors_per_day constant integer := 5000;
	v_day date := (now() at time zone 'utc')::date;
	v_hash text;
	v_device text;
	v_os text;
	v_browser text;
	v_locale text := case when p_locale = 'my' then 'my' else 'en' end;
begin
	if p_visitor_id is null then
		return;
	end if;

	v_hash := encode(sha256(convert_to(p_visitor_id::text, 'UTF8')), 'hex');

	if exists (
		select 1 from public.analytics_visitors_daily
		where day = v_day and visitor_hash = v_hash
	) then
		return;
	end if;

	if (select count(*) from public.analytics_visitors_daily where day = v_day) >= c_max_visitors_per_day then
		return;
	end if;

	v_device := case
		when p_device in ('mobile', 'tablet', 'desktop', 'tv') then p_device
		else 'other'
	end;
	v_os := case
		when p_os in ('ios', 'ipados', 'android', 'harmonyos', 'windows', 'macos', 'linux', 'chromeos') then p_os
		else 'other'
	end;
	v_browser := case
		when p_browser in (
			'chrome', 'safari', 'firefox', 'edge', 'samsung', 'opera', 'uc', 'brave',
			'facebook', 'messenger', 'instagram', 'tiktok', 'telegram', 'viber', 'line'
		) then p_browser
		else 'other'
	end;

	insert into public.analytics_visitors_daily (day, visitor_hash, device, os, browser, locale)
	values (v_day, v_hash, v_device, v_os, v_browser, v_locale)
	on conflict (day, visitor_hash) do nothing;
end;
$$;

revoke all on function public.record_visit(uuid, text, text, text, text) from public;
grant execute on function public.record_visit(uuid, text, text, text, text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. record_page_view: page counters only (signature unchanged for old clients;
--    p_locale / p_device are now ignored — visitor table holds those)
-- ----------------------------------------------------------------------------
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
	c_max_referrers_per_day constant integer := 100;
	v_day date := (now() at time zone 'utc')::date;
	v_ref text := public.normalize_analytics_referrer(p_referrer);
begin
	if p_page_type is null or p_page_type not in ('gallery', 'artwork', 'lab', 'about') then
		return;
	end if;

	insert into public.analytics_daily (
		day, page_views, gallery_views, artwork_views, lab_views, about_views
	)
	values (
		v_day,
		1,
		case when p_page_type = 'gallery' then 1 else 0 end,
		case when p_page_type = 'artwork' then 1 else 0 end,
		case when p_page_type = 'lab' then 1 else 0 end,
		case when p_page_type = 'about' then 1 else 0 end
	)
	on conflict (day) do update set
		page_views = public.analytics_daily.page_views + 1,
		gallery_views = public.analytics_daily.gallery_views + excluded.gallery_views,
		artwork_views = public.analytics_daily.artwork_views + excluded.artwork_views,
		lab_views = public.analytics_daily.lab_views + excluded.lab_views,
		about_views = public.analytics_daily.about_views + excluded.about_views;

	-- Referrer is recorded once per visit (entry into the site)
	if p_is_new_session then
		if v_ref not in ('Direct', 'Other')
			and not exists (
				select 1 from public.analytics_referrers_daily
				where day = v_day and referrer = v_ref
			)
			and (
				select count(*) from public.analytics_referrers_daily
				where day = v_day and referrer not in ('Direct', 'Other')
			) >= c_max_referrers_per_day
		then
			v_ref := 'Other';
		end if;

		insert into public.analytics_referrers_daily (day, referrer, visits)
		values (v_day, v_ref, 1)
		on conflict (day, referrer) do update set
			visits = public.analytics_referrers_daily.visits + 1;
	end if;
end;
$$;

revoke all on function public.record_page_view(text, boolean, text, text, text) from public;
grant execute on function public.record_page_view(text, boolean, text, text, text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. Owner-only summary RPC with unique visitors + breakdowns
-- ----------------------------------------------------------------------------
-- Internal helper: visitor rows in range, tagged with each visitor's first-ever
-- day. Not exposed to API roles; only called from get_analytics_summary.
create or replace function public.analytics_range_visitors(p_cutoff date)
returns table (
	day date,
	visitor_hash text,
	device text,
	os text,
	browser text,
	locale text,
	first_day date
)
language sql
stable
set search_path = public
as $$
	select v.day, v.visitor_hash, v.device, v.os, v.browser, v.locale, f.first_day
	from public.analytics_visitors_daily v
	join (
		select visitor_hash, min(day) as first_day
		from public.analytics_visitors_daily
		group by visitor_hash
	) f using (visitor_hash)
	where p_cutoff is null or v.day >= p_cutoff;
$$;

revoke all on function public.analytics_range_visitors(date) from public, anon, authenticated;

-- Definitions (for the selected range):
--   visitors.total     = distinct visitors seen in range
--   visitors.new       = visitors whose first-ever visit falls in range
--   visitors.returning = visitors who came back in range on a later day than
--                        their first-ever visit
--   (A visitor can be both new and returning in the same range.)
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
	v_visitors jsonb;
	v_devices jsonb;
	v_os jsonb;
	v_browsers jsonb;
	v_languages jsonb;
	v_referrers jsonb;
	v_artworks jsonb;
	v_categories jsonb;
	v_lab jsonb;
begin
	if not public.is_studio_owner() then
		raise exception 'Forbidden' using errcode = '42501';
	end if;

	-- Daily traffic: page counters + unique visitors per day
	select coalesce(
		jsonb_agg(
			jsonb_build_object(
				'day', d.day,
				'page_views', coalesce(d.page_views, 0),
				'gallery_views', coalesce(d.gallery_views, 0),
				'artwork_views', coalesce(d.artwork_views, 0),
				'lab_views', coalesce(d.lab_views, 0),
				'about_views', coalesce(d.about_views, 0),
				'visitors', coalesce(d.visitors, 0),
				'new_visitors', coalesce(d.new_visitors, 0)
			)
			order by d.day asc
		),
		'[]'::jsonb
	)
	into v_daily
	from (
		select
			coalesce(a.day, rv.day) as day,
			a.page_views,
			a.gallery_views,
			a.artwork_views,
			a.lab_views,
			a.about_views,
			rv.visitors,
			rv.new_visitors
		from (
			select * from public.analytics_daily
			where v_cutoff is null or day >= v_cutoff
		) a
		full outer join (
			select
				day,
				count(*)::integer as visitors,
				count(*) filter (where day = first_day)::integer as new_visitors
			from public.analytics_range_visitors(v_cutoff)
			group by day
		) rv on rv.day = a.day
	) d;

	select jsonb_build_object(
		'total', count(distinct visitor_hash),
		'new', count(distinct visitor_hash) filter (where first_day = day),
		'returning', count(distinct visitor_hash) filter (where day > first_day)
	)
	into v_visitors
	from public.analytics_range_visitors(v_cutoff);

	select coalesce(jsonb_agg(jsonb_build_object('key', k, 'visitors', n) order by n desc, k), '[]'::jsonb)
	into v_devices
	from (
		select device as k, count(distinct visitor_hash)::integer as n
		from public.analytics_range_visitors(v_cutoff) group by device
	) s;

	select coalesce(jsonb_agg(jsonb_build_object('key', k, 'visitors', n) order by n desc, k), '[]'::jsonb)
	into v_os
	from (
		select os as k, count(distinct visitor_hash)::integer as n
		from public.analytics_range_visitors(v_cutoff) group by os
	) s;

	select coalesce(jsonb_agg(jsonb_build_object('key', k, 'visitors', n) order by n desc, k), '[]'::jsonb)
	into v_browsers
	from (
		select browser as k, count(distinct visitor_hash)::integer as n
		from public.analytics_range_visitors(v_cutoff) group by browser
	) s;

	select coalesce(jsonb_agg(jsonb_build_object('key', k, 'visitors', n) order by n desc, k), '[]'::jsonb)
	into v_languages
	from (
		select locale as k, count(distinct visitor_hash)::integer as n
		from public.analytics_range_visitors(v_cutoff) group by locale
	) s;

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
		'visitors', v_visitors,
		'devices', v_devices,
		'os', v_os,
		'browsers', v_browsers,
		'languages', v_languages,
		'referrers', v_referrers,
		'artworks', v_artworks,
		'categories', v_categories,
		'lab', v_lab
	);
end;
$$;

revoke all on function public.get_analytics_summary(integer) from public;
grant execute on function public.get_analytics_summary(integer) to authenticated;
