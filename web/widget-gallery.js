// Build everything locally. The iPhone needs neither a login token nor a server for the art.
(() => {
 const models=[
  ['mini','Giữ chuỗi','Gấu giữ chuỗi','Chạm để giữ chuỗi. Scriptable ghi ngày ghé rồi yêu cầu iPhone mở app. Đến ngày 3, 7, 14… Gấu tặng bạn một trái tim.'],
  ['news','Hóng tin','Gấu hóng tin','Chạm để yêu cầu iPhone mở trực tiếp app dalgom coffee. Tin cũ có ngày đi kèm.'],
  ['sales','Thủ quỹ','Gấu thủ quỹ','Gấu hiển thị số bán của ngày đã chốt gần nhất. Mở app rồi chọn Số bán để xem chi tiết.']
 ];
 const names={mini:'dalgom coffee · giữ chuỗi 7 cỡ',news:'dalgom coffee · hóng tin 7 cỡ',sales:'dalgom coffee · thủ quỹ 7 cỡ'};
 const sizes={
   home:[['small','Nhỏ'],['medium','Vừa'],['large','Lớn'],['extraLargePortrait','Dọc XL']],
   lock:[['accessoryCircular','Tròn'],['accessoryRectangular','Chữ nhật'],['accessoryInline','Một dòng']]
 };
 const lastSize={home:'medium',lock:'accessoryRectangular'};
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
     for(const square of [false,true,'tall']){
       const img=new Image();
       await new Promise((done,fail)=>{
         img.onload=done;img.onerror=fail;
         img.src=uri(dalgomBearScene(key,i===5?1:i,square,false,i===5));
       });
       canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
       ctx.drawImage(img,0,0);
       const image=canvas.toDataURL('image/jpeg',.865).split(',')[1];
       if(!image||image.length<1400)throw Error();
       frames[square==='tall'?'tall':square?'square':'wide']=image;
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
   let sales=null,report=null,phase=initial.phase,job=0,blobURL,code='',screen='home',family=lastSize.home,readId=0;
   const standalone=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
   host.innerHTML=`<div class="wg-head"><h2>Chọn Gấu về máy</h2>
   <p>Một mẫu dùng được cho nhiều cỡ. Chạm vào Gấu để đổi biểu cảm.</p></div>
   <div class="wg-screen" role="group" aria-label="Vị trí widget">
     <button type="button" data-screen="home">Màn hình chính</button>
     <button type="button" data-screen="lock">Màn hình khóa</button>
   </div>
   <div class="wg-size" role="group" aria-label="Cỡ widget"></div>
   <p class="wg-size-note" hidden></p>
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
    <p class="wg-installed">${standalone?'Bạn đang dùng app từ Màn hình chính. Giữ nguyên biểu tượng này.':'Bạn đang xem qua trình duyệt. Nếu đã thêm app vào Màn hình chính, hãy giữ nguyên biểu tượng đó.'}</p>
    <ol><li>Mở file vừa tải bằng <a href="https://apps.apple.com/vn/app/scriptable/id1405459188" target="_blank" rel="noopener noreferrer">Scriptable</a>. Chạy ▶ và chọn <b>Mở thử dalgom coffee</b>. Kiểm tra đúng quán và không có thanh địa chỉ.</li>
    <li data-install></li>
    <li>Trong <b>Sửa tiện ích → Script</b>, chọn <strong data-script></strong>. Giữ tương tác mặc định của script. Xóa URL tự đặt trong widget cũ, nếu có.</li>
    <li>Chạm widget để kiểm tra. Để đổi thông báo cũ, chạy lại script mới và chọn <b>Bật nhắc lúc 9h</b>.</li></ol>
    <p>Chọn cỡ ở đây để xem thử. Khi thêm widget, iPhone quyết định cỡ hiển thị. Gấu đổi dáng theo giờ khi iOS làm mới tiện ích.</p>
    <details><summary>Vẫn ra Safari hoặc mở nhầm app?</summary>
    <p>Mở biểu tượng dalgom coffee trên Màn hình chính một lần. Kiểm tra đã chọn đúng script mới. Script chỉ yêu cầu iOS mở app, không tự chuyển sang trang web. Gấu giữ chuỗi đi qua Scriptable để ghi nhận ngày ghé.</p>
    <p>Nếu iPhone có liệt kê dalgom coffee trong <b>Phím tắt → Mở ứng dụng</b>, tạo phím tên <b>dalgom coffee</b> và chọn đúng app. Chạy thử. Khi mở đúng, chọn <b>Đổi cách mở → Phím tắt</b> trong script.</p>
    <p>iOS có thể không nhận diện web app đã cài. Khi cả hai cách đều không đúng, dùng biểu tượng cũ trên Màn hình chính. Đừng xóa app hoặc dữ liệu quán.</p></details>
    <details><summary>Không mở được file?</summary>
    <p>Chọn mẫu mới, bấm <b>Sao chép mã</b>, vào Scriptable → +, dán rồi đặt tên như bước 3. Đổi mẫu trong Sửa tiện ích.</p></details>
    <details><summary>Chuỗi ngày và số liệu được tính thế nào?</summary><p>Giữ chuỗi tính một lần mỗi ngày theo giờ Việt Nam khi bạn chạm widget hoặc thông báo của Gấu giữ chuỗi. Gấu lưu ngày và độ dài chuỗi trên máy. Bỏ qua một ngày, chuỗi bắt đầu lại. Số trên màn hình có thể cập nhật chậm. Các nút giờ và mốc 7 ngày trên web chỉ để xem thử.</p><p>Hóng tin đọc bản tin công khai. Thủ quỹ lấy số tổng từ trình duyệt hiện tại lúc tải mẫu. Lịch nhắc 9h dùng giờ điện thoại, dùng chung cho ba mẫu và không hiện doanh thu.</p>
    <a href="#doanh-so">Mở dữ liệu bán hàng</a></details>
   </section>`;
   const $=s=>host.querySelector(s),box=$('.wg-list'),ok=$('input'),status=$('[role=status]'),get=$('.wg-load'),copy=$('[data-copy]');
   const cards=new Map(),times=[];
   const screenButtons=[...host.querySelectorAll('[data-screen]')];
   function sizeOptions(){
     const row=$('.wg-size');row.replaceChildren();
     for(const [key,label] of sizes[screen]){
       const b=document.createElement('button');b.type='button';b.dataset.size=key;
       const shape=document.createElement('i');shape.setAttribute('aria-hidden','true');
       b.append(shape,label);row.append(b);
       b.onclick=()=>{if(family===key)return;family=lastSize[screen]=key;paint();build()};
     }
   }
   for(const b of screenButtons)b.onclick=()=>{
     if(screen===b.dataset.screen)return;
     screen=b.dataset.screen;family=lastSize[screen];sales=null;ok.checked=false;readId++;
     sizeOptions();paint();build();
   };
   sizeOptions();
   const revoke=()=>{if(blobURL)URL.revokeObjectURL(blobURL);blobURL=null;code='';get.removeAttribute('href');get.setAttribute('aria-disabled','true');copy.disabled=true};
   const away=()=>current!==last||host.hidden||location.hash!=='#widget';
   const onLeave=()=>{if(location.hash==='#widget')return;job++;revoke();sales=null;host.replaceChildren();window.removeEventListener('hashchange',onLeave)};
   window.addEventListener('hashchange',onLeave);
   for(const [key,name,label] of models){
     const card=document.createElement('button');card.type='button';card.className='wg-card';card.dataset.widget=key;
     card.innerHTML=`<span class="wg-title"><b>${name}</b></span>
       <span class="wg-preview"><img alt=""><span class="wg-kicker"></span><strong></strong><span class="wg-tail"></span><span class="wg-detail"></span></span>`;
     card.onclick=()=>{
       if(selected===key){phase=(phase+1)%5;paint();return}
       readId++;ok.checked=false;sales=null;selected=key;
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
     const lock=screen==='lock',priv=selected==='sales'&&!lock,choice=models.find(m=>m[0]===selected);
     const tall=family==='extraLargePortrait',round=family==='accessoryCircular',single=family==='accessoryInline';
     const square=tall?'tall':family==='small'||family==='large';
     host.dataset.family=family;host.dataset.placement=screen;
     screenButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.screen===screen)));
     host.querySelectorAll('[data-size]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.size===family)));
     const note=$('.wg-size-note');
     note.hidden=!tall&&!lock;
     note.textContent=tall?'Dọc XL cần iOS 27 và bản Scriptable hỗ trợ cỡ này.':lock?'Trên màn hình khóa, iPhone dùng màu hệ thống. Gấu luôn ẩn số bán.':'';
     $('[data-install]').textContent=lock?
       'Nhấn giữ Màn hình khóa → Tùy chỉnh. '+(single?'Chạm dòng ngày phía trên đồng hồ':'Chạm vùng tiện ích dưới đồng hồ')+' → Scriptable. Thêm mẫu rồi chạm vào mẫu để chọn script.':
       'Đã có widget thì nhấn giữ và chọn Sửa tiện ích. Để thêm cỡ khác, nhấn giữ Màn hình chính → Sửa → Thêm tiện ích → Scriptable rồi chọn cỡ.';
     $('h3').textContent=choice[2];$('[data-about]').textContent=lock&&selected==='sales'?'Nhắc mở sổ quán. Mẫu tải ở đây không chứa dữ liệu bán hàng.':choice[3];$('[data-script]').textContent=names[selected];
     $('label').hidden=!priv;$('[data-private]').hidden=!priv;
     times.forEach((b,i)=>{b.hidden=i===5&&selected!=='mini';b.setAttribute('aria-pressed',String(i===phase))});
     const ms=Date.parse(initial.day+'T'+String(previewHours[phase]).padStart(2,'0')+':00:00+07:00');
     for(const [key,card] of cards){
       card.setAttribute('aria-pressed',String(selected===key));
       const scene=dalgomMoment(key,ms,report,priv&&ok.checked?sales:null,phase===5?{count:7,date:initial.day}:null,false);
       const art=card.querySelector('img'),id=key+phase+family;
       if(!lock&&art.dataset.pose!==id){
         art.dataset.pose=id;art.src=uri(dalgomBearScene(key,scene.phase,square,true,scene.special&&key==='mini'));
         if(art.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)art.animate([{transform:'scale(1.06)'},{transform:'scale(1)'}],{duration:310,easing:'ease-out'});
       }
       card.querySelector('.wg-kicker').textContent=tall?scene.heading+'  ·  '+scene.date:'';
       card.querySelector('strong').textContent=!lock?scene.title:single?scene.lock.inline:round?scene.lock.top:scene.lock.title;
       card.querySelector('.wg-tail').textContent=!lock?scene.message:single?'':round?scene.lock.unit:scene.lock.line;
       card.querySelector('.wg-detail').textContent=tall||family==='large'?scene.detail:'';
       const preview=card.querySelector('.wg-preview');
       preview.classList.toggle('wg-long',scene.title.length>11);
       card.setAttribute('aria-label',choice[0]===key?choice[2]+' · Đổi dáng':card.title);
     }
   }
   async function build(){
     const token=++job,key=selected,priv=key==='sales'&&screen==='home';
     revoke();
     if(priv&&(!ok.checked||!sales)){status.textContent=!ok.checked?'Cho phép dùng số bán để mở nút tải.':'Đang đối chiếu số bán…';return}
     status.textContent='Đang chuẩn bị các dáng Gấu…';
     try{
       const [template,art]=await load(key);
       if(away()||job!==token)return;
       const cfg={style:key,previewSize:family,brief:key==='news'?report:null,sales:priv?sales:null,art};
       code=template.replace('__DALGOM_WIDGET_CONFIG__',()=>JSON.stringify(cfg));
       const pack={name:names[key],icon:{color:priv?'orange':key==='news'?'pink':'teal',glyph:'coffee'},always_run_in_app:false,share_sheet_inputs:[],script:code};
       blobURL=URL.createObjectURL(new Blob([JSON.stringify(pack)],{type:'application/octet-stream'}));
       get.download='dalgom-coffee-'+(key==='mini'?'gau':key)+'-7-co.scriptable';get.href=blobURL;get.removeAttribute('aria-disabled');copy.disabled=false;status.textContent='';
     }catch{
       if(away()||job!==token)return;
       status.textContent='Chưa tạo được mẫu. ';const b=document.createElement('button');b.type='button';b.textContent='Thử lại';b.onclick=build;status.append(b);
     }
   }
   ok.onchange=async()=>{
     sales=null;paint();build();const request=++readId;
     if(!ok.checked)return;
     try{
       const data=await window.dalgomWidgetSales();
       if(away()||request!==readId||!ok.checked||selected!=='sales')return;
       if(!data)throw Error();
       sales=data;paint();build();
     }catch{
       if(away()||request!==readId)return;ok.checked=false;paint();status.textContent='Chưa có số liệu đã chốt. Kiểm tra file Excel trong mục Số bán.';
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
