import { createClient } from '@supabase/supabase-js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { z } from 'zod';
import { asset, categories, maintenance, statuses } from '../../src/domain';
import type { Database, Json } from '../../src/database.types';

const filter = z.object({ category:z.enum(categories).optional(),status:z.enum(statuses).optional(),
  location_id:z.uuid().optional(),cursor:z.uuid().optional(),limit:z.number().int().min(1).max(50).optional() }).strict();
const createAsset = asset.partial().required({name:true,category:true});
const assetInput=z.union([createAsset,asset.partial().extend({id:z.uuid()})]);
const errorResponse=(status:number, message:string)=>Response.json({error:message},{status,headers:{'Cache-Control':'no-store'}});

async function readRequest(request:Request):Promise<unknown> {
  if(!request.body) throw new Error('Request body is required.');
  const reader=request.body.getReader();
  const chunks:Uint8Array[]=[];
  let length=0;
  try {
    while(true) {
      const part=await reader.read();
      if(part.done) break;
      length+=part.value.byteLength;
      if(length>262144){await reader.cancel();throw new RangeError('Request is too large.');}
      chunks.push(part.value);
    }
  } finally {reader.releaseLock();}
  const bytes=new Uint8Array(length);
  let position=0;
  for(const chunk of chunks){bytes.set(chunk,position);position+=chunk.byteLength;}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}

async function handler(request:Request) {
  const origin=request.headers.get('origin');
  if(origin && origin!==new URL(request.url).origin) return errorResponse(403,'Untrusted origin.');
  const bearer=request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{32,128})$/i)?.[1];
  if(!bearer) return errorResponse(401,'Unauthorized.');
  const url=process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key=process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key) return errorResponse(503,'Database configuration unavailable.');
  const client=createClient<Database>(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const checked=await client.rpc('stow_mcp',{p_bearer:bearer,p_tool:'authorize',p_payload:{}});
  if(checked.error||checked.data!==true) return errorResponse(401,'Unauthorized.');
  if(request.method!=='POST') return new Response(null,{status:405,headers:{Allow:'POST','Cache-Control':'no-store'}});
  let body:unknown;
  try{body=await readRequest(request);}catch(e){return errorResponse(e instanceof RangeError?413:400,'Invalid request body.');}
  const server=new McpServer({name:'Stow',version:'1.0.0'});
  const add=(name:string,description:string,schema:z.ZodObject,readOnly:boolean)=>{
    server.registerTool(name,{description,inputSchema:schema,annotations:{readOnlyHint:readOnly,destructiveHint:false}},async(args)=>{
      const result=await client.rpc('stow_mcp',{p_bearer:bearer,p_tool:name,p_payload:args as Json});
      if(result.error) return {isError:true,content:[{type:'text' as const,text:result.error.message}]};
      return {structuredContent:{result:result.data},content:[{type:'text' as const,text:JSON.stringify(result.data)}]};
    });
  };
  add('list_assets','List inventory assets with filters and a stable continuation cursor.',filter,true);
  add('search_assets','Find assets by name, brand, serial number, specification, or notes.',filter.extend({query:z.string().trim().min(1).max(200)}),true);
  add('get_asset_details','Read one asset and its maintenance and attachment metadata.',z.object({id:z.uuid()}).strict(),true);
  add('upsert_assets_bulk','Create at most 50 assets, or update rows by exact ID. Reuse the request ID on retry.',z.object({request_id:z.uuid(),assets:z.array(assetInput).min(1).max(50)}).strict(),false);
  add('add_maintenance_log','Append one maintenance entry to an asset. Reuse the request ID on retry.',z.object({request_id:z.uuid(),asset_id:z.uuid(),entry:maintenance}).strict(),false);
  add('list_upcoming_renewals','Find current maintenance and warranty dates through the chosen date.',z.object({through:z.iso.date(),from:z.iso.date().optional(),include_overdue:z.boolean().optional()}).strict(),true);
  const transport=new WebStandardStreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});
  await server.connect(transport);
  try {
    const response=await transport.handleRequest(request,{parsedBody:body});
    const headers=new Headers(response.headers);
    headers.set('Cache-Control','no-store');
    return new Response(response.body,{status:response.status,headers});
  } finally {
    await server.close();
  }
}
export const POST=handler;
export const GET=handler;
export const DELETE=handler;
