import {getChatGPTUser} from "../chatgpt-auth";
import {html,page,esc} from "../../lib/workspace-pages";
export const dynamic="force-dynamic";
export async function GET(){
 const user=await getChatGPTUser();
 if(!user)return new Response(null,{status:302,headers:{Location:'/signin-with-chatgpt?return_to=%2Fprofile',"Cache-Control":"no-store"}});
 return html(page('Activity initials',`<section class="card join-panel"><p class="eyebrow">YOUR PROFILE</p><h1>Your activity initials</h1><p>Choose the initials shown beside your future stock changes and notes. Your verified account still controls access and identifies the author.</p><form id="initials-form"><label for="activity-initials">Activity initials</label><input id="activity-initials" required maxlength="12" value="${esc(user.initials||'')}" placeholder="e.g. EO" autocomplete="off"><button class="button primary" type="submit">Save initials</button><p id="initials-status" role="status"></p></form><p class="hint">Applies across your labs. Earlier activity keeps the attribution recorded at the time.</p><a class="quiet-link" href="/">Back to your labs</a></section>`,user,'data-page="profile"'));
}
