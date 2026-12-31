// Copyright 2026 EmOsborn7 and contributors
// SPDX-License-Identifier: Apache-2.0
(() => {
  'use strict';
  const $=id=>document.getElementById(id), page=document.body.dataset.page;
  async function request(url,method='GET',body){
    const response=await fetch(url,{method,credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json','X-Cell-Stock':'1'},...(body?{body:JSON.stringify(body)}:{})});
    let result;try{result=await response.json();}catch{throw new Error('Could not open the workspace. Sign in again or retry.');}
    if(!response.ok)throw new Error(result.error||'The request could not be completed.');
    return result;
  }
  function row(title,description,action){
    const el=document.createElement('div');el.className='member-row';
    const copy=document.createElement('div'),name=document.createElement('strong'),detail=document.createElement('p');name.textContent=title;detail.textContent=description;copy.append(name,detail);el.append(copy);if(action)el.append(action);return el;
  }
  function button(label,onclick){const b=document.createElement('button');b.type='button';b.className='button small';b.textContent=label;b.onclick=onclick;return b;}
  if(page==='profile'){
    $('initials-form').onsubmit=async event=>{event.preventDefault();const b=event.submitter;b.disabled=true;try{await request('/api/profile','POST',{initials:$('activity-initials').value.trim()});$('initials-status').textContent='Initials saved. Future activity will use these initials.';}catch(error){$('initials-status').textContent=error.message;}finally{b.disabled=false;}};
  }
  if(page==='dashboard'){
    $('create-lab').onsubmit=async event=>{
      event.preventDefault();const submit=event.submitter;submit.disabled=true;$('create-error').textContent='';
      try{const result=await request('/api/labs','POST',{name:$('lab-name').value.trim()});location.assign('/labs/'+encodeURIComponent(result.lab.id));}
      catch(error){$('create-error').textContent=error.message;submit.disabled=false;}
    };
  }
  if(page==='members'){
    const endpoint='/api/labs/'+encodeURIComponent(document.body.dataset.labId),isOwner=document.body.dataset.role==='owner';
    async function refresh(){
      try{
        const result=await request(endpoint+'/members');$('members-list').replaceChildren();
        for(const member of result.members){
          const action=isOwner&&member.role!=='owner'?button('Remove',()=>{
            $('confirm-description').textContent=`Remove ${member.display_name} from this lab? They will lose access to its inventory. Existing stock records and notes will remain.`;
            $('member-confirm').showModal();
            $('confirm-remove').onclick=async()=>{const b=$('confirm-remove');b.disabled=true;try{await request(endpoint+'/members','DELETE',{userId:member.user_id});$('member-confirm').close();await refresh();}catch(error){$('members-error').textContent=error.message;$('member-confirm').close();}finally{b.disabled=false;}};
          }):null;
          $('members-list').append(row(member.display_name,(member.email?member.email+' · ':'')+(member.role==='viewer'?'View only':member.role==='owner'?'Owner':'Editor'),action));
        }
        if(isOwner){
          const invites=await request(endpoint+'/invitations');$('invitations-list').replaceChildren();
          if(!invites.invitations.length)$('invitations-list').textContent='No invitations yet.';
          for(const invite of invites.invitations){
            const pending=invite.status==='pending'&&new Date(invite.expires_at)>new Date();
            const status=invite.status==='pending'&&!pending?'expired':invite.status;
            $('invitations-list').append(row(invite.email,`${invite.role==='viewer'?'View only':'Editor'} · ${status} · expires ${new Date(invite.expires_at).toLocaleDateString()}`,pending?button('Revoke',async event=>{
              event.currentTarget.disabled=true;try{await request(endpoint+'/invitations','DELETE',{id:invite.id});await refresh();}catch(error){$('members-error').textContent=error.message;event.currentTarget.disabled=false;}
            }):null));
          }
        }
      }catch(error){$('members-error').textContent=error.message;$('members-list').replaceChildren();if($('invitations-list'))$('invitations-list').replaceChildren();}
    }
    if(isOwner){
      $('cancel-remove').onclick=()=>$('member-confirm').close();
      $('close-invitation').onclick=()=>$('invitation-dialog').close();
      $('copy-invitation').onclick=async()=>{try{await navigator.clipboard.writeText($('invitation-link').value);$('copy-status').textContent='Link copied.';}catch{$('invitation-link').select();$('copy-status').textContent='Select and copy the link above.';}};
      $('invite-member').onsubmit=async event=>{
        event.preventDefault();const submit=event.submitter;submit.disabled=true;$('invite-error').textContent='';
        try{
          const invite=await request(endpoint+'/invitations','POST',{email:$('invite-email').value.trim(),role:$('invite-role').value});
          $('invitation-link').value=location.origin+'/join#invite='+invite.token;$('invitation-code').value=invite.token;
          $('invitation-description').textContent=`For ${invite.email}. Expires ${new Date(invite.expiresAt).toLocaleString()}.`;$('copy-status').textContent='';$('invitation-dialog').showModal();$('invite-member').reset();await refresh();
        }catch(error){$('invite-error').textContent=error.message;}finally{submit.disabled=false;}
      };
    }
    refresh();
  }
  if(page==='join'){
    const key='cell-stock-pending-invitation';
    const hashToken=new URLSearchParams(location.hash.slice(1)).get('invite');
    if(hashToken){sessionStorage.setItem(key,hashToken);history.replaceState(null,'',location.pathname);}
    if(document.body.dataset.signedIn!=='yes')return;
    const pending=sessionStorage.getItem(key);if(pending)$('join-code').value=pending;
    let checkedToken='';
    $('join-code').oninput=()=>{checkedToken='';$('join-preview').hidden=true;};
    const inspect=async()=>{
      $('join-error').textContent='';$('join-preview').hidden=true;checkedToken='';
      try{const token=$('join-code').value.trim(),invite=await request('/api/invitations','POST',{token,action:'inspect'});checkedToken=token;$('join-lab-name').textContent=invite.name;$('join-access').textContent=invite.role==='viewer'?'You’ll have view-only access.':'You’ll be able to view and update stocks.';$('join-preview').hidden=false;}
      catch(error){$('join-error').textContent=error.message;}
    };
    $('inspect-invitation').onsubmit=async event=>{event.preventDefault();const b=event.submitter;b.disabled=true;await inspect();b.disabled=false;};
    $('accept-invitation').onclick=async()=>{
      if(!checkedToken)return;const b=$('accept-invitation');b.disabled=true;
      try{const result=await request('/api/invitations','POST',{token:checkedToken,action:'accept'});sessionStorage.removeItem(key);location.assign('/labs/'+encodeURIComponent(result.labId));}
      catch(error){$('join-error').textContent=error.message;b.disabled=false;}
    };
    if(pending)inspect();
  }
})();
