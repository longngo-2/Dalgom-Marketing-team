/* Direct on-island role chat. Provider credentials never reach the browser. */
(()=>{
const names={team:"Đội Gấu",truong:"Gấu Trưởng",viet:"Gấu Viết",hoa:"Gấu Họa",insight:"Gấu Insight",ads:"Gấu Ads",so:"Gấu Số",truc:"Gấu Trực Page",kiem:"Gấu Kiểm Duyệt"};
window.dalgomChatRoles=Object.freeze({...names});
const examples={team:["Lên lịch content 7 ngày cho Dalgom","Viết 3 caption về đồ uống mùa đông"],truong:["Lên kế hoạch marketing tuần tới"],viet:["Viết caption Facebook cho Matcha Sakura","Viết kịch bản Reels 20 giây cho Orange Americano"],hoa:["Gợi ý bố cục poster Coco Americano"],insight:["Bài Facebook và TikTok nào của Phê La, MONO Coffee Lab, SOLUS đang viral?","Video cà phê nào đang viral trên TikTok Hàn Quốc?","Các hãng cà phê Hàn Quốc như Mega Coffee đang promote món gì?","Phê La, MONO Coffee Lab và SOLUS đang promote món gì?","Thị trường bây giờ đang promote món gì?","So sánh các đối thủ đang theo dõi"],ads:["Lên kế hoạch thử quảng cáo cho món mới"],so:["Phân tích số liệu tôi cung cấp"],truc:["Soạn câu trả lời cho khách hỏi menu"],kiem:["Kiểm duyệt bản nháp tôi gửi"]};
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
window.dalgomLibraryContext=(question="")=>{const lib=read("dalgom-library-context-v1",{}),norm=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,""),words=[...new Set(norm(question).split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>=3&&!["cho","cua","nhung","muon","dalgom","coffee","viet","minh","nhat","moi","the","nay"].includes(w)))].slice(0,30),groups={};for(const k of ["own","competitor","reference"]){const entries=Array.isArray(lib[k])?lib[k]:[];const ranked=entries.map((e,i)=>{const title=norm(e.title),body=norm([e.notes,e.analysis,JSON.stringify(e.facebook||{})].join(" "));return {e,score:words.reduce((v,w)=>v+(title.includes(w)?4:0)+(body.includes(w)?1:0),0)+(e.confirmed&&k==="own"?2:0)-i*.02}}).sort((a,b)=>b.score-a.score);let budget=k==="own"?2400:1600;const selected=[];for(const {e} of ranked.slice(0,7)){const item={...e,analysis:String(e.analysis||"").slice(0,500),notes:String(e.notes||"").slice(0,350)};const size=JSON.stringify(item).length;if(size>budget&&selected.length)continue;if(size>budget){item.analysis=item.analysis.slice(0,180);item.facebook=undefined}selected.push(item);budget-=JSON.stringify(item).length;if(budget<180)break}groups[k]=selected}return groups};
function context(question=""){const mat=read("dalgom-shop-material",{}),team=read("dalgom-team-room-v1",{}),rules=read("dalgom-department-rules-v1",[]);return JSON.stringify({brand:"dalgom coffee",library:window.dalgomLibraryContext(question),shop:String(mat.text||"").slice(0,5500),notes:Array.isArray(team.notes)?team.notes.slice(-5):[],rules:Array.isArray(rules)?rules.slice(-5):[]}).slice(0,14000)}
const pending=new Map(),views=new Map(),drafts=new Map(),memory=new Map();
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
window.dalgomAsk=async(role,question,opts={})=>{
 if(!names[role])throw Error("Phòng ban không hợp lệ.");
 const state=await getJSON("/api/agents/status");
 const d=await getJSON("/api/agents/ask",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":state.csrf||""},body:JSON.stringify({role,question:String(question).slice(0,6000),context:opts.context?String(opts.context).slice(0,8000)+"\n"+context(question).slice(0,6200):context(question),history:opts.history||[],skill:opts.skill||"",image:opts.image||null,scan:opts.scan})});
 if(typeof d.answer!=="string"||!d.answer.trim())throw Error("AI chưa trả lời. Hãy gửi lại.");if(typeof opts.onResult==="function")opts.onResult(d);return d.answer;
};
window.dalgomAgentImage=async file=>{
 if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>20*1024*1024)throw Error("Chọn JPG, PNG hoặc WebP dưới 20 MB.");
 const bmp=await createImageBitmap(file);try{const ratio=Math.min(1,1280/Math.max(bmp.width,bmp.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(bmp.width*ratio));c.height=Math.max(1,Math.round(bmp.height*ratio));c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);return c.toDataURL("image/jpeg",.82)}finally{bmp.close()}
};
const style=document.createElement("style");style.textContent=".dalgom-ai-chat{display:grid;gap:9px;padding:12px;border:1px solid #d7bfa7;border-radius:13px;background:#fffaf3;color:#543b32;font:14px/1.55 system-ui;min-width:0;align-content:start}.dalgom-ai-chat h3{margin:0;color:#962e40;font-size:16px}.dalgom-ai-chat .ai-log{display:grid;gap:8px;max-height:45dvh;min-height:50px;overflow:auto}.dalgom-ai-chat .ai-msg{padding:11px;border-radius:10px;background:#f1e6d8;white-space:pre-wrap;overflow-wrap:anywhere}.dalgom-ai-chat .ai-user{background:#e9d2ba;margin-left:10%}.dalgom-ai-chat .ai-msg strong{display:block;margin-bottom:4px;font-size:11px;color:#82554a}.dalgom-ai-chat form,.dalgom-ai-chat details{display:grid;gap:7px}.dalgom-ai-chat textarea{box-sizing:border-box;width:100%;padding:9px;border:1px solid #d6bca4;background:white;color:#543b32;border-radius:9px;font:inherit;resize:vertical}.dalgom-ai-chat button{border:0;border-radius:9px;background:#962e40;color:white;padding:9px 12px;cursor:pointer;font:600 13px system-ui;min-height:35px}.dalgom-ai-chat button:disabled{opacity:.5}.dalgom-ai-chat .ai-small{font-size:11px;color:#795f52}.dalgom-ai-chat .ai-tools{display:flex;gap:5px;flex-wrap:wrap}.dalgom-ai-chat .ai-tools button{background:#e7d5c2;color:#543b32}.dalgom-ai-chat input[type=file]{max-width:100%}.dalgom-ai-chat summary{cursor:pointer;color:#795f52}.dalgom-ai-chat p{margin:0}.dalgom-ai-chat .ai-status{font-size:12px;color:#962e40;min-height:17px}.dalgom-ai-chat .ai-examples{display:flex;gap:5px;flex-wrap:wrap}.dalgom-ai-chat .ai-examples button{font-size:11px;background:#ebddcc;color:#543b32;text-align:left}.dalgom-ai-chat .ai-msg button{display:block;margin-top:8px;padding:5px 8px;font-size:11px;min-height:26px;background:#e3d1bf;color:#543b32}@media(max-width:760px){.dalgom-ai-chat{padding:8px}.dalgom-ai-chat .ai-log{max-height:29dvh}}";document.head.append(style);
function history(role){if(!memory.has(role)){let h=read("dalgom-agent-history-v1-"+role,[]);memory.set(role,Array.isArray(h)?h:[])}return memory.get(role)}
window.mountDalgomChat=(host,role,options={})=>{
 if(!host||!names[role])return;
 const key="dalgom-agent-history-v1-"+role;let image=null,reading=false;
 if(options.draft&&!pending.has(role))drafts.set(role,options.draft);
 const panel=document.createElement("section");panel.className="dalgom-ai-chat";
 panel.innerHTML='<h3>Hỏi '+names[role]+'</h3><div class="ai-log" role="log" aria-live="polite"></div><div class="ai-examples"></div><form><textarea rows="3" maxlength="6000" required placeholder="Giao việc hoặc hỏi tiếp…"></textarea><label class="ai-small">Ảnh tham khảo (tùy chọn)<input type="file" accept="image/jpeg,image/png,image/webp"></label><button type="submit">Gửi yêu cầu</button></form><div class="ai-status" role="status"></div><details><summary>Tư liệu quán dùng chung</summary><textarea class="ai-facts" rows="3" maxlength="10000" placeholder="Menu mới, giá, phong cách, lưu ý..."></textarea><button type="button" class="ai-save">Lưu tư liệu</button><p class="ai-small">Không gửi thông tin cá nhân hoặc bí mật vào Cloudflare Workers AI.</p></details><div class="ai-tools"><button type="button" class="ai-clear">Xóa lịch sử</button></div>';
 if(options.prepend)host.prepend(panel);else host.append(panel);
 const $=s=>panel.querySelector(s),log=$(".ai-log"),form=$("form"),input=form.querySelector("textarea"),send=form.querySelector("button"),status=$(".ai-status");
 if(role==="hoa"){
   const edit=document.createElement("button");
   edit.type="button"; edit.textContent="Chuyển ảnh và yêu cầu sang Studio";
   send.textContent="Hỏi về ảnh";
   edit.onclick=async()=>{
    const transfer=window.dalgomSendToStudio || window.parent.dalgomSendToStudio;
    if(!transfer){status.textContent="Hãy dùng khung chỉnh ảnh ở đầu Studio.";return}
    const file=form.querySelector('input[type=file]').files[0];
    edit.disabled=true;
    try{await transfer(file,input.value.trim())}
    catch(e){status.textContent=e.message}
    finally{edit.disabled=false}
   };
   if(window===window.top)form.append(edit);
 }
 const draftKey="dalgom-unsent-"+role;
 input.value=drafts.get(role)||read(draftKey,"");
 input.oninput=()=>{drafts.set(role,input.value);save(draftKey,input.value)};
 $(".ai-facts").value=read("dalgom-shop-material",{}).text||"";
 for(const ex of examples[role]||[]){const b=document.createElement("button");b.type="button";b.textContent=ex;b.onclick=()=>{input.value=ex;drafts.set(role,ex);input.focus()};$(".ai-examples").append(b)}
 function paint(message){log.replaceChildren();const hist=history(role),job=pending.get(role);for(const m of [...hist.slice(-24),...(job?[{role:"user",text:job.q}]:[])]){const e=document.createElement("div");e.className="ai-msg "+(m.role==="user"?"ai-user":"");const b=document.createElement("strong");b.textContent=m.role==="user"?"Bạn":names[role];const body=m.role==="user"?document.createTextNode(m.text):window.dalgomAnswer(m.text);e.append(b,body);if(m.role!=="user"){if(Array.isArray(m.sources)&&m.sources.length){const details=document.createElement("details");details.className="ai-evidence";const summary=document.createElement("summary");details.append(summary);for(const src of m.sources.slice(0,30)){
   const link=window.dalgomSourceLink(src?.url,String(src?.title||src?.source||'').slice(0,180));
   if(!link)continue;
   const line=document.createElement("div");
   line.append(link, (src.date?" · "+src.date:"")+(link.textContent===link.hostname?"":" · "+link.hostname));
   details.append(line);
 }if(details.childElementCount>1){
   summary.textContent="Nguồn đã kiểm tra ("+(details.childElementCount-1)+")";
   e.append(details);
 }}const c=document.createElement("button");c.type="button";c.textContent="Sao chép";c.onclick=async()=>{const readable=body.innerText||body.textContent;try{await navigator.clipboard.writeText(readable);c.textContent="Đã sao chép"}catch{const u=URL.createObjectURL(new Blob([readable],{type:"text/plain;charset=utf-8"})),a=document.createElement("a");a.href=u;a.download="dalgom-"+role+".txt";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}};e.append(c)}log.append(e)}
 if(!hist.length&&!job){const p=document.createElement("p");p.className="ai-small";p.textContent="Gửi câu hỏi, nhận kết quả ngay tại đây.";log.append(p)}log.scrollTop=log.scrollHeight;if(log.lastElementChild?.querySelector(".bear-answer"))log.scrollTop+=log.lastElementChild.getBoundingClientRect().top-log.getBoundingClientRect().top;send.disabled=!!job;send.textContent=job?"Đang làm việc…":role==="hoa"?"Hỏi về ảnh":"Gửi yêu cầu";input.disabled=!!job;if(message!==undefined)status.textContent=message;else if(job)status.textContent="Đang xử lý yêu cầu trong app."}
 const controller={paint,clear:()=>{input.value="";image=null;$("input[type=file]").value=""}};views.set(role,controller);panel.dalgomActivate=()=>{views.set(role,controller);paint()};paint();
 getJSON("/api/agents/status").then(d=>{if(panel.isConnected&&!pending.has(role))status.textContent=d.configured?"Đã cấu hình AI · "+d.used+"/"+d.limit+" lượt trong tiến trình hôm nay":"Chưa cấu hình Cloudflare."}).catch(e=>{if(panel.isConnected)status.textContent=e.message});
 $("input[type=file]").onchange=async e=>{image=null;const f=e.target.files[0];if(!f)return;reading=true;send.disabled=true;
 try{image=await window.dalgomAgentImage(f);status.textContent="Đã chọn ảnh."}
 catch(err){e.target.value="";status.textContent=err.message}
 finally{reading=false;send.disabled=pending.has(role)}};
 $(".ai-save").onclick=()=>{status.textContent=save("dalgom-shop-material",{...read("dalgom-shop-material",{}),text:$(".ai-facts").value})?"Đã lưu tư liệu.":"Chưa lưu được."};
 $(".ai-clear").onclick=()=>{if(pending.has(role))return;if(confirm("Xóa lịch sử của "+names[role]+"?")){memory.set(role,[]);save(key,[]);save(draftKey,"");drafts.delete(role);input.value="";paint()}};
 form.onsubmit=async e=>{
 e.preventDefault();views.set(role,controller);const q=input.value.trim();if(!q||reading||pending.has(role))return;
 pending.set(role,{q});drafts.set(role,q);paint("Đang xử lý yêu cầu…");window.dalgomRoleBusy?.(role,true);
 try{let evidence=[];const answer=await window.dalgomAsk(role,q,{history:history(role).slice(-12),image,context:options.context?.()||"",onResult:d=>{evidence=Array.isArray(d.sources)?d.sources:[]}});const next=[...history(role),{role:"user",text:q},{role:"assistant",text:answer,sources:evidence}].slice(-40);memory.set(role,next);const saved=save(key,next);drafts.delete(role);save(draftKey,"");pending.delete(role);views.get(role)?.clear();views.get(role)?.paint(saved?"Hoàn thành · đã lưu lịch sử.":"Hoàn thành · chưa lưu được lịch sử.");
 }catch(err){pending.delete(role);views.get(role)?.paint("Chưa hoàn thành: "+err.message+" Yêu cầu vẫn được giữ.")}
 finally{window.dalgomRoleBusy?.(role,false)}
 };
 return panel
};
})();
