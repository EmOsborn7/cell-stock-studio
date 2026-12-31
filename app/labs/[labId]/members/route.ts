import {env} from "cloudflare:workers";
import {getChatGPTUser} from "../../../chatgpt-auth";
import {membership,WorkspaceError} from "../../../../lib/workspaces.mjs";
import {html,page,membersPage} from "../../../../lib/workspace-pages";
export const dynamic="force-dynamic";
export async function GET(request:Request,context:{params:Promise<{labId:string}>}){
 const {labId}=await context.params,user=await getChatGPTUser();
 if(!user)return new Response(null,{status:302,headers:{Location:'/signin-with-chatgpt?return_to='+encodeURIComponent('/labs/'+labId+'/members'),"Cache-Control":"no-store"}});
 try{return html(membersPage(user,await membership(env.DB,user,labId)));}
 catch(error){if(error instanceof WorkspaceError)return html(page('Private workspace','<section class="card join-panel"><h1>This lab is private</h1><p>Only members can open this workspace.</p><a class="button" href="/">Your labs</a></section>',user),error.status);throw error;}
}
