import {api} from "../../../../../lib/workspace-api";
import {invitationList,createInvitation,revokeInvitation} from "../../../../../lib/workspaces.mjs";
export const dynamic="force-dynamic";
type Context={params:Promise<{labId:string}>};
export const GET=async(request:Request,context:Context)=>{const {labId}=await context.params;return api(request,async(db,user)=>({invitations:await invitationList(db,user,labId)}));};
export const POST=async(request:Request,context:Context)=>{const {labId}=await context.params;return api(request,(db,user,body)=>createInvitation(db,user,labId,body.email,body.role));};
export const DELETE=async(request:Request,context:Context)=>{const {labId}=await context.params;return api(request,async(db,user,body)=>{await revokeInvitation(db,user,labId,body.id);return {ok:true};});};
