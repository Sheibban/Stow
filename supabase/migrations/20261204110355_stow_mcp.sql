create table stow_private.mcp_settings (singleton boolean primary key default true check (singleton), token_digest text not null);
create table stow_private.mcp_writes (
  tool text not null, request_id uuid not null, input_digest text not null, output jsonb not null, primary key(tool,request_id)
);
revoke all on stow_private.mcp_settings,stow_private.mcp_writes from public,anon,authenticated;

create function stow_private.mcp_call(p_bearer text,p_tool text,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare h uuid; result jsonb; item jsonb; row public.assets; uid uuid; request_id_in uuid; inp text; prior stow_private.mcp_writes;
  page_size int := least(greatest(coalesce((p_payload->>'limit')::int,25),1),50);
  after_id uuid := (p_payload->>'cursor')::uuid; saved jsonb := '[]'; i int:=0;
begin
  if p_bearer is null or length(p_bearer)>128 or not exists(
    select 1 from stow_private.mcp_settings where singleton and token_digest=encode(extensions.digest(p_bearer,'sha256'),'hex')
  ) then raise exception 'Unauthorized' using errcode='42501'; end if;
  if p_tool='authorize' then return 'true'::jsonb; end if;
  select m.household_id into h from public.household_members m join stow_private.owner o on m.user_id=o.user_id
    where o.singleton and m.role='owner' order by m.household_id limit 1;
  if h is null then raise exception 'Owner household is not ready'; end if;
  if p_tool in ('list_assets','search_assets') then
    select coalesce(jsonb_agg(to_jsonb(a) order by a.id),'[]') into result
    from (
      select * from public.assets a where a.household_id=h and (after_id is null or a.id>after_id)
        and (not (p_payload ? 'category') or a.category=p_payload->>'category')
        and (not (p_payload ? 'status') or a.status=p_payload->>'status')
        and (not (p_payload ? 'location_id') or a.location_id=(p_payload->>'location_id')::uuid)
        and (p_tool='list_assets' or strpos(lower(concat_ws(' ',a.name,a.brand,a.serial_number,a.notes,a.specs::text)),lower(left(p_payload->>'query',200)))>0)
        order by a.id limit page_size+1
    ) a;
    return jsonb_build_object('items',(select coalesce(jsonb_agg(value order by ordinality),'[]') from jsonb_array_elements(result) with ordinality where ordinality<=page_size),
      'nextCursor',case when jsonb_array_length(result)>page_size then result->(page_size-1)->>'id' end);
  elsif p_tool='get_asset_details' then
    uid := (p_payload->>'id')::uuid;
    select to_jsonb(a) into result from public.assets a where a.id=uid and a.household_id=h;
    if result is null then raise exception 'Asset not found'; end if;
    return jsonb_build_object('asset',result,
      'maintenance',(select coalesce(jsonb_agg(to_jsonb(m)),'[]') from (select * from public.maintenance_logs where household_id=h and asset_id=uid order by date desc,created_at desc,id desc limit 50) m),
      'attachments',(select coalesce(jsonb_agg(to_jsonb(f)),'[]') from (select id,label,file_type,maintenance_log_id from public.attachments where household_id=h and asset_id=uid order by id limit 50) f));
  elsif p_tool='list_upcoming_renewals' then
    select coalesce(jsonb_agg(to_jsonb(rows) order by due,asset_id,kind),'[]') into result from (
      with latest as (
        select distinct on (asset_id,type) * from public.maintenance_logs where household_id=h order by asset_id,type,date desc,created_at desc,id desc
      ), dates as (
        select a.id as asset_id,a.name,'warranty'::text as kind,'Warranty'::text as title,a.warranty_expiry as due from public.assets a where a.household_id=h and a.status='active'
        union all select a.id,a.name,m.type,m.title,m.next_due_date from latest m join public.assets a on a.id=m.asset_id where a.household_id=h and a.status='active'
      )
      select * from dates where due <= (p_payload->>'through')::date
        and ((p_payload->>'include_overdue')::boolean is true or due>=coalesce((p_payload->>'from')::date,timezone('Asia/Kolkata',now())::date))
      order by due,asset_id,kind limit 100
    ) rows;
    return result;
  elsif p_tool not in ('upsert_assets_bulk','add_maintenance_log') then raise exception 'Invalid operation'; end if;

  request_id_in := (p_payload->>'request_id')::uuid;
  if request_id_in is null then raise exception 'Request ID is required'; end if;
  inp := encode(extensions.digest((p_payload-'request_id')::text,'sha256'),'hex');
  perform pg_advisory_xact_lock(hashtextextended(p_tool||request_id_in::text,0));
  select * into prior from stow_private.mcp_writes w where w.tool=p_tool and w.request_id=request_id_in;
  if found then
    if prior.input_digest<>inp then raise exception 'Request ID was already used with different input'; end if;
    return prior.output;
  end if;

  if p_tool='upsert_assets_bulk' then
    if jsonb_typeof(p_payload->'assets') is distinct from 'array' or jsonb_array_length(p_payload->'assets') not between 1 and 50 then
      raise exception 'Send between 1 and 50 assets'; end if;
    for item in select value from jsonb_array_elements(p_payload->'assets') loop
      begin
        uid := (item->>'id')::uuid;
        if uid is null then
          row := jsonb_populate_record(null::public.assets,item);
          insert into public.assets(household_id,name,category,status,location_id,brand,model,serial_number,purchase_date,purchase_price,warranty_expiry,notes,specs)
          values(h,row.name,row.category,coalesce(row.status,'active'),row.location_id,row.brand,row.model,row.serial_number,row.purchase_date,row.purchase_price,row.warranty_expiry,row.notes,coalesce(row.specs,'{}'))
          returning id into uid;
        else
          select * into row from public.assets where id=uid and household_id=h for update;
          if not found then raise exception 'Asset not found'; end if;
          row := jsonb_populate_record(row,item-'id');
          update public.assets set name=row.name,category=row.category,status=row.status,location_id=row.location_id,brand=row.brand,model=row.model,
            serial_number=row.serial_number,purchase_date=row.purchase_date,purchase_price=row.purchase_price,warranty_expiry=row.warranty_expiry,notes=row.notes,specs=row.specs
            where id=uid and household_id=h;
        end if;
        saved := saved || jsonb_build_array(jsonb_build_object('index',i,'id',uid));
      exception when others then raise exception 'Invalid asset at index %',i;
      end;
      i:=i+1;
    end loop;
    result:=jsonb_build_object('assets',saved);
  else
    uid := (p_payload->>'asset_id')::uuid;
    if not exists(select 1 from public.assets where household_id=h and id=uid) then raise exception 'Asset not found'; end if;
    insert into public.maintenance_logs(household_id,asset_id,title,type,date,cost,odometer_km,next_due_date,notes)
    select h,uid,m.title,m.type,m.date,m.cost,m.odometer_km,m.next_due_date,m.notes
    from jsonb_populate_record(null::public.maintenance_logs,p_payload->'entry') m returning jsonb_build_object('id',id) into result;
  end if;
  insert into stow_private.mcp_writes(tool,request_id,input_digest,output) values(p_tool,request_id_in,inp,result);
  return result;
end $$;
create function public.stow_mcp(p_bearer text,p_tool text,p_payload jsonb) returns jsonb language sql set search_path='' as $$
  select stow_private.mcp_call(p_bearer,p_tool,p_payload)
$$;
revoke all on function stow_private.mcp_call(text,text,jsonb),public.stow_mcp(text,text,jsonb) from public,anon,authenticated;
grant usage on schema stow_private to anon;
grant execute on function stow_private.mcp_call(text,text,jsonb),public.stow_mcp(text,text,jsonb) to anon,authenticated;
