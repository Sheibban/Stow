begin;
insert into stow_private.owner(email,setup_digest) values ('fixture@example.invalid',encode(extensions.digest('fixture-code','sha256'),'hex'));
do $$ begin
  begin
    insert into auth.users(id,email,raw_user_meta_data) values ('cb8623b0-e2d8-41e0-9c25-ac92040ef977','outsider@example.invalid','{"stow_setup_code":"fixture-code"}');
    raise exception 'An outsider was able to register';
  exception when insufficient_privilege then null;
  end;
end $$;
insert into auth.users(id,email,raw_user_meta_data) values ('4abef6cf-e79b-4bea-8321-d3fd97b57bb0','fixture@example.invalid','{"stow_setup_code":"fixture-code"}');
do $$ begin
  if exists(select 1 from auth.users where id='4abef6cf-e79b-4bea-8321-d3fd97b57bb0' and raw_user_meta_data ? 'stow_setup_code') then
    raise exception 'Setup code persisted';
  end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','4abef6cf-e79b-4bea-8321-d3fd97b57bb0',true);
do $$ declare h uuid; a uuid; begin
  h := public.bootstrap_household();
  if h is null or h <> public.bootstrap_household() then raise exception 'Household bootstrap is not idempotent'; end if;
  a := public.save_stow_asset('{"name":"Fixture 50%_off","specs":{"VIN":"test"},"category":"vehicle","status":"active","purchase_price":1234.50}',jsonb_build_object('insurance',(current_date+4)::text));
  if not exists(select 1 from public.current_renewals(current_date+30) where asset_id=a and kind='insurance') then raise exception 'Vehicle renewal missing'; end if;
  if (select count(*) from public.inventory_search('50%_off')) <> 1 or (select count(*) from public.inventory_search('%__')) <> 0 then raise exception 'Inventory search interpreted wildcards'; end if;
  if (select purchase_total from public.inventory_summary()) <> 1234.50 then raise exception 'Inventory cost incorrect'; end if;
  insert into storage.objects(bucket_id,name) values ('stow-attachments',h::text||'/'||a::text||'/fixture.pdf');
  if not exists(select 1 from storage.objects where name=h::text||'/'||a::text||'/fixture.pdf') then raise exception 'Owner cannot read attachment'; end if;
end $$;
select set_config('request.jwt.claim.sub','cb8623b0-e2d8-41e0-9c25-ac92040ef977',true);
do $$ begin
  if exists(select 1 from public.assets) or exists(select 1 from storage.objects where bucket_id='stow-attachments') then raise exception 'Foreign access leaked data'; end if;
  begin
    perform public.bootstrap_household();
    raise exception 'Foreign user provisioned a household';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
insert into stow_private.mcp_settings(token_digest) values (encode(extensions.digest('test-token','sha256'),'hex'));
set local role anon;
do $$
declare request jsonb := '{"request_id":"00427774-5dab-441e-b1d7-cf9d054eefd8","assets":[{"name":"Imported fixture","category":"other"}]}';
 first_result jsonb;
begin
  begin perform public.stow_mcp('wrong-token','list_assets','{}'); raise exception 'Invalid MCP bearer was accepted';
  exception when insufficient_privilege then null;
  end;
  first_result:=public.stow_mcp('test-token','upsert_assets_bulk',request);
  if first_result is distinct from public.stow_mcp('test-token','upsert_assets_bulk',request) then
    raise exception 'MCP retry was not idempotent'; end if;
  if (select jsonb_array_length(public.stow_mcp('test-token','search_assets','{"query":"Imported fixture"}')->'items'))<>1 then
    raise exception 'MCP import not found'; end if;
  begin perform public.stow_mcp('test-token','upsert_assets_bulk',jsonb_set(request,'{assets,0,name}','"Changed fixture"'));
    raise exception 'Changed request was accepted';
  exception when raise_exception then
    if sqlerrm <> 'Request ID was already used with different input' then raise; end if;
  end;
end $$;
reset role;
rollback;
select true as web_inventory_and_mcp_passed;
