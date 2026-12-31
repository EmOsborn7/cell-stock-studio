import {env} from "cloudflare:workers";
import {getChatGPTUser} from "../../chatgpt-auth";
import {membership,WorkspaceError} from "../../../lib/workspaces.mjs";
import {html,page} from "../../../lib/workspace-pages";
import {studioShell} from "../../../lib/studio-shell";
export const dynamic="force-dynamic";
export async function GET(request:Request,context:{params:Promise<{labId:string}>}){
 const {labId}=await context.params,user=await getChatGPTUser();
 if(!user)return new Response(null,{status:302,headers:{Location:'/signin-with-chatgpt?return_to='+encodeURIComponent('/labs/'+labId),"Cache-Control":"no-store"}});
 try{const lab=await membership(env.DB,user,labId);return html(studioShell({mode:"lab",user:user.displayName,labId:lab.id,labName:lab.name,role:lab.role}));}
 catch(error){if(error instanceof WorkspaceError)return html(page('Private workspace','<section class="card join-panel"><h1>This lab is private</h1><p>You are not a member of this workspace. Ask its owner for an invitation.</p><a class="button" href="/">Your labs</a></section>',user),error.status);throw error;}
}
