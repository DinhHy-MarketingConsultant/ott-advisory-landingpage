// OTT: multi-session enrollment; success requires the server's matching receipt and choices.
(() => {
  'use strict';
  const endpoint='https://script.google.com/macros/s/AKfycbyamBzfGGGyEYxGPkxx_9BRdYfHM1f-tSxMdOajdm1oyZJTyZCiblZReXbGaKF0japZ/exec';
  const form=document.querySelector('#regForm'),modal=document.querySelector('#successModal');
  const button=form.querySelector('button[type="submit"]');
  const choices=[...form.querySelectorAll('input[name="sessionIds"]')];
  const error=document.querySelector('#session-error');
  const status=document.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');form.append(status);
  let pending=null,busy=false;
  function selection(){return choices.filter(x=>x.checked).map(x=>x.value).sort();}
  function validate(){const valid=selection().length>0;error.hidden=valid;choices.forEach(x=>x.setAttribute('aria-invalid',String(!valid)));return valid;}
  choices.forEach(x=>x.addEventListener('change',validate));
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(busy||!form.reportValidity())return;
    if(!validate()){choices[0].focus();return;}
    const data=new FormData(form),sessions=data.getAll('sessionIds').map(String).sort();
    const contact=['fullname','phone','email','role'].map(k=>String(data.get(k)||'').trim());
    const fingerprint=JSON.stringify([...contact,sessions]);
    if(!pending||pending.fingerprint!==fingerprint)pending={fingerprint,id:crypto.randomUUID()};
    const requestId=pending.id,body=new URLSearchParams();
    ['fullname','phone','email','role'].forEach((k,i)=>body.set(k,contact[i]));
    sessions.forEach(s=>body.append('sessionIds',s));body.set('formVersion','sessions-v1');body.set('requestId',requestId);
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000),label=button.textContent;
    busy=true;button.disabled=true;button.textContent='Đang gửi…';status.textContent='Đang lưu đăng ký…';
    const controls=[...form.querySelectorAll('input,select')];controls.forEach(x=>x.disabled=true);
    try{
      const response=await fetch(endpoint,{method:'POST',body,credentials:'omit',redirect:'follow',signal:controller.signal});
      if(!response.ok)throw Error('HTTP');
      const result=await response.json();
      if(result.ok!==true||result.requestId!==requestId||JSON.stringify(result.sessionIds)!==JSON.stringify(sessions)||typeof result.sessionSummary!=='string')throw Error(result.error||'NOT_SAVED');
      document.querySelector('#modalTitle').textContent='Đã nhận đăng ký.';
      document.querySelector('#modalGreeting').textContent=`Chào ${contact[0]}, ban tổ chức đã nhận đăng ký của bạn cho:\n${result.sessionSummary}`;
      status.textContent='Đã lưu đăng ký. Ban tổ chức sẽ liên hệ để hướng dẫn tiếp theo.';
      try{if(typeof window.fbq==='function')window.fbq('track','Lead',{content_name:'Ky nang sale trieu do',num_sessions:sessions.length},{eventID:requestId});}catch(_){}
      modal.showModal();form.reset();pending=null;error.hidden=true;choices.forEach(x=>x.removeAttribute('aria-invalid'));
    }catch(err){status.textContent=err.message==='SESSIONS_REQUIRED'?'Vui lòng chọn ít nhất một buổi tham gia trước khi gửi.':'Chưa xác nhận được kết quả lưu. Thông tin vẫn còn ở đây; hãy thử gửi lại hoặc liên hệ ban tổ chức.';}
    finally{clearTimeout(timer);controls.forEach(x=>x.disabled=false);busy=false;button.disabled=false;button.textContent=label;}
  });
})();
