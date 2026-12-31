// Copyright 2026 EmOsborn7 and contributors
// SPDX-License-Identifier: Apache-2.0
class LabInventoryClient {
  constructor(fetcher = window.fetch.bind(window),labId=null) { this.fetcher=fetcher; this.revision=null; this.endpoint=labId?'/api/labs/'+encodeURIComponent(labId)+'/inventory':'/api/inventory'; }
  async request(method,body) {
    const response=await this.fetcher(this.endpoint,{
      method,credentials:'same-origin',cache:'no-store',redirect:'error',
      headers:{'Content-Type':'application/json','X-Cell-Stock':'1'},
      ...(body?{body:JSON.stringify(body)}:{})
    });
    let result;
    try { result=await response.json(); } catch { throw new Error('Could not load the shared inventory. Sign in again or retry.'); }
    if(!response.ok) { const error=new Error(result.error||'The inventory could not be saved.');error.status=response.status;throw error; }
    if(!Number.isSafeInteger(result.revision)||!result.inventory||!Array.isArray(result.inventory.batches))throw new Error('The server returned an invalid inventory.');
    this.revision=result.revision;
    return result.inventory;
  }
  load() { return this.request('GET'); }
  save(inventory) {
    if(this.revision===null)return Promise.reject(new Error('Load the inventory before saving.'));
    return this.request('PUT',{revision:this.revision,inventory});
  }
}
