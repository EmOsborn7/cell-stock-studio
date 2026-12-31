import { env } from "cloudflare:workers";
import { labUser } from "../../../lib/lab-access";
import { emptyInventory, validInventory, attributeChange, SAVE_REVISION_SQL } from "../../../lib/inventory.mjs";

export const dynamic = "force-dynamic";
const reply = (data:unknown,status=200) => Response.json(data,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff"}});
async function latest() {
  const row = await env.DB.prepare("SELECT revision, payload FROM inventory_revisions ORDER BY revision DESC LIMIT 1").first<{revision:number;payload:string}>();
  return row ? {revision:row.revision,inventory:JSON.parse(row.payload)} : {revision:0,inventory:emptyInventory()};
}
export async function GET() {
  const access = await labUser();
  if (!access.user) return reply({error:access.error},access.status);
  return reply(await latest());
}
export async function PUT(request:Request) {
  const access = await labUser();
  if (!access.user) return reply({error:access.error},access.status);
  if (request.headers.get("Origin") !== new URL(request.url).origin || request.headers.get("X-Cell-Stock") !== "1" || !request.headers.get("Content-Type")?.startsWith("application/json")) return reply({error:"Untrusted request origin."},403);
  if (Number(request.headers.get("Content-Length")) > 2_000_000) return reply({error:"Inventory is too large."},413);
  let body;
  try { const raw=await request.text(); if(raw.length>2_000_000)return reply({error:"Inventory is too large."},413);body=JSON.parse(raw); } catch { return reply({error:"Invalid inventory request."},400); }
  if (!Number.isSafeInteger(body.revision) || body.revision<0 || !validInventory(body.inventory)) return reply({error:"Invalid inventory records."},400);
  const current=await latest();
  if (current.revision!==body.revision) return reply({error:"Someone else saved a change. Reload the latest inventory before trying again."},409);
  const now=new Date().toISOString();
  try { attributeChange(body.inventory,current.inventory,access.user,now); } catch(error) {return reply({error:(error as Error).message},400);}
  // One conditional SQL write is atomic across clients. Every accepted change
  // becomes a new revision; earlier inventory snapshots remain available.
  const row=await env.DB.prepare(SAVE_REVISION_SQL)
    .bind(body.revision+1,JSON.stringify(body.inventory),access.user.userId,access.user.displayName,now,body.revision).first<{revision:number}>();
  if(!row)return reply({error:"Someone else saved a change. Reload the latest inventory before trying again."},409);
  return reply({revision:row.revision,inventory:body.inventory});
}
