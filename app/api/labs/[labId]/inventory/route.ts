import {api} from "../../../../../lib/workspace-api";
import {getState,saveState} from "../../../../../lib/workspaces.mjs";
export const dynamic="force-dynamic";
type Context={params:Promise<{labId:string}>};
export const GET=async(request:Request,context:Context)=>{const {labId}=await context.params;return api(request,(db,user)=>getState(db,user,labId));};
export const PUT=async(request:Request,context:Context)=>{const {labId}=await context.params;return api(request,(db,user,body)=>saveState(db,user,labId,body));};
