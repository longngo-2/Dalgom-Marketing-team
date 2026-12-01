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
 dialog.innerHTML='<form style="display:grid;gap:10px"><b>Giao việc theo skill</b><label>Chọn kỹ năng <select></select></label><label>Việc cần làm<textarea required rows="3" style="width:98%"></textarea></label><details><summary>Tư liệu quán trên thiết bị này</summary><label>Thông tin quán<textarea class="facts" rows="3" style="width:98%"></textarea></label><label>Ảnh tham khảo <input type="file" accept="image/*"></label><img alt="" hidden style="max-width:95%;max-height:130px"><button type="button" class="save">Lưu tư liệu</button></details><button>Tạo brief</button><textarea hidden readonly rows="7" aria-label="Brief"></textarea><button type="button" hidden class="copy">Sao chép sang ChatGPT</button><span role="status"></span><button type="button" class="close">Đóng</button></form>';
 document.body.append(dialog);
 const $=s=>dialog.querySelector(s), picker=$('select'), out=$('[readonly]'),status=$('[role=status]'), photo=$('img');
 const choices=bearSkills[id]||[];
 for(const k of [...new Set([...choices,...Object.keys(labels)])])picker.add(new Option(labels[k],k));
 let saved={};try{saved=JSON.parse(localStorage.getItem('dalgom-shop-material')||'{}')}catch{}
 $('.facts').value=saved.text||'';if(saved.image){photo.src=saved.image;photo.hidden=false}
 $('input').onchange=async()=>{const file=$('input').files[0];if(!file)return;try{const img=await createImageBitmap(file),ratio=Math.min(1,720/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=img.width*ratio;c.height=img.height*ratio;c.getContext('2d').drawImage(img,0,0,c.width,c.height);photo.src=c.toDataURL('image/jpeg',.78);photo.hidden=false;img.close()}catch{status.textContent='Chưa đọc được ảnh này.'}};
 $('.save').onclick=()=>{try{localStorage.setItem('dalgom-shop-material',JSON.stringify({text:$('.facts').value,image:photo.hidden?'':photo.src}));status.textContent='Đã lưu tư liệu trên thiết bị.'}catch{status.textContent='Thiết bị chưa lưu được tư liệu.'}};
 $('form').onsubmit=async e=>{e.preventDefault();try{const res=await fetch('/api/marketing-skill/'+picker.value);if(!res.ok||!res.headers.get('content-type')?.includes('application/json'))throw Error();const data=await res.json();out.value=['Bạn là gấu phụ trách '+labels[picker.value]+' của Dalgom Coffee. Trả lời bằng tiếng Việt, thực hiện yêu cầu dựa trên dữ kiện quán cung cấp.',data.context,'Hướng dẫn kỹ năng',data.skill,'Dữ kiện quán', $('.facts').value,'Yêu cầu', $('textarea').value].join('\n\n');out.hidden=false;$('.copy').hidden=false;status.textContent=photo.hidden?'Brief đã sẵn sàng.':'Khi dùng brief trong ChatGPT, đính kèm ảnh tham khảo.'}catch{status.textContent='Không tải được skill. Kiểm tra kết nối và phiên đăng nhập.'}};
 $('.copy').onclick=async()=>{try{await navigator.clipboard.writeText(out.value);status.textContent='Đã sao chép brief.'}catch{out.focus();out.select();status.textContent='Đã chọn brief để sao chép.'}};
 $('.close').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.showModal();
}