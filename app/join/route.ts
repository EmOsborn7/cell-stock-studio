import {getChatGPTUser} from "../chatgpt-auth";
import {html,joinPage} from "../../lib/workspace-pages";
export const dynamic="force-dynamic";
export async function GET(){return html(joinPage(await getChatGPTUser()));}
