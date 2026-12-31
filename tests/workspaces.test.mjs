import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {saveInitials} from '../lib/profiles.mjs';
import * as ws from '../lib/workspaces.mjs';
import {emptyInventory} from '../lib/inventory.mjs';

const alice={userId:'alice',email:'alice@example.test',displayName:'Demo Alice'};
const bob={userId:'bob',email:'bob@example.test',displayName:'Demo Bob'};
const carol={userId:'carol',email:'carol@example.test',displayName:'Demo Carol'};
const now='2025-01-01T00:00:00.000Z';
function database(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');
 for(const migration of ['0000_last_forgotten_one.sql','0001_lean_satana.sql','0002_volatile_puff_adder.sql'])sqlite.exec(readFileSync(new URL('../drizzle/'+migration,import.meta.url),'utf8'));
 const db={sqlite,prepare(sql){return {bind(...args){return statement(sql,args);},...statement(sql,[])}} ,async batch(statements){sqlite.exec('BEGIN');try{const out=statements.map(s=>s.execute());sqlite.exec('COMMIT');return out;}catch(error){sqlite.exec('ROLLBACK');throw error;}}};
 function statement(sql,args){return {async first(){const row=sqlite.prepare(sql).get(...args);return row?{...row}:null;},async all(){return {results:sqlite.prepare(sql).all(...args).map(r=>({...r}))};},async run(){return sqlite.prepare(sql).run(...args);},execute(){return {results:sqlite.prepare(sql).all(...args).map(r=>({...r}))};}};}
 return db;
}
function change(inventory=emptyInventory(),text='Fictional stock change'){const next=structuredClone(inventory);next.logs.unshift({text,by:'Forged actor',date:now});return next;}
async function status(promise,code){await assert.rejects(promise,e=>e.status===code);}
test('lab lists and inventory are isolated, including for guessed lab IDs',async()=>{
 const db=database(),a=await ws.createLab(db,alice,'Demo Lab A',now),b=await ws.createLab(db,bob,'Demo Lab B',now);
 assert.deepEqual((await ws.listLabs(db,alice)).map(l=>l.id),[a.id]);
 await status(ws.getState(db,alice,b.id),403);await status(ws.getState(db,bob,a.id),403);await status(ws.membership(db,null,a.id),401);
 const saved=await ws.saveState(db,alice,a.id,{revision:0,inventory:change()},now);assert.equal(saved.revision,1);assert.equal(saved.inventory.logs[0].actorId,'alice');
 assert.equal((await ws.getState(db,bob,b.id)).revision,0);await status(ws.saveState(db,bob,a.id,{revision:0,inventory:change()}),403);
 await status(ws.saveState(db,alice,a.id,{revision:0,inventory:change()}),409);
 assert.equal((await ws.getState(db,bob,b.id)).inventory.logs.length,0);
});
test('one person can own two labs without mixing their inventories',async()=>{
 const db=database(),a=await ws.createLab(db,alice,'Demo One',now),b=await ws.createLab(db,alice,'Demo Two',now);
 await ws.saveState(db,alice,a.id,{revision:0,inventory:change(undefined,'Demo A only')},now);
 await ws.saveState(db,alice,b.id,{revision:0,inventory:change(undefined,'Demo B only')},now);
 assert.equal((await ws.getState(db,alice,a.id)).inventory.logs[0].text,'Demo A only');
 assert.equal((await ws.getState(db,alice,b.id)).inventory.logs[0].text,'Demo B only');
 assert.equal((await ws.listLabs(db,alice)).length,2);
});
test('invitations are owner-only, bound to email, and never returned in lists',async()=>{
 const db=database(),lab=await ws.createLab(db,alice,'Demo Invite Lab',now);
 await status(ws.createInvitation(db,bob,lab.id,carol.email,'editor',now),403);
 await status(ws.createInvitation(db,alice,lab.id,bob.email,'owner',now),400);
 const invite=await ws.createInvitation(db,alice,lab.id,' BOB@example.test ','editor',now);
 const stored=db.sqlite.prepare('SELECT * FROM lab_invitations').get();assert.notEqual(stored.token_hash,invite.token);assert.equal(stored.token_hash.length,64);
 assert.equal(JSON.stringify(await ws.invitationList(db,alice,lab.id)).includes(invite.token),false);
 await status(ws.inspectInvitation(db,carol,invite.token,now),403);await status(ws.acceptInvitation(db,carol,invite.token,now),403);
 assert.equal((await ws.memberList(db,alice,lab.id)).length,1);
 const accepted=await ws.acceptInvitation(db,bob,invite.token,now);assert.equal(accepted.labId,lab.id);
 await status(ws.acceptInvitation(db,bob,invite.token,now),400);
 await status(ws.createInvitation(db,bob,lab.id,carol.email,'editor',now),403);
 await ws.saveState(db,bob,lab.id,{revision:0,inventory:change()},now);
 assert.equal((await ws.getState(db,alice,lab.id)).inventory.logs[0].by,bob.displayName);
});
test('view-only members can read but cannot write or manage membership',async()=>{
 const db=database(),lab=await ws.createLab(db,alice,'Demo Viewer Lab',now),invite=await ws.createInvitation(db,alice,lab.id,bob.email,'viewer',now);
 await ws.acceptInvitation(db,bob,invite.token,now);
 assert.equal((await ws.getState(db,bob,lab.id)).revision,0);
 await status(ws.saveState(db,bob,lab.id,{revision:0,inventory:change()}),403);
 await status(ws.removeMember(db,bob,lab.id,'alice'),403);await status(ws.invitationList(db,bob,lab.id),403);
 assert.equal('email' in (await ws.memberList(db,bob,lab.id))[0],false);
});
test('revoked, replaced, and expired invitations cannot grant access',async()=>{
 const db=database(),lab=await ws.createLab(db,alice,'Demo Expiry Lab',now);
 const old=await ws.createInvitation(db,alice,lab.id,bob.email,'editor',now),fresh=await ws.createInvitation(db,alice,lab.id,bob.email,'viewer',now);
 await status(ws.acceptInvitation(db,bob,old.token,now),400);
 await ws.revokeInvitation(db,alice,lab.id,fresh.id);await status(ws.acceptInvitation(db,bob,fresh.token,now),400);
 const expiring=await ws.createInvitation(db,alice,lab.id,bob.email,'viewer',now);
 await status(ws.acceptInvitation(db,bob,expiring.token,expiring.expiresAt),400);
 await status(ws.getState(db,bob,lab.id),403);
});
test('removing a member blocks future reads/writes and preserves the history',async()=>{
 const db=database(),lab=await ws.createLab(db,alice,'Demo Removal Lab',now),invite=await ws.createInvitation(db,alice,lab.id,bob.email,'editor',now);
 await ws.acceptInvitation(db,bob,invite.token,now);await ws.saveState(db,bob,lab.id,{revision:0,inventory:change()},now);
 await status(ws.removeMember(db,alice,lab.id,alice.userId),400);await ws.removeMember(db,alice,lab.id,bob.userId);
 await status(ws.getState(db,bob,lab.id),403);await status(ws.saveState(db,bob,lab.id,{revision:1,inventory:change()}),403);
 await status(ws.acceptInvitation(db,bob,invite.token,now),400);
 assert.equal((await ws.getState(db,alice,lab.id)).revision,1);
});
test('an owner cannot revoke another lab’s invitation using its identifier',async()=>{
 const db=database(),a=await ws.createLab(db,alice,'Demo A',now),b=await ws.createLab(db,bob,'Demo B',now);
 const invite=await ws.createInvitation(db,bob,b.id,carol.email,'viewer',now);
 await ws.revokeInvitation(db,alice,a.id,invite.id);
 assert.equal((await ws.inspectInvitation(db,carol,invite.token,now)).labId,b.id);
});
test('an invitation can only be consumed once, even with concurrent acceptance',async()=>{
 const db=database(),lab=await ws.createLab(db,alice,'Demo Race Lab',now),invite=await ws.createInvitation(db,alice,lab.id,bob.email,'editor',now);
 const results=await Promise.allSettled([ws.acceptInvitation(db,bob,invite.token,now),ws.acceptInvitation(db,bob,invite.token,now)]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal((await ws.memberList(db,alice,lab.id)).length,2);
});
test('the atomic inventory write rechecks membership after earlier authorization',async()=>{
 const db=database(),lab=await ws.createLab(db,alice,'Demo Atomic Lab',now),invite=await ws.createInvitation(db,alice,lab.id,bob.email,'editor',now);await ws.acceptInvitation(db,bob,invite.token,now);
 const prepare=db.prepare.bind(db);db.prepare=sql=>{if(sql===ws.SAVE_LAB_SQL)db.sqlite.prepare('DELETE FROM lab_members WHERE lab_id=? AND user_id=?').run(lab.id,bob.userId);return prepare(sql);};
 await status(ws.saveState(db,bob,lab.id,{revision:0,inventory:change()},now),403);
 assert.equal((await ws.getState(db,alice,lab.id)).revision,0);
});

test('activity initials persist per account without changing ownership or old history',async()=>{
 const db=database(),lab=await ws.createLab(db,alice,'Demo Initials Lab',now);
 await ws.saveState(db,alice,lab.id,{revision:0,inventory:change()},now);
 await saveInitials(db,alice,'EA');
 assert.equal(db.sqlite.prepare('SELECT initials FROM user_profiles WHERE user_id=?').get(alice.userId).initials,'EA');
 assert.equal((await ws.memberList(db,alice,lab.id))[0].display_name,'EA');
 assert.equal((await ws.membership(db,alice,lab.id)).role,'owner');
 assert.equal((await ws.getState(db,alice,lab.id)).inventory.logs[0].by,alice.displayName);
 await ws.saveState(db,{...alice,displayName:'EA'},lab.id,{revision:1,inventory:change((await ws.getState(db,alice,lab.id)).inventory)},now);
 const latest=(await ws.getState(db,alice,lab.id)).inventory.logs[0];assert.equal(latest.by,'EA');assert.equal(latest.actorId,alice.userId);
 await assert.rejects(saveInitials(db,bob,'<script>'),e=>e.status===400);
 assert.equal(db.sqlite.prepare('SELECT initials FROM user_profiles WHERE user_id=?').get(bob.userId),undefined);
});
