/* In-app Gemini chat. All credentials remain on the server. */
(()=>{
const names={team:"Đội Gấu",truong:"Gấu Trưởng",viet:"Gấu Viết",hoa:"Gấu Họa",insight:"Gấu Insight",ads:"Gấu Ads",so:"Gấu Số",truc:"Gấu Trực Page",kiem:"Gấu Kiểm Duyệt"};
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
let pending=false;
function context(){
  const mat=read("dalgom-shop-material",{}),team=read("dalgom-team-room-v1",{}),notes=Array.isArray(team.notes)?team.notes.slice(-20):[];
  return JSON.stringify({shop:mat.text||"",notes}).slice(0,11000)
}
window.dalgomAsk=async(role,question,opts={})=>{
  if(pending)throw Error("Một Gấu đang xử lý yêu cầu. Hãy gửi lại khi xong.");
  pending=true;
  try{
    const a=await fetch("/api/agents/status",{cache:"no-store"});
    if(!a.ok)throw Error("Phiên đăng nhập đã hết hạn hoặc AI chưa được triển khai.");
    const state=await a.json();if(!state.configured)throw Error("Chưa thấy GEMINI_API_KEY trên server.");
    const response=await fetch("/api/agents/ask",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":state.csrf||""},body:JSON.stringify({role,question,context:[context(),opts.context||""].join("\n").slice(0,12000),history:opts.history||[],skill:opts.skill||"",image:opts.image||null})});
    const d=await response.json();if(!response.ok)throw Error(d.error||"Gấu chưa trả lời được.");
    return d.answer;
  }finally{pending=false}
};
window.dalgomAgentImage=async file=>{
  if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>20*1024*1024)throw Error("Chọn ảnh JPG, PNG hoặc WebP dưới 20 MB.");
  const bmp=await createImageBitmap(file);try{const ratio=Math.min(1,1280/Math.max(bmp.width,bmp.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(bmp.width*ratio));c.height=Math.max(1,Math.round(bmp.height*ratio));c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);return c.toDataURL("image/jpeg",.82)}finally{bmp.close()}
};
const style=document.createElement("style");style.textContent=".dalgom-ai-chat{display:grid;gap:9px;padding:12px;border:1px solid #d7bfa7;border-radius:13px;background:#fffaf3;color:#543b32;font:14px/1.5 system-ui;min-width:0}.dalgom-ai-chat h3{margin:0;color:#962e40;font-size:16px}.dalgom-ai-chat .ai-log{display:grid;gap:8px;max-height:40dvh;overflow:auto}.dalgom-ai-chat .ai-msg{padding:9px;border-radius:9px;background:#f1e6d8;white-space:pre-wrap;overflow-wrap:anywhere}.dalgom-ai-chat .ai-user{background:#e9d2ba;margin-left:10%}.dalgom-ai-chat form,.dalgom-ai-chat details{display:grid;gap:7px}.dalgom-ai-chat textarea{box-sizing:border-box;width:100%;padding:9px;border:1px solid #d6bca4;background:white;color:#543b32;border-radius:9px;font:inherit;resize:vertical}.dalgom-ai-chat button{border:0;border-radius:9px;background:#962e40;color:white;padding:9px 12px;cursor:pointer;font:600 13px system-ui}.dalgom-ai-chat button:disabled{opacity:.5}.dalgom-ai-chat .ai-small{font-size:11px;color:#795f52}.dalgom-ai-chat .ai-tools{display:flex;gap:5px;flex-wrap:wrap}.dalgom-ai-chat .ai-tools button{background:#e7d5c2;color:#543b32}.dalgom-ai-chat input[type=file]{max-width:100%}.dalgom-ai-chat summary{cursor:pointer;color:#795f52}.dalgom-ai-chat p{margin:0}.dalgom-ai-chat .ai-status{font-size:12px;color:#962e40}";document.head.append(style);
window.mountDalgomChat=(host,role,options={})=>{
  if(!host||!names[role])return;
  const key="dalgom-agent-history-v1-"+role;
  let hist=read(key,[]);if(!Array.isArray(hist))hist=[];
  let image=null,busy=false;
  const panel=document.createElement("section");panel.className="dalgom-ai-chat";
  panel.innerHTML='<h3>💬 Hỏi trực tiếp '+names[role]+'</h3><p class="ai-small">Gemini · gửi và nhận kết quả ngay trong Dalgom. Không gửi thông tin cá nhân, mật khẩu hoặc dữ liệu nhạy cảm lên Free Tier.</p><div class="ai-log" role="log" aria-live="polite"></div><form><textarea rows="3" maxlength="6000" required placeholder="Bạn muốn Gấu làm gì?"></textarea><label class="ai-small">Ảnh tham khảo (tùy chọn)<input type="file" accept="image/jpeg,image/png,image/webp"></label><button type="submit">Gửi Gấu</button></form><div class="ai-status" role="status"></div><details><summary>Tư liệu quán dùng chung</summary><textarea class="ai-facts" rows="3" maxlength="10000" placeholder="Menu mới, giá, phong cách, lưu ý..."></textarea><button type="button" class="ai-save">Lưu tư liệu</button></details><div class="ai-tools"><button type="button" class="ai-clear">Xóa lịch sử Gấu này</button></div>';
  if(options.prepend)host.prepend(panel);else host.append(panel);
  const $=s=>panel.querySelector(s),log=$(".ai-log"),form=$("form"),input=form.querySelector("textarea"),send=form.querySelector("button"),status=$(".ai-status");
  $(".ai-facts").value=read("dalgom-shop-material",{}).text||"";
  function paint(){log.replaceChildren();for(const m of hist.slice(-24)){const e=document.createElement("div");e.className="ai-msg "+(m.role==="user"?"ai-user":"");const b=document.createElement("strong");b.textContent=m.role==="user"?"Bạn":names[role];e.append(b,document.createTextNode("\n"+m.text));log.append(e)}if(!hist.length){const p=document.createElement("p");p.className="ai-small";p.textContent="Gấu sẵn sàng nhận việc.";log.append(p)}log.scrollTop=log.scrollHeight}
  paint();
  fetch("/api/agents/status").then(r=>r.ok?r.json():null).then(d=>{if(d&&panel.isConnected)status.textContent=d.configured?(d.state==="connected"?"Gemini đã kết nối · "+d.used+"/"+d.limit+" lượt trong tiến trình hôm nay":"Đã cấu hình Gemini · "+d.state):"Chưa cấu hình Gemini"}).catch(()=>{});
  $("input[type=file]").onchange=async e=>{image=null;const f=e.target.files[0];if(!f)return;try{image=await window.dalgomAgentImage(f);status.textContent="Đã chọn ảnh."}catch(err){status.textContent=err.message}};
  $(".ai-save").onclick=()=>{const prev=read("dalgom-shop-material",{});status.textContent=save("dalgom-shop-material",{...prev,text:$(".ai-facts").value})?"Đã lưu tư liệu trên thiết bị.":"Chưa lưu được."};
  $(".ai-clear").onclick=()=>{if(busy)return;if(confirm("Xóa lịch sử của "+names[role]+"?")){hist=[];save(key,hist);paint()}};
  form.onsubmit=async e=>{
    e.preventDefault();const q=input.value.trim();if(!q||busy)return;
    busy=true;send.disabled=true;status.textContent=names[role]+" đang xử lý…";
    const previous=hist.slice(-8);hist.push({role:"user",text:q});paint();
    try{
      const answer=await window.dalgomAsk(role,q,{history:previous,image,context:options.context?.()||""});
      hist.push({role:"assistant",text:answer});hist=hist.slice(-40);save(key,hist);input.value="";image=null;$("input[type=file]").value="";status.textContent="Hoàn thành.";
    }catch(err){hist.pop();status.textContent=err.message}
    finally{busy=false;send.disabled=false;paint()}
  };
  return panel
};
})();