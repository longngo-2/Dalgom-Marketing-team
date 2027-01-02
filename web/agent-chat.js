/* Direct on-island role chat. Provider credentials never reach the browser. */
(()=>{
const names={team:"Đội Gấu",pha:"Gấu Pha Chế",truong:"Gấu Trưởng",viet:"Gấu Viết",hoa:"Gấu Họa",insight:"Gấu Insight",ads:"Gấu Ads",so:"Gấu Số",truc:"Gấu Trực Page",kiem:"Gấu Kiểm Duyệt"};
window.dalgomChatRoles=Object.freeze({...names});
const examples={
 pha:[["Cân lại vị","Tư vấn cách cân lại vị, không thay đổi công thức đang lưu. Vấn đề khi thử món là "],["Thử 2 mẫu","Lên thử nghiệm hai mẫu chỉ khác nhau một định lượng. Món và công thức hiện tại là "]],
 team:[["Gợi ý hôm nay","Nếu hôm nay quán chỉ làm được một việc, Gấu chọn việc gì? Dựa trên dữ liệu đang có, nêu cách thực hiện và cách đo."],["Thử món","Dựa trên bản tin gần nhất, đề xuất một món thử ít nguyên liệu mới. Ghi rõ phần nào là giả thuyết."]],
 truong:[["Ưu tiên tuần","Chọn 3 việc cho tuần tới, xếp theo tác động và công sức. Mỗi việc ghi người làm, thời điểm, một chỉ số."],["Đánh giá ý tưởng","Phản biện ý tưởng sau cho quán. Nêu một điểm đáng thử, một rủi ro, cách thử trong một ca. Ý tưởng của mình là "]],
 viet:[["Viết bài","Viết một bài Facebook 60–90 từ đúng giọng dalgom coffee, mở tự nhiên như tụi mình ở quầy. Không bịa ưu đãi. Món mình muốn giới thiệu là "],["Quay 20 giây","Lên kịch bản quay dọc 20 giây ngay tại quầy. Chia mốc giây, động tác tay, góc máy, tiếng thật và chữ trên màn hình. Món cần quay là "]],
 hoa:[["Giữ cốc gốc","Chỉ đổi phần nước trong cốc thành món mình mô tả bên dưới. Giữ nguyên cốc, miệng, logo trắng, chữ Hàn, tim, nền, đá, ánh sáng, vị trí. Không thêm nắp, topping hay vân sữa. Món mới là "],["Rà ảnh Grab","Đối chiếu ảnh mình gửi với chuẩn Grab của quán. Chỉ ra các điểm cần sửa về cốc, độ nét logo, đá, nền, bóng chân cốc. Không tự tạo ảnh."]],
 insight:[["Tìm ưu đãi","Dựa vào bản tin đã lưu, so sánh các ưu đãi cà phê, matcha, trà sữa ở Hà Nội. Ghi ngày, điều kiện, nguồn, phân biệt tin hết hạn và chưa rõ."],["Món trùng ý","Từ bản tin gần nhất, món mới nào của các hãng trùng hương vị hoặc cách làm? Cho số hãng, tên món, điểm khác biệt và một cách thử riêng ở dalgom coffee."]],
 kiem:[["Rà bài","Rà chính tả, tên món, cách viết dalgom coffee và thông tin chưa có căn cứ. Nêu lỗi rồi trả bản sửa ngắn, giữ đúng ý. Nội dung là "],["Rà kịch bản","Xem kịch bản có quay được bằng một điện thoại tại quầy không. Rút gọn và giữ nguyên thông tin đã chốt. Kịch bản là "]],
 ads:[["Thử quảng cáo","Gợi ý thử hai cách mở đầu quảng cáo cùng một món và cách đo. Món là "]],
 so:[["Món tăng và giảm","Theo hai tuần FABi đã nhập, so sánh số lượng từng món, chỉ ra 2 món tăng và 2 món giảm nhiều nhất. Chọn một việc cho tuần tới."]],
 truc:[["Trả lời khách","Soạn một tin nhắn thật tự nhiên, ngắn và lịch sự, không hứa điều chưa xác nhận. Khách nhắn "]],
};
const marketing={
 team:["Một kế hoạch","Từ bản tin gần nhất, chọn một món sẵn có. Trong một lượt, viết kịch bản 15 giây, caption dưới 50 từ, câu gợi ý tại quầy và cách đo sau 7 ngày. Không tự đặt ưu đãi."],
 truong:["Google Maps","So lượt xem thực đơn, yêu cầu chỉ đường và số đơn của hai tuần theo dữ liệu đính kèm. Không coi lượt chỉ đường là khách ghé. Chọn một thay đổi cho tuần tới. "],
 so:["Rà menu Grab","Từ bảng số bán và đánh giá Grab đính kèm, chọn món đáng thử sửa ảnh, tên hoặc mô tả. Chỉ đổi một yếu tố. Nêu lý do, mốc so sánh và điều kiện dừng. "],
 viet:["Một buổi quay","Viết 3 video quay cùng một buổi ở quầy với một điện thoại. Mỗi video có mở đầu, danh sách cảnh và một câu kết riêng. Món là "],
 ads:["So video","So hai video qua thời gian xem trung bình và tỷ lệ xem hết trong dữ liệu gửi kèm. Đề xuất hai cách mở đầu, cùng món và độ dài, chưa chạy quảng cáo. "],
 truc:["Khách hay hỏi","Nhóm phản hồi đã bỏ thông tin cá nhân dưới đây. Nêu câu hỏi hay gặp, số lần trong mẫu, cách trả lời và một thay đổi trên menu. "],
 insight:["Đọc fanpage","Xem fanpage công khai"],
 pha:["Test tại quầy","Thiết kế thử mù hai mẫu với một yếu tố thay đổi, giữ các mức còn lại. Ghi định lượng, phiếu thử và tiêu chí chọn. Món là "],
 hoa:["Bộ ảnh một món","Từ ảnh đính kèm, đề xuất một góc cận, một ảnh Grab và một cảnh video. Giữ nguyên logo, dáng cốc và phần trang trí thật."],
 kiem:["Rà ưu đãi","Kiểm tra xem khách có hiểu rõ giá cuối, số ly, ngày, kênh áp dụng và điều kiện ngoại lệ không. Không điền phần còn thiếu. Nội dung là "]
};
const files=new Map();
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
window.dalgomLibraryContext=(question="")=>{const lib=read("dalgom-library-context-v1",{}),norm=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,""),words=[...new Set(norm(question).split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>=3&&!["cho","cua","nhung","muon","dalgom","coffee","viet","minh","nhat","moi","the","nay"].includes(w)))].slice(0,30),groups={};for(const k of ["own","competitor","reference"]){const entries=Array.isArray(lib[k])?lib[k]:[];const ranked=entries.map((e,i)=>{const title=norm(e.title),body=norm([e.notes,e.analysis,JSON.stringify(e.facebook||{})].join(" "));return {e,score:words.reduce((v,w)=>v+(title.includes(w)?4:0)+(body.includes(w)?1:0),0)+(e.confirmed&&k==="own"?2:0)-i*.02}}).sort((a,b)=>b.score-a.score);let budget=k==="own"?2400:1600;const selected=[];for(const {e} of ranked.slice(0,7)){const item={...e,analysis:String(e.analysis||"").slice(0,500),notes:String(e.notes||"").slice(0,350)};const size=JSON.stringify(item).length;if(size>budget&&selected.length)continue;if(size>budget){item.analysis=item.analysis.slice(0,180);item.facebook=undefined}selected.push(item);budget-=JSON.stringify(item).length;if(budget<180)break}groups[k]=selected}return groups};
function context(question=""){const mat=read("dalgom-shop-material",{}),team=read("dalgom-team-room-v1",{}),rules=read("dalgom-department-rules-v1",[]);return JSON.stringify({brand:"dalgom coffee",shop:String(mat.text||"").slice(0,5500),library:window.dalgomLibraryContext(question),notes:Array.isArray(team.notes)?team.notes.slice(-5):[],rules:Array.isArray(rules)?rules.slice(-5):[]}).slice(0,14000)}
const pending=new Map(),views=new Map(),drafts=new Map(),memory=new Map();
const attachmentReads=new Set(),feedback=new Map();
function busy(role){return pending.has(role)||attachmentReads.has(role)}
function registerView(role,controller){
 const list=views.get(role)||new Set();list.add(controller);views.set(role,list);
}
function publish(role,render=false,syncDraft=false){
 const list=views.get(role);if(!list)return;
 for(const view of list){
  if(!view.connected()){list.delete(view);continue}
  if(syncDraft)view.syncDraft();
  if(render)view.paint();else view.controls();
 }
 if(!list.size)views.delete(role);
}
function setFeedback(role,text,failed=false){feedback.set(role,{text,failed});publish(role)}
function requestStage(role,phase){
 if(!pending.has(role))return;
 setFeedback(role,phase==="request"?"Đang gửi yêu cầu và chờ phản hồi từ máy chủ.":"Đang kiểm tra kết nối…");
}
function signIn(){
 if(window.parent!==window && window.parent.dalgomSignIn)return window.parent.dalgomSignIn();
 if(document.querySelector("#login-again"))return;
 const dialog=document.createElement("dialog"); dialog.id="login-again";
 dialog.style.cssText="border:1px solid #d9bcad;background:#fff9f0;border-radius:18px;max-width:320px;color:#583a2b;padding:24px;font:16px/1.5 system-ui";
 dialog.innerHTML='<form><b>Đăng nhập lại để tiếp tục</b><p>Phiên đã hết hạn. Nội dung đang làm được giữ trên màn hình.</p><input style="font-size:16px;padding:10px;width:100%;box-sizing:border-box" type="password" name="password" aria-label="Mật khẩu" autocomplete="current-password" placeholder="Mật khẩu" required><p role="status"></p><button type="submit">Đăng nhập</button> <button type="button">Để sau</button></form>';
 document.body.append(dialog);
 const form=dialog.querySelector("form"),note=dialog.querySelector('[role="status"]');
 dialog.onclose=()=>dialog.remove();
 form.querySelector('[type=button]').onclick=()=>dialog.close();
 form.onsubmit=async event=>{
   event.preventDefault();const go=form.querySelector('[type=submit]');go.disabled=true;
   try{
    const r=await fetch("/login",{method:"POST",body:new FormData(form),cache:"no-store"});
    form.reset();
    if(!r.ok||!r.redirected){note.textContent="Kiểm tra lại mật khẩu.";return}
    dialog.close();
    window.dispatchEvent(new Event("dalgom-login"));
    for(const frame of document.querySelectorAll('iframe[src^="/studio"]'))frame.contentWindow.dispatchEvent(new Event("dalgom-login"));
   }catch{note.textContent="Chưa kết nối được máy chủ."}finally{go.disabled=false}
 };
 dialog.showModal();
}
window.dalgomSignIn=signIn;
async function getJSON(url,opts={}){
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),95000);
 try{
  const r=await fetch(url,{...opts,signal:c.signal,cache:"no-store"});
  const ref=r.headers.get("X-Request-ID");
  const suffix=ref?" (mã "+ref+")":"";
  if(r.status===401){signIn();throw Error("Hãy đăng nhập rồi gửi lại."+suffix)}
  let d;try{d=await r.json()}catch{throw Error("Máy chủ chưa trả dữ liệu. Hãy thử lại sau ít giây."+suffix)}
  if(!r.ok)throw Error((d.error||"Máy chủ trả lỗi "+r.status)+suffix);
  return d;
 } catch(e){
  if(e.name==="AbortError")throw Error("Máy chủ phản hồi quá lâu. Kiểm tra kết quả trước khi gửi lại.");
  if(e.name==="TypeError")throw Error("Mất kết nối với máy chủ. Kiểm tra mạng và thử lại.");
  throw e;
 }finally{clearTimeout(timer)}
}
window.dalgomJSON=getJSON;
window.dalgomPublicPage=async(status,root)=>{
 const make=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el};
 const day=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split('-').reverse().join('/'):v;
 status.textContent='Đang tải thông tin công khai…';
 root.replaceChildren();
 const pageURL='https://www.facebook.com/people/dalgom-coffee/61565981614788/';
 const links=make('div','');links.className='ins-actions';
 links.append(window.dalgomSourceLink(pageURL,'Mở fanpage ↗'));
 root.append(links);
 try{
   const d=await getJSON('/api/facebook/page');
   if(!root.isConnected)return;
   if(d.state!=='public')throw Error('Chưa tải được bản công khai. Có thể mở fanpage trực tiếp.');
   status.textContent='Xem ở chế độ khách · '+day(d.intro_date);
   const intro=make('p',d.intro);
   root.insertBefore(intro,links);
   if(d.hours_note){
     const note=make('p',d.hours_note);note.className='page-hours';root.insertBefore(note,links);
   }
   for(const post of d.posts){
     const row=make('div','');row.className='guest-story';
     row.append(make('strong','Bài ngày '+day(post.date)),make('p',post.message));
     row.append(window.dalgomSourceLink(post.url,'Xem bài gốc ↗'),make('small','Đã xem '+day(post.checked)));
     root.append(row);
   }
   root.append(make('small',d.note));
   if(window.dalgomOpenChat){
     const ask=make('button','Nhờ Gấu phân tích');ask.type='button';
     ask.onclick=()=>window.dalgomOpenChat('insight','Phân tích bài công khai đã xem trên fanpage của quán dalgom coffee. Kiểm tra thông tin khách dễ hiểu nhầm, nhận xét cách mở bài và gợi ý một bài tiếp theo. Chỉ dùng dữ liệu có nguồn.');
     links.append(ask);
   }
 }catch(err){status.textContent=err.message}
};
window.dalgomAsk=async(role,question,opts={})=>{
 if(!names[role])throw Error("Phòng ban không hợp lệ.");
 opts.onPhase?.("connection");
 const state=await getJSON("/api/agents/status");
 opts.onPhase?.("request");
 const d=await getJSON("/api/agents/ask",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":state.csrf||""},body:JSON.stringify({role,question:String(question).slice(0,6000),context:opts.context?String(opts.context).slice(0,8000)+"\n"+context(question).slice(0,6200):context(question),history:opts.history||[],skill:opts.skill||"",image:opts.image||null,scan:opts.scan})});
 if(typeof d.answer!=="string"||!d.answer.trim())throw Error("AI chưa trả lời. Hãy gửi lại.");if(typeof opts.onResult==="function")opts.onResult(d);return d.answer;
};
window.dalgomAgentImage=async file=>{
 if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>20*1024*1024)throw Error("Chọn JPG, PNG hoặc WebP dưới 20 MB.");
 const bmp=await createImageBitmap(file);try{const ratio=Math.min(1,1280/Math.max(bmp.width,bmp.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(bmp.width*ratio));c.height=Math.max(1,Math.round(bmp.height*ratio));c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);return c.toDataURL("image/jpeg",.82)}finally{bmp.close()}
};
const style=document.createElement("style");style.textContent=".dalgom-ai-chat{display:grid;gap:9px;padding:12px;border:1px solid #d7bfa7;border-radius:13px;background:#fffaf3;color:#543b32;font:14px/1.55 system-ui;min-width:0;align-content:start}.dalgom-ai-chat h3{margin:0;color:#962e40;font-size:16px}.dalgom-ai-chat .ai-log{display:grid;gap:8px;max-height:45dvh;min-height:50px;overflow:auto}.dalgom-ai-chat .ai-msg{padding:11px;border-radius:10px;background:#f1e6d8;white-space:pre-wrap;overflow-wrap:anywhere}.dalgom-ai-chat .ai-user{background:#e9d2ba;margin-left:10%}.dalgom-ai-chat .ai-msg strong{display:block;margin-bottom:4px;font-size:11px;color:#82554a}.dalgom-ai-chat form,.dalgom-ai-chat details{display:grid;gap:7px}.dalgom-ai-chat textarea{box-sizing:border-box;width:100%;padding:9px;border:1px solid #d6bca4;background:white;color:#543b32;border-radius:9px;font:inherit;resize:vertical}.dalgom-ai-chat button{border:0;border-radius:9px;background:#962e40;color:white;padding:9px 12px;cursor:pointer;font:600 13px system-ui;min-height:35px}.dalgom-ai-chat button:disabled{opacity:.5}.dalgom-ai-chat .ai-small{font-size:11px;color:#795f52}.dalgom-ai-chat .ai-tools{display:flex;gap:5px;flex-wrap:wrap}.dalgom-ai-chat .ai-tools button{background:#e7d5c2;color:#543b32}.dalgom-ai-chat input[type=file]{max-width:100%}.dalgom-ai-chat summary{cursor:pointer;color:#795f52}.dalgom-ai-chat p{margin:0}.dalgom-ai-chat .ai-status{font-size:12px;color:#962e40;min-height:17px}.dalgom-ai-chat .ai-examples{display:flex;gap:5px;flex-wrap:wrap}.dalgom-ai-chat .ai-examples button{font-size:11px;background:#ebddcc;color:#543b32;text-align:left}.dalgom-ai-chat .ai-msg button{display:block;margin-top:8px;padding:5px 8px;font-size:11px;min-height:26px;background:#e3d1bf;color:#543b32}@media(max-width:760px){.dalgom-ai-chat{padding:8px}.dalgom-ai-chat .ai-log{max-height:29dvh}}@media(prefers-reduced-motion:no-preference){.dalgom-ai-chat button{transition:background-color 120ms ease,opacity 120ms ease}.dalgom-ai-chat button:active:not(:disabled){transform:translateY(1px)}}.dalgom-ai-chat .ai-status{overflow-wrap:anywhere}.dalgom-ai-chat.is-working .ai-status{font-weight:600}";document.head.append(style);
function history(role){if(!memory.has(role)){let h=read("dalgom-agent-history-v1-"+role,[]);memory.set(role,Array.isArray(h)?h:[])}return memory.get(role)}
window.mountDalgomChat=(host,role,options={})=>{
 if(!host||!names[role])return;
 const key="dalgom-agent-history-v1-"+role;
 if(options.draft&&!busy(role)){
   const previous=drafts.get(role)||read("dalgom-unsent-"+role,"");
   if(!previous||previous===options.draft||confirm("Thay câu đang soạn bằng câu từ bản tin?")){drafts.set(role,options.draft);save("dalgom-unsent-"+role,options.draft)}
 }
 const panel=document.createElement("section");panel.className="dalgom-ai-chat";
 panel.dataset.role=role;
 panel.innerHTML='<h3>Hỏi '+names[role]+'</h3><div class="ai-log" role="log" aria-live="polite"></div><div class="ai-examples"></div><form><textarea rows="2" maxlength="6000" required placeholder="Nhắn Gấu…" aria-label="Nhắn Gấu"></textarea><label class="ai-small">Ảnh tham khảo (tùy chọn)<input type="file" accept="image/jpeg,image/png,image/webp"></label><button type="submit">Gửi yêu cầu</button></form><div class="ai-status" role="status"></div><details><summary>Cách Gấu trả lời &amp; tư liệu chung</summary><textarea class="ai-facts" rows="3" maxlength="5500" placeholder="Ví dụ: trả lời ngắn, ghi rõ số tiền mỗi ly. Thêm cách viết, món mới và lưu ý của quán…"></textarea><button type="button" class="ai-save">Lưu cho các Gấu</button><p class="ai-small">Ghi chú lưu trên trình duyệt và được gửi cùng câu hỏi cho AI. Không nhập thông tin riêng tư.</p></details><div class="ai-tools"><button type="button" class="ai-clear">Xóa lịch sử</button></div>';
 if(options.prepend)host.prepend(panel);else host.append(panel);
 const $=s=>panel.querySelector(s),log=$(".ai-log"),form=$("form"),input=form.querySelector("textarea"),send=form.querySelector("button"),status=$(".ai-status");
 if(role==="hoa"){
   const edit=document.createElement("button");
   edit.type="button"; edit.textContent="Mở trong Chỉnh ảnh";edit.className="go-edit";
   send.textContent="Hỏi về ảnh";
   edit.onclick=async()=>{
    if(busy(role))return;
    const transfer=window.dalgomSendToStudio || window.parent.dalgomSendToStudio;
    if(!transfer){status.textContent="Hãy dùng khung chỉnh ảnh ở đầu Studio.";return}
    const file=files.get(role)?.file;
    edit.disabled=true;
    try{await transfer(file,input.value.trim())}
    catch(e){status.textContent=e.message}
    finally{edit.disabled=false}
   };
   if(window===window.top)form.append(edit);
 }
 const draftKey="dalgom-unsent-"+role;
 input.value=drafts.get(role)||read(draftKey,"");
 input.oninput=()=>{if(busy(role))return;drafts.set(role,input.value);save(draftKey,input.value);if(feedback.get(role)?.failed){feedback.delete(role);publish(role)}};
 $(".ai-facts").value=read("dalgom-shop-material",{}).text||"";
 const full=!!window.dalgomUI,shortcuts=$(".ai-examples");
 const fileInput=$("input[type=file]"),label=fileInput.closest("label");
 const icon=k=>window.dalgomUI?.line(k)||"";
 const button=(title,fn)=>{const b=document.createElement("button");b.type="button";b.textContent=title;b.onclick=fn;return b};
 const storageKey="dalgom-pinned-v1-"+role;
 let pins=read(storageKey,[]);if(!Array.isArray(pins))pins=[];
 const use=txt=>{
   if(input.disabled)return;
   if(input.value.trim()&&input.value!==txt&&!confirm("Thay nội dung đang gõ bằng câu này?"))return;
   input.value=txt;input.oninput();input.focus();input.setSelectionRange(txt.length,txt.length);
 };
 const pin=button("Lưu câu",()=>{
   if(busy(role))return;
   const value=input.value.trim();
   if(!value){status.textContent="Nhập câu bạn muốn dùng lại rồi bấm Lưu câu.";input.focus();return}
   const latest=[value,...pins.filter(t=>t!==value)].slice(0,5);
   if(!save(storageKey,latest)){status.textContent="Chưa lưu được trên thiết bị này.";return}
   pins=latest;choices();status.textContent="Đã lưu cho "+names[role]+" trên máy này.";
 });
 const saved=document.createElement("details");saved.className="d-pins";shortcuts.after(saved);
 function choices(){
   const reply=history(role).at(-1)?.role==="assistant";
   const actions=reply?[["Ngắn hơn","Rút câu trả lời vừa rồi còn 3 ý quan trọng, giữ đúng số và điều kiện."],["Cụ thể hơn","Viết lại câu vừa rồi. Dùng dữ kiện sẵn có, nêu rõ nên làm gì, khi nào và đo bằng gì. Nói rõ phần nào chưa có bằng chứng."]]:examples[role]||[];
   shortcuts.replaceChildren();
   for(const [title,txt] of actions){const b=button(title,()=>use(txt));b.title=txt;shortcuts.append(b)}
   if(role==='so')shortcuts.prepend(button('Tóm tắt FABi · không tốn lượt',()=>use('Tóm tắt FABi')));
   if(marketing[role]){
     const [tag,txt]=marketing[role],b=button(tag,()=>use(txt));b.title=txt;shortcuts.append(b);
   }
   saved.replaceChildren();saved.hidden=!pins.length;
   const summary=document.createElement("summary");summary.textContent="Câu đã lưu · "+pins.length;saved.append(summary);
   for(const txt of pins){
     const row=document.createElement("div");
     const apply=button(txt,()=>{saved.open=false;use(txt)});
     const remove=button("×",()=>{const next=pins.filter(v=>v!==txt);if(save(storageKey,next)){pins=next;choices()}});
     remove.setAttribute("aria-label","Bỏ câu đã lưu");row.append(apply,remove);saved.append(row);
   }
 }
 if(full){
   const p=names[role];input.placeholder=role==="hoa"?"Bạn muốn sửa phần nào trên ảnh?":"Nhắn "+p+"…";
   const toolbar=document.createElement("div");toolbar.className="d-controls";
   label.firstChild.textContent="";
   label.insertAdjacentHTML("afterbegin",icon("photo")+"Ảnh");
   label.className="d-file";fileInput.setAttribute("aria-label","Đính kèm ảnh");
   pin.insertAdjacentHTML("afterbegin",icon("pin"));
   toolbar.append(label,pin,send);form.append(toolbar);
   if(form.querySelector('.go-edit'))form.append(form.querySelector('.go-edit'));
   const item=document.createElement('div');item.className="d-attach";form.prepend(item);
   item.append(document.createElement("span"),button("×",()=>{if(busy(role))return;files.delete(role);fileInput.value="";publish(role,false,true)}));
   item.lastChild.setAttribute("aria-label","Bỏ ảnh");
   showFile();
   const tools=$(".ai-tools");$(".ai-facts").parentNode.append(tools);
 }
 function showFile(){
   const file=files.get(role);
   if(!full)return;
   const item=$(".d-attach");item.hidden=!file;
   item.firstChild.textContent=file?.file.name||"";
   if($(".go-edit"))$(".go-edit").hidden=!file;
 }
 input.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing&&!e.shiftKey&&innerWidth>760){e.preventDefault();form.requestSubmit()}};
 function paint(){choices();log.replaceChildren();const hist=history(role),job=pending.get(role);for(const m of [...hist.slice(-24),...(job?[{role:"user",text:job.q}]:[])]){const e=document.createElement("div");e.className="ai-msg "+(m.role==="user"?"ai-user":"");const b=document.createElement("strong");b.textContent=m.role==="user"?"Bạn":names[role];const body=m.role==="user"?document.createTextNode(window.dalgomBrand(m.text)):window.dalgomAnswer(m.text);e.append(b,body);if(m.role==="user"&&full)e.append(button("Dùng lại",()=>use(m.text)));if(m.role!=="user"){if(Array.isArray(m.sources)&&m.sources.length){const details=document.createElement("details");details.className="ai-evidence";const summary=document.createElement("summary");details.append(summary);for(const src of m.sources.slice(0,30)){
   const link=window.dalgomSourceLink(src?.url,window.dalgomBrand(src?.title||src?.source||'').slice(0,180));
   if(!link)continue;
   const line=document.createElement("div");
   line.append(link, (src.date?" · "+src.date:"")+(link.textContent===link.hostname?"":" · "+link.hostname));
   details.append(line);
 }if(details.childElementCount>1){
   summary.textContent="Nguồn đã kiểm tra ("+(details.childElementCount-1)+")";
   e.append(details);
 }}const c=document.createElement("button");c.type="button";c.textContent="Sao chép";c.onclick=async()=>{const readable=body.innerText||body.textContent;try{await navigator.clipboard.writeText(readable);c.textContent="Đã sao chép"}catch{const u=URL.createObjectURL(new Blob([readable],{type:"text/plain;charset=utf-8"})),a=document.createElement("a");a.href=u;a.download="dalgom-"+role+".txt";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}};e.append(c)}log.append(e)}
 log.hidden=!hist.length&&!job;panel.classList.toggle("with-messages",!log.hidden);
 log.scrollTop=log.scrollHeight;if(log.lastElementChild?.querySelector(".bear-answer"))log.scrollTop+=log.lastElementChild.getBoundingClientRect().top-log.getBoundingClientRect().top;controls()}
 function controls(){
   const running=pending.has(role),reading=attachmentReads.has(role),locked=running||reading,info=feedback.get(role);
   send.disabled=locked;input.disabled=locked;fileInput.disabled=locked;
   pin.disabled=locked;$(".ai-clear").disabled=locked;
   const remove=$(".d-attach button"),edit=$(".go-edit");if(remove)remove.disabled=locked;if(edit)edit.disabled=locked;
   for(const button of shortcuts.querySelectorAll("button"))button.disabled=locked;
   for(const button of saved.querySelectorAll("button"))button.disabled=locked;
   send.textContent=running?"Đang chờ…":reading?"Đang đọc ảnh…":info?.failed?"Gửi lại":role==="hoa"?"Hỏi Gấu":"Gửi";
   form.setAttribute("aria-busy",String(locked));panel.classList.toggle("is-working",running);
   status.textContent=info?.text||"";
 }
 function syncDraft(){input.value=drafts.get(role)||read(draftKey,"");if(!files.has(role))fileInput.value="";showFile()}
 const controller={paint,controls,syncDraft,connected:()=>panel.isConnected};registerView(role,controller);
 panel.dalgomActivate=()=>{registerView(role,controller);syncDraft();paint()};paint();
 fileInput.onchange=async e=>{
   const file=fileInput.files[0];if(!file||busy(role))return;
   attachmentReads.add(role);setFeedback(role,"Đang chuẩn bị ảnh…");
   try{
     const image=await window.dalgomAgentImage(file);
     files.set(role,{image,file});setFeedback(role,"Đã chọn ảnh.");
   }catch(err){e.target.value="";setFeedback(role,err.message)}
   finally{attachmentReads.delete(role);publish(role,false,true)}
 };
 $(".ai-save").onclick=()=>{status.textContent=save("dalgom-shop-material",{...read("dalgom-shop-material",{}),text:$(".ai-facts").value})?"Đã lưu cho các Gấu trên trình duyệt này.":"Chưa lưu được."};
 $(".ai-clear").onclick=()=>{if(busy(role))return;if(confirm("Xóa lịch sử của "+names[role]+"?")){memory.set(role,[]);save(key,[]);save(draftKey,"");drafts.delete(role);files.delete(role);feedback.delete(role);publish(role,true,true)}};
 form.onsubmit=async e=>{
 e.preventDefault();const q=input.value.trim();if(!q||busy(role))return;
 input.blur();await submitRole(role,q,options);
 };
 return panel
};
async function submitRole(role,q,options={}){
 if(!q||busy(role))return;
 const key="dalgom-agent-history-v1-"+role,draftKey="dalgom-unsent-"+role;
 const image=files.get(role)?.image||null;
 pending.set(role,{q});drafts.set(role,q);save(draftKey,q);
 feedback.set(role,{text:"Đang kiểm tra kết nối…",failed:false});publish(role,true,true);
 window.dalgomRoleBusy?.(role,true);
 try{
  let evidence=[];
  const answer=await window.dalgomAsk(role,q,{history:history(role).slice(-12),image,context:options.context?.()||"",onPhase:phase=>requestStage(role,phase),onResult:d=>{evidence=Array.isArray(d.sources)?d.sources:[]}});
  const next=[...history(role),{role:"user",text:q},{role:"assistant",text:answer,sources:evidence}].slice(-40);
  memory.set(role,next);const saved=save(key,next);drafts.delete(role);save(draftKey,"");files.delete(role);
  feedback.set(role,{text:saved?"":"Hoàn thành · chưa lưu được lịch sử.",failed:false});
 }catch(err){
  // Do not append a phantom assistant message or discard attachments.
  feedback.set(role,{text:"Chưa hoàn thành: "+err.message+" Yêu cầu vẫn được giữ.",failed:true});
 }finally{
  pending.delete(role);publish(role,true,true);window.dalgomRoleBusy?.(role,false);
 }
}
})();
