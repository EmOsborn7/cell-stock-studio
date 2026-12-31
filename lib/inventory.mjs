// Copyright 2026 EmOsborn7 and contributors
// SPDX-License-Identifier: Apache-2.0
export const emptyInventory = () => ({version:1,batches:[],vials:[],notes:{},logs:[],users:[]});
export const SAVE_REVISION_SQL = `INSERT INTO inventory_revisions (revision,payload,actor_id,actor_name,created_at)
    SELECT ?,?,?,?,? WHERE COALESCE((SELECT MAX(revision) FROM inventory_revisions),0)=? RETURNING revision`;
export function allowedUser(user, allowlist) {
  return !!user?.userId && !!user?.email && (allowlist || '').split(',').map(s => s.trim().toLowerCase()).includes(user.email.toLowerCase());
}
const isText = (s, max=4000) => typeof s === 'string' && s.length <= max;
function records(items) {
  return Array.isArray(items) && items.length <= 5000 && items.every(n => n && isText(n.text ?? n.method,4000) && isText(n.by ?? '',200));
}
export const tankLayout=t=>({racks:t?.racks??4,boxes:t?.boxes??10,rows:t?.rows??9,cols:t?.cols??9});
export function validInventory(db) {
  if(!db)return false;
  const tanks=db.tanks??[{id:'tank-1',name:'LN₂ tank'}];
  if(!Array.isArray(tanks)||!tanks.length||tanks.length>20)return false;
  const tankIds=new Set();
  for(const t of tanks){if(!t||typeof t.id!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(t.id)||tankIds.has(t.id)||!isText(t.name,80)||!t.name.trim())return false;if(Object.entries(tankLayout(t)).some(([k,n])=>!Number.isInteger(n)||n<1||n>(['rows','cols'].includes(k)?26:32)))return false;tankIds.add(t.id);}

  if (!db || db.version !== 1 || !Array.isArray(db.batches) || db.batches.length > 10000 || !Array.isArray(db.vials) || db.vials.length > 655360 || !Array.isArray(db.users) || db.users.length > 1000 || !db.users.every(u=>isText(u,200)) || !records(db.logs)) return false;
  if (!db.notes || Array.isArray(db.notes) || typeof db.notes !== 'object' || Object.keys(db.notes).length > 10000 || !Object.entries(db.notes).every(([k,v])=>isText(k,200)&&records(v))) return false;
  if(db.boxNames!==undefined){
    if(!Array.isArray(db.boxNames)||db.boxNames.length>20480)return false;
    const namedPositions=new Set();
    for(const n of db.boxNames){
      if(!n||!tankIds.has(n.tankId)||!isText(n.name,80)||!n.name.trim())return false;
      const dimensions=tankLayout(tanks.find(t=>t.id===n.tankId)),key=JSON.stringify([n.tankId,n.rack,n.box]);
      if(!Number.isInteger(n.rack)||n.rack<1||n.rack>dimensions.racks||!Number.isInteger(n.box)||n.box<1||n.box>dimensions.boxes||namedPositions.has(key))return false;
      namedPositions.add(key);
    }
  }
  const batchIds = new Set(), vialIds = new Set(), slots = new Set();
  for (const b of db.batches) {
    if (!b || typeof b.id !== 'string' || !/^B\d{1,12}$/.test(b.id) || batchIds.has(b.id) || !isText(b.line,200) || !b.line.trim() || !isText(b.p,30) || !b.p.trim() || !isText(b.by,200) || !/^#[0-9a-f]{6}$/i.test(b.color) || !['Not yet assessed','Preferred','Poor recovery reported','Do not use'].includes(b.quality) || !records(b.notes) || !Array.isArray(b.tests) || b.tests.length>5000) return false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date) || !isText(b.cells??'',200) || !isText(b.freezingMedium??'',4000) || !isText(b.sourceDetails??'',4000)) return false;
    if (!b.tests.every(t=>t && ['Before freezing','After recovery'].includes(t.context) && ['Negative','Positive','Inconclusive','Unknown'].includes(t.result) && isText(t.method,100) && isText(t.recovery??'',100) && isText(t.date,20))) return false;
    batchIds.add(b.id);
  }
  for (const v of db.vials) {
    if (!v || !Number.isSafeInteger(v.id) || v.id<1 || vialIds.has(v.id) || !batchIds.has(v.batch) || !Number.isInteger(v.rack) || v.rack<1 || v.rack>tankLayout(tanks.find(t=>t.id===(v.tankId??'tank-1'))).racks || !Number.isInteger(v.box) || v.box<1 || v.box>tankLayout(tanks.find(t=>t.id===(v.tankId??'tank-1'))).boxes || !Number.isInteger(v.pos) || v.pos<0 || v.pos>=tankLayout(tanks.find(t=>t.id===(v.tankId??'tank-1'))).rows*tankLayout(tanks.find(t=>t.id===(v.tankId??'tank-1'))).cols) return false;
    if(!tankIds.has(v.tankId??'tank-1'))return false;
    const slot = `${v.tankId??'tank-1'}:${v.rack}:${v.box}:${v.pos}`;
    if (slots.has(slot)) return false;
    slots.add(slot); vialIds.add(v.id);
  }
  return true;
}
export function attributeChange(next, previous, user, now) {
  for(const old of previous.tanks??[{id:'tank-1'}]){const current=next.tanks?.find(t=>t.id===old.id);if(current&&JSON.stringify(tankLayout(current))!==JSON.stringify(tankLayout(old)))throw new Error('Existing tank layouts cannot be changed.');}
  const remainingTankIds=new Set((next.tanks??[{id:'tank-1'}]).map(t=>t.id));
  if(previous.vials.some(v=>!remainingTankIds.has(v.tankId??'tank-1')))throw new Error('Move or use all vials before deleting a tank.');
  // Existing activity cannot be rewritten. Each UI operation adds one event.
  if (next.logs.length !== previous.logs.length + 1 || JSON.stringify(next.logs.slice(1)) !== JSON.stringify(previous.logs)) throw new Error('Activity history must be preserved.');
  next.logs[0] = {...next.logs[0], by:user.displayName, actorId:user.userId, date:now};
  function stamp(newRecords, oldRecords) {
    if (newRecords.length < oldRecords.length || JSON.stringify(newRecords.slice(0,oldRecords.length)) !== JSON.stringify(oldRecords)) throw new Error('Existing notes and test records must be preserved.');
    for (const n of newRecords.slice(oldRecords.length)) { n.by=user.displayName; n.actorId=user.userId; }
  }
  // Undo restores earlier batch data; its complete before/after snapshot is
  // retained as a new immutable revision, with a server-attributed undo event.
  const undo = next.logs[0].text.startsWith('Undid: ');
  if (!undo) {
    for (const b of next.batches) {
      const old=previous.batches.find(p=>p.id===b.id);
      stamp(b.notes,old?.notes??[]); stamp(b.tests,old?.tests??[]);
    }
    for (const [line, notes] of Object.entries(next.notes)) stamp(notes,previous.notes[line]??[]);
  }
  return next;
}
