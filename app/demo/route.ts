import { studioShell } from "../../lib/studio-shell";
export const dynamic="force-dynamic";
export function GET() {
  return new Response(studioShell({mode:"demo",publicDemo:true,platformUrl:"/"}),{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}});
}
