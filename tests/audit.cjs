// Copyright 2026 EmOsborn7 and contributors
// SPDX-License-Identifier: Apache-2.0
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(require('node:path').join(__dirname,'../public/studio/app.js'),'utf8').replace(/startApp\(\);\s*$/,'');
let checks=0;function ok(value,msg){assert.ok(value,msg);checks++}function eq(a,b,msg){assert.equal(a,b,msg);checks++}
function harness(store=new Map()){
 const els=new Map(),events={};const el=id=>{if(!els.has(id))els.set(id,{value:'',innerHTML:'',textContent:'',style:{},dataset:{},open:false,addEventListener(){},showModal(){this.open=true},close(){this.open=false}});return els.get(id)};
 const ctx=vm.createContext({console,Date,Set,Map,JSON,String,Number,Math,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},sessionStorage:{getItem(){return 'QA'},setItem(){}},window:{addEventListener:(name,fn)=>events[name]=fn,scrollTo(){}},document:{body:{classList:{toggle(){}}},querySelector:el,querySelectorAll(){return []},addEventListener(){}},setTimeout(){},clearTimeout(){}});
 vm.runInContext(source,ctx);const run=s=>vm.runInContext(s,ctx);run('render=()=>{}');const fill=values=>Object.entries(values).forEach(([k,v])=>el('#'+k).value=String(v));const submit=id=>el('#'+id).onsubmit({preventDefault(){}});return{run,el,fill,submit,store,events};
}
const h=harness();let {run,el,fill,submit}=h;
// Selection regressions and empty positions.
run("view='box';rack=4;box=7;selected=new Set([6]);focusBatch='B024'");let html=run('boxView()');ok(/id="use" disabled/.test(html),'Use disabled for empty slots');ok(/id="move" disabled/.test(html),'Move disabled for empty slots');
run("rack=4;box=10;selected.clear();focusBatch='B024'");ok(run('boxView()').includes('An empty canvas.'),'Empty box must not show another location’s batch');
run("rack=4;box=7;selected=new Set([63]);focusBatch='B040'");eq(run('currentBatch().id'),'B041','Remaining selection drives edit target');
// Correct box filtering, search passage, and dynamic quick access.
run("view='batches';locationFilter={rack:4,box:7};query=''");html=run('resultsView()');for(const id of ['B024','B031','B040','B041'])ok(html.includes('data-viewbatch="'+id+'"'),'Box includes '+id);ok(!html.includes('data-viewbatch="B008"'),'Box excludes another location');
run("locationFilter=null;query='P4'");html=run('resultsView()');ok(html.includes('B024')&&html.includes('B031')&&!html.includes('data-viewbatch="B040"'),'P4 search matches passage');
run('db.vials=db.vials.filter(v=>!(v.rack===1&&v.box===10))');ok(run('tankView()').includes('Rack 1 · Empty box'),'Quick-access label updates');
// New preparation form is explicit, with no pre-filled identity/date.
run('db=seed();addModal(false)');html=el('#dialog').innerHTML;ok(/id="line" placeholder=/.test(html),'Cell line starts blank');ok(/id="passage" placeholder=/.test(html),'Passage starts blank');ok(/id="prepdate" type="date" required/.test(html),'Preparation date starts blank');ok(html.includes('id="overgrowth" required'),'Overgrowth required');ok(html.includes('id="source" required'),'Source required');ok(html.includes('id="freezingmedium" required'),'Medium required');
fill({overgrowth:'',source:'Unknown',sourcedetails:'',freezingmedium:'Unknown'});assert.throws(()=>run("readPreparation('B042')"),/overgrowth history/);checks++;
fill({overgrowth:'Unknown',source:'External',sourcedetails:'',freezingmedium:'Unknown'});assert.throws(()=>run("readPreparation('B042')"),/external source/);checks++;
fill({source:'B024',freezingmedium:'Example medium'});eq(run("readPreparation('B042').source"),'B024','Existing parent allowed');
run("batch('B024').source='B042'");assert.throws(()=>run("readPreparation('B042')"),/circular/);checks++;run("delete batch('B024').source");
// Adding to an existing batch preserves its metadata and history.
run("view='box';rack=4;box=7;selected.clear();addModal(false)");fill({mode:'B024',addrack:4,addbox:7,quantity:2,positions:'A7, A8'});const originalNotes=run("batch('B024').notes.length");submit('addform');ok(el('#dialog').innerHTML.includes('A7, A8'),'Placement preview matches');el('#commitadd').onclick();eq(run("stock('B024').length"),11,'Added two vials');eq(run("batch('B024').notes.length"),originalNotes,'Batch notes retained');eq(run("db.batches.length"),6,'Existing preparation not duplicated');
// Undo preserves both the original event and its reversal.
el('#undo').onclick();eq(run("stock('B024').length"),9,'Undo restored stock count');ok(run("db.logs.some(l=>l.text.startsWith('Added'))"),'Add event retained');ok(run("db.logs[0].text.startsWith('Undid:')"),'Undo event retained');
run('addModal(false)');fill({mode:'B024',addrack:4,addbox:7,quantity:1,positions:'A1'});submit('addform');ok(el('#formerror').textContent.includes('occupied'),'Occupied add rejected');
run('addModal(false)');fill({mode:'B024',addrack:4,addbox:11,quantity:1,positions:''});submit('addform');ok(el('#formerror').textContent.includes('within this tank'),'Out-of-range box rejected');
// New preparations retain explicit health-history/source/medium metadata.
run('addModal(false)');fill({mode:'new',line:'QA LINE',passage:'8',prepdate:'2026-12-29',preparedby:'QA',cells:'Unknown',color:'#b4dfca',overgrowth:'Yes',source:'B024',sourcedetails:'',freezingmedium:'Example medium',addrack:4,addbox:9,quantity:1,positions:'I9'});submit('addform');el('#commitadd').onclick();eq(run("batch('B042').overgrowth"),'Yes','Overgrowth saved');eq(run("batch('B042').source"),'B024','Parent saved');eq(run("batch('B042').freezingMedium"),'Example medium','Freezing medium saved');
// Move boundary positions and protect occupied destinations.
run('moveModal()');fill({moverack:4,movebox:7,movepos:'A1'});submit('moveform');ok(el('#formerror').textContent.includes('occupied'),'Move collision rejected');fill({moverack:4,movebox:10,movepos:'I9'});submit('moveform');el('#commitmove').onclick();eq(run("stock('B042')[0].box"),10,'Move reaches slot 10');eq(run("stock('B042')[0].pos"),80,'Move reaches I9');ok(run("db.logs[0].text.includes('B042: I9 to I9')"),'Move history identifies batch and positions');
run('removeModal(false)');submit('removeform');eq(run("stock('B042').length"),0,'Use clears final vial');eq(run("batch('B042').freezingMedium"),'Example medium','Depleted batch metadata retained');ok(run('boxView()').includes('An empty canvas.'),'Depleted location has no ghost details');
run("view='batches';includePast=true;query='B042';locationFilter=null;focusBatch='B042'");ok(run('resultsView()').includes('View record'),'Depleted batch remains searchable');
// Mycoplasma contexts store separate results and keep parent metadata.
run('testModal()');fill({context:'Both',methodbefore:'A',methodafter:'B',testdatebefore:'2026-12-28',testdateafter:'2026-12-30',resultbefore:'Negative',resultafter:'Positive',recovery:'QA recovered culture'});submit('testform');eq(run("batch('B042').tests.length"),2,'Both creates two records');eq(run("batch('B042').tests[1].result"),'Positive','Different outcomes retained');
// Storage reload, other-tab updates, stale edits, and stale undo protection.
const reloaded=harness(h.store);eq(reloaded.run("batch('B042').tests.length"),2,'Records survive reload');
const a=harness(h.store),b=harness(h.store);a.run("view='box';rack=4;box=7;focusBatch='B024';qualityModal()");a.fill({quality:'Preferred',qreason:'Audit A'});a.submit('qualityform');
b.run("view='box';rack=4;box=7;focusBatch='B031';qualityModal()");b.fill({quality:'Do not use',qreason:'Audit B'});b.submit('qualityform');eq(b.run("batch('B031').quality"),'Not yet assessed','Stale edit aborted instead of overwriting newer data');ok(b.el('#toast').innerHTML.includes('another tab'),'Stale edit explains reload');
const external=JSON.parse(h.store.get('cell-stock-demo-v1'));external.batches.find(x=>x.id==='B031').quality='Do not use';const raw=JSON.stringify(external);h.store.set('cell-stock-demo-v1',raw);a.events.storage({key:'cell-stock-demo-v1',newValue:raw});eq(a.run("batch('B031').quality"),'Do not use','External event refreshes other tab');eq(a.run('undoState'),null,'External edit invalidates undo');
// Stock-entry notes are previewed, attributed, and appended only on confirmation.
const notes=harness();notes.run("view='box';rack=4;box=7;addModal(false)");notes.fill({mode:'B024',addrack:4,addbox:7,quantity:1,positions:'A7',additionalnotes:'  QA observation <check>  '});notes.submit('addform');
ok(notes.el('#dialog').innerHTML.includes('QA observation &lt;check&gt;'),'Preview safely renders additional note');eq(notes.run("batch('B024').notes.length"),1,'Preview has not saved note');notes.el('#commitadd').onclick();eq(notes.run("batch('B024').notes.length"),2,'Existing notes retained');eq(notes.run("batch('B024').notes.at(-1).text"),'QA observation <check>','Note text is trimmed and retained');eq(notes.run("batch('B024').notes.at(-1).by"),'QA','Note is attributed');
notes.run('addModal(false)');notes.fill({mode:'new',line:'QA',passage:'1',prepdate:'2026-12-29',preparedby:'QA',cells:'Unknown',color:'#b4dfca',overgrowth:'Unknown',source:'Unknown',sourcedetails:'',freezingmedium:'Unknown',addrack:4,addbox:9,quantity:1,positions:'A1',additionalnotes:'New preparation observation'});notes.submit('addform');notes.el('#commitadd').onclick();eq(notes.run("batch('B042').notes[0].text"),'New preparation observation','New-batch note saved');
const cleanup=harness();cleanup.run("db.batches.push({...batch('B024'),id:'B099',line:'Discard me',notes:[{text:'demo'}]});db.notes['Discard me']=[{text:'demo'}];db.vials.push({id:100,batch:'B099',rack:4,box:11,pos:0},{id:101,batch:'B024',rack:4,box:16,pos:0});reconcileDemoSlots()");
eq(cleanup.run("batch('B099')"),undefined,'Out-of-layout demo batch discarded');eq(cleanup.run("stock('B024').length"),9,'Valid portion of shared batch retained');eq(cleanup.run("db.notes['Discard me']"),undefined,'Orphan demo notes discarded');eq((cleanup.run('rackView()').match(/class="minislot /g)||[]).length,10,'Rack displays exactly 10 positions');ok(cleanup.run('tankView()').includes('<strong>40</strong>'),'Tank shows 40 box positions');
console.log(`Passed ${checks} audit regression checks.`);
const tankQA=harness();
// Tank identity is part of every position, including collision and move checks.
tankQA.run("db=seed();db.tanks=[{id:'tank-1',name:'Main tank'},{id:'tank-2',name:'Backup tank'}];tankId='tank-1';rack=4;box=7;selected.clear()");
tankQA.run("db.vials.push({id:999,batch:'B024',tankId:'tank-2',rack:4,box:7,pos:0})");
eq(tankQA.run('here().length'),28,'Another tank does not occupy the current box');
tankQA.run("tankId='tank-2'");eq(tankQA.run('here().length'),1,'Tank selection filters its box');
tankQA.run("selected=new Set([0]);moveModal()");tankQA.fill({movetank:'tank-1',moverack:4,movebox:7,movepos:'A1'});tankQA.submit('moveform');ok(tankQA.el('#formerror').textContent.includes('occupied'),'Cross-tank move rejects occupied destination');
tankQA.fill({movetank:'tank-1',moverack:4,movebox:7,movepos:'I9'});tankQA.submit('moveform');tankQA.el('#commitmove').onclick();eq(tankQA.run("db.vials.find(v=>v.id===999).tankId"),'tank-1','Cross-tank move changes tank identity');eq(tankQA.run('tankId'),'tank-1','Move opens its destination tank');
tankQA.run("tankId='tank-2';addModal(false)");tankQA.fill({mode:'B024',addtankchoice:'tank-2',addrack:4,addbox:7,quantity:1,positions:'A1'});tankQA.submit('addform');ok(tankQA.el('#dialog').innerHTML.includes('Backup tank'),'Add preview identifies destination tank');tankQA.el('#commitadd').onclick();eq(tankQA.run('here().length'),1,'Same coordinates in a second tank remain available');
console.log('Passed multi-tank isolation, collision, move, and stock-entry checks.');

// A rectangular box and a larger rack layout use destination coordinates.
tankQA.run("db=seed();db.tanks=[{id:'tank-1',name:'Main'},{id:'tank-2',name:'Custom',racks:6,boxes:12,rows:8,cols:12}];tankId='tank-2';rack=6;box=12;selected.clear()");
eq(tankQA.run("parsePositions('H12')[0]"),95,'Rectangular coordinates use configured columns');
assert.throws(()=>tankQA.run("parsePositions('I1')"),/H12/);assert.throws(()=>tankQA.run("parsePositions('H13')"),/H12/);
ok(tankQA.run('boxView()').includes('8 × 12 grid'),'Grid label matches layout');
tankQA.run('addModal(false)');tankQA.fill({mode:'B024',addtankchoice:'tank-2',addrack:6,addbox:12,quantity:1,positions:'H12'});tankQA.submit('addform');ok(tankQA.el('#dialog').innerHTML.includes('H12'),'Custom position preview');tankQA.el('#commitadd').onclick();eq(tankQA.run('here()[0].pos'),95,'Custom placement persisted');
tankQA.run('selected=new Set([95]);moveModal()');tankQA.fill({movetank:'tank-1',moverack:4,movebox:7,movepos:'I9'});tankQA.submit('moveform');tankQA.el('#commitmove').onclick();eq(tankQA.run('here().find(v=>v.pos===80).tankId'),'tank-1','Moves translate destination coordinates');
console.log('Passed custom layout and rectangular-grid checks.');

// Deleting tanks requires confirmation and never removes occupied storage.
const deletion=harness();
deletion.run("db=seed();db.tanks=[{id:'tank-1',name:'Main'},{id:'tank-2',name:'Backup'}];tankId='tank-1';deleteTankModal()");
ok(deletion.el('#dialog').innerHTML.includes('Move or use these vials'),'Occupied tank cannot be deleted');
deletion.run("tankId='tank-2';deleteTankModal()");ok(deletion.el('#dialog').innerHTML.includes('Are you sure'),'Empty tank asks for confirmation');
eq(deletion.run('tanks().length'),2,'Opening confirmation does not delete');
deletion.el('#confirmdeletetank').onclick();eq(deletion.run('tanks().length'),1,'Confirm removes empty tank');eq(deletion.run('db.vials.length'),40,'All vials retained');
deletion.el('#undo').onclick();eq(deletion.run('tanks().length'),2,'Undo restores deleted tank');ok(deletion.run('db.logs[0].text').startsWith('Undid:'),'Undo remains in history');
deletion.run("tankId='tank-2';deleteTankModal();db.vials.push({id:999,batch:'B024',tankId:'tank-2',rack:1,box:1,pos:0})");deletion.el('#confirmdeletetank').onclick();eq(deletion.run('tanks().length'),2,'Rechecks occupied tank at confirmation');
deletion.run("db.vials=[];tankId='tank-1';deleteTankModal()");deletion.el('#confirmdeletetank').onclick();eq(deletion.run('tankId'),'tank-2','Deleting original tank selects remaining tank');
deletion.run('deleteTankModal()');ok(deletion.el('#dialog').innerHTML.includes('at least one tank'),'Keeps one tank in workspace');
console.log('Passed tank-deletion confirmation, occupancy, undo, and fallback checks.');

const namedBox=harness();
namedBox.run("rack=4;box=7;document.querySelectorAll=s=>s==='[data-slot]'?[document.querySelector('#empty-slot')]:[]");namedBox.el('#empty-slot').dataset.slot='2';namedBox.run('bind()');namedBox.el('#empty-slot').onclick();eq(namedBox.run('view'),'box','Empty rack slot opens box directly');eq(namedBox.run('box'),2,'Correct empty box opens');eq(namedBox.run('here().length'),0,'Opening empty box creates no vial records');
namedBox.run('nameBoxModal()');namedBox.fill({boxname:'Working stocks <A>'});namedBox.submit('boxnameform');eq(namedBox.run('boxName()'),'Working stocks <A>','Independent box name saved');ok(namedBox.run('boxView()').includes('Working stocks &lt;A&gt;'),'Name safely rendered');ok(namedBox.run('rackView()').includes('Working stocks &lt;A&gt;'),'Empty named box visible on rack');eq(namedBox.run("batch('B024').line"),'DEMO-A','Box naming preserves cell line');
namedBox.run("db.tanks=[{id:'tank-1',name:'Main'},{id:'backup',name:'Backup'}];tankId='backup'");eq(namedBox.run('boxName()'),'','Same position in another tank has independent name');
namedBox.run("tankId='tank-1';nameBoxModal()");namedBox.fill({boxname:''});namedBox.submit('boxnameform');eq(namedBox.run('boxLabel()'),'Box 2','Clearing name restores numbered label');namedBox.el('#undo').onclick();eq(namedBox.run('boxName()'),'Working stocks <A>','Undo restores box name');
console.log('Passed empty-slot navigation and independent box naming checks.');
