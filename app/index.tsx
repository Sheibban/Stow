import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { useLocalSearchParams } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../components/ui/text';
import { connection } from '../src/client';
import type { Tables } from '../src/database.types';
import { asset, categories, labelText, labels, maintenance, maintenanceTypes, moneyText, ownerDate, statuses } from '../src/domain';
import { Button, Choices, Feedback, Field, Panel, Title } from '../src/ui';

const queryClient = new QueryClient({ defaultOptions: {queries: {retry: false, staleTime: 15000}} });
const bucket = 'stow-attachments';
type Client = NonNullable<typeof connection>;
type Asset = Tables<'assets'>;
type Location = Tables<'locations'>;

function unwrap<T>(result:{data:T;error:unknown}) {
  if(result.error) throw result.error;
  return result.data;
}
const optional = (text:string) => text.trim() || null;
const numberOrNull = (text:string) => text.trim() ? Number(text) : null;
const dates = 'YYYY-MM-DD';

export default function Home() {
  return <QueryClientProvider client={queryClient}><Gate/></QueryClientProvider>;
}

function Gate() {
  const {activate} = useLocalSearchParams<{activate?:string}>();
  const [session,setSession] = useState<Session|null|undefined>(undefined);
  useEffect(()=>{
    if (!connection) { setSession(null); return; }
    const subscription = connection.auth.onAuthStateChange((_event,next)=>{
      if(!next) queryClient.clear();
      setSession(next);
    }).data.subscription;
    return ()=>subscription.unsubscribe();
  },[]);
  return <SafeAreaView className="flex-1 bg-background"><ScrollView keyboardShouldPersistTaps="handled"
    contentContainerClassName="mx-auto w-full max-w-6xl gap-6 px-5 py-7 md:px-10 md:py-10">
    <View className="flex-row items-center gap-3">
      <Image accessible={false} source={require('../assets/stow/favicon.png')} style={{width:32,height:32,borderRadius:8}}/>
      <Text className="text-xl font-bold tracking-tight">Stow</Text>
    </View>
    {!connection ? <Feedback error="The Supabase connection is missing."/> :
      session===undefined ? <Feedback busy/> :
      session ? <Workspace client={connection} session={session}/> :
      <SignIn client={connection} activation={activate==='1'}/>}
  </ScrollView></SafeAreaView>;
}

function SignIn({client,activation}:{client:Client;activation:boolean}) {
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [code,setCode]=useState('');
  const [error,setError]=useState<unknown>();
  const [info,setInfo]=useState('');
  const [busy,setBusy]=useState(false);
  async function submit() {
    setBusy(true); setError(undefined); setInfo('');
    try {
      if(activation) {
        if(password.length<12 || !code.trim()) throw new Error('Enter the setup code and a password with at least 12 characters.');
        const result = unwrap(await client.auth.signUp({email:email.trim(),password,options:{data:{stow_setup_code:code.trim()},emailRedirectTo:typeof window==='undefined'?undefined:window.location.origin}}));
        if(!result.session) setInfo('Check your email to confirm your account, then sign in on the Stow home page.');
        setCode('');
      } else {
        const result = await client.auth.signInWithPassword({email:email.trim(),password});
        if (result.error) throw result.error;
      }
    } catch (e) { setError(activation ? new Error('Activation failed. Check your email, password and setup code.') : e); }
    finally { setBusy(false); }
  }
  return <View className="mx-auto mt-12 w-full max-w-md">
    <Panel><Title>{activation?'Activate Stow':'Sign in to Stow'}</Title>
      <Field label="Email" value={email} onChange={setEmail}/>
      <Field label="Password" value={password} onChange={setPassword} secure/>
      {activation && <Field label="Setup code" value={code} onChange={setCode} secure/>}
      <Feedback error={error} busy={busy}/>{!!info && <Text>{info}</Text>}
      <Button title={activation?'Activate account':'Sign in'} onPress={()=>void submit()} disabled={busy||!email||!password} primary/>
    </Panel>
  </View>;
}

type Page = 'Overview'|'Inventory'|'Settings'|'Add asset'|'Asset'|'Edit asset';

function Workspace({client,session}:{client:Client;session:Session}) {
  const q = useQueryClient();
  const [page,setPage]=useState<Page>('Overview');
  const [selected,setSelected]=useState('');
  const [search,setSearch]=useState('');
  const household=useQuery({queryKey:['household',session.user.id],queryFn:async()=>unwrap(await client.rpc('bootstrap_household'))});
  const h=household.data;
  const locations=useQuery({queryKey:['locations',h],enabled:!!h,queryFn:async()=>unwrap(await client.from('locations').select().eq('household_id',h!).order('name'))??[]});
  const show=(id:string)=>{setSelected(id);setPage('Asset');};
  const back=()=>setPage('Inventory');
  return <>
    <View className="flex-row flex-wrap items-center gap-2">
      {(['Overview','Inventory','Settings'] as const).map(p=><Button key={p} title={p} onPress={()=>setPage(p)} primary={p===page}/>)}
      <Button title="Sign out" onPress={()=>void client.auth.signOut()}/>
    </View>
    <Feedback error={household.error||locations.error} busy={household.isPending}/>
    {household.isError && <Button title="Retry" onPress={()=>void household.refetch()}/>}
    {!!h && <>
      {page==='Overview' && <Dashboard client={client} household={h} search={search} setSearch={setSearch} openInventory={back} show={show} add={()=>setPage('Add asset')}/>}
      {page==='Inventory' && <Inventory client={client} household={h} locations={locations.data??[]} search={search} setSearch={setSearch} show={show} add={()=>setPage('Add asset')}/>}
      {page==='Settings' && <Settings client={client} household={h} user={session.user.id} locations={locations.data??[]}/>}
      {(page==='Add asset'||page==='Edit asset') && <AssetForm key={page+selected} client={client} household={h} id={page==='Edit asset'?selected:undefined}
        locations={locations.data??[]} close={page==='Edit asset'?()=>show(selected):back}
        saved={id=>{void q.invalidateQueries();show(id);}}/>}
      {page==='Asset' && <AssetDetail key={selected} client={client} household={h} id={selected} locations={locations.data??[]} edit={()=>setPage('Edit asset')} back={back}/>}
    </>}
  </>;
}

function Dashboard({client,household,search,setSearch,openInventory,show,add}:{client:Client;household:string;search:string;setSearch:(s:string)=>void;openInventory:()=>void;show:(s:string)=>void;add:()=>void}) {
  const count=useQuery({queryKey:['summary',household],queryFn:async()=>unwrap(await client.rpc('inventory_summary'))?.[0]});
  const due=useQuery({queryKey:['due',household,ownerDate()],queryFn:async()=>unwrap(await client.rpc('current_renewals',{p_through:ownerDate(30)}))??[]});
  return <>
    <View className="gap-2"><Title>Home overview</Title><Text className="text-muted-foreground">A place for everything you own, and everything coming due.</Text></View>
    <Panel><Field label="Search your inventory" value={search} onChange={setSearch} placeholder="Item name, brand or serial number"/>
      <View className="flex-row flex-wrap gap-2"><Button title="Search inventory" onPress={openInventory}/><Button title="Add asset" primary onPress={add}/></View>
    </Panel>
    <Feedback error={count.error||due.error} busy={count.isPending||due.isPending}/>
    <View className="gap-3 md:flex-row">
      <View className="flex-1"><Panel><Text className="text-muted-foreground">Active assets</Text><Text className="text-3xl font-bold">{count.data?.asset_count??'—'}</Text></Panel></View>
      <View className="flex-1"><Panel><Text className="text-muted-foreground">Recorded purchase cost</Text><Text className="text-3xl font-bold">{moneyText(count.data?.purchase_total??null)}</Text></Panel></View>
    </View>
    <Panel><Text className="text-xl font-bold">Expiring & due soon</Text>
      {due.isSuccess && due.data.length===0 && <Text className="text-muted-foreground">Nothing is due in the next 30 days.</Text>}
      {due.data?.map(row=><Pressable key={row.asset_id+row.kind+row.due} accessibilityRole="button" onPress={()=>show(row.asset_id)}
        className="gap-1 border-t border-border pt-3"><Text className="font-semibold">{row.name} · {row.title}</Text>
        <Text className={row.due<ownerDate()?'text-sm text-destructive':'text-sm text-muted-foreground'}>{row.due<ownerDate()?'Overdue · ':''}{row.due}</Text></Pressable>)}
    </Panel>
  </>;
}

function Inventory({client,household,locations,search,setSearch,show,add}:{client:Client;household:string;locations:Location[];search:string;setSearch:(s:string)=>void;show:(s:string)=>void;add:()=>void}) {
  const [category,setCategory]=useState(''),[location,setLocation]=useState(''),[status,setStatus]=useState('active'),[sort,setSort]=useState('newest'),[index,setIndex]=useState(0);
  const [query,setQuery]=useState(search);
  useEffect(()=>{const timer=setTimeout(()=>setQuery(search),250);return ()=>clearTimeout(timer);},[search]);
  const results=useQuery({queryKey:['assets',household,query,category,location,status,sort,index],queryFn:async()=>unwrap(await client.rpc('inventory_search',{
    p_text:query,p_category:category,p_location:location||undefined,p_status:status,p_sort:sort,p_page:index,
  }))??[]});
  return <>
    <View className="flex-row flex-wrap items-start justify-between gap-3"><Title>Inventory</Title><Button title="Add asset" onPress={add} primary/></View>
    <Panel><Field label="Search inventory" value={search} onChange={value=>{setSearch(value);setIndex(0);}}/>
      <Choices label="Category" options={[{id:'',name:'All'},...categories]} value={category} onChange={s=>{setCategory(s);setIndex(0);}}/>
      <Choices label="Location" options={[{id:'',name:'All'},...locations]} value={location} onChange={s=>{setLocation(s);setIndex(0);}}/>
      <Choices label="Status" options={[...statuses,{id:'',name:'All'}]} value={status} onChange={s=>{setStatus(s);setIndex(0);}}/>
      <Choices label="Sort by" options={['newest','name','price','warranty']} value={sort} onChange={s=>{setSort(s);setIndex(0);}}/>
    </Panel>
    <Feedback error={results.error} busy={results.isPending}/>
    {results.isSuccess && <Panel>
      <View className="hidden flex-row gap-4 md:flex"><Text className="flex-[2] font-semibold">Asset</Text><Text className="flex-1 font-semibold">Location</Text><Text className="flex-1 font-semibold">Cost</Text><Text className="flex-1 font-semibold">Warranty</Text></View>
      {results.data.length===0 && <Text className="text-muted-foreground">No assets match your filters.</Text>}
      {results.data.slice(0,25).map(row=><Pressable key={row.id} accessibilityRole="button" onPress={()=>show(row.id)}
        className="gap-1 border-t border-border py-3 md:flex-row md:gap-4">
        <View className="flex-[2]"><Text className="font-semibold">{row.name}</Text><Text className="text-sm text-muted-foreground">{labelText(row.category)} · {labelText(row.status)}</Text></View>
        <Text className="flex-1 text-sm">{locations.find(item=>item.id===row.location_id)?.name??'—'}</Text>
        <Text className="flex-1 text-sm">{moneyText(row.purchase_price)}</Text><Text className="flex-1 text-sm">{row.warranty_expiry??'—'}</Text>
      </Pressable>)}
      <View className="flex-row gap-2">{index>0 && <Button title="Previous" onPress={()=>setIndex(index-1)}/>}
        {results.data.length>25 && <Button title="Next" onPress={()=>setIndex(index+1)}/>}</View>
    </Panel>}
  </>;
}

const blank={name:'',category:'other',status:'active',location_id:'',brand:'',model:'',serial_number:'',purchase_date:'',purchase_price:'',warranty_expiry:'',notes:'',specs:'',registration:'',vin:'',insurance:'',puc:''};
type Draft=typeof blank;
function toDraft(a:Asset, insurance='', puc=''):Draft {
  const spec=a.specs && typeof a.specs==='object' && !Array.isArray(a.specs)?{...a.specs}:{};
  const registration=String(spec['Registration Number']??spec.Registration??''),vin=String(spec.VIN??'');
  if(a.category==='vehicle'){delete spec['Registration Number'];delete spec.Registration;delete spec.VIN;}
  return {name:a.name,category:a.category,status:a.status,location_id:a.location_id??'',brand:a.brand??'', model:a.model??'',
    serial_number:a.serial_number??'',purchase_date:a.purchase_date??'', purchase_price:String(a.purchase_price??''),warranty_expiry:a.warranty_expiry??'',
    notes:a.notes??'',specs:Object.keys(spec).length?JSON.stringify(spec,null,2):'',registration,vin,insurance,puc};
}
function AssetForm({client,household,id,locations,close,saved}:{client:Client;household:string;id?:string;locations:Location[];close:()=>void;saved:(id:string)=>void}) {
  const [form,setForm]=useState<Draft>(blank),[error,setError]=useState<unknown>(),[busy,setBusy]=useState(false);
  const existing=useQuery({queryKey:['edit',id],enabled:!!id,queryFn:async()=>{
    const [a,logs]=await Promise.all([client.from('assets').select().eq('id',id!).single(),
      client.from('maintenance_logs').select('type,next_due_date').eq('asset_id',id!).in('type',['insurance','puc']).order('date',{ascending:false}).order('created_at',{ascending:false}).order('id',{ascending:false})]);
    const dates=unwrap(logs)??[];
    return toDraft(unwrap(a)!,dates.find(row=>row.type==='insurance')?.next_due_date??'',dates.find(row=>row.type==='puc')?.next_due_date??'');
  }});
  useEffect(()=>{if(existing.data) setForm(existing.data);},[existing.data]);
  const set=(name:keyof Draft,value:string)=>setForm(old=>({...old,[name]:value}));
  const field=(name:keyof Draft,label:string,placeholder?:string,multiline=false)=><Field key={name} label={label} value={form[name]} onChange={v=>set(name,v)} placeholder={placeholder} multiline={multiline}/>;
  async function save() {
    setError(undefined);setBusy(true);
    try {
      let specs:Record<string,unknown>;
      try { const parsed:unknown=form.specs.trim()?JSON.parse(form.specs):{}; if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)) throw new Error(); specs=parsed as Record<string,unknown>; }
      catch {throw new Error('Enter specifications as pairs, for example {"Capacity": "250 L"}.');}
      if(form.category==='vehicle') { if(form.registration.trim()) specs['Registration Number']=form.registration.trim(); if(form.vin.trim()) specs.VIN=form.vin.trim(); }
      const row=asset.parse({name:form.name,category:form.category,status:form.status,location_id:optional(form.location_id),brand:optional(form.brand),model:optional(form.model),
        serial_number:optional(form.serial_number),purchase_date:optional(form.purchase_date),warranty_expiry:optional(form.warranty_expiry),
        purchase_price:numberOrNull(form.purchase_price),notes:optional(form.notes),specs});
      const renewals: Record<string,string|null> = {};
      if(form.category==='vehicle') for(const key of ['insurance','puc'] as const) {
        if(form[key] !== (existing.data?.[key]??'')) renewals[key]=optional(form[key]);
      }
      const result = await client.rpc('save_stow_asset',{p_id:id??undefined,p_row:row,p_renewals:renewals});
      const savedId=unwrap(result);if(!savedId) throw new Error('Asset was not saved.');saved(savedId);
    } catch(e){setError(e);} finally{setBusy(false);}
  }
  if(id && !existing.data) return <Feedback error={existing.error} busy={existing.isPending}/>;
  return <><Title>{id?'Edit asset':'Add asset'}</Title><Panel>{field('name','Name')}
    <Choices label="Category" options={categories} value={form.category} onChange={s=>set('category',s)}/>
    <Choices label="Status" options={statuses} value={form.status} onChange={s=>set('status',s)}/>
    <Choices label="Location" options={[{id:'',name:'Unassigned'},...locations]} value={form.location_id} onChange={s=>set('location_id',s)}/>
    {field('brand','Brand')}{field('model','Model')}{field('serial_number','Serial number')}
    {field('purchase_date','Purchase date',dates)}{field('purchase_price','Purchase price (INR)')}{field('warranty_expiry','Warranty expiry',dates)}
    {form.category==='vehicle' && <>{field('registration','Registration number')}{field('vin','VIN')}{field('insurance','Insurance expiry',dates)}{field('puc','PUC expiry',dates)}</>}
    {field('specs','Specifications','{"Capacity": "250 L"}',true)}{field('notes','Notes',undefined,true)}
    <Feedback error={error} busy={busy}/><View className="flex-row gap-2"><Button title="Save asset" onPress={()=>void save()} disabled={busy} primary/><Button title="Cancel" onPress={close}/></View>
  </Panel></>;
}

function AssetDetail({client,household,id,locations,edit,back}:{client:Client;household:string;id:string;locations:Location[];edit:()=>void;back:()=>void}) {
  const q=useQueryClient();
  const [error,setError]=useState<unknown>(),[busy,setBusy]=useState(false),[logging,setLogging]=useState(false),[label,setLabel]=useState<string>('photo');
  const [entry,setEntry]=useState({title:'',type:'service',date:ownerDate(),cost:'',odometer_km:'',next_due_date:'',notes:''});
  const payload=useQuery({queryKey:['asset',id],queryFn:async()=>{
    const [a,logs,attachments]=await Promise.all([
      client.from('assets').select().eq('id',id).single(),
      client.from('maintenance_logs').select().eq('asset_id',id).order('date',{ascending:false}).order('created_at',{ascending:false}),
      client.from('attachments').select().eq('asset_id',id),
    ]);
    return {row:unwrap(a)!,logs:unwrap(logs)??[],files:unwrap(attachments)??[]};
  }});
  function action(job:()=>Promise<void>) {setBusy(true);setError(undefined);void job().catch(setError).finally(()=>setBusy(false));}
  async function attach() {
    const pick=await DocumentPicker.getDocumentAsync({type:['image/jpeg','image/png','application/pdf'],copyToCacheDirectory:true});
    if(pick.canceled) return;
    const file=pick.assets[0];if (!file || (file.size??0)>10485760) throw new Error('Choose a file up to 10 MB.');
    const mime=file.mimeType || (file.name.toLowerCase().endsWith('.pdf')?'application/pdf':file.name.toLowerCase().endsWith('.png')?'image/png':'image/jpeg');
    const ext=({'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'} as Record<string,string>)[mime];
    if(!ext) throw new Error('Choose a JPEG, PNG or PDF.');
    const bytes = file.file ? await file.file.arrayBuffer() : await (await fetch(file.uri)).arrayBuffer();
    if(bytes.byteLength===0||bytes.byteLength>10485760) throw new Error('Choose a nonempty file up to 10 MB.');
    const path=household+'/'+id+'/'+Date.now()+'-'+Math.random().toString(36).slice(2)+'.'+ext;
    unwrap(await client.storage.from(bucket).upload(path,bytes,{contentType:mime}));
    const saved=await client.from('attachments').insert({asset_id:id,household_id:household,file_path:path,file_type:ext==='pdf'?'pdf':'image',label});
    if(saved.error){await client.storage.from(bucket).remove([path]);throw saved.error;}
    await q.invalidateQueries({queryKey:['asset',id]});
  }
  async function logEntry() {
    const row=maintenance.parse({...entry,cost:numberOrNull(entry.cost),odometer_km:numberOrNull(entry.odometer_km),next_due_date:optional(entry.next_due_date),notes:optional(entry.notes)});
    unwrap(await client.from('maintenance_logs').insert({...row,asset_id:id,household_id:household}));
    setLogging(false); setEntry({title:'',type:'service',date:ownerDate(),cost:'',odometer_km:'',next_due_date:'',notes:''});
    await q.invalidateQueries();
  }
  const data=payload.data;
  return <><View className="flex-row gap-2"><Button title="Back to inventory" onPress={back}/>{data && <Button title="Edit asset" onPress={edit} primary/>}</View>
    <Feedback error={payload.error||error} busy={payload.isPending||busy}/>
    {data && <>
    <Title>{data.row.name}</Title>
    <Panel><Text className="font-semibold">{labelText(data.row.category)} · {labelText(data.row.status)}</Text>
      <Text>{[data.row.brand,data.row.model,data.row.serial_number].filter(Boolean).join(' · ')||'No brand, model or serial recorded'}</Text>
      <Text>{locations.find(item=>item.id===data.row.location_id)?.name??'Unassigned location'} · {moneyText(data.row.purchase_price)}</Text>
      <Text className={data.row.warranty_expiry&&data.row.warranty_expiry<ownerDate()?'text-destructive':'text-muted-foreground'}>{data.row.warranty_expiry?`${data.row.warranty_expiry<ownerDate()?'Warranty expired':'Warranty expires'} · ${data.row.warranty_expiry}`:'No warranty date recorded'}</Text>
      {!!data.row.notes && <Text>{data.row.notes}</Text>}
      {data.row.specs && typeof data.row.specs==='object' && Object.entries(data.row.specs).map(([name,value])=><Text key={name}><Text className="font-semibold">{name}</Text> · {String(value??'')}</Text>)}
    </Panel>
    <Panel><Text className="text-xl font-bold">Attachments</Text><Choices label="Label" options={labels} value={label} onChange={setLabel}/>
      <Button title="Upload image or PDF" disabled={busy} onPress={()=>action(attach)}/>
      {!data.files.length && <Text className="text-muted-foreground">No attachments yet.</Text>}
      {data.files.map(file=><Button key={file.id} title={labelText(file.label)+' · '+file.file_type.toUpperCase()} onPress={()=>action(async()=>{
        const signed=unwrap(await client.storage.from(bucket).createSignedUrl(file.file_path,60));if(signed && Platform.OS === 'web' && typeof window !== 'undefined') window.location.assign(signed.signedUrl); else if(signed) await Linking.openURL(signed.signedUrl);
      })}/>)}
    </Panel>
    <Panel><Text className="text-xl font-bold">Maintenance & renewals</Text><Button title={logging?'Cancel log':'Log entry'} onPress={()=>setLogging(!logging)}/>
      {logging && <><Choices label="Type" options={maintenanceTypes} value={entry.type} onChange={type=>setEntry({...entry,type})}/>
        {([['title','Title'],['date','Date'],['cost','Cost (INR)'],['odometer_km','Odometer (km)'],['next_due_date','Next due date'],['notes','Notes']] as const).map(([key,name])=>
          <Field key={key} label={name} value={entry[key]} onChange={value=>setEntry({...entry,[key]:value})} placeholder={key.includes('date')?dates:undefined}/>)}
        <Button title="Save entry" primary disabled={busy} onPress={()=>action(logEntry)}/>
      </>}
      {!data.logs.length && <Text className="text-muted-foreground">No maintenance logged yet.</Text>}
      {data.logs.map(log=><View key={log.id} className="gap-1 border-t border-border pt-3"><Text className="font-semibold">{log.title} · {labelText(log.type)}</Text>
        <Text className="text-sm text-muted-foreground">{log.date}{log.next_due_date?' · next due '+log.next_due_date:''}{log.cost!==null?' · '+moneyText(log.cost):''}</Text>
        {log.odometer_km!==null&&<Text>{log.odometer_km.toLocaleString('en-IN')} km</Text>}{!!log.notes&&<Text>{log.notes}</Text>}</View>)}
    </Panel></>}
  </>;
}

function Settings({client,household,user,locations}:{client:Client;household:string;user:string;locations:Location[]}) {
  const q=useQueryClient();
  const [name,setName]=useState(''),[parent,setParent]=useState(''),[note,setNote]=useState(''),[id,setId]=useState('');
  const [error,setError]=useState<unknown>(),[busy,setBusy]=useState(false),[deleting,setDeleting]=useState(false);
  const preferences=useQuery({queryKey:['preferences',user],queryFn:async()=>unwrap(await client.from('notification_preferences').select().eq('user_id',user).maybeSingle())?.lead_days??[30,7,1]});
  function action(job:()=>Promise<void>) {setBusy(true);setError(undefined);void job().catch(setError).finally(()=>setBusy(false));}
  function reset(){setId('');setParent('');setName('');setNote('');setDeleting(false);}
  return <><Title>Settings</Title><Feedback error={error||preferences.error} busy={busy||preferences.isPending}/>
    <Panel><Text className="text-xl font-bold">Locations</Text>
      <Choices label="Select a location to edit" options={[{id:'',name:'New location'},...locations]} value={id} onChange={v=>{
        const row=locations.find(l=>l.id===v);setId(v);setName(row?.name??'');setNote(row?.notes??'');setParent(row?.parent_id??'');setDeleting(false);
      }}/>
      <Field label="Location name" value={name} onChange={setName}/><Field label="Location notes" value={note} onChange={setNote}/>
      <Choices label="Parent location" options={[{id:'',name:'None'},...locations.filter(l=>l.id!==id)]} value={parent} onChange={setParent}/>
      <View className="flex-row flex-wrap gap-2"><Button title={id?'Save location':'Add location'} disabled={!name.trim()||busy} primary onPress={()=>action(async()=>{
        const values={name:name.trim(),household_id:household,parent_id:optional(parent),notes:optional(note)};
        unwrap(id?await client.from('locations').update(values).eq('id',id):await client.from('locations').insert(values));
        reset();await q.invalidateQueries({queryKey:['locations']});
      })}/>{!!id && <Button title={deleting?'Confirm delete empty location':'Delete location'} disabled={busy} onPress={()=>deleting?action(async()=>{
        unwrap(await client.from('locations').delete().eq('id',id));reset();await q.invalidateQueries({queryKey:['locations']});
      }):setDeleting(true)}/>}</View>
    </Panel>
    <Panel><Text className="text-xl font-bold">Reminder lead times</Text>
      <View className="flex-row flex-wrap gap-2">{[30,7,1].map(day=><Button key={day} title={day+' day'+(day===1?'':'s')} primary={preferences.data?.includes(day)}
        disabled={busy||!preferences.data} onPress={()=>action(async()=>{
          const current=preferences.data??[];
          unwrap(await client.from('notification_preferences').upsert({user_id:user,lead_days:current.includes(day)?current.filter(d=>d!==day):[...current,day]}));
          await q.invalidateQueries({queryKey:['preferences',user]});
        })}/>)}</View>
    </Panel>
  </>;
}
