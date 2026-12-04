create extension if not exists pgcrypto with schema extensions;
create schema stow_private;
revoke all on schema stow_private from public, anon, authenticated;
create table stow_private.owner (
  singleton boolean primary key default true check (singleton),
  email text not null,
  setup_digest text,
  user_id uuid unique
);
create table public.households (id uuid primary key default gen_random_uuid(), name text not null default 'Home', created_at timestamptz not null default now());
create table public.household_members (
  household_id uuid not null references public.households,
  user_id uuid not null references auth.users on delete cascade,
  role text not null default 'owner' check (role in ('owner','member')),
  primary key (household_id,user_id)
);
create index household_members_user on public.household_members(user_id);
create table public.locations (
  id uuid primary key default gen_random_uuid(), household_id uuid not null references public.households,
  name text not null check (length(btrim(name)) between 1 and 120), parent_id uuid, notes text,
  unique (household_id,id), foreign key (household_id,parent_id) references public.locations(household_id,id)
);
create table public.assets (
  id uuid primary key default gen_random_uuid(), household_id uuid not null references public.households,
  location_id uuid, name text not null check (length(btrim(name)) between 1 and 180),
  category text not null check (category in ('electronics','appliance','vehicle','furniture','other')),
  brand text, model text, serial_number text, purchase_date date, purchase_price numeric(14,2) check (purchase_price >= 0),
  warranty_expiry date, specs jsonb not null default '{}' check (jsonb_typeof(specs)='object'), notes text,
  status text not null default 'active' check (status in ('active','sold','scrapped')), created_at timestamptz not null default now(),
  unique (household_id,id), foreign key (household_id,location_id) references public.locations(household_id,id)
);
create index assets_household_status on public.assets(household_id,status,created_at,id);
create index assets_location on public.assets(household_id,location_id);
create table public.maintenance_logs (
  id uuid primary key default gen_random_uuid(), asset_id uuid not null, household_id uuid not null,
  title text not null check (length(btrim(title)) between 1 and 180),
  type text not null check (type in ('service','insurance','puc','repair','filter_change','other')),
  date date not null, cost numeric(14,2) check (cost >= 0), odometer_km integer check (odometer_km >= 0),
  next_due_date date check (next_due_date >= date), notes text, created_at timestamptz not null default now(),
  unique (household_id,asset_id,id), foreign key (household_id,asset_id) references public.assets(household_id,id)
);
create index maintenance_by_asset on public.maintenance_logs(household_id,asset_id,type,date desc,created_at desc,id desc);
create table public.attachments (
  id uuid primary key default gen_random_uuid(), asset_id uuid not null, maintenance_log_id uuid, household_id uuid not null,
  file_path text not null unique check (split_part(file_path,'/',1)=household_id::text and split_part(file_path,'/',2)=asset_id::text),
  file_type text not null check (file_type in ('image','pdf')),
  label text not null check (label in ('invoice','warranty_card','insurance','manual','photo')),
  foreign key (household_id,asset_id) references public.assets(household_id,id),
  foreign key (household_id,asset_id,maintenance_log_id) references public.maintenance_logs(household_id,asset_id,id)
);
create table public.notification_preferences (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  lead_days integer[] not null default array[30,7,1] check (lead_days <@ array[30,7,1] and array_position(lead_days,null) is null)
);
create table public.device_tokens (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
  expo_push_token text not null unique, platform text not null check (platform='android'), updated_at timestamptz not null default now()
);

create function stow_private.owner_signup() returns trigger language plpgsql security definer set search_path = '' as $$
declare selected stow_private.owner%rowtype;
begin
  select * into selected from stow_private.owner where singleton for update;
  if selected.user_id is not null or selected.setup_digest is null or
     lower(new.email) is distinct from selected.email or
     encode(extensions.digest(coalesce(new.raw_user_meta_data->>'stow_setup_code',''),'sha256'),'hex') <> selected.setup_digest
  then raise exception 'Stow access is by invitation only' using errcode='42501'; end if;
  new.raw_user_meta_data := coalesce(new.raw_user_meta_data,'{}'::jsonb) - 'stow_setup_code';
  update stow_private.owner set user_id=new.id, setup_digest=null where singleton;
  return new;
end $$;
revoke all on function stow_private.owner_signup() from public, anon, authenticated;
create trigger stow_owner_signup before insert on auth.users for each row execute function stow_private.owner_signup();

create function stow_private.bootstrap() returns uuid language plpgsql security definer set search_path='' as $$
declare owner_id uuid; h uuid;
begin
  select user_id into owner_id from stow_private.owner where singleton for update;
  if owner_id is null or owner_id is distinct from auth.uid() then
    raise exception 'Stow access is by invitation only' using errcode='42501';
  end if;
  select household_id into h from public.household_members where user_id=owner_id and role='owner' order by household_id limit 1;
  if h is null then
    insert into public.households default values returning id into h;
    insert into public.household_members(household_id,user_id) values (h,owner_id);
  end if;
  return h;
end $$;
create function public.bootstrap_household() returns uuid language sql set search_path='' as $$
  select stow_private.bootstrap()
$$;
revoke all on function stow_private.bootstrap(),public.bootstrap_household() from public, anon;
grant usage on schema stow_private to authenticated;
grant execute on function stow_private.bootstrap(),public.bootstrap_household() to authenticated;

alter table public.households enable row level security;
alter table public.household_members enable row level security;
create policy own_membership on public.household_members for select to authenticated using (user_id=(select auth.uid()));
create policy member_household on public.households for select to authenticated using (id in (select household_id from public.household_members));
revoke all on public.households,public.household_members from anon,authenticated;
grant select on public.households,public.household_members to authenticated;
do $$
declare relation text;
begin
 foreach relation in array array['locations','assets','maintenance_logs','attachments'] loop
   execute format('alter table public.%I enable row level security',relation);
   execute format('revoke all on public.%I from anon, authenticated',relation);
   execute format('grant select,insert,update on public.%I to authenticated',relation);
   execute format('create policy member_select on public.%I for select to authenticated using (household_id in (select household_id from public.household_members))',relation);
   execute format('create policy member_insert on public.%I for insert to authenticated with check (household_id in (select household_id from public.household_members))',relation);
   execute format('create policy member_update on public.%I for update to authenticated using (household_id in (select household_id from public.household_members)) with check (household_id in (select household_id from public.household_members))',relation);
 end loop;
 foreach relation in array array['notification_preferences','device_tokens'] loop
   execute format('alter table public.%I enable row level security',relation);
   execute format('revoke all on public.%I from anon, authenticated',relation);
   execute format('grant select,insert,update,delete on public.%I to authenticated',relation);
   execute format('create policy owner_only on public.%I for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()))',relation);
 end loop;
end $$;
grant delete on public.locations to authenticated;
create policy member_delete on public.locations for delete to authenticated using (household_id in (select household_id from public.household_members));

create function stow_private.check_location() returns trigger language plpgsql set search_path='' as $$
begin
  if new.parent_id is null and tg_op='INSERT' then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.household_id::text,0));
  if exists (
    with recursive chain(id,parent_id) as (
      select id,parent_id from public.locations where id=new.parent_id and household_id=new.household_id
      union
      select l.id,l.parent_id from public.locations l join chain c on l.id=c.parent_id where l.household_id=new.household_id
    ) select 1 from chain where id=new.id
  ) or new.parent_id=new.id then raise exception 'Locations cannot contain themselves'; end if;
  return new;
end $$;
create trigger locations_no_cycles before insert or update of parent_id on public.locations for each row execute function stow_private.check_location();

create function public.current_renewals(p_through date, p_from date default null) returns table(asset_id uuid, name text, kind text, title text, due date)
language sql stable set search_path='' as $$
  with latest as (
    select distinct on (asset_id,type) asset_id,type,title,next_due_date
    from public.maintenance_logs order by asset_id,type,date desc,created_at desc,id desc
  ), dates as (
    select a.id,a.name,'warranty'::text as kind,'Warranty'::text as title,a.warranty_expiry as due from public.assets a where a.status='active'
    union all select a.id,a.name,l.type,l.title,l.next_due_date from latest l join public.assets a on a.id=l.asset_id where a.status='active'
  )
  select * from dates where due<=p_through and (p_from is null or due>=p_from) order by due,id,kind
$$;
create function public.inventory_summary() returns table(asset_count bigint,purchase_total numeric) language sql stable set search_path='' as $$
 select count(*),coalesce(sum(purchase_price),0) from public.assets where status='active'
$$;
create function public.inventory_search(p_text text default '',p_category text default '',p_location uuid default null,p_status text default 'active',p_sort text default 'newest',p_page int default 0)
returns setof public.assets language sql stable set search_path='' as $$
 select * from public.assets a where (p_category='' or a.category=p_category) and (p_location is null or a.location_id=p_location)
 and (p_status='' or a.status=p_status) and (p_text='' or strpos(lower(concat_ws(' ',a.name,a.brand,a.serial_number,a.notes,a.specs::text)),lower(left(p_text,200)))>0)
 order by case when p_sort='name' then lower(a.name) end,case when p_sort='price' then a.purchase_price end desc nulls last,case when p_sort='warranty' then a.warranty_expiry end nulls last,a.created_at desc,a.id
 limit 26 offset (least(greatest(p_page,0),4000)*25)
$$;
revoke all on function public.current_renewals(date,date),public.inventory_summary(),public.inventory_search(text,text,uuid,text,text,int) from public, anon;
grant execute on function public.current_renewals(date,date),public.inventory_summary(),public.inventory_search(text,text,uuid,text,text,int) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('stow-attachments','stow-attachments',false,10485760,array['image/jpeg','image/png','application/pdf']);
create policy stow_file_select on storage.objects for select to authenticated using (
 bucket_id='stow-attachments' and exists(select 1 from public.assets a where a.household_id::text=split_part(storage.objects.name,'/',1) and a.id::text=split_part(storage.objects.name,'/',2))
);
create policy stow_file_insert on storage.objects for insert to authenticated with check (
 bucket_id='stow-attachments' and exists(select 1 from public.assets a where a.household_id::text=split_part(storage.objects.name,'/',1) and a.id::text=split_part(storage.objects.name,'/',2))
);
create policy stow_unlinked_file_delete on storage.objects for delete to authenticated using (
 bucket_id='stow-attachments' and exists(select 1 from public.assets a where a.household_id::text=split_part(storage.objects.name,'/',1) and a.id::text=split_part(storage.objects.name,'/',2))
 and not exists(select 1 from public.attachments a where a.file_path=storage.objects.name)
);
