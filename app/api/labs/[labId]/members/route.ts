import {api} from "../../../../../lib/workspace-api";
import {memberList,removeMember} from "../../../../../lib/workspaces.mjs";
export const dynamic="force-dynamic";
type Context={params:Promise<{labId:string}>};
export const GET=async(request:Request,context:Context)=>{const {labId}=await context.params;return api(request,async(db,user)=>({members:await memberList(db,user,labId)}));};
export const DELETE=async(request:Request,context:Context)=>{const {labId}=await context.params;return api(request,async(db,user,body)=>{await removeMember(db,user,labId,body.userId);return {ok:true};});};
