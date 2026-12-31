import {api} from "../../../lib/workspace-api";
import {inspectInvitation,acceptInvitation} from "../../../lib/workspaces.mjs";
export const dynamic="force-dynamic";
export const POST=(request:Request)=>api(request,(db,user,body)=>body.action==='accept'?acceptInvitation(db,user,body.token):inspectInvitation(db,user,body.token));
