import {env} from "cloudflare:workers";
import {getChatGPTUser} from "./chatgpt-auth";
import {labUser} from "../lib/lab-access";
import {studioShell} from "../lib/studio-shell";
import {listLabs} from "../lib/workspaces.mjs";
import {html,welcome,dashboard} from "../lib/workspace-pages";
export const dynamic="force-dynamic";
export async function GET(){
  // Preserve existing single-lab installations until their owners migrate.
  if(env.LAB_ALLOWED_EMAILS){
    const access=await labUser();
    if(!access.user)return access.status===401?new Response(null,{status:302,headers:{Location:"/signin-with-chatgpt?return_to=%2F","Cache-Control":"no-store"}}):html('<h1>Private lab workspace</h1><p>This account has not been invited.</p>',access.status);
    return html(studioShell({mode:"lab",user:access.user.displayName}));
  }
  const user=await getChatGPTUser();
  return html(user?dashboard(user,await listLabs(env.DB,user)):welcome());
}
