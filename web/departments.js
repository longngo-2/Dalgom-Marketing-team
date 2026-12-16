(()=>{document.addEventListener("DOMContentLoaded",()=>{
const nav=document.getElementById("agentTabs");if(!nav)return;
const departments=[
 {id:"strategy",icon:"🔎",name:"Insight & Điều phối",members:["insight","truong"],roles:["Gấu Insight","Gấu Trưởng"],summary:"Bản tin 9h, xu hướng, đối thủ, kế hoạch."},
 {id:"creative",icon:"🎨",name:"Sáng tạo",members:["viet","hoa"],roles:["Gấu Viết","Gấu Họa"],summary:"Caption, kịch bản, poster, brief và phân tích ảnh."},
 {id:"growth",icon:"📊",name:"Tăng trưởng",members:["ads","so","truc"],roles:["Gấu Ads","Gấu Số","Gấu Trực Page"],summary:"Quảng cáo, KPI, dữ liệu và phản hồi khách."},
 {id:"review",icon:"🛡️",name:"Kiểm duyệt",members:["kiem"],roles:["Gấu Kiểm Duyệt"],summary:"Kiểm thông tin, bản quyền và trình chủ quán duyệt."}];
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
const jobsKey="dalgom-department-jobs-v1",factsKey="dalgom-shop-material",ruleKey="dalgom-department-rules-v1";
let jobs=read(jobsKey,[]);if(!Array.isArray(jobs))jobs=[];let active=jobs[0]?.id||null,busy=false,dept=null;
const oldButtons=Object.fromEntries([...nav.querySelectorAll("button[data-bear]")].map(b=>[b.dataset.bear,b]));
const style=document.createElement("style");style.textContent="#agentTabs button.department-old{display:none!important}#agentTabs button.department-tab{flex:0 0 112px!important;height:var(--tab-height,70px)}#agentTabs .department-tab .bear-name{font-size:11px}#agentTabs .department-tab[data-active=true]{background:#efd18e;border-color:#9e4f52}.department-room{position:fixed;inset:12px 12px auto auto;margin:0;box-sizing:border-box;width:min(455px,calc(100vw - 24px));max-height:calc(100dvh - 105px);overflow:auto;border:1px solid #c9ad90;border-radius:17px;background:#fffaf3;color:#50392d;padding:16px;z-index:90;box-shadow:0 10px 45px #49332233;font:14px/1.5 system-ui}.department-room[open]{display:grid;gap:12px}.department-room header{display:flex;justify-content:space-between;align-items:center;gap:8px;padding-bottom:9px;border-bottom:1px solid #e2d0bd}.department-room h2,.department-room h3,.department-room p{margin:0}.department-room h2{font-size:19px;color:#862e43}.department-room h3{font-size:14px}.department-room button,.department-room select,.department-room textarea{box-sizing:border-box;min-width:0;font:inherit;border:1px solid #d3bba3;border-radius:9px;padding:9px;background:#fffdf8;color:#50392d}.department-room button{cursor:pointer;font-weight:600}.department-room button.primary{background:#962e40;color:white;border-color:#962e40}.department-room button:disabled{opacity:.5;cursor:default}.department-room textarea,.department-room select{width:100%}.department-room .group-actions{display:flex;flex-wrap:wrap;gap:6px}.department-room .dept-card{background:#f5eadb;padding:12px;border-radius:12px;display:grid;gap:8px}.department-room .dept-note{font-size:12px;color:#795f52}.department-room .dept-output{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;max-height:40vh;overflow:auto;padding:10px;background:#fffdf9;border:1px solid #e3d4c2;border-radius:8px}.department-room details{border-top:1px solid #dcc7b0;padding:8px 0}.department-room summary{cursor:pointer;font-weight:600}.department-room .dept-status{font-size:12px;color:#962e40}.department-room .steps{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}.department-room .steps span{font-size:10px;padding:6px 4px;border-radius:7px;text-align:center;background:#e8dbca}.department-room .steps span.done{background:#dbe6cd}.department-room .steps span.current{background:#e9b76d;color:#543b32}@media(max-width:760px){.department-room{inset:auto 8px 86px 8px;width:auto;max-height:59dvh;padding:12px}.department-room .dept-output{max-height:24dvh}#agentTabs button.department-tab{flex-basis:96px!important}}";document.head.append(style);
Object.entries(oldButtons).forEach(([id,b])=>{if(id!=="team")b.classList.add("department-old")});
if(oldButtons.team)oldButtons.team.addEventListener("click",e=>{if(window.dalgomOpenRole){e.preventDefault();e.stopImmediatePropagation();if(room.open)room.close();window.dalgomOpenRole("team")}},true);
const room=document.createElement("dialog");room.className="department-room";room.setAttribute("aria-label","Phòng ban dalgom coffee");document.body.append(room);
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const btn=(label,fn,cls)=>{const b=make("button",label,cls);b.type="button";b.onclick=fn;return b};
const tabs=[];
function openRole(role){window.dalgomReleaseDepartment?.();if(room.open)room.close();if(window.dalgomOpenRole)window.dalgomOpenRole(role);else oldButtons[role]?.click()}
function open(d){if(d.id!=="board"&&window.dalgomOpenRole){if(room.open)room.close();window.dalgomOpenRole(d.members[0]);tabs.forEach(b=>b.dataset.active=String(b.dataset.department===d.id));return}window.dalgomCloseRole?.();dept=d;tabs.forEach(b=>b.dataset.active=String(b.dataset.department===d.id));if(d.members.length>1)window.dalgomGatherDepartment?.(d.members);else window.dalgomReleaseDepartment?.();render();if(!room.open)room.show()}
room.addEventListener("close",()=>{if(room.open)return;window.dalgomReleaseDepartment?.();tabs.forEach(b=>b.dataset.active="false")});
for(const d of departments){const b=btn("",()=>open(d),"department-tab");b.dataset.department=d.id;b.dataset.bear="dept-"+d.id;const i=make("span",d.icon,"bear-icon"),n=make("span",d.name,"bear-name");b.append(i,n);nav.append(b);tabs.push(b)}
const board=btn("",()=>open({id:"board",icon:"🗂️",name:"Bàn giao việc",members:[],roles:[],summary:"Một yêu cầu → kết quả các phòng → chủ quán duyệt."}),"department-tab");board.dataset.department="board";board.dataset.bear="dept-board";board.append(make("span","🗂️","bear-icon"),make("span","Bàn giao việc","bear-name"));nav.append(board);tabs.push(board);
const bulk=btn("",()=>{if(room.open)room.close();window.dalgomOpenFrame?.("bulk")},"department-tab");bulk.dataset.bear="bulk";bulk.append(make("span","🖼️","bear-icon"),make("span","Ảnh hàng loạt","bear-name"));nav.append(bulk);
const feed=btn("",()=>{if(room.open)room.close();window.dalgomOpenFrame?.("library")},"department-tab");feed.dataset.bear="library";feed.append(make("span","📚","bear-icon"),make("span","Kho tư liệu","bear-name"));if(oldButtons.team)oldButtons.team.after(feed);else nav.prepend(feed);
function persist(){return save(jobsKey,jobs.slice(0,20))}
function current(){return jobs.find(j=>j.id===active)}
function fileFor(j){return "# "+j.title+"\nNgày: "+j.date+"\nTrạng thái: "+j.status+"\n\n## Yêu cầu\n"+j.question+"\n\n"+Object.entries(j.outputs).map(([k,v])=>"## "+k+"\n"+v).join("\n\n")}
function download(j){const blob=new Blob([fileFor(j)],{type:"text/markdown;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="dalgom-"+j.id+".md";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
const normalize=t=>t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function codeCheck(draft){const errors=[];if(!draft.trim())errors.push("Bản nháp trống");if(/\b(re nhat|sale soc|chay hang)\b/.test(normalize(draft)))errors.push("Có cụm từ quảng cáo cần xác minh: rẻ nhất, sale sốc hoặc cháy hàng.");return errors}
async function runStep(j,step){
 if(busy)return;busy=true;j.error="";j.status="Đang xử lý: "+step;persist();render();
 try{
   const roles={"Nghiên cứu":"insight","Nội dung":"viet","Kiểm duyệt":"kiem","Sửa nội dung":"viet"},role=roles[step];
   const rules=read(ruleKey,[]),context=JSON.stringify({rules,job:j.question,outputs:j.outputs}).slice(0,11000);
   let q=j.question;
   if(step==="Nghiên cứu")q+="\nGiao brief nghiên cứu ngắn, ưu tiên nguồn có ngày; không có dữ liệu ghi chưa rõ. Không viết bài thay phòng nội dung.";
   if(step==="Nội dung")q+="\nDựa vào brief đã bàn giao, giao caption/kịch bản cụ thể và đề xuất hình ảnh nếu cần. Ghi chờ duyệt. Không tự đặt giá, thành phần, khuyến mãi.";
   if(step==="Sửa nội dung")q+="\nSửa đúng các lỗi phòng kiểm đã nêu trong bản nháp, giữ phần khác. Giao bản hoàn chỉnh chờ duyệt.";
   if(step==="Kiểm duyệt"){
      const errors=codeCheck(j.outputs["Nội dung"]||"");
      j.outputs["Kiểm quy tắc"]=errors.length?"KHÔNG ĐẠT\n"+errors.join("\n"):"ĐẠT kiểm tra cơ bản (không thay thế kiểm AI).";
      if(errors.length){j.status=j.revisions>=2?"Cần người xem":"Cần sửa";return}
      q="Chỉ kiểm bản Nội dung đã bàn giao theo nội quy; không viết lại. Dòng đầu phải đúng một trong: ĐẠT, KHÔNG ĐẠT, CẦN NGƯỜI XEM. Nêu lỗi và cách sửa. Kiểm chứng dữ kiện, không giả vờ kiểm nguồn chưa truy cập.";
   }
   const answer=await window.dalgomAsk(role,q,{context,skill:step==="Nghiên cứu"?"customer-research":step==="Kiểm duyệt"?"copy-editing":"copywriting"});
   if(step==="Sửa nội dung"){j.outputs["Bản nháp trước "+(j.revisions+1)]=j.outputs["Nội dung"];j.outputs["Nội dung"]=answer;j.revisions++;delete j.outputs["Kiểm duyệt"];delete j.outputs["Kiểm quy tắc"];j.status="Chờ kiểm duyệt"}
   else{j.outputs[step]=answer;if(step==="Nghiên cứu")j.status="Chờ phòng Nội dung";if(step==="Nội dung")j.status="Chờ kiểm duyệt";if(step==="Kiểm duyệt")j.status=/^(\*\*)?ĐẠT(\*\*)?[\s:.\-—]*$/i.test(answer.trim().split("\n")[0])?"Chờ chủ quán duyệt":j.revisions>=2?"Cần người xem":"Cần sửa"}
 }catch(e){j.error=e.message;j.status="Chưa hoàn thành · có thể thử lại"}
 finally{busy=false;if(!persist())j.error=(j.error||"")+" Không lưu được trên thiết bị.";render()}
}
function render(){
 if(!dept)return;room.replaceChildren();const head=make("header"),t=make("h2",dept.icon+" "+dept.name);head.append(t,btn("Đóng",()=>room.close()));room.append(head,make("p",dept.summary,"dept-note"));
 if(dept.members.length){const row=make("div",undefined,"group-actions");dept.members.forEach((id,i)=>row.append(btn(dept.roles[i],()=>openRole(id))));row.append(btn("Hỏi đội",()=>openRole("team")));room.append(row);const gather=btn("Tập hợp tại quán",()=>{const ok=window.dalgomGatherDepartment?.(dept.members);gather.textContent=ok?"Đang tập hợp":"Chưa có điểm tập hợp phù hợp"});if(dept.members.length>1)room.append(gather)}
 const form=make("div",undefined,"dept-card");form.append(make("h3","Giao việc xuyên phòng"));const ta=make("textarea");ta.rows=3;ta.maxLength=4000;ta.placeholder="Ví dụ: Viết bài Matcha Sakura cho nhóm khách trẻ…";form.append(ta,btn("Tạo phiếu việc",()=>{const q=ta.value.trim();if(!q||busy)return;const j={id:Date.now().toString(36),date:new Date().toLocaleDateString("vi-VN"),title:q.slice(0,80),question:q,status:"Chờ nghiên cứu",outputs:{},revisions:0,error:""};jobs.unshift(j);active=j.id;persist();render()},"primary"));room.append(form);
 if(jobs.length){const sel=make("select");for(const j of jobs){const o=make("option",j.title);o.value=j.id;sel.append(o)}sel.value=active;sel.disabled=busy;sel.onchange=()=>{active=sel.value;render()};room.append(sel)}
 const j=current();if(j){const box=make("div",undefined,"dept-card"),steps=make("div",undefined,"steps");const labels=["Nghiên cứu","Nội dung","Kiểm duyệt","Chủ quán"];for(const [i,k] of labels.entries())steps.append(make("span",k,j.status==="Đã duyệt"||j.outputs[k]&&!(k==="Kiểm duyệt"&&j.status!=="Chờ chủ quán duyệt")?"done":i===0&&!j.outputs["Nghiên cứu"]||i===1&&j.outputs["Nghiên cứu"]&&!j.outputs["Nội dung"]||i===2&&j.outputs["Nội dung"]&&j.status!=="Chờ chủ quán duyệt"||i===3&&j.status==="Chờ chủ quán duyệt"?"current":""));
 box.append(make("h3",j.title),steps,make("p",j.status,"dept-status"));
 if(j.error)box.append(make("p",j.error,"dept-status"));
 if(!busy&&j.status!=="Đã duyệt"&&j.status!=="Bỏ"){
   let next=!j.outputs["Nghiên cứu"]?"Nghiên cứu":!j.outputs["Nội dung"]?"Nội dung":j.status==="Cần sửa"&&j.revisions<2?"Sửa nội dung":!j.outputs["Kiểm duyệt"]&&j.status!=="Cần người xem"?"Kiểm duyệt":null;
   if(next)box.append(btn("Chạy phòng · "+next,()=>runStep(j,next),"primary"));
   if(j.status==="Chờ chủ quán duyệt")box.append(btn("Tôi duyệt bản nháp",()=>{j.status="Đã duyệt";persist();render()},"primary"));
   if(j.status==="Chờ chủ quán duyệt"||j.status==="Cần người xem"||j.status==="Cần sửa"){const feedback=make("textarea");feedback.rows=2;feedback.placeholder="Góp ý cụ thể, sẽ lưu thành ghi chú cho lần sau";box.append(feedback,btn("Lưu góp ý & yêu cầu sửa",()=>{if(!feedback.value.trim()||j.revisions>=2)return;const rules=read(ruleKey,[]);rules.push({date:new Date().toISOString().slice(0,10),text:feedback.value.trim()});save(ruleKey,rules.slice(-40));j.outputs["Góp ý chủ quán"]=feedback.value.trim();j.status="Cần sửa";persist();render()}))}
 }
 for(const [k,v] of Object.entries(j.outputs)){const d=make("details");d.append(make("summary",k),make("div",v,"dept-output"));if(k==="Nội dung"||k==="Kiểm duyệt")d.open=true;box.append(d)}
 box.append(btn("Xuất phiếu việc (.md)",()=>download(j)));room.append(box)}
 const details=make("details");details.append(make("summary","Nội quy & tư liệu dùng chung"));const facts=make("textarea");facts.rows=4;facts.maxLength=10000;facts.value=read(factsKey,{}).text||"";facts.placeholder="Thông tin đã xác nhận của quán, menu, khách, phong cách, điều cấm…";const status=make("p","","dept-status");details.append(facts,btn("Lưu tư liệu",()=>{status.textContent=save(factsKey,{...read(factsKey,{}),text:facts.value})?"Đã lưu trên thiết bị.":"Chưa lưu được."}),status,make("p","Không tự đăng, không chi tiền, không bịa dữ liệu. Phòng kiểm chỉ đọc. Mỗi bước AI dùng một lượt Cloudflare. Phiếu việc và góp ý lưu trên trình duyệt; không đưa bí mật hoặc dữ liệu cá nhân vào AI miễn phí.","dept-note"));room.append(details)
}
});})();