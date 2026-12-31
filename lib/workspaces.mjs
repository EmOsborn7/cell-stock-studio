// Copyright 2026 EmOsborn7 and contributors
// SPDX-License-Identifier: Apache-2.0
import {emptyInventory,validInventory,attributeChange} from './inventory.mjs';
export class WorkspaceError extends Error {
  constructor(status,message){super(message);this.status=status;}
}
const error=(status,message)=>{throw new WorkspaceError(status,message);};
const normalizedEmail=email=>String(email??'').trim().toLowerCase();
const ownerClause=`EXISTS(SELECT 1 FROM lab_members WHERE lab_id=? AND user_id=? AND role='owner')`;
export const MEMBER_STATE_SQL=`SELECT r.revision,r.payload FROM lab_inventory_revisions r
  WHERE r.lab_id=? AND EXISTS(SELECT 1 FROM lab_members m WHERE m.lab_id=r.lab_id AND m.user_id=?) ORDER BY r.revision DESC LIMIT 1`;
export const SAVE_LAB_SQL=`INSERT INTO lab_inventory_revisions(lab_id,revision,payload,actor_id,actor_name,created_at)
  SELECT ?,?,?,?,?,? WHERE COALESCE((SELECT MAX(revision) FROM lab_inventory_revisions WHERE lab_id=?),0)=?
  AND EXISTS(SELECT 1 FROM lab_members WHERE lab_id=? AND user_id=? AND role IN ('owner','editor')) RETURNING revision`;
export async function membership(db,user,labId){
  if(!user?.userId||!user?.email)error(401,'Sign in with ChatGPT to continue.');
  const member=await db.prepare(`SELECT l.id,l.name,m.role FROM labs l JOIN lab_members m ON m.lab_id=l.id WHERE l.id=? AND m.user_id=?`).bind(labId,user.userId).first();
  if(!member)error(403,'You do not have access to this lab.');
  return member;
}
async function owner(db,user,labId){const member=await membership(db,user,labId);if(member.role!=='owner')error(403,'Only the lab owner can manage members and invitations.');return member;}
export async function listLabs(db,user){
  const result=await db.prepare(`SELECT l.id,l.name,m.role,l.created_at FROM labs l JOIN lab_members m ON m.lab_id=l.id WHERE m.user_id=? ORDER BY l.created_at DESC,l.id`).bind(user.userId).all();
  return result.results;
}
export async function createLab(db,user,name,now=new Date().toISOString()){
  if(typeof name!=='string'||!name.trim()||name.trim().length>100)error(400,'Enter a lab name of 1–100 characters.');
  const count=await db.prepare('SELECT COUNT(*) AS n FROM labs WHERE created_by=?').bind(user.userId).first();
  if(count.n>=10)error(400,'You can own up to ten lab workspaces.');
  const id=crypto.randomUUID();
  await db.batch([
    db.prepare('INSERT INTO labs(id,name,created_by,created_at) VALUES(?,?,?,?)').bind(id,name.trim(),user.userId,now),
    db.prepare(`INSERT INTO lab_members(lab_id,user_id,email,display_name,role,joined_at) VALUES(?,?,?,?,'owner',?)`).bind(id,user.userId,normalizedEmail(user.email),user.displayName,now),
  ]);
  return {id,name:name.trim(),role:'owner'};
}
export async function getState(db,user,labId){
  await membership(db,user,labId);
  const row=await db.prepare(MEMBER_STATE_SQL).bind(labId,user.userId).first();
  return row?{revision:row.revision,inventory:JSON.parse(row.payload)}:{revision:0,inventory:emptyInventory()};
}
export async function saveState(db,user,labId,body,now=new Date().toISOString()){
  const member=await membership(db,user,labId);
  if(!['owner','editor'].includes(member.role))error(403,'Your access is view-only.');
  if(!body||!Number.isSafeInteger(body.revision)||body.revision<0||!validInventory(body.inventory))error(400,'Invalid inventory records.');
  const current=await getState(db,user,labId);
  if(current.revision!==body.revision)error(409,'Someone else saved a change. Load the latest inventory before trying again.');
  try{attributeChange(body.inventory,current.inventory,user,now);}catch(e){error(400,e.message);}
  const row=await db.prepare(SAVE_LAB_SQL).bind(labId,body.revision+1,JSON.stringify(body.inventory),user.userId,user.displayName,now,labId,body.revision,labId,user.userId).first();
  if(!row){await membership(db,user,labId);error(409,'Access or inventory changed. Reload before trying again.');}
  return {revision:row.revision,inventory:body.inventory};
}
export async function memberList(db,user,labId){
  const member=await membership(db,user,labId);
  const rows=await db.prepare('SELECT user_id,display_name,email,role,joined_at FROM lab_members WHERE lab_id=? ORDER BY role,joined_at').bind(labId).all();
  return rows.results.map(m=>member.role==='owner'?m:{user_id:m.user_id,display_name:m.display_name,role:m.role,joined_at:m.joined_at});
}
export async function invitationList(db,user,labId){
  await owner(db,user,labId);
  const rows=await db.prepare('SELECT id,email,role,status,created_at,expires_at FROM lab_invitations WHERE lab_id=? ORDER BY created_at DESC LIMIT 100').bind(labId).all();
  return rows.results;
}
export async function hashInvite(token){
  if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))error(400,'That invitation code is not valid.');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function createInvitation(db,user,labId,email,role,now=new Date().toISOString()){
  await owner(db,user,labId);email=normalizedEmail(email);
  if(email.length>254||!/^\S+@\S+\.\S+$/.test(email))error(400,'Enter the email address used for their ChatGPT account.');
  if(!['editor','viewer'].includes(role))error(400,'Choose editor or view-only access.');
  if(await db.prepare('SELECT user_id FROM lab_members WHERE lab_id=? AND email=?').bind(labId,email).first())error(409,'That person is already a member of this lab.');
  const count=await db.prepare(`SELECT COUNT(*) AS n FROM lab_invitations WHERE lab_id=? AND status='pending' AND expires_at>?`).bind(labId,now).first();
  if(count.n>=50)error(400,'This lab already has fifty active invitations. Revoke unused invitations first.');
  const token=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
  const hash=await hashInvite(token),id=crypto.randomUUID(),expiresAt=new Date(new Date(now).getTime()+7*24*60*60*1000).toISOString();
  await db.batch([
    db.prepare(`UPDATE lab_invitations SET status='revoked' WHERE lab_id=? AND email=? AND status='pending' AND ${ownerClause}`).bind(labId,email,labId,user.userId),
    db.prepare(`INSERT INTO lab_invitations(id,lab_id,email,role,token_hash,status,created_by,created_at,expires_at) SELECT ?,?,?,?,?,'pending',?,?,? WHERE ${ownerClause}`).bind(id,labId,email,role,hash,user.userId,now,expiresAt,labId,user.userId),
  ]);
  return {id,token,email,role,expiresAt};
}
export async function inspectInvitation(db,user,token,now=new Date().toISOString()){
  const hash=await hashInvite(token);
  const row=await db.prepare(`SELECT i.id,i.lab_id,i.email,i.role,i.status,i.expires_at,l.name FROM lab_invitations i JOIN labs l ON l.id=i.lab_id WHERE i.token_hash=?`).bind(hash).first();
  if(!row||row.status!=='pending'||row.expires_at<=now)error(400,'This invitation has expired, was revoked, or has already been used. Ask the lab owner for a new one.');
  if(row.email!==normalizedEmail(user.email))error(403,'Sign in with the ChatGPT account whose email was invited.');
  return {labId:row.lab_id,name:row.name,role:row.role,expiresAt:row.expires_at};
}
export async function acceptInvitation(db,user,token,now=new Date().toISOString()){
  await inspectInvitation(db,user,token,now);
  const hash=await hashInvite(token),email=normalizedEmail(user.email);
  const results=await db.batch([
    db.prepare(`INSERT INTO lab_members(lab_id,user_id,email,display_name,role,joined_at)
      SELECT lab_id,?,?,?,role,? FROM lab_invitations WHERE token_hash=? AND email=? AND status='pending' AND expires_at>?
      ON CONFLICT DO NOTHING`).bind(user.userId,email,user.displayName,now,hash,email,now),
    db.prepare(`UPDATE lab_invitations SET status='accepted',accepted_by=?,accepted_at=? WHERE token_hash=? AND email=? AND status='pending' AND expires_at>?
      AND EXISTS(SELECT 1 FROM lab_members m WHERE m.lab_id=lab_invitations.lab_id AND m.user_id=?) RETURNING lab_id`).bind(user.userId,now,hash,email,now,user.userId),
  ]);
  const accepted=results[1].results[0];
  if(!accepted)error(409,'This invitation is no longer available. Ask the lab owner for a new one.');
  return {labId:accepted.lab_id};
}
export async function revokeInvitation(db,user,labId,id){
  await owner(db,user,labId);
  if(typeof id!=='string'||id.length>100)error(400,'Invalid invitation.');
  await db.prepare(`UPDATE lab_invitations SET status='revoked' WHERE id=? AND lab_id=? AND status='pending' AND ${ownerClause}`).bind(id,labId,labId,user.userId).run();
}
export async function removeMember(db,user,labId,userId){
  await owner(db,user,labId);
  if(typeof userId!=='string'||userId.length>200)error(400,'Invalid member.');
  if(user.userId===userId)error(400,'The lab owner cannot remove their own access.');
  const target=await db.prepare('SELECT email,role FROM lab_members WHERE lab_id=? AND user_id=?').bind(labId,userId).first();
  if(!target||target.role==='owner')error(400,'That member cannot be removed.');
  await db.batch([
    db.prepare(`DELETE FROM lab_members WHERE lab_id=? AND user_id=? AND role!='owner' AND ${ownerClause}`).bind(labId,userId,labId,user.userId),
    db.prepare(`UPDATE lab_invitations SET status='revoked' WHERE lab_id=? AND email=? AND status='pending' AND ${ownerClause}`).bind(labId,target.email,labId,user.userId),
  ]);
}
