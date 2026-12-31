// Copyright 2026 EmOsborn7 and contributors
// SPDX-License-Identifier: Apache-2.0
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const elements=new Map();const element=id=>{if(!elements.has(id))elements.set(id,{value:'',innerHTML:'',open:false,addEventListener(){},showModal(){this.open=true},close(){this.open=false}});return elements.get(id)};
const context=vm.createContext({console,Date,Set,Map,JSON,String,Number,Math,localStorage:{getItem(){return null},setItem(){}},sessionStorage:{getItem(){return 'QA'}},document:{body:{classList:{toggle(){}}},querySelector:element,querySelectorAll(){return []},addEventListener(){}},window:{addEventListener(){}},setTimeout(){},clearTimeout(){}});
let source=fs.readFileSync(require('node:path').join(__dirname,'../dist/app.js'),'utf8').replace(/(?:reconcileDemoSlots\(\);)?render\(\);if\(!user\)login\(\);\s*$/,'');vm.runInContext(source,context);
const run=s=>vm.runInContext(s,context);
run("render=()=>{};toast=()=>{};rack=4;box=7;selected.clear();selected.add(45);focusBatch='B040';selected.add(63);focusBatch='B041';selected.delete(45);focusBatch='B040';");
assert.equal(run('currentBatch().id'),'B041','Remaining DEMO-C selection must override the deselected DEMO-B focus');
assert.match(run('boxView()'),/B041 · Passage 20/);
const before=run('batch(\'B040\').quality');run('qualityModal()');assert.match(element('#dialog').innerHTML,/DEMO-C · B041/);
element('#qreason').value='Regression check';element('#quality').value='Preferred';element('#qualityform').onsubmit({preventDefault(){}});
assert.equal(run("batch('B041').quality"),'Preferred','Saving must update DEMO-C');assert.equal(run("batch('B040').quality"),before,'Saving must leave DEMO-B unchanged');
run('selected.add(45)');assert.equal(run('currentBatch()'),null,'Mixed batches must not yield an editable batch');
run('selected.delete(45);selected.add(64)');assert.equal(run('currentBatch().id'),'B041','Several vials of one batch remain editable');
run("selected.clear();view='batches';focusBatch='B003'");assert.equal(run('currentBatch().id'),'B003','Depleted records remain editable without a vial selection');
console.log('Passed: DEMO-C deselection regression, correct save target, mixed-batch guard, same-batch selection, depleted record.');
