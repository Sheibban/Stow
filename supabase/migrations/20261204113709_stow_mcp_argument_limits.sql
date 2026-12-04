create or replace function public.stow_mcp(p_bearer text,p_tool text,p_payload jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare allowed text[]; item jsonb;
begin
  if p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>262144 then
    raise exception 'Invalid MCP arguments' using errcode='22023';
  end if;
  allowed := case p_tool
    when 'authorize' then array[]::text[]
    when 'list_assets' then array['category','status','location_id','cursor','limit']
    when 'search_assets' then array['category','status','location_id','cursor','limit','query']
    when 'get_asset_details' then array['id']
    when 'list_upcoming_renewals' then array['through','from','include_overdue']
    when 'upsert_assets_bulk' then array['request_id','assets']
    when 'add_maintenance_log' then array['request_id','asset_id','entry']
  end;
  if allowed is null or exists(select 1 from jsonb_object_keys(p_payload) as key where not (key=any(allowed))) then
    raise exception 'Invalid MCP arguments' using errcode='22023';
  end if;
  if p_tool='upsert_assets_bulk' then
    if jsonb_typeof(p_payload->'assets') is distinct from 'array' or jsonb_array_length(p_payload->'assets') not between 1 and 50 then
      raise exception 'Invalid asset batch' using errcode='22023';
    end if;
    for item in select value from jsonb_array_elements(p_payload->'assets') loop
      if jsonb_typeof(item)<>'object' or exists(select 1 from jsonb_object_keys(item) as key where key not in
          ('id','name','category','status','location_id','brand','model','serial_number','purchase_date','purchase_price','warranty_expiry','notes','specs'))
        or length(coalesce(item->>'notes',''))>10000
        or (item ? 'specs' and (jsonb_typeof(item->'specs')<>'object'
            or exists(select 1 from jsonb_each(item->'specs') as spec(key,value) where length(key) not between 1 and 100
              or jsonb_typeof(value) in ('object','array') or length(value#>>'{}')>2000)))
      then raise exception 'Invalid asset arguments' using errcode='22023'; end if;
    end loop;
  elsif p_tool='add_maintenance_log' then
    item:=p_payload->'entry';
    if jsonb_typeof(item) is distinct from 'object' or exists(select 1 from jsonb_object_keys(item) as key where key not in
          ('title','type','date','cost','odometer_km','next_due_date','notes')) or length(coalesce(item->>'notes',''))>10000
      then raise exception 'Invalid maintenance arguments' using errcode='22023'; end if;
  end if;
  return stow_private.mcp_call(p_bearer,p_tool,p_payload);
end $$;
