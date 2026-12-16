const bearSkills = {
 truong: ['marketing-plan','product-marketing','offers','marketing-ideas','events'],
 viet: ['copywriting','social','content-strategy','video'],
 hoa: ['image','ad-creative','video'],
 insight: ['customer-research','competitor-profiling','marketing-psychology'],
 truc: ['community-marketing','referrals','influencer-marketing'],
 kiem: ['copy-editing','product-marketing'],
 ads: ['ads','ad-creative','offers','marketing-loops'],
 so: ['analytics','marketing-loops']
};
const labels = {'marketing-plan':'Kế hoạch marketing','product-marketing':'Định vị món','offers':'Ưu đãi','marketing-ideas':'Ý tưởng','events':'Sự kiện','copywriting':'Viết bài','social':'Mạng xã hội','content-strategy':'Chiến lược nội dung','video':'Kịch bản video','image':'Thiết kế ảnh','ad-creative':'Mẫu quảng cáo','customer-research':'Nghiên cứu khách','competitor-profiling':'Phân tích đối thủ','marketing-psychology':'Tâm lý khách','community-marketing':'Cộng đồng','referrals':'Giới thiệu bạn bè','influencer-marketing':'Hợp tác creator','copy-editing':'Biên tập','ads':'Quảng cáo','marketing-loops':'Tăng trưởng','analytics':'Đo hiệu quả'};
window.skillButton = function(id) {
 const button=document.createElement('button');
 button.type='button';button.textContent='Giao việc theo skill';
 button.onclick=()=>openSkill(id);
 return button;
};
function openSkill(id) {
 const dialog=document.createElement('dialog');
 dialog.style.cssText='box-sizing:border-box;width:min(94vw,520px);max-height:86dvh;overflow:auto;border:1px solid #c9ad96;border-radius:18px;padding:18px;background:#fffaf3;color:#543b32';
 dialog.innerHTML='<form style="display:grid;gap:10px"><b>Giao việc theo skill</b><label>Chọn kỹ năng <select></select></label><label>Việc cần làm<textarea required rows="3" style="width:98%"></textarea></label><details><summary>Tư liệu quán trên thiết bị này</summary><label>Thông tin quán<textarea class="facts" rows="3" style="width:98%"></textarea></label><label>Ảnh tham khảo <input type="file" accept="image/*"></label><img alt="" hidden style="max-width:95%;max-height:130px"><button type="button" class="save">Lưu tư liệu</button></details><button type="submit">Gửi Gấu thực hiện</button><textarea hidden readonly rows="7" aria-label="Kết quả"></textarea><button type="button" hidden class="copy">Sao chép kết quả</button><span role="status"></span><button type="button" class="close">Đóng</button></form>';
 document.body.append(dialog);
 const $=s=>dialog.querySelector(s), picker=$('select'), out=$('[readonly]'),status=$('[role=status]'), photo=$('img');
 const choices=bearSkills[id]||[];
 for(const k of [...new Set([...choices,...Object.keys(labels)])])picker.add(new Option(labels[k],k));
 let saved={};try{saved=JSON.parse(localStorage.getItem('dalgom-shop-material')||'{}')}catch{}
 $('.facts').value=saved.text||'';if(saved.image){photo.src=saved.image;photo.hidden=false}
 $('input').onchange=async()=>{const file=$('input').files[0];if(!file)return;try{const img=await createImageBitmap(file),ratio=Math.min(1,720/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=img.width*ratio;c.height=img.height*ratio;c.getContext('2d').drawImage(img,0,0,c.width,c.height);photo.src=c.toDataURL('image/jpeg',.78);photo.hidden=false;img.close()}catch{status.textContent='Chưa đọc được ảnh này.'}};
 $('.save').onclick=()=>{try{localStorage.setItem('dalgom-shop-material',JSON.stringify({text:$('.facts').value,image:photo.hidden?'':photo.src}));status.textContent='Đã lưu tư liệu trên thiết bị.'}catch{status.textContent='Thiết bị chưa lưu được tư liệu.'}};
 $('form').onsubmit=async e=>{e.preventDefault();const btn=$('button[type=submit]');if(btn.disabled)return;btn.disabled=true;status.textContent='Gấu đang làm việc…';out.hidden=true;$('.copy').hidden=true;try{const q=$('textarea').value.trim();if(!q)throw Error('Nhập yêu cầu.');out.value=await window.dalgomAsk(id,q,{skill:picker.value,context:$('.facts').value,image:photo.hidden?null:photo.src});out.hidden=false;$('.copy').hidden=false;status.textContent='Hoàn thành. Kết quả ngay trong dalgom coffee.'}catch(err){status.textContent=err.message}finally{btn.disabled=false}};
 $('.copy').onclick=async()=>{try{await navigator.clipboard.writeText(out.value);status.textContent='Đã sao chép kết quả.'}catch{out.focus();out.select();status.textContent='Đã chọn brief để sao chép.'}};
 $('.close').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.showModal();
}

document.addEventListener('DOMContentLoaded', () => {
  const nav = document.getElementById('agentTabs');
  if (!nav) return;
  const tab = document.createElement('button');
  tab.type = 'button';
  tab.innerHTML = '<span class="bear-icon" aria-hidden="true">💬</span><span class="bear-name">Hỏi đội Gấu</span>';tab.dataset.bear='team';
  nav.prepend(tab);
  const menu = Object.entries({
    'Iced Americano':45,'Peach Americano':50,'Coco Americano':50,'Cu Latte':55,'Caramel Macchiato':65,'Orange Americano':55,'Hazelnut Latte':55,'Coco Ice-Cream Latte':60,'Bạc sỉu':50,'Espresso đen đá':40,'Nâu đá':45,'Cà phê kem béo':55,'Trà quýt':60,'Trà thanh yên':55,'Trà lựu':55,'Nhài kem sữa':55,'Milo kem sữa':55,'Trà vải':55,'Matcha Latte Dâu':65,'Matcha Latte':60,'Matcha Caramel':65,'Soda thanh yên':55,'Soda vải':50,'Soda đào':50,'Smoothie xoài':65,'Smoothie bơ':65,'Smoothie dâu':65,'Original Croffle':55,'Salted Cheese Croffle':60,'Coconut Croffle':65,'Banana Croffle':65
  });
  const archive = [
    ['19/10/2026','Bài trở lại của dalgom coffee rủ hội bạn ghé quán và khám phá đồ uống, trong đó có smoothie.'],
    ['19/10/2026','Bài 20/10 mở bằng lời chúc và giải thích điều kiện ưu đãi cho nhóm bạn.'],
    ['11/06/2026','Bài xem chung T1–HLE hướng tới cộng đồng fan, mở bằng cặp đấu rồi mới tới hoạt động tại quán.'],
    ['10/06/2026','Bài combo văn phòng lấy giờ nghỉ và lựa chọn đồ uống làm trọng tâm.']
  ];
  const key='dalgom-team-room-v1';
  const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))||f}catch{return f}};
  const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
  const score=(a,b)=>norm(a).split(/\W+/).filter(w=>w.length>2&&norm(b).includes(w)).length;
  const dialog=document.createElement('dialog');
  dialog.setAttribute('aria-label','Hỏi đội gấu');dialog.className='dalgom-team-chat';
  const style=document.createElement('style');style.textContent=`.dalgom-team-chat[open]{display:grid;gap:13px;font:14px/1.55 system-ui;box-shadow:0 18px 80px #38271d44}.dalgom-team-chat::backdrop{background:#36251c55}.dalgom-team-chat header{padding-bottom:11px;border-bottom:1px solid #e3d3c2}.dalgom-team-chat header strong{font-size:19px;color:#8e3045}.dalgom-team-chat header button{width:34px;height:34px;border-radius:50%;background:#f0e4d5;color:#543b32;border:1px solid #d6bda5;cursor:pointer}.dalgom-team-chat [role=log]{display:grid;align-content:start;gap:10px;padding:3px 4px;min-height:100px}.dalgom-team-chat .team-message{margin:0;padding:11px 13px;background:#f3e8da;border-radius:12px;overflow-wrap:anywhere;white-space:pre-wrap}.dalgom-team-chat .team-message.mine{margin-left:12%;background:#e7d1b9}.dalgom-team-chat .team-message strong{display:block;font-size:11px;color:#8a5b4e;margin-bottom:4px}.dalgom-team-chat select,.dalgom-team-chat textarea{box-sizing:border-box;width:100%;border:1px solid #d1b8a0;border-radius:9px;padding:10px;background:#fffdf9;color:#543b32;font:inherit}.dalgom-team-chat textarea{resize:vertical;min-height:88px}.dalgom-team-chat button[type=submit]{min-height:44px;border:0;border-radius:10px;background:#962e40;color:white;font:650 14px system-ui;cursor:pointer}.dalgom-team-chat button[type=submit]:disabled{opacity:.6}.dalgom-team-chat [role=status]{color:#962e40;font-size:12px;min-height:16px}.dalgom-team-chat details{border-top:1px solid #e3d3c2;padding-top:8px}.dalgom-team-chat summary{cursor:pointer;color:#795f52}.dalgom-team-chat p{margin:0}.dalgom-team-chat [role=log] .failed{color:#8e3045;background:#f5e1dc}@media(max-width:600px){.dalgom-team-chat[open]{width:calc(100vw - 20px)!important;padding:13px!important;max-height:90dvh!important}.dalgom-team-chat [role=log]{max-height:38dvh!important}}`;document.head.append(style);
  dialog.style.cssText='border:1px solid #ccb9a9;border-radius:20px;width:min(94vw,560px);max-height:88dvh;box-sizing:border-box;background:#fffaf3;color:#50392d;padding:16px;overflow:auto';
  dialog.innerHTML='<header style="display:flex;justify-content:space-between;align-items:center"><strong>Hỏi đội gấu</strong><button type="button" aria-label="Đóng">✕</button></header><div role="log" aria-live="polite" style="max-height:43dvh;overflow:auto;white-space:pre-wrap"></div><form style="display:grid;gap:8px"><select aria-label="Chế độ"><option>Hỏi đội gấu</option><option>Lưu ý tưởng</option><option>Lưu thông tin quán</option><option>Lưu bài Facebook đã đăng</option></select><textarea required maxlength="6000" rows="3" aria-label="Tin nhắn" placeholder="Mình muốn viết bài về Matcha Caramel cho khách văn phòng…" style="font:inherit;padding:10px"></textarea><button type="submit">Gửi</button></form><small role="status"></small><p style="font-size:11px">Cloudflare xử lý trực tiếp. Không gửi thông tin cá nhân, mật khẩu hay dữ liệu nhạy cảm.</p><details><summary>Tư liệu đội gấu</summary><p>Menu và bài cũ của quán · ghi chú mới lưu trên thiết bị này</p><img src="/dalgom-menu.webp" alt="Menu dalgom coffee" style="width:100%"><div class="sources"></div></details>';
  document.body.append(dialog);
  const $=s=>dialog.querySelector(s),log=$('[role=log]'),input=$('textarea');
  let state;
  function paint(){
    log.replaceChildren();
    for(const [who,msg] of state.chat){const p=document.createElement('p'),b=document.createElement('strong');p.className='team-message'+(who==='Bạn'?' mine':'')+(/^Gấu đang bận|^Đã hết hạn mức|^Chưa thực hiện được/.test(msg)?' failed':'');b.textContent=who;p.append(b,document.createTextNode(msg));log.append(p)}
    $('.sources').textContent=[...archive.map(x=>x.join(' · ')),...state.notes.map(n=>n.kind+' · '+n.text)].join('\n\n');
    $('.sources').style.whiteSpace='pre-wrap';log.scrollTop=log.scrollHeight;
  }
  tab.onclick=()=>{state=read(key,{chat:[],notes:[]});paint();dialog.showModal();input.focus()};
  $('header button').onclick=()=>dialog.close();
  function reply(q){
    const t=norm(q),material=read('dalgom-shop-material',{}),notes=[...state.notes];
    if(material.text)notes.unshift({kind:'Thông tin quán',text:material.text});
    const ranked=notes.slice().reverse().sort((a,b)=>score(q,b.text)-score(q,a.text));
    const prior=state.chat.filter(x=>x[0]==='Bạn').slice(-1)[0]?.[1]||'';
    const follow=/viet lai|ngan hon|tiep|them mot|doi giong/.test(t);
    const topic=q+(follow?' '+prior:'');
    const found=menu.filter(([name])=>norm(topic).includes(norm(name))).sort((a,b)=>b[0].length-a[0].length);
    const content=/content|caption|bai dang|viet bai|len bai|facebook|viet lai|ngan hon|kich ban/.test(norm(topic));
    if(content){
      const office=/van phong|deadline|cong so/.test(norm(topic)),fan=/fan|t1|hle|xem chung/.test(norm(topic));
      const note=ranked.find(n=>n.kind==='Lưu bài Facebook đã đăng');
      const dishes=found.length?found:menu.filter(([n])=>norm(note?.text||ranked[0]?.text||'').includes(norm(n))).slice(0,1);
      const dish=dishes[0]?.[0]||(office?'Coco Americano':fan?'Trà vải':'Matcha Caramel');
      const hook=office?'Chiều nay ai nhận gom đơn cho cả phòng? ☕':fan?'Tag người hay ngồi cạnh bạn mỗi lần cổ vũ T1 🐻':'Hẹn nhau ở nhà Gấu, bạn gọi món gì đầu tiên? 🐻';
      const body=office?'Gấu bỏ một phiếu cho '+dish+'. Rủ đồng nghiệp ghé 61 Nguyễn Hy Quang nghỉ một nhịp rồi mình quay lại bàn làm việc nha.':fan?'Lần tới gặp nhau ở nhà Gấu, thử gọi '+dish+' rồi kể tụi mình nghe pha thi đấu bạn nhớ nhất nhé.':'Lần tới ghé dalgom coffee, thử '+dish+' nhé. Đi cùng hội bạn thì gọi thêm một chiếc croffle để chia nhau nha!';
      const basis=archive[office?3:fan?2:0];
      const opener=note?.text.split(/\n|(?<=[!?])\s/)[0]?.trim();
      const usable=opener&&opener.length<130&&!/\d|tặng|giảm|ưu đãi|hôm nay|chỉ còn/i.test(opener)&&score(q,note.text)>0;
      return ['Gấu Viết · Gấu Kiểm', (usable?opener:hook)+'\n\n'+body+(t.includes('ngan')?'':'\n\n🐻 dalgom coffee | 달콤한 하루')+'\n\nGấu Kiểm · Món có trên menu. '+(usable?'Dùng câu mở từ bài Facebook bạn đã lưu.':'Tham khảo bài '+basis[0]+'. '+basis[1])];
    }
    if(/gia|bao nhieu|menu|thuc don|co mon/.test(t))return ['Gấu Trực Page',(found.length?found:menu.filter(([n])=>t.split(/\W+/).some(w=>w.length>2&&norm(n).includes(w)))).map(([n,p])=>n+' · '+p+'.000đ').join('\n')||'Bạn xem ảnh menu trong mục Tư liệu đội gấu. Gửi tên món để Gấu tra giá nhé.'];
    if(/y tuong|da luu|ghi chu/.test(t))return ['Gấu Trưởng',ranked.slice(0,5).map(n=>n.kind+' · '+n.text).join('\n')||'Bạn có thể chọn Lưu ý tưởng rồi gửi ý đầu tiên cho cả đội.'];
    if(/gio mo|dia chi|o dau/.test(t))return ['Gấu Trực Page','dalgom coffee · 61 Nguyễn Hy Quang, Đống Đa, Hà Nội. Hồ sơ quán ghi giờ mở cửa 7:00–23:00.'];
    if(/phan hoi|ti le|ty le|kpi|\d+\s*\/\s*\d+/.test(t)){const nums=q.match(/\d+/g)||[];return ['Gấu Số',/(\d+)\s*\/\s*(\d+)/.test(q)&&+nums[1]>0&&+nums[0]<=+nums[1]?'Tỷ lệ theo số bạn nhập là '+(100*nums[0]/nums[1]).toFixed(1)+'%.':'Gửi số đã trả lời / tổng bình luận cần trả lời, ví dụ 18/20, kèm chữ “tỷ lệ”.']}
    if(ranked[0]&&score(q,ranked[0].text)>0)return ['Gấu Insight','Trong tư liệu quán có ghi:\n'+ranked[0].text];
    return ['Gấu Trưởng','Gấu chưa có đủ dữ liệu để trả lời câu này. Bạn có thể gửi thêm dữ kiện ở mục Lưu thông tin quán, hoặc hỏi cụ thể về món, bài đăng hay số liệu phản hồi.'];
  }
  async function discuss(q){
    const context=JSON.stringify({menu,archive,notes:state.notes.slice(-20)});
    const history=state.chat.filter(([who,msg])=>who==="Bạn"||!/^Gấu đang bận|^Đã hết hạn mức|^Chưa thực hiện được|^Cloudflare đang giới hạn/.test(msg)).slice(-8).map(([who,msg])=>({role:who==="Bạn"?"user":"assistant",text:msg}));
    const msg=await window.dalgomAsk("team",q,{context,history});
    return ["Đội Gấu",msg];
  }
  $('form').onsubmit=async e=>{
    e.preventDefault();const q=input.value.trim(),kind=$('select').value;if(!q)return;
    const send=$('button[type=submit]'),status=$('[role=status]');if(send.disabled)return;
    let answer;send.disabled=true;
    try{
      if(kind==='Hỏi đội gấu'){
        send.textContent='Đội Gấu đang xử lý…';status.textContent='Đang gửi yêu cầu tới Cloudflare.';
        answer=await discuss(q);
      }else{
        state.notes.push({kind,text:q});answer=['Đội Gấu','Đã ghi vào tư liệu chung trên thiết bị này.'];
      }
      state.chat.push(['Bạn',q],answer);state.chat=state.chat.slice(-80);
      try{localStorage.setItem(key,JSON.stringify(state));status.textContent='Hoàn thành.'}catch{status.textContent='Bộ nhớ đầy. Nội dung mới chỉ còn trong phiên này.'}
      paint();input.value='';$('select').selectedIndex=0;
    }catch(err){status.textContent=err.message+' Nội dung vẫn giữ nguyên để bạn gửi lại.';input.focus()}
    finally{send.disabled=false;send.textContent='Gửi'}
  };
});
