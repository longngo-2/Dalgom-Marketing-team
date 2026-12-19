(() => {
  const panel=document.getElementById('workspace-gau-assistant');
  if(!panel)return;
  const api='/api/insight/requests';
  const $=(tag,text='')=>{const x=document.createElement(tag);if(text)x.textContent=text;return x;};
  const req=async (path,opts)=>{
    const r=await fetch(api+path,{credentials:'same-origin',cache:'no-store',...opts});
    if(!r.ok) {
      const j=await r.json().catch(()=>({}));
      throw Error(j.error|| (r.status===401?'Bạn cần đăng nhập lại Gấu.':'Chưa kết nối được nơi nhận yêu cầu.'));
    }return r.json();
  };
  const ui=(meta)=>{
    if(!meta.enabled||panel.querySelector('.paper-ask'))return;
    const main=document.querySelector('#workspace-nav a[href="#tro-li-gau"]');
    const old=document.querySelector('#workspace-nav a[href="#giao-viec"]');
    if(main){main.hidden=false;if(old)old.hidden=true;}
    const box=$('div');box.className='paper-ask';
    const form=$('form'), label=$('label','Bạn muốn Gấu viết thêm gì?');
    const area=$('textarea');area.id='gau-paper-question';area.required=true;
    area.minLength=5;area.maxLength=2500;area.rows=3;area.placeholder='Ví dụ: Phân tích vì sao doanh thu hôm nay đổi so với cùng thứ tuần trước.';
    label.htmlFor=area.id;
    const btn=$('button','Gửi cho Gấu');btn.type='submit';
    const select=$('select');select.setAttribute('aria-label','Chuyên mục');
    for(const [v,n] of [['market','Thị trường'],['sales','Doanh thu FABi']]) {const opt=$('option',n);opt.value=v;select.append(opt);}
    const status=$('p');status.setAttribute('role','status');const saved=$('div');
    form.append(label,area,select,btn,status);
    const dispatch=$('a','Mở Phòng Giao việc');dispatch.href='#giao-viec';
    dispatch.className='paper-ask-dispatch';
    box.append(form,saved,dispatch);panel.replaceChildren(box);
    let timer, active=false, key='';
    const statuses={waiting:'Đã gửi, chờ Gấu nhận',working:'Gấu đang làm bài',finished:'Đã có bài',wake_failed:'Gấu chưa nhận được tín hiệu',expired:'Yêu cầu đã hết thời gian xử lý'};
    function draw(rows){
      const existing=[...saved.querySelectorAll('details[open]')].map(n=>n.dataset.id);
      saved.replaceChildren();
      for(const job of rows){
        const card=$('details');card.dataset.id=job.id;
        card.open=existing.includes(job.id);
        card.append($('summary',job.result?.title||job.question),$('p',statuses[job.state]||'Chưa rõ trạng thái'));
        if(job.result){
          const a=$('article');a.append($('p',job.result.deck));
          for(const s of job.result.sections){const z=$('section');z.append($('h3',s.heading),$('p',s.text));a.append(z);}
          for(const x of job.result.sources||[]){
            let url;try{url=new URL(x.url)}catch{continue}if(url.protocol!=='https:')continue;
            const link=$('a',x.label);link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';a.append(link,$('br'));
          }card.append(a);
        }saved.append(card);
      }
      active=rows.some(r=>r.state==='waiting'||r.state==='working');
    }
    async function refresh(){
      clearTimeout(timer);
      if(location.hash!=='#tro-li-gau'||document.visibilityState==='hidden')return;
      try{draw((await req('/')).items||[]);}
      catch(e){status.textContent=e.message;}
      if(active)timer=setTimeout(refresh,10000);
    }
    form.addEventListener('submit',async event=>{
      event.preventDefault();btn.disabled=true;
      status.textContent='Đang gửi yêu cầu…';
      try{
        if(!key)key=crypto.randomUUID().replace(/-/g,'');
        const r=await req('/',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':meta.csrf},body:JSON.stringify({request_key:key,kind:select.value,question:area.value})});
        if(r.state==='wake_failed'){status.textContent='Đã ghi nhận, nhưng tín hiệu chưa tới Gấu. Chưa có bài mới.';key='';}
        else {status.textContent='Đã gửi. Bài sẽ hiện ngay tại đây sau khi hoàn tất.';area.value='';key='';}
        await refresh();
      }catch(e){status.textContent=e.message;}
      finally{btn.disabled=false;}
    });
    area.addEventListener('input',()=>{key='';});
    select.addEventListener('change',()=>{key='';});
    window.addEventListener('hashchange',refresh);
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',refresh);
    refresh();
  };
  req('/config').then(ui).catch(()=>{});
})();
