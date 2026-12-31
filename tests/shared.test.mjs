import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {allowedUser,emptyInventory,validInventory,attributeChange,SAVE_REVISION_SQL} from '../lib/inventory.mjs';

const user={userId:'fictional-user',email:'member@example.test',displayName:'Demo Member'};
test('lab membership fails closed and matches complete email addresses',()=>{
 assert.equal(allowedUser(null,user.email),false);
 assert.equal(allowedUser(user,''),false);
 assert.equal(allowedUser({...user,email:'outsider@example.test'},user.email),false);
 assert.equal(allowedUser(user,'other@example.test, MEMBER@example.test'),true);
});
test('shared lab starts empty and invalid or colliding vial positions are rejected',()=>{
 const db=emptyInventory();assert.equal(validInventory(db),true);assert.equal(db.vials.length,0);
 db.batches.push({id:'B001',line:'DEMO-A',p:'1',date:'2025-01-01',by:'Demo',color:'#b4dfca',quality:'Not yet assessed',notes:[],tests:[]});
 db.vials.push({id:1,batch:'B001',rack:1,box:10,pos:80});assert.equal(validInventory(db),true);
 db.vials.push({id:2,batch:'B001',rack:1,box:10,pos:80});assert.equal(validInventory(db),false);
 db.vials.pop();db.vials[0].box=11;assert.equal(validInventory(db),false);
 db.vials[0].box=10;db.batches[0].color='red; background:url(x)';assert.equal(validInventory(db),false);
});
test('server attributes changes and rejects rewritten history',()=>{
 const before=emptyInventory(),next=emptyInventory();next.logs.push({text:'Added demo stock',by:'Impersonated',date:'fake'});
 attributeChange(next,before,user,'2025-01-01T00:00:00Z');assert.equal(next.logs[0].by,user.displayName);assert.equal(next.logs[0].actorId,user.userId);
 const changed=structuredClone(next);changed.logs.unshift({text:'Another change'});changed.logs[1].text='Altered history';
 assert.throws(()=>attributeChange(changed,next,user,'now'),/history/);
});
test('atomic revision writes reject a stale client and preserve previous snapshots',()=>{
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(readFileSync(new URL('../drizzle/0000_last_forgotten_one.sql',import.meta.url),'utf8'));
 const save=(revision,payload)=>sqlite.prepare(SAVE_REVISION_SQL).get(revision+1,payload,user.userId,user.displayName,'2025-01-01',revision);
 assert.equal(save(0,'first').revision,1);assert.equal(save(0,'stale'),undefined);assert.equal(save(1,'second').revision,2);
 assert.deepEqual(sqlite.prepare('SELECT payload FROM inventory_revisions ORDER BY revision').all().map(x=>x.payload),['first','second']);sqlite.close();
});
const clientSource=readFileSync(new URL('../public/studio/shared.js',import.meta.url),'utf8');
function client(fetcher){const ctx=vm.createContext({window:{fetch:fetcher},console});vm.runInContext(clientSource,ctx);return vm.runInContext('new LabInventoryClient()',ctx);}
test('shared client uses authenticated no-store requests and expected revision',async()=>{
 const calls=[];const c=client(async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>({revision:calls.length,inventory:emptyInventory()})};});
 await c.load();await c.save(emptyInventory());assert.equal(JSON.parse(calls[1].options.body).revision,1);assert.equal(calls[0].options.credentials,'same-origin');assert.equal(calls[0].options.cache,'no-store');assert.equal(calls[1].options.headers['X-Cell-Stock'],'1');
});
test('failed saves never advance the revision or fall back to browser storage',async()=>{
 let calls=0;const c=client(async()=>++calls===1?{ok:true,json:async()=>({revision:3,inventory:emptyInventory()})}:{ok:false,status:409,json:async()=>({error:'Conflict'})});
 await c.load();await assert.rejects(c.save(emptyInventory()),/Conflict/);assert.equal(c.revision,3);
});
test('PWA declares usable icons and does not cache private responses',()=>{
 const manifest=JSON.parse(readFileSync(new URL('../public/manifest.webmanifest',import.meta.url)));
 assert.equal(manifest.display,'standalone');assert.equal(manifest.scope,'/');
 for(const icon of manifest.icons){const bytes=readFileSync(new URL('../public'+icon.src,import.meta.url));assert.equal(bytes.readUInt32BE(16),Number(icon.sizes.split('x')[0]));}
 const sw=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8');assert.equal(/caches\.(open|put|match)/.test(sw),false);
});
test('tank identity separates identical positions and rejects unknown tanks',()=>{
 const db=emptyInventory();db.tanks=[{id:'tank-1',name:'Main'},{id:'tank-2',name:'Backup'}];
 db.batches.push({id:'B001',line:'DEMO-A',p:'1',date:'2025-01-01',by:'Demo',color:'#b4dfca',quality:'Not yet assessed',notes:[],tests:[]});
 db.vials=[{id:1,batch:'B001',rack:1,box:1,pos:0},{id:2,batch:'B001',tankId:'tank-2',rack:1,box:1,pos:0}];
 assert.equal(validInventory(db),true);db.vials[1].tankId='tank-1';assert.equal(validInventory(db),false);db.vials[1].tankId='unknown';assert.equal(validInventory(db),false);
});

test('custom tank layouts validate configured boundaries and protect old layouts',()=>{
 const db=emptyInventory();db.tanks=[{id:'tank-1',name:'Main'},{id:'custom',name:'Custom',racks:6,boxes:12,rows:8,cols:12}];
 db.batches=[{id:'B001',line:'DEMO-A',p:'1',date:'2025-01-01',by:'Demo',color:'#b4dfca',quality:'Not yet assessed',notes:[],tests:[]}];
 db.vials=[{id:1,batch:'B001',tankId:'custom',rack:6,box:12,pos:95}];assert.equal(validInventory(db),true);
 db.vials[0].pos=96;assert.equal(validInventory(db),false);db.vials[0].pos=95;db.vials[0].rack=7;assert.equal(validInventory(db),false);
 db.vials[0].rack=6;const next=structuredClone(db);next.tanks[1].cols=13;next.logs.unshift({text:'Change layout',by:'Demo'});assert.throws(()=>attributeChange(next,db,user,'now'),/layouts/);
});

test('empty original tank can be removed but stocked tanks cannot be deleted',()=>{
 const previous=emptyInventory();previous.tanks=[{id:'tank-1',name:'Main'},{id:'backup',name:'Backup'}];
 previous.batches=[{id:'B001',line:'DEMO-A',p:'1',date:'2025-01-01',by:'Demo',color:'#b4dfca',quality:'Not yet assessed',notes:[],tests:[]}];
 previous.vials=[{id:1,batch:'B001',tankId:'backup',rack:1,box:1,pos:0}];
 const next=structuredClone(previous);next.tanks=next.tanks.filter(t=>t.id!=='tank-1');next.logs.unshift({text:'Deleted empty tank: Main.',by:'Demo'});
 assert.equal(validInventory(next),true);assert.doesNotThrow(()=>attributeChange(next,previous,user,'now'));
 const unsafe=structuredClone(previous);unsafe.tanks=unsafe.tanks.filter(t=>t.id!=='backup');unsafe.vials=[];unsafe.logs.unshift({text:'Delete occupied tank',by:'Demo'});
 assert.throws(()=>attributeChange(unsafe,previous,user,'now'),/Move or use all vials/);
 const orphan=structuredClone(next);delete orphan.vials[0].tankId;assert.equal(validInventory(orphan),false);
 next.tanks=[];assert.equal(validInventory(next),false);
});

test('box names validate tank, rack, position, and uniqueness independently of stocks',()=>{
 const db=emptyInventory();db.tanks=[{id:'tank-1',name:'Main'},{id:'backup',name:'Backup',racks:2,boxes:3}];
 db.boxNames=[{tankId:'tank-1',rack:1,box:1,name:'Working stocks'},{tankId:'backup',rack:1,box:1,name:'Working stocks'}];assert.equal(validInventory(db),true);
 db.boxNames.push({...db.boxNames[0]});assert.equal(validInventory(db),false);db.boxNames.pop();
 for(const bad of [{tankId:'missing'},{rack:3},{box:4},{name:'x'.repeat(81)},{name:'   '}]){const next=structuredClone(db);Object.assign(next.boxNames[1],bad);assert.equal(validInventory(next),false);}
 delete db.boxNames;assert.equal(validInventory(db),true);
});
