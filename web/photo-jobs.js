(() => {
  const api='/api/photo-jobs/';
  if (!window.HTMLDialogElement?.prototype?.showModal) return;
  const make=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
  const button=(text,cls)=>{const b=make('button',text,cls);b.type='button';return b;};
  const launch=button('Gấu Ảnh','gphoto-open');launch.setAttribute('aria-haspopup','dialog');
  const dialog=make('dialog','','gphoto');dialog.id='gau-photo-dialog';dialog.setAttribute('aria-labelledby','gau-photo-title');launch.setAttribute('aria-controls',dialog.id);
  const body=make('div','','gphoto-inner'),head=make('header','','gphoto-head');
  const title=make('h2','Gấu Ảnh');title.id='gau-photo-title';
  const close=button('Đóng','gphoto-close');head.append(title,close);body.append(head,make('p','Gửi mẫu bố cục và ảnh cốc riêng. Bản chỉnh và các lượt sửa sẽ hiện lại ở đây.','gphoto-muted'));
  const form=make('form'),files=make('div','','gphoto-files');
  const field=(label)=>{const l=make('label',label),input=make('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';l.append(input);files.append(l);return input;};
  const template=field('Ảnh template (nếu có)'),product=field('Ảnh cốc hoặc món');
  let parent='', csrf='',poll,signature='',requestId='';
  const parentRow=make('div','','gphoto-parent');parentRow.hidden=true;
  const clear=button('Bỏ bản trước','gphoto-clear');
  parentRow.append(make('span','Đang sửa tiếp bản đã chọn.'),clear);
  const desc=make('label','Yêu cầu chỉnh');const prompt=make('textarea');prompt.maxLength=3500;prompt.required=true;prompt.placeholder='Ví dụ: giữ đúng cốc và logo, dùng bố cục của template…';desc.append(prompt);
  const send=button('Gửi cho Dot','gphoto-send');send.type='submit';send.disabled=true;
  const state=make('p','','gphoto-muted');state.setAttribute('role','status');
  form.append(files,parentRow,desc,send,state);
  const history=make('section'),historyTitle=make('h3','Ảnh gần đây'),list=make('div','','gphoto-list');history.append(historyTitle,list);
  body.append(form,history);dialog.append(body);document.body.append(dialog);
  // A normal menu entry, never a fixed floating button over the configurable docks.
  const menu=document.querySelector('#workspace-more .workspace-more-menu');
  if(menu){menu.append(launch);}else{launch.hidden=true;document.body.append(launch);}
  close.onclick=()=>dialog.close();
  let opener=null;
  dialog.addEventListener('close',()=>{clearTimeout(poll);if(opener?.isConnected&&opener.getClientRects().length)opener.focus();else document.querySelector('#workspace-more summary')?.focus();});
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  function openPhoto(){if(dialog.open)return;opener=document.activeElement;const more=document.getElementById('workspace-more');if(more)more.open=false;dialog.showModal();close.focus();load(true);}
  launch.onclick=openPhoto;window.dalgomOpenPhoto=openPhoto;
  clear.onclick=()=>{parent='';parentRow.hidden=true;requestId='';};
  [product,template,prompt].forEach(n=>n.addEventListener('input',()=>requestId=''));
  const statuses={waiting:'Đã gửi · đang chờ Dot nhận',working:'Dot đang chỉnh',done:'Đã xong',failed:'Chưa hoàn tất',expired:'Yêu cầu đã hết hạn'};
  const valid=id=>typeof id==='string'&&/^[0-9a-f]{32}$/.test(id);
  function render(rows){
    const sig=JSON.stringify(rows);if(sig===signature)return;signature=sig;
    list.replaceChildren();
    if(!rows.length){list.append(make('p','Chưa có ảnh đã gửi.','gphoto-muted'));return}
    for(const row of rows){
      if(!valid(row.id))continue;
      const item=make('article','','gphoto-item');item.append(make('strong',statuses[row.state]||'Đang cập nhật'));
      item.append(make('p',row.prompt));
      if(row.note)item.append(make('p',row.note,'gphoto-muted'));
      if(row.state==='done'){
        const url=api+row.id+'/asset/result',img=make('img');img.alt='Ảnh đã chỉnh';img.loading='lazy';img.src=url;item.append(img);
        const actions=make('div','','gphoto-actions'),download=make('a','Tải ảnh');download.href=url;download.download='dalgom-poster.jpg';
        const use=button('Sửa tiếp ảnh này','gphoto-use');
        use.onclick=()=>{parent=row.id;parentRow.hidden=false;product.value='';requestId='';prompt.focus();};
        actions.append(download,use);item.append(actions);
      }
      list.append(item);
    }
  }
  async function load(showError=false){
    clearTimeout(poll);
    try{
      const res=await fetch(api,{cache:'no-store'});if(!res.ok)throw Error();
      const data=await res.json();csrf=data.enabled?data.csrf:'';
      send.disabled=!csrf;
      if(!csrf)state.textContent='Dot chưa kết nối nhận ảnh.';
      else if(showError)state.textContent='';
      render(Array.isArray(data.items)?data.items:[]);
      if(dialog.open&&data.items?.some(x=>x.state==='waiting'||x.state==='working'))poll=setTimeout(load,5000);
    }catch{if(showError)state.textContent='Chưa tải được lịch sử. Mở lại để thử.';if(dialog.open)poll=setTimeout(load,8000);}
  }
  form.onsubmit=async e=>{
    e.preventDefault();if(!csrf||send.disabled)return;
    if(!parent&&!product.files[0]){state.textContent='Chọn ảnh cốc hoặc món trước.';return}
    if(!prompt.value.trim())return;
    for(const f of [product.files[0],template.files[0]])if(f&&f.size>9*1024*1024){state.textContent='Mỗi ảnh tối đa 9 MB.';return}
    const fd=new FormData();fd.set('prompt',prompt.value.trim());
    requestId ||= Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
    fd.set('request_id',requestId);
    if(parent)fd.set('parent',parent);if(product.files[0])fd.set('product',product.files[0]);if(template.files[0])fd.set('template',template.files[0]);
    send.disabled=true;state.textContent='Đang gửi ảnh…';
    try{
      const res=await fetch(api,{method:'POST',headers:{'X-CSRF-Token':csrf},body:fd});
      const d=await res.json();if(!res.ok)throw Error(d.error||'Chưa gửi được ảnh.');
      form.reset();clear.click();state.textContent=d.state==='failed'?(d.note||'Chưa gửi được ảnh.'):'Đã gửi. Có thể đóng khung; ảnh xong sẽ nằm trong Lịch sử ảnh.';await load();
    }catch(err){state.textContent=err.message||'Chưa gửi được ảnh. Bạn có thể thử lại.';}finally{send.disabled=!csrf;}
  };
})();
