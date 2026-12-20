(() => {
  const panel=document.getElementById('workspace-gau-assistant');
  if(!panel)return;
  const api='/api/insight/requests';
  const $=(tag,text='')=>{const x=document.createElement(tag);if(text)x.textContent=text;return x;};
  const button=(text,action)=>{
    const b=$('button',text);b.type='button';b.addEventListener('click',action);return b;
  };
  panel.className='gau-dialog';
  panel.setAttribute('aria-label','Gấu Dot');
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-labelledby','gau-dialog-title');
  const head=$('header'),title=$('h2','Gấu Dot');
  title.id='gau-dialog-title';title.tabIndex=-1;
  const dismiss=()=>{
    location.hash='#dao';
    document.querySelector('#workspace-nav a[href="#tro-li-gau"]')?.focus({preventScroll:true});
  };
  const close=button('×',dismiss);close.setAttribute('aria-label','Thu gọn Gấu Dot');
  const tools=$('div');tools.className='gau-dialog-tools';
  let expanded=false;
  const resize=button('Mở rộng',()=>{
    panel.style.removeProperty('--gau-width');panel.style.removeProperty('--gau-height');
    showSize(!expanded);
  });
  resize.className='gau-dialog-expand';
  function showSize(open){
    expanded=open;panel.classList.toggle('gau-dialog-expanded',open);
    resize.textContent=open?'Thu nhỏ':'Mở rộng';
    resize.setAttribute('aria-pressed',String(open));
    resize.setAttribute('aria-label',open?'Thu nhỏ cửa sổ chat':'Mở rộng cửa sổ chat');
  }
  showSize(false);tools.append(resize,close);head.append(title,tools);
  const handle=$('span');handle.className='gau-dialog-resize';handle.setAttribute('aria-hidden','true');
  handle.title='Kéo để đổi kích thước';
  handle.addEventListener('pointerdown',e=>{
    if(e.button!==0||e.pointerType!=='mouse')return;
    e.preventDefault();const id=e.pointerId,x=e.clientX,y=e.clientY,start=panel.getBoundingClientRect();
    handle.setPointerCapture(id);
    function move(ev){
      if(ev.pointerId!==id)return;
      const w=Math.max(300,Math.min(start.right-12,start.width+x-ev.clientX));
      const h=Math.max(240,Math.min(start.bottom-12,start.height+y-ev.clientY));
      panel.style.setProperty('--gau-width',w+'px');panel.style.setProperty('--gau-height',h+'px');
      if(!expanded)showSize(true);
    }
    function stop(ev){
      if(ev.pointerId!==id)return;
      handle.removeEventListener('pointermove',move);handle.removeEventListener('lostpointercapture',stop);
    }
    handle.addEventListener('pointermove',move);handle.addEventListener('lostpointercapture',stop);
  });
  const room=$('div');room.className='gau-dialog-room';room.setAttribute('role','log');
  room.setAttribute('aria-label','Tin nhắn giữa bạn và Gấu Dot');
  room.setAttribute('aria-live','polite');room.setAttribute('aria-relevant','additions text');
  const status=$('p','Đang kết nối…');status.className='gau-dialog-status';status.setAttribute('role','status');
  panel.replaceChildren(head,room,status,handle);
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();dismiss();}});
  const req=async (path,opts)=>{
    const r=await fetch(api+path,{credentials:'same-origin',cache:'no-store',...opts});
    if(!r.ok) {
      const j=await r.json().catch(()=>({}));
      throw Error(j.error|| (r.status===401?'Bạn cần đăng nhập lại Gấu.':'Chưa kết nối được nơi nhận yêu cầu.'));
    }return r.json();
  };
  const states={
    waiting:'Đã gửi. Gấu chưa nhận việc.',working:'Gấu đang soạn câu trả lời…',
    wake_failed:'Chưa chuyển được tin nhắn tới Gấu. Bạn có thể gửi lại.',
    expired:'Tin nhắn này đã hết thời gian xử lý.'
  };
  let timer,key='',inFlight=false,fingerprint='';
  function reply(result){
    const a=$('article');a.className='gau-bubble gau-response';
    const by=$('strong','Gấu Dot');by.className='gau-speaker';a.append(by);
    if(result.mode!=='chat')a.append($('h3',result.title));
    a.append($('p',result.deck));
    for(const s of result.sections||[]){
      const z=$('section');
      if(s.heading)z.append($('h4',s.heading));
      z.append($('p',s.text));a.append(z);
    }
    for(const x of result.sources||[]){
      let url;try{url=new URL(x.url);}catch{continue;}
      if(url.protocol!=='https:')continue;
      const link=$('a',x.label);link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';a.append(link,$('br'));
    }
    return a;
  }
  function render(rows){
    const next=rows.map(x=>x.id+':'+x.state+':'+x.updated).join('|')||'empty';
    if(fingerprint===next)return;
    const follow=!fingerprint||room.scrollHeight-room.scrollTop-room.clientHeight<120;
    fingerprint=next;
    room.replaceChildren();
    if(!rows.length){const welcome=$('p','Bạn muốn hỏi gì về quán hôm nay?');welcome.className='gau-bubble gau-response';room.append(welcome);}
    for(const job of [...rows].reverse()){
      const q=$('p',job.question);q.className='gau-bubble gau-question';room.append(q);
      if(job.result)room.append(reply(job.result));
      else {const p=$('p',states[job.state]||'Đang chờ cập nhật…');p.className='gau-bubble gau-response';room.append(p);}
    }
    if(follow)room.scrollTop=room.scrollHeight;
  }
  async function refresh(){
    clearTimeout(timer);
    if(panel.hidden||document.hidden||inFlight)return;
    inFlight=true;
    try{
      const rows=(await req('/')).items||[];render(rows);
      if(rows.some(x=>x.state==='waiting'||x.state==='working'))timer=setTimeout(refresh,8000);
    }catch(e){status.textContent=e.message;}
    finally{inFlight=false;}
  }
  function ui(meta){
    if(!meta.enabled){status.textContent='Gấu Dot chưa kết nối. Chưa thể gửi tin mới.';return;}
    const main=document.querySelector('#workspace-nav a[href="#tro-li-gau"]');
    const old=document.querySelector('#workspace-nav a[href="#giao-viec"]');
    if(main){main.hidden=false;if(old)old.hidden=true;}
    status.textContent='';
    const form=$('form');
    const area=$('textarea');area.setAttribute('aria-label','Tin nhắn cho Gấu Dot');
    area.required=true;area.minLength=1;area.maxLength=2500;area.rows=2;
    area.placeholder='Nhắn cho Gấu Dot…';
    const btn=$('button','Gửi');btn.type='submit';
    area.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(pointer:fine)').matches){
        e.preventDefault();if(!btn.disabled)form.requestSubmit();
      }
    });
    area.addEventListener('input',()=>{key='';});
    form.append(area,btn);panel.append(form);
    form.addEventListener('submit',async event=>{
      event.preventDefault();btn.disabled=true;status.textContent='Đang gửi…';
      try{
        if(!key)key=crypto.randomUUID().replace(/-/g,'');
        const r=await req('/',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':meta.csrf},body:JSON.stringify({request_key:key,kind:'chat',question:area.value})});
        if(r.state==='wake_failed'){status.textContent='Chưa chuyển được tin. Bạn có thể gửi lại.';key='';}
        else {status.textContent='';area.value='';key='';}
        await refresh();
        room.scrollTop=room.scrollHeight;
      }catch(e){status.textContent=e.message;}
      finally{btn.disabled=false;}
    });
    window.addEventListener('hashchange',()=>setTimeout(refresh,0));
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',refresh);
    refresh();
  }
  req('/config').then(ui).catch(e=>{status.textContent=e.message;});
})();
