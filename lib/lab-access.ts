import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../app/chatgpt-auth";
import { allowedUser } from "./inventory.mjs";

export async function labUser() {
  const user = await getChatGPTUser();
  if (!user) return { user:null, status:401, error:"Sign in with ChatGPT to open the lab workspace." };
  if (!env.LAB_ALLOWED_EMAILS) return { user:null, status:503, error:"Lab access has not been configured." };
  if (!allowedUser(user,env.LAB_ALLOWED_EMAILS)) return { user:null, status:403, error:"This account has not been invited to this lab." };
  return {user,status:200,error:null};
}
