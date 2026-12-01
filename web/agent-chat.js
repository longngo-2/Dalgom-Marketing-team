/* Direct on-island role chat. Provider credentials never reach the browser. */
(()=>{
const names={team:"Đội Gấu",truong:"Gấu Trưởng",viet:"Gấu Viết",hoa:"Gấu Họa",insight:"Gấu Insight",ads:"Gấu Ads",so:"Gấu Số",truc:"Gấu Trực Page",kiem:"Gấu Kiểm Duyệt"};
const examples={team:["Lên lịch content 7 ngày cho Dalgom","Viết 3 caption về đồ uống mùa đông"],truong:["Lên kế hoạch marketing tuần tới"],viet:["Viết caption Facebook cho Matcha Sakura","Viết kịch bản Reels 20 giây cho Orange Americano"],hoa:["Gợi ý bố cục poster Coco Americano"],insight:["Đề xuất 3 món nước hoặc bánh nên thử trong tháng này tại Hà Nội"],ads:["Lên kế hoạch thử quảng cáo cho món mới"],so:["Phân tích số liệu tôi cung cấp"],truc:["Soạn câu trả lời cho khách hỏi menu"],kiem:["Kiểm duyệt bản nháp tôi gửi"]};
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
function context(){const mat=read("dalgom-shop-material",{}),team=read("dalgom-team-room-v1",{}),rules=read("dalgom-department-rules-v1",[]),lib=read("dalgom-library-context-v1",{});const groups={};for(const k of ["own","competitor","reference"])groups[k]=JSON.stringify(Array.isArray(lib[k])?lib[k].slice(0,5):[]).slice(0,k==="own"?2400:1500);return JSON.stringify({brand:"dalgom coffee",shop:String(mat.text||"").slice(0,1600),notes:Array.isArray(team.notes)?team.notes.slice(-5):[],rules:Array.isArray(rules)?rules.slice(-5):[],library:groups}).slice(0,9500)}
const pending=new Map(),views=new Map(),drafts=new Map(),memory=new Map();
async function getJSON(url,opts={}){
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),75000);
 try{const r=await fetch(url,{...opts,signal:c.signal,cache:"no-store"});let d;try{d=await r.json()}catch{throw Error("Server chưa trả dữ liệu hợp lệ. Tải lại trang hoặc thử lại.")}if(!r.ok)throw Error(d.error||"Server trả lỗi "+r.status);return d}
 catch(e){if(e.name==="AbortError")throw Error("Server phản hồi quá lâu. Thử lại; yêu cầu vẫn được giữ.");throw e}
 finally{clearTimeout(timer)}
}
window.dalgomAsk=async(role,question,opts={})=>{
 if(!names[role])throw Error("Phòng ban không hợp lệ.");
 const state=await getJSON("/api/agents/status");if(!state.configured)throw Error("Chưa cấu hình Gemini trên server.");
 const d=await getJSON("/api/agents/ask",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":state.csrf||""},body:JSON.stringify({role,question:String(question).slice(0,6000),context:opts.context?String(opts.context).slice(0,8000)+"\n"+context().slice(0,3900):context(),history:opts.history||[],skill:opts.skill||"",image:opts.image||null})});
 if(typeof d.answer!=="string"||!d.answer.trim())throw Error("AI chưa trả lời. Hãy gửi lại.");return d.answer;
};
window.dalgomAgentImage=async file=>{
 if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>20*1024*1024)throw Error("Chọn JPG, PNG hoặc WebP dưới 20 MB.");
 const bmp=await createImageBitmap(file);try{const ratio=Math.min(1,1280/Math.max(bmp.width,bmp.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(bmp.width*ratio));c.height=Math.max(1,Math.round(bmp.height*ratio));c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);return c.toDataURL("image/jpeg",.82)}finally{bmp.close()}
};
const style=document.createElement("style");style.textContent=".dalgom-ai-chat{display:grid;gap:9px;padding:12px;border:1px solid #d7bfa7;border-radius:13px;background:#fffaf3;color:#543b32;font:14px/1.55 system-ui;min-width:0;align-content:start}.dalgom-ai-chat h3{margin:0;color:#962e40;font-size:16px}.dalgom-ai-chat .ai-log{display:grid;gap:8px;max-height:45dvh;min-height:50px;overflow:auto}.dalgom-ai-chat .ai-msg{padding:11px;border-radius:10px;background:#f1e6d8;white-space:pre-wrap;overflow-wrap:anywhere}.dalgom-ai-chat .ai-user{background:#e9d2ba;margin-left:10%}.dalgom-ai-chat .ai-msg strong{display:block;margin-bottom:4px;font-size:11px;color:#82554a}.dalgom-ai-chat form,.dalgom-ai-chat details{display:grid;gap:7px}.dalgom-ai-chat textarea{box-sizing:border-box;width:100%;padding:9px;border:1px solid #d6bca4;background:white;color:#543b32;border-radius:9px;font:inherit;resize:vertical}.dalgom-ai-chat button{border:0;border-radius:9px;background:#962e40;color:white;padding:9px 12px;cursor:pointer;font:600 13px system-ui;min-height:35px}.dalgom-ai-chat button:disabled{opacity:.5}.dalgom-ai-chat .ai-small{font-size:11px;color:#795f52}.dalgom-ai-chat .ai-tools{display:flex;gap:5px;flex-wrap:wrap}.dalgom-ai-chat .ai-tools button{background:#e7d5c2;color:#543b32}.dalgom-ai-chat input[type=file]{max-width:100%}.dalgom-ai-chat summary{cursor:pointer;color:#795f52}.dalgom-ai-chat p{margin:0}.dalgom-ai-chat .ai-status{font-size:12px;color:#962e40;min-height:17px}.dalgom-ai-chat .ai-examples{display:flex;gap:5px;flex-wrap:wrap}.dalgom-ai-chat .ai-examples button{font-size:11px;background:#ebddcc;color:#543b32;text-align:left}.dalgom-ai-chat .ai-msg button{display:block;margin-top:8px;padding:5px 8px;font-size:11px;min-height:26px;background:#e3d1bf;color:#543b32}@media(max-width:760px){.dalgom-ai-chat{padding:8px}.dalgom-ai-chat .ai-log{max-height:29dvh}}";document.head.append(style);
function history(role){if(!memory.has(role)){let h=read("dalgom-agent-history-v1-"+role,[]);memory.set(role,Array.isArray(h)?h:[])}return memory.get(role)}
window.mountDalgomChat=(host,role,options={})=>{
 if(!host||!names[role])return;
 const key="dalgom-agent-history-v1-"+role;let image=null;
 const panel=document.createElement("section");panel.className="dalgom-ai-chat";
 panel.innerHTML='<h3>Hỏi '+names[role]+'</h3><div class="ai-log" role="log" aria-live="polite"></div><div class="ai-examples"></div><form><textarea rows="3" maxlength="6000" required placeholder="Giao việc hoặc hỏi tiếp…"></textarea><label class="ai-small">Ảnh tham khảo (tùy chọn)<input type="file" accept="image/jpeg,image/png,image/webp"></label><button type="submit">Gửi yêu cầu</button></form><div class="ai-status" role="status"></div><details><summary>Tư liệu quán dùng chung</summary><textarea class="ai-facts" rows="3" maxlength="10000" placeholder="Menu mới, giá, phong cách, lưu ý..."></textarea><button type="button" class="ai-save">Lưu tư liệu</button><p class="ai-small">Không gửi thông tin cá nhân hoặc bí mật vào Gemini Free Tier.</p></details><div class="ai-tools"><button type="button" class="ai-clear">Xóa lịch sử</button></div>';
 if(options.prepend)host.prepend(panel);else host.append(panel);
 const $=s=>panel.querySelector(s),log=$(".ai-log"),form=$("form"),input=form.querySelector("textarea"),send=form.querySelector("button"),status=$(".ai-status");
 input.value=drafts.get(role)||"";input.oninput=()=>drafts.set(role,input.value);
 $(".ai-facts").value=read("dalgom-shop-material",{}).text||"";
 for(const ex of examples[role]||[]){const b=document.createElement("button");b.type="button";b.textContent=ex;b.onclick=()=>{input.value=ex;drafts.set(role,ex);input.focus()};$(".ai-examples").append(b)}
 function paint(message){log.replaceChildren();const hist=history(role),job=pending.get(role);for(const m of [...hist.slice(-24),...(job?[{role:"user",text:job.q}]:[])]){const e=document.createElement("div");e.className="ai-msg "+(m.role==="user"?"ai-user":"");const b=document.createElement("strong");b.textContent=m.role==="user"?"Bạn":names[role];e.append(b,document.createTextNode(m.text));if(m.role!=="user"){const c=document.createElement("button");c.type="button";c.textContent="Sao chép";c.onclick=async()=>{try{await navigator.clipboard.writeText(m.text);c.textContent="Đã sao chép"}catch{const u=URL.createObjectURL(new Blob([m.text],{type:"text/plain;charset=utf-8"})),a=document.createElement("a");a.href=u;a.download="dalgom-"+role+".txt";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}};e.append(c)}log.append(e)}
 if(!hist.length&&!job){const p=document.createElement("p");p.className="ai-small";p.textContent="Gửi câu hỏi, nhận kết quả ngay tại đây.";log.append(p)}log.scrollTop=log.scrollHeight;send.disabled=!!job;send.textContent=job?"Đang làm việc…":"Gửi yêu cầu";input.disabled=!!job;if(message!==undefined)status.textContent=message;else if(job)status.textContent="Đang gửi yêu cầu tới Gemini."}
 views.set(role,{paint,clear:()=>{input.value="";image=null;$("input[type=file]").value=""}});paint();
 getJSON("/api/agents/status").then(d=>{if(panel.isConnected&&!pending.has(role))status.textContent=d.configured?"Gemini sẵn sàng · "+d.used+"/"+d.limit+" lượt trong tiến trình hôm nay":"Chưa cấu hình Gemini."}).catch(e=>{if(panel.isConnected)status.textContent=e.message});
 $("input[type=file]").onchange=async e=>{image=null;const f=e.target.files[0];if(!f)return;try{image=await window.dalgomAgentImage(f);status.textContent="Đã chọn ảnh."}catch(err){status.textContent=err.message}};
 $(".ai-save").onclick=()=>{status.textContent=save("dalgom-shop-material",{...read("dalgom-shop-material",{}),text:$(".ai-facts").value})?"Đã lưu tư liệu.":"Chưa lưu được."};
 $(".ai-clear").onclick=()=>{if(pending.has(role))return;if(confirm("Xóa lịch sử của "+names[role]+"?")){memory.set(role,[]);save(key,[]);paint()}};
 form.onsubmit=async e=>{
 e.preventDefault();const q=input.value.trim();if(!q||pending.has(role))return;
 pending.set(role,{q});drafts.set(role,q);paint("Đang xử lý yêu cầu…");window.dalgomRoleBusy?.(role,true);
 try{const answer=await window.dalgomAsk(role,q,{history:history(role).slice(-8),image,context:options.context?.()||""});const next=[...history(role),{role:"user",text:q},{role:"assistant",text:answer}].slice(-40);memory.set(role,next);const saved=save(key,next);drafts.delete(role);pending.delete(role);views.get(role)?.clear();views.get(role)?.paint(saved?"Hoàn thành · đã lưu lịch sử.":"Hoàn thành · chưa lưu được lịch sử.");
 }catch(err){pending.delete(role);views.get(role)?.paint("Chưa hoàn thành: "+err.message+" Yêu cầu vẫn được giữ.")}
 finally{window.dalgomRoleBusy?.(role,false)}
 };
 return panel
};
})();