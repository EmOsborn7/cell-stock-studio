import {api} from "../../../lib/workspace-api";
import {listLabs,createLab} from "../../../lib/workspaces.mjs";
export const dynamic="force-dynamic";
export const GET=(request:Request)=>api(request,async(db,user)=>({labs:await listLabs(db,user)}));
export const POST=(request:Request)=>api(request,async(db,user,body)=>({lab:await createLab(db,user,body.name)}));
