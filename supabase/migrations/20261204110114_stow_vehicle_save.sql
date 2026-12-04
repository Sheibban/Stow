create function public.save_stow_asset(p_row jsonb,p_renewals jsonb default '{}'::jsonb,p_id uuid default null)
returns uuid language plpgsql set search_path='' as $$
declare h uuid; x public.assets; id_out uuid; k text; due date; previous public.maintenance_logs; local_today date := timezone('Asia/Kolkata',now())::date;
begin
  select household_id into h from public.household_members where user_id=auth.uid() and role='owner' order by household_id limit 1;
  if h is null then raise exception 'Household not found' using errcode='42501'; end if;
  x := jsonb_populate_record(null::public.assets,p_row);
  if p_id is null then
    insert into public.assets(household_id,name,category,status,location_id,brand,model,serial_number,purchase_date,purchase_price,warranty_expiry,notes,specs)
    values(h,x.name,x.category,x.status,x.location_id,x.brand,x.model,x.serial_number,x.purchase_date,x.purchase_price,x.warranty_expiry,x.notes,x.specs) returning id into id_out;
  else
    update public.assets set name=x.name,category=x.category,status=x.status,location_id=x.location_id,brand=x.brand,model=x.model,serial_number=x.serial_number,
      purchase_date=x.purchase_date,purchase_price=x.purchase_price,warranty_expiry=x.warranty_expiry,notes=x.notes,specs=x.specs
    where id=p_id and household_id=h returning id into id_out;
    if id_out is null then raise exception 'Asset not found'; end if;
  end if;
  if x.category='vehicle' then
    foreach k in array array['insurance','puc'] loop
      if p_renewals ? k then
        due := (p_renewals->>k)::date;
        select * into previous from public.maintenance_logs where household_id=h and asset_id=id_out and type=k order by date desc,created_at desc,id desc limit 1;
        if found then update public.maintenance_logs set next_due_date=due where id=previous.id;
        elsif due is not null then insert into public.maintenance_logs(household_id,asset_id,title,type,date,next_due_date)
          values(h,id_out,case k when 'insurance' then 'Insurance' else 'PUC' end,k,least(local_today,due),due);
        end if;
      end if;
    end loop;
  end if;
  return id_out;
end $$;
revoke all on function public.save_stow_asset(jsonb,jsonb,uuid) from public,anon;
grant execute on function public.save_stow_asset(jsonb,jsonb,uuid) to authenticated;
