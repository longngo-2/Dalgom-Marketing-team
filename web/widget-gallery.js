// Build everything locally. The iPhone needs neither a login token nor a server for the art.
(() => {
 const models=[
  ['mini','Giữ chuỗi','Gấu giữ chuỗi','Chạm mỗi ngày để nối chuỗi và mở app ở Màn hình chính. Đến ngày 3, 7, 14… Gấu tặng bạn một trái tim.'],
  ['news','Hóng tin','Gấu hóng tin','Nhìn số tin, chạm để mở app rồi vào Insight. Tin cũ có ngày đi kèm.'],
  ['sales','Thủ quỹ','Gấu thủ quỹ','Gấu ôm đồng xu, giữ số bán của ngày đã chốt gần nhất. Chạm để mở app rồi chọn Số bán.']
 ];
 const names={mini:'dalgom coffee · mở app',news:'dalgom coffee · hóng tin (app)',sales:'dalgom coffee · thủ quỹ (app)'};
 const previewHours=[6,9,12,17,22,9],assets=new Map();
 let selected='mini',last=0,templateJob;
 const uri=svg=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
 async function prepare(){
   const response=await fetch('/widget-template.txt');
   if(!response.ok||response.redirected)throw Error();
   const template=await response.text();
   if(!template.includes('__DALGOM_WIDGET_CONFIG__')||!template.includes('__DALGOM_MOMENT__'))throw Error();
   return template.replace('__DALGOM_MOMENT__',()=>dalgomMoment.toString());
 }
 async function renderSet(key){
   const art=[],canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
   // Only the bear and its sky are baked in. Values stay live, selectable by the local clock.
   for(let i=0;i<(key==='mini'?6:5);i++){
     const frames={};
     for(const square of [false,true]){
       const img=new Image();
       await new Promise((done,fail)=>{
         img.onload=done;img.onerror=fail;
         img.src=uri(dalgomBearScene(key,i===5?1:i,square,false,i===5));
       });
       canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
       ctx.drawImage(img,0,0);
       const image=canvas.toDataURL('image/jpeg',.935).split(',')[1];
       if(!image||image.length<1400)throw Error();
       frames[square?'square':'wide']=image;
     }
     art.push(frames);
   }
   canvas.width=canvas.height=0;
   return art;
 }
 function load(key){
   if(!assets.has(key))assets.set(key,renderSet(key).catch(error=>{assets.delete(key);throw error}));
   if(!templateJob)templateJob=prepare().catch(error=>{templateJob=null;throw error});
   return Promise.all([templateJob,assets.get(key)]);
 }
 async function brief(){
   const {report:r}=await window.dalgomJSON('/api/insight/daily?latest=1');
   if(!r||!r.date||!r.title||!r.items?.length)return null;
   return {date:r.date,title:window.dalgomBrand(r.title).slice(0,105),count:r.items.length};
 }
 window.openDalgomWidgets=host=>{
   const current=++last,initial=dalgomMoment('mini',Date.now());
   let sales=null,report=null,phase=initial.phase,job=0,blobURL,code='';
   host.innerHTML=`<div class="wg-head"><h2>Chọn Gấu về máy</h2>
   <p>Chạm vào Gấu để xem thử một giờ khác trong ngày.</p></div>
   <div class="wg-list" role="group" aria-label="Chọn Gấu"></div>
   <div class="wg-times" role="group" aria-label="Thử biểu cảm theo giờ Việt Nam"></div>
   <div class="wg-choice">
     <h3></h3><p data-about></p>
     <label hidden><input type="checkbox"> Cho phép đưa số tổng hợp của ngày đã chốt vào file và màn hình iPhone.</label>
     <p data-private hidden>Chỉ dùng riêng. Mỗi lần cập nhật Excel, tải lại mẫu để đổi số. Đừng gửi file cho người khác.</p>
     <div class="wg-buttons"><a class="wg-load" aria-disabled="true">Tải mẫu cho iPhone</a><button type="button" data-copy disabled>Sao chép mã</button></div>
     <p role="status"></p>
   </div>
   <section class="wg-guide"><h3>Cài trên iPhone</h3>
    <ol><li>Cài <a href="https://apps.apple.com/vn/app/scriptable/id1405459188" target="_blank" rel="noopener noreferrer">Scriptable</a>. Mở trang này trong Safari rồi bấm <b>Tải mẫu cho iPhone</b>.</li>
    <li>Trong Tệp → Tải về, mở file <b>.scriptable</b> bằng Scriptable. Chạy ▶ rồi chọn <b>Mở thử dalgom coffee</b>. Kiểm tra app mở đúng và không có thanh Safari.</li>
    <li>Đã có widget thì bỏ qua bước này. Nếu chưa, nhấn giữ nền màn hình chính → <b>Sửa → Thêm tiện ích</b> → Scriptable. Chọn <b>cỡ vừa, hình ngang</b> rồi thêm.</li>
    <li>Nhấn giữ widget → <b>Sửa tiện ích → Script</b>. Chọn <strong data-script></strong>. Giữ tương tác theo script. Muốn chuyển cả thông báo cũ, chạy lại script mới và chọn <b>Bật nhắc lúc 9h</b>.</li></ol>
    <p>Trên web Gấu có chuyển động. Trên iPhone Gấu đổi dáng theo từng khung giờ khi iOS làm mới widget.</p>
    <details><summary>iPhone mở sai app hoặc vẫn ra Safari?</summary>
    <p>Kiểm tra bạn đã chọn đúng script mới và mở được biểu tượng dalgom coffee ở Màn hình chính. iOS có thể bỏ qua trang đích hoặc mở nhầm app. Đừng xóa app đang dùng.</p>
    <p>Thử cách khác trong Phím tắt → +. Đặt tên <b>dalgom coffee</b>, thêm tác vụ <b>URL</b> với địa chỉ <code style="overflow-wrap:anywhere">webapp://dalgom-ai-studio.onrender.com/</code> rồi thêm <b>Mở URL</b>. Chạy thử. Nếu đúng app, mở script mới → <b>Đổi cách mở → Phím tắt → Đã tạo, dùng thử</b>.</p>
    <p>Nếu cả hai cách đều không đúng, dùng biểu tượng ở Màn hình chính. Trong <b>Đổi cách mở</b> bạn cũng có thể chọn <b>Trình duyệt</b> để vào thẳng báo cáo trên web.</p></details>
    <details><summary>Không mở được file?</summary>
    <p>Chọn mẫu mới, bấm <b>Sao chép mã</b>, vào Scriptable → +, dán rồi đặt tên như bước 4. Đổi mẫu trong Sửa tiện ích.</p></details>
    <details><summary>Chuỗi ngày và số liệu được tính thế nào?</summary><p>Giữ chuỗi tính một lần mỗi ngày theo giờ Việt Nam khi bạn chạm widget hoặc thông báo của Gấu giữ chuỗi. Gấu lưu ngày và độ dài chuỗi trên máy. Bỏ qua một ngày, chuỗi bắt đầu lại. Số trên màn hình có thể cập nhật chậm. Các nút giờ và mốc 7 ngày trên web chỉ để xem thử.</p><p>Hóng tin đọc bản tin công khai. Thủ quỹ lấy số tổng từ trình duyệt hiện tại lúc tải mẫu. Lịch nhắc 9h dùng giờ điện thoại, dùng chung cho ba mẫu và không hiện doanh thu.</p>
    <a href="#doanh-so">Mở dữ liệu bán hàng</a></details>
   </section>`;
   const $=s=>host.querySelector(s),box=$('.wg-list'),ok=$('input'),status=$('[role=status]'),get=$('.wg-load'),copy=$('[data-copy]');
   const cards=new Map(),times=[];
   const revoke=()=>{if(blobURL)URL.revokeObjectURL(blobURL);blobURL=null;code='';get.removeAttribute('href');get.setAttribute('aria-disabled','true');copy.disabled=true};
   const away=()=>current!==last||host.hidden||location.hash!=='#widget';
   const onLeave=()=>{if(location.hash==='#widget')return;job++;revoke();sales=null;host.replaceChildren();window.removeEventListener('hashchange',onLeave)};
   window.addEventListener('hashchange',onLeave);
   for(const [key,name,label] of models){
     const card=document.createElement('button');card.type='button';card.className='wg-card';card.dataset.widget=key;
     card.innerHTML=`<span class="wg-title"><b>${name}</b></span>
       <span class="wg-preview"><img alt=""><strong></strong><span class="wg-tail"></span></span>`;
     card.onclick=()=>{
       if(selected===key){phase=(phase+1)%5;paint();return}
       ok.checked=false;sales=null;selected=key;
       if(phase===5)phase=initial.phase;
       paint();build();
     };
     card.title=label;cards.set(key,card);box.append(card);
   }
   previewHours.forEach((hour,index)=>{
     const button=document.createElement('button');button.type='button';
     button.textContent=index===5?'♥ 7 ngày':hour+'h';
     button.setAttribute('aria-label',index===5?'Thử mốc 7 ngày':'Xem Gấu lúc '+hour+' giờ');
     button.onclick=()=>{phase=index;paint()};
     $('.wg-times').append(button);times.push(button);
   });
   function paint(){
     if(away())return;
     const priv=selected==='sales',choice=models.find(m=>m[0]===selected);
     $('h3').textContent=choice[2];$('[data-about]').textContent=choice[3];$('[data-script]').textContent=names[selected];
     $('label').hidden=!priv;$('[data-private]').hidden=!priv;
     times.forEach((b,i)=>{b.hidden=i===5&&selected!=='mini';b.setAttribute('aria-pressed',String(i===phase))});
     const ms=Date.parse(initial.day+'T'+String(previewHours[phase]).padStart(2,'0')+':00:00+07:00');
     for(const [key,card] of cards){
       card.setAttribute('aria-pressed',String(selected===key));
       const scene=dalgomMoment(key,ms,report,priv&&ok.checked?sales:null,phase===5?{count:7,date:initial.day}:null,false);
       const art=card.querySelector('img'),id=key+phase;
       if(art.dataset.pose!==id){
         art.dataset.pose=id;art.src=uri(dalgomBearScene(key,scene.phase,false,true,scene.special&&key==='mini'));
         if(art.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)art.animate([{transform:'scale(1.06)'},{transform:'scale(1)'}],{duration:310,easing:'ease-out'});
       }
       card.querySelector('strong').textContent=scene.title;
       card.querySelector('.wg-tail').textContent=scene.message;
     }
   }
   async function build(){
     const token=++job,key=selected,priv=key==='sales';
     revoke();
     if(priv&&(!ok.checked||!sales)){status.textContent=!ok.checked?'Cho phép dùng số bán để mở nút tải.':'Đang đối chiếu số bán…';return}
     status.textContent='Đang chuẩn bị các dáng Gấu…';
     try{
       const [template,art]=await load(key);
       if(away()||job!==token)return;
       const cfg={style:key,brief:key==='news'?report:null,sales:priv?sales:null,art};
       code=template.replace('__DALGOM_WIDGET_CONFIG__',()=>JSON.stringify(cfg));
       const pack={name:names[key],icon:{color:priv?'orange':key==='news'?'pink':'teal',glyph:'coffee'},always_run_in_app:false,share_sheet_inputs:[],script:code};
       blobURL=URL.createObjectURL(new Blob([JSON.stringify(pack)],{type:'application/octet-stream'}));
       get.download=key==='mini'?'dalgom-coffee-mo-app.scriptable':'dalgom-coffee-'+key+'-app.scriptable';get.href=blobURL;get.removeAttribute('aria-disabled');copy.disabled=false;status.textContent='';
     }catch{
       if(away()||job!==token)return;
       status.textContent='Chưa tạo được mẫu. ';const b=document.createElement('button');b.type='button';b.textContent='Thử lại';b.onclick=build;status.append(b);
     }
   }
   ok.onchange=async()=>{
     sales=null;paint();build();const request=job;
     if(!ok.checked)return;
     try{
       const data=await window.dalgomWidgetSales();
       if(away()||request!==job||!ok.checked||selected!=='sales')return;
       if(!data)throw Error();
       sales=data;paint();build();
     }catch{
       if(away()||request!==job)return;ok.checked=false;paint();status.textContent='Chưa có số liệu đã chốt. Kiểm tra file Excel trong mục Số bán.';
     }
   };
   copy.onclick=async()=>{
     const id=job;
     try{await navigator.clipboard.writeText(code);if(job===id)status.textContent='Đã chép. Mở Scriptable, bấm + để dán mã.'}
     catch{if(job!==id)return;const field=document.createElement('textarea');field.value=code;field.readOnly=true;field.setAttribute('aria-label','Mã Scriptable');status.textContent='Nhấn giữ để sao chép mã.';status.append(field);field.select()}
   };
   get.onclick=()=>{if(code)status.textContent='Mở file trong Tệp → Tải về. Nếu Safari không tải được, dùng Sao chép mã.'};
   paint();build();
   brief().then(data=>{if(away()||!data)return;report=data;paint();if(selected==='news')build()}).catch(()=>{});
 };
})();
