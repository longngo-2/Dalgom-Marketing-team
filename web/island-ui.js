// Shared actions and portraits for the island and the lightweight view.
(() => {
 const data={
  owner:['Pha chế','Gấu Pha Chế','#f0dec3','#ae795a','Thử định lượng, xem giá vốn hoặc pha theo từng bước.'],
  hoa:['Họa','Gấu Họa','#f8d5cf','#ce9164','Bạn gửi ảnh gốc và nói phần muốn sửa nhé.'],
  viet:['Viết','Gấu Viết','#d9e9cf','#ae795a','Hôm nay mình kể chuyện gì ở quán?'],
  insight:['Insight','Gấu Insight','#dbe3fc','#a56b50','Xem thị trường hay cùng đọc số bán của quán?'],
  truong:['Trưởng','Gấu Trưởng','#f8e7b4','#c18c5f','Cùng chọn việc đáng làm nhất hôm nay.'],
  kiem:['Duyệt','Gấu Kiểm Duyệt','#ecdaf2','#94624d','Gửi bản nháp, mình sẽ rà từng chi tiết.'],
  team:['Đội Gấu','Đội Gấu','#f2dace','#b77e53','Bạn đang muốn làm gì cho quán?']
 };
 const hats={
  owner:'<path fill="#fbf1dc" d="M18 22Q16 8 25 8H39Q48 8 46 22Z"/><path d="M17 20h30" stroke="#664336" stroke-width="5"/><path stroke="#3d2a23" d="M30 12q-3 2 0 4m4-4q-3 2 0 4" fill="none"/>',
  hoa:'<path fill="#aa4355" d="M14 21C7 5 42 0 48 13Q51 18 14 21Z"/><path d="m27 7 2-4" stroke="#aa4355" stroke-width="4"/><circle cx="19" cy="14" r="3" fill="#ffba8e"/>',
  viet:'<path d="M9 22Q30 -6 50 18Q60 20 55 23H10Z" fill="#3c795c"/><path d="M29 10q11 1 12 12H21q0-7 8-12" fill="#6a9f78"/><path d="M18 23h38" stroke="#365c45" stroke-width="3"/>',
  insight:'<g fill="#fff" fill-opacity=".18" stroke="#372d43" stroke-width="2.4"><circle cx="21" cy="34" r="8"/><circle cx="43" cy="34" r="8"/><path fill="none" d="M29 33q3-3 6 0M9 31l4 2m38 0 4-2"/></g>',
  truong:'<path fill="#ffd967" stroke="#864931" stroke-width="1.5" d="m21 20-3-14 9 7 5-11 6 11 9-7-4 14Z"/><circle cx="32" cy="15" r="2.5" fill="#c85956"/>',
  kiem:'<path fill="#9165a7" d="M14 21Q27 -3 49 16L48 21Z"/><path stroke="#fff1eb" stroke-width="3" fill="none" d="m29 14 3 3 7-7"/>'
 };
 const icon=(id)=>{const [, ,bg,fur]=data[id]||data.team;
 return `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" class="d-portrait" xmlns="http://www.w3.org/2000/svg">
 <rect width="64" height="64" rx="23" fill="${bg}"/><g stroke="#5b3829" stroke-width="2.1" fill="${fur}">
 <circle cx="13" cy="21" r="10"/><circle cx="51" cy="21" r="10"/>
 <path d="M32 14C9 13 6 30 6 40C6 52 16 57 32 57S58 52 58 40C58 30 55 13 32 14Z"/></g>
 <g fill="#38241f"><ellipse cx="21" cy="34" rx="2.8" ry="2.6"/><ellipse cx="43" cy="34" rx="2.8" ry="2.6"/></g>
 <path d="M16 27l10 4m12 0 10-4" stroke="#38241f" stroke-linecap="round" stroke-width="3.3" fill="none"/>
 <g fill="#f9b19a"><ellipse cx="15" cy="41" rx="4" ry="2.5"/><ellipse cx="49" cy="41" rx="4" ry="2.5"/></g>
 <ellipse cx="32" cy="43" rx="10.5" ry="8.4" fill="#ffe7c4"/><ellipse cx="32" cy="40" rx="4" ry="2.8" fill="#3b2721"/>
 <path d="M32 42v3m-5 1q5-1 10 0" stroke-linecap="round" stroke-width="1.8" stroke="#3b2721" fill="none"/>${hats[id]||''}</svg>`};
 const paths={
  dao:'M3 10 12 3l9 7v10H3Z M9 20v-7h6v7',
  'giao-viec':'M3 4h18v13H10l-6 4v-4H3Z M7 9h10M7 13h6',
  'tro-li-gau':'M4 4h16v12H10l-6 5z M8 9h8m-8 3h5',
  'noi-dung':'M4 6h16v15H4ZM8 3v6m8-6v6M4 11h16m-12 5h4',
  'quoc-te':'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18M3 12h18M12 3q-8 9 0 18 8-9 0-18Z',
  'ban-tin':'M4 20V11h3v9zm6 0V4h3v16zm6 0V8h3v12z',
  poster:'M3 5h18v15H3Zm0 12 5-5 4 4 4-5 5 5 M15 9h.1',
  more:'M5 7h14M5 12h14M5 17h14',
  recipe:'M5 4h14v16H5zm3 4h8m-8 4h8m-8 4h4',
  menu:'M4 4h12v15H4ZM8 9h5m-5 4h5M20 7v14H7',
  widget:'M3 4h7v7H3zm11 0h7v7h-7zM3 15h7v6H3zm11 0h7v6h-7z',
  sales:'M3 18l7-7 4 4 7-9m-7 0h7v7',
  cost:'M5 3h14v18H5ZM9 8h6m-6 5h1m4 0h1m-6 4h1m4 0h1',
  library:'M3 6h7l2 3h9v11H3z',
  send:'M5 12l7-7 7 7m-7-6v14',photo:'M4 6h4l2-3h4l2 3h4v14H4zm12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  pin:'M7 3h10l-2 3v5l4 5H5l4-5V6ZM12 16v6',back:'M19 12H5m6-6-6 6 6 6'
 };
 const line=k=>`<svg class="d-line" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`;
 const tasks={
   hoa:[['poster','Chỉnh ảnh'],['library','Ảnh mẫu']],
   insight:[['ban-tin','Bản tin 9h'],['quoc-te','Báo quốc tế'],['sales','Số bán'],['widget','Widget']],
   truong:[['noi-dung','Lịch quay'],['sales','Doanh số'],['library','Tư liệu']],
   viet:[['noi-dung','Lịch quay'],['library','Tư liệu']],
   kiem:[['noi-dung','Bài trong tuần'],['menu','Menu quán']],
   team:[['giao-viec','Giao việc'],['library','Tư liệu']]
 };
 function animate(node){
   if(!node||!node.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
   node._arrive?.cancel();
   node._arrive=node.animate([{opacity:.35,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],{duration:190,easing:'cubic-bezier(.2,.8,.3,1)'});
 }
 function decorate(card,id){
  const key=id==='barista'?'owner':id,info=data[key]||data.team;
  const head=card.querySelector('.card-top');if(!head)return;
  card.dataset.role=key;card.style.setProperty('--tint',info[2]);
  const close=head.querySelector('button');close.setAttribute('aria-label','Về đảo');
  const title=head.querySelector('h2').textContent.replace(/^[^\p{L}]+/u,'');
  const group=document.createElement('div');group.innerHTML='<h2 class="card-name"></h2><p></p>';
  group.firstChild.textContent=data[key]?info[1]:title;
  group.lastChild.textContent=info[4];
  head.replaceChildren(group,close);head.insertAdjacentHTML('afterbegin',icon(key));
  if(tasks[key]){
   const tools=document.createElement('div');tools.className='island-work-actions';
   for(const [dest,label] of tasks[key]){
     const a=document.createElement(dest==='library'?'button':'a');
     if(dest==='library'){a.type='button';a.onclick=()=>window.dalgomOpenFrame('library')}
     else a.href='#'+(dest==='sales'?'doanh-so':dest);
     a.innerHTML=line(dest)+'<span>'+label+'</span>';tools.append(a);
   }
   head.after(tools);
  }
  for(const b of document.querySelectorAll('#agentTabs button[data-bear]'))b.setAttribute('aria-pressed',String((b.dataset.bear==='barista'?'owner':b.dataset.bear)===key));
  if(key==='insight'||key==='viet'||key==='kiem'||key==='truong'){
    const link=document.createElement('a');link.className='d-continue';
    const text=document.createElement('span'),sub=document.createElement('b');
    link.append(text,sub);link.href=key==='insight'?'#ban-tin':'#noi-dung';
    function fill(top,body){
      if(!card.contains(head)||!body)return;
      text.textContent=top;sub.textContent=window.dalgomBrand(body);
      card.append(link);
    }
    if(key==='insight'){
      window.dalgomJSON('/api/insight/daily?latest=1').then(({report:r})=>{
        if(r?.date&&r.items?.length)fill('Bản tin '+r.date.split('-').reverse().slice(0,2).join('/')+' · '+r.items.length+' ghi nhận',r.title);
      }).catch(()=>{});
    }else{
      try{
        const plan=JSON.parse(localStorage.getItem("dalgom-weekly-content-v1")||'[]')[0];
        const next=plan?.posts?.find(p=>p.date>=new Date(Date.now()+25200000).toISOString().slice(0,10));
        if(next)fill('Lịch quay · '+next.date.split('-').reverse().slice(0,2).join('/'),next.title);
      }catch{}
    }
  }
  animate(head);animate(head.nextElementSibling);
 }
 window.dalgomUI={decorate,icon,line,animate};
 document.addEventListener('DOMContentLoaded',()=>{
   const bar=document.getElementById('agentTabs');
   for(const b of bar.querySelectorAll('button[data-bear]')){
    const k=b.dataset.bear==='barista'?'owner':b.dataset.bear;if(!data[k])continue;
    b.innerHTML=icon(k)+'<span class="bear-name">'+data[k][0]+'</span>';
    b.setAttribute('aria-label',data[k][1]);b.title=data[k][1];
   }
   const navigation=document.getElementById('workspace-nav');
   for(const route of ['#poster','#noi-dung']){
     const link=navigation.querySelector('a[href="'+route+'"]');
     if(link)link.hidden=true;
   }
   const navLabels={'dao':'Đảo','giao-viec':'Hỏi Gấu','tro-li-gau':'Gấu Dot',
     'noi-dung':'Lịch quay','ban-tin':'Insight','poster':'Ảnh','menu':'Menu'};
   document.querySelectorAll('#workspace-nav a').forEach((a)=>{
     const route=a.hash.slice(1);
     const label=document.createElement('span');
     label.textContent=navLabels[route]||a.textContent.trim();
     a.innerHTML=paths[route]?line(route):'';
     a.append(label);
   });
   const day=document.createElement('div');day.id='today-strip';
   const vn=new Date(Date.now()+7*3600000),h=vn.getUTCHours();
   const greet=h<11?'Chào buổi sáng':h<14?'Trưa rồi':h<18?'Chào buổi chiều':'Chào buổi tối';
   day.innerHTML=`<div><small>dalgom coffee</small><strong>${greet}!</strong></div><a href="#widget">${line('widget')} Widget</a>`;
   const app=document.getElementById('app');app.prepend(day);
   const more=document.createElement('details');more.id='workspace-more';
   const toggle=document.createElement('summary');
   toggle.innerHTML=line('more')+'<span>Thêm</span>';more.append(toggle);
   const menu=document.createElement('div');menu.className='workspace-more-menu';
   menu.innerHTML='<a href="#cost">'+line('cost')+'Bảng cost</a>';
   const insight=navigation.querySelector('a[href="#ban-tin"]');
   if(insight)menu.append(insight);
   const recipe=document.getElementById('recipe-entry');
   if(recipe){recipe.innerHTML=line('recipe')+'Công thức';menu.append(recipe)}
   const shop=navigation.querySelector('a[href="#menu"]');
   if(shop)menu.append(shop);
   more.append(menu);navigation.append(more);
   menu.addEventListener('click',e=>{if(e.target.closest('a,button'))more.open=false;});
   document.addEventListener('pointerdown',e=>{if(more.open&&!more.contains(e.target))more.open=false;});
   document.addEventListener('keydown',e=>{if(more.open&&e.key==='Escape'){e.preventDefault();more.open=false;toggle.focus();}});
   document.getElementById('reset').textContent='Toàn đảo';
   const close=document.getElementById('return-island');close.innerHTML=line('back');close.onclick=()=>location.hash='dao';
   function fit(){
    const typing=document.activeElement?.matches('textarea,input:not([type=file])');
    document.body.classList.toggle('d-keyboard',!!typing&&innerWidth<=760&&(!!window.visualViewport&&visualViewport.height<Math.max(innerHeight*.8,540)));
   }
   window.visualViewport?.addEventListener('resize',fit);
   document.addEventListener('focusin',fit);
   document.addEventListener('focusout',()=>requestAnimationFrame(fit));
   document.addEventListener('keydown',e=>{
     if(e.key!=='Escape'||e.defaultPrevented||document.querySelector('dialog[open],#recipe-reader')||e.target.matches('input,textarea,select'))return;
     if(document.body.classList.contains('workspace-open'))location.hash='dao';
     else if(document.body.classList.contains('island-working'))window.dalgomCloseRole?.();
   });
 });
})();
