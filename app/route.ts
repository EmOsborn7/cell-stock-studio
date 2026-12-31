import { labUser } from "../lib/lab-access";
import { studioShell } from "../lib/studio-shell";
export const dynamic="force-dynamic";
export async function GET() {
  const access=await labUser();
  const headers={"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff"};
  if(!access.user) {
    if(access.status===401)return new Response(null,{status:302,headers:{Location:"/signin-with-chatgpt?return_to=%2F","Cache-Control":"no-store"}});
    return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Cell Stock Studio</title><body style="font:18px system-ui;padding:10%;background:#f7f9f8;color:#263b40"><h1>Private lab workspace</h1><p>This account does not currently have lab access. Contact the workspace owner to be invited.</p><a href="/signout-with-chatgpt?return_to=%2F" target="_top">Use another account</a></body></html>',{status:access.status,headers});
  }
  return new Response(studioShell({mode:"lab",user:access.user.displayName}),{headers});
}
