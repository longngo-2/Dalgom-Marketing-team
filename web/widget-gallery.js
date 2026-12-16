// Build the iPhone file on the owner's device. No login session or recipe data leaves it.
(() => {
 const models=[
  ['mini','Gấu nhắc việc','Hồng đào · cỡ nhỏ','Gấu đổi lời nhắn mỗi ngày. Chạm vào để xem bản tin.'],
  ['news','Bản tin 9h','Kem bơ · cỡ vừa','Tiêu đề, ngày đăng và số tin. Cỡ lớn có thêm phần tóm tắt.'],
  ['sales','Sổ quán','Xanh trà · cỡ vừa','Xem doanh thu và số đơn của ngày gần nhất đã chốt. Đây là bản chụp khi tải.']
 ];
 const names={mini:'dalgom coffee · gấu nhắc việc',news:'dalgom coffee · bản tin',sales:'dalgom coffee · sổ quán'};
 let last=0,selected='mini',assets=null;
 const prepare=()=>assets??=Promise.all(['/widget-template.txt','/icon-192.png'].map(async u=>{
   const res=await fetch(u);
   if(!res.ok||res.redirected)throw Error();
   if(u.endsWith('.txt')){
     const template=await res.text();if(!template.includes('__DALGOM_WIDGET_CONFIG__'))throw Error();return template;
   }
   const data=new Uint8Array(await res.arrayBuffer());return btoa(String.fromCharCode(...data));
 })).catch(err=>{assets=null;throw err});
 async function brief(){
   const {report:r}=await window.dalgomJSON('/api/insight/daily');
   if(!r||!r.date||!r.title||!r.items?.length)return null;
   return {date:r.date,title:window.dalgomBrand(r.title).slice(0,105),summary:window.dalgomBrand(r.summary).slice(0,310),count:r.items.length};
 }
 window.openDalgomWidgets=host=>{
   const current=++last;
   let sales=null,report=null,template,icon;
   host.innerHTML=`<div class="wg-head"><h2>Chọn Gấu cho màn hình chính</h2>
   <p>Chạm vào mẫu bạn thích để tải về. Mỗi mẫu đều có thể nhắc bạn lúc 9h.</p></div>
   <div class="wg-list" aria-label="Kiểu widget"></div>
   <div class="wg-choice">
     <h3></h3><p data-about></p>
     <label hidden><input type="checkbox"> Cho phép đưa số tổng hợp của ngày đã chốt vào file và màn hình iPhone.</label>
     <p data-private hidden>Chỉ dùng riêng. Không gửi file này cho người khác. Số bán lấy từ trình duyệt hiện tại. Khi thêm Excel, tải lại mẫu để cập nhật số.</p>
     <div class="wg-buttons"><a class="wg-load" aria-disabled="true">Tải mẫu cho iPhone</a><button type="button" data-copy disabled>Sao chép mã</button></div>
     <p role="status"></p>
   </div>
   <section class="wg-guide"><h3>Cài trên iPhone</h3>
    <ol><li>Cài <a href="https://apps.apple.com/vn/app/scriptable/id1405459188" target="_blank" rel="noopener noreferrer">Scriptable</a>. Mở trang này trong Safari, chọn mẫu rồi chạm <b>Tải mẫu cho iPhone</b>.</li>
    <li>Mở tệp <b>.scriptable</b> trong Tệp → Tải về. Dùng nút chia sẻ để mở bằng Scriptable nếu cần. Chọn thêm script, chạy ▶ một lần. Bật nhắc 9h nếu muốn và cho phép thông báo.</li>
    <li>Nhấn giữ nền màn hình chính → <b>Sửa → Thêm tiện ích</b> (hoặc dấu +). Tìm Scriptable, chọn cỡ rồi thêm.</li>
    <li>Nhấn giữ widget → <b>Sửa tiện ích → Script</b>. Chọn <strong data-script></strong>. Giữ mục tương tác theo script để chạm mở báo cáo.</li></ol>
    <details><summary>Không mở được file hoặc muốn đổi mẫu?</summary>
    <p>Bấm <b>Sao chép mã</b>, vào Scriptable → +, dán rồi đặt tên như bước 4. Trên iPhone hãy cấp quyền dán khi được hỏi. Đổi mẫu bằng cách chọn script khác. Nếu đã cài mẫu cũ, chạy lại để tắt nhắc cũ trước khi bật nhắc mới.</p></details>
    <details><summary>Gấu lấy số liệu từ đâu?</summary><p>Hai mẫu đầu tự tìm bản tin thị trường công khai. Khi mất mạng, Gấu ghi ngày bản lưu. iOS quyết định lúc làm mới. Nhắc 9h là lời nhắc theo giờ máy, không phải thông báo đã có tin mới. Sổ quán chỉ mang theo số tổng của ngày chốt và mức thay đổi so với cùng thứ tuần trước nếu có. Không chứa tài khoản, mật khẩu hay đơn hàng.</p>
    <a href="#doanh-so">Mở dữ liệu bán hàng</a></details>
   </section>`;
   const $=s=>host.querySelector(s),box=$('.wg-list'),ok=$('input'),status=$('[role=status]'),get=$('.wg-load'),copy=$('[data-copy]');
   const cards=new Map();
   let blobURL,code,loading=true;
   const revoke=()=>{if(blobURL)URL.revokeObjectURL(blobURL);blobURL=null};
   const onLeave=()=>{if(location.hash==='#widget')return;revoke();window.removeEventListener('hashchange',onLeave)};
   window.addEventListener('hashchange',onLeave);
   for(const [key,name,size] of models){
     const card=document.createElement('button');card.type='button';card.className='wg-card';card.dataset.widget=key;
     card.innerHTML=`<span class="wg-title"><b>${name}</b><small>${size}</small></span>
       <span class="wg-preview"><span class="wg-logo"><img alt="" src="/icon-192.png" width="35" height="35"><span>dalgom coffee<small>${key==='mini'?'Gấu Insight':key==='news'?'Bản tin 9h':'Số bán riêng tư'}</small></span></span>
       <strong></strong><span class="wg-tail"></span></span>`;
     card.onclick=()=>{if(selected!==key){ok.checked=false;selected=key}paint()};
     cards.set(key,card);box.append(card);
   }
   function paint(){
     if(current!==last||host.hidden)return;
     const priv=selected==='sales',choice=models.find(m=>m[0]===selected);
     $('h3').textContent=choice[1];$('[data-about]').textContent=choice[3];$('[data-script]').textContent=names[selected];
     $('label').hidden=!priv;$('[data-private]').hidden=!priv;
     const date=report?report.date.split('-').reverse().slice(0,2).join('/'):'';
     for(const [key,card] of cards){
       card.setAttribute('aria-pressed',String(selected===key));
       const heading=card.querySelector('strong'),tail=card.querySelector('.wg-tail');
       if(key==='mini'){heading.textContent='Hôm nay mình thử một vị mới nhé?';tail.textContent='Mở bản tin ›'}
       if(key==='news'){heading.textContent=report?.title||'Cùng Gấu xem các quán đang ra món gì';tail.textContent=report?date+' · '+report.count+' tin  ›':'Đọc phân tích ›'}
       if(key==='sales'){
         heading.textContent=priv&&ok.checked?(sales?.revenue||'Đang đọc số bán…'):'••• ••• đ';
         tail.textContent=sales&&ok.checked?sales.date.split('-').reverse().join('/')+' · '+(sales.orders||'Doanh thu thuần'):'Chỉ hiện khi bạn cho phép';
       }
     }
     revoke();get.removeAttribute('href');get.setAttribute('aria-disabled','true');copy.disabled=true;code='';
     if(loading){status.textContent='Đang chuẩn bị mẫu…';return}
     if(!template){status.textContent='Chưa tải được mẫu. ';const b=document.createElement('button');b.textContent='Thử lại';b.onclick=()=>window.openDalgomWidgets(host);status.append(b);return}
     if(priv&&(!ok.checked||!sales)){status.textContent=!ok.checked?'Tích ô cho phép để tạo widget riêng.':'Đang đối chiếu số bán…';return}
     const cfg={style:selected,icon,brief:priv?null:report,sales:priv?sales:null};
     code=template.replace('__DALGOM_WIDGET_CONFIG__',()=>JSON.stringify(cfg));
     const pack={name:names[selected],icon:{color:priv?'green':selected==='news'?'brown':'pink',glyph:'coffee'},always_run_in_app:false,share_sheet_inputs:[],script:code};
     blobURL=URL.createObjectURL(new Blob([JSON.stringify(pack)],{type:'application/octet-stream'}));
     get.download='dalgom-coffee-'+selected+'.scriptable';get.href=blobURL;get.removeAttribute('aria-disabled');copy.disabled=false;status.textContent='';
   }
   ok.onchange=async()=>{
     sales=null;paint();
     if(!ok.checked)return;
     try{
       const data=await window.dalgomWidgetSales();
       if(!ok.checked||selected!=='sales')return;
       if(!data)throw Error();
       sales=data;paint();
     }catch{
       if(!ok.checked)return;ok.checked=false;paint();status.textContent='Chưa có số liệu đã chốt. Kiểm tra file Excel trong mục Số bán.';
     }
   };
   copy.onclick=async()=>{
     try{await navigator.clipboard.writeText(code);status.textContent='Đã chép. Mở Scriptable, bấm + để dán mã.'}
     catch{const field=document.createElement('textarea');field.value=code;field.readOnly=true;field.setAttribute('aria-label','Mã Scriptable');status.textContent='Nhấn giữ để sao chép mã.';status.append(field);field.select()}
   };
   get.onclick=()=>{if(code)status.textContent='Mở file trong Tệp → Tải về. Nếu Safari không tải được, dùng Sao chép mã.'};
   paint();
   Promise.all([prepare(),brief().catch(()=>null)]).then(([pair,data])=>{[template,icon]=pair;report=data}).catch(()=>{}).finally(()=>{loading=false;paint()});
 };
})();
