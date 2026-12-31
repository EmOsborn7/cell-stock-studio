import {api} from "../../../lib/workspace-api";
import {saveInitials} from "../../../lib/profiles.mjs";
import {WorkspaceError} from "../../../lib/workspaces.mjs";
export const dynamic="force-dynamic";
export const POST=(request:Request)=>api(request,async(db,user,body)=>{
 try{return await saveInitials(db,user,body.initials);}catch(error){if((error as any).status===400)throw new WorkspaceError(400,(error as Error).message);throw error;}
});
