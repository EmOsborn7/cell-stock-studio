import {env} from "cloudflare:workers";
import {getChatGPTUser} from "../app/chatgpt-auth";
import * as workspaces from "./workspaces.mjs";
export const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff"}});
export async function api(request:Request,action:(db:D1Database,user:NonNullable<Awaited<ReturnType<typeof getChatGPTUser>>>,body:any)=>Promise<unknown>){
  try{
    const user=await getChatGPTUser();
    if(!user)return json({error:"Sign in with ChatGPT to continue."},401);
    let body={};
    if(request.method!=="GET"){
      if(request.headers.get("Origin")!==new URL(request.url).origin||request.headers.get("X-Cell-Stock")!=="1"||!request.headers.get("Content-Type")?.startsWith("application/json"))return json({error:"Untrusted request origin."},403);
      if(Number(request.headers.get("Content-Length"))>2_000_000)return json({error:"Request is too large."},413);
      const raw=await request.text();if(raw.length>2_000_000)return json({error:"Request is too large."},413);
      try{body=JSON.parse(raw);if(!body||typeof body!=="object"||Array.isArray(body))throw new Error();}catch{return json({error:"Invalid request."},400);}
    }
    return json(await action(env.DB,user,body));
  }catch(error){
    if(error instanceof workspaces.WorkspaceError)return json({error:error.message},error.status);
    console.error("Workspace request failed",error instanceof Error?error.name:"unknown error");
    return json({error:"The workspace could not be updated. Please retry."},500);
  }
}
