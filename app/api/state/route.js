import {list,put} from "@vercel/blob";
import {seedState} from "../../lib/seed";
export const runtime="nodejs";
const key="cricket26/auction-state.json";
async function load(){
 const found=await list({prefix:key,limit:1});
 if(!found.blobs?.length){const initial=seedState();await put(key,JSON.stringify(initial),{access:"public",addRandomSuffix:false,allowOverwrite:true,contentType:"application/json",cacheControlMaxAge:0});return initial;}
 const r=await fetch(found.blobs[0].url,{cache:"no-store"});if(!r.ok)throw new Error("Unable to read auction save");return r.json();
}
export async function GET(){try{return Response.json(await load(),{headers:{"Cache-Control":"no-store"}})}catch(e){return Response.json({error:e.message,setup:"Connect a Vercel Blob store to this project."},{status:503})}}
export async function POST(req){
 try{const s=await req.json();if(!s||!Array.isArray(s.teams)||s.teams.length!==8||!Array.isArray(s.players)||!Array.isArray(s.history))return Response.json({error:"Invalid auction state"},{status:400});
 s.updatedAt=new Date().toISOString();await put(key,JSON.stringify(s),{access:"public",addRandomSuffix:false,allowOverwrite:true,contentType:"application/json",cacheControlMaxAge:0});return Response.json({ok:true,updatedAt:s.updatedAt});
 }catch(e){return Response.json({error:e.message},{status:500})}
}