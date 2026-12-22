self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));

// Only the app entry gets the local waiting screen. Never store private HTML or APIs.
function waitingScreen() {
  const html = `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Đang mở Gấu · dalgom coffee</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:22px;background:#f5e8da;color:#56382c;font:16px/1.5 system-ui}main{width:min(100%,370px);background:#fffdf9;border-radius:24px;text-align:center;padding:28px}small{letter-spacing:.08em}h1{font-size:1.35rem;margin:8px 0}p{margin:0 0 12px}button{border:0;border-radius:10px;background:#962e40;color:white;padding:9px 16px;font:inherit}
</style></head><body><main><small>dalgom coffee</small><h1>Đang mở Gấu</h1>
<p id="status" role="status">Đang kết nối lại. Gấu sẽ tự mở, bạn không cần tải lại trang.</p>
<button id="retry" hidden type="button">Thử lại</button></main>
<script>
const status=document.getElementById('status'), retry=document.getElementById('retry');
let active=false;
async function resume(){
  if(active)return;
  active=true;retry.hidden=true;
  status.textContent='Đang kết nối lại. Gấu sẽ tự mở, bạn không cần tải lại trang.';
  for(let i=0;i<12;i++){
    await new Promise(resolve=>setTimeout(resolve,i===0?1800:5500));
    let timer;
    try {
      const controller=new AbortController();
      timer=setTimeout(()=>controller.abort(),5000);
      const res=await fetch('/gau-ready',{method:'HEAD',cache:'no-store',credentials:'omit',signal:controller.signal});
      if(res.status===204 && res.headers.get('X-Gau-Origin')==='1'){location.reload();return;}
    }catch{}finally{clearTimeout(timer);}
    if(!navigator.onLine)break;
  }
  status.textContent=navigator.onLine?'Gấu chưa kết nối được. Bạn có thể thử lại.':'Chưa có mạng. Gấu sẽ kết nối lại khi có mạng.';
  retry.hidden=false;active=false;
}
retry.addEventListener('click',resume);
window.addEventListener('online',resume);
resume();
</script></body></html>`;
  return new Response(html,{headers:{
    'Content-Type':'text/html; charset=utf-8',
    'Cache-Control':'no-store',
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'"
  }});
}

self.addEventListener('fetch',event=>{
  const req=event.request, url=new URL(req.url);
  if(req.mode!=='navigate'||req.method!=='GET'||url.origin!==self.location.origin||url.pathname!=='/')return;
  const network=fetch(req).then(response=>{
    // A redirect may be opaque here. Always preserve the normal sign-in flow.
    if(response.type==='opaqueredirect'||response.headers.get('X-Gau-Origin')==='1')return response;
    return waitingScreen();
  }).catch(waitingScreen);
  event.waitUntil(network.then(()=>{}));
  event.respondWith(new Promise(resolve=>{
    const timer=setTimeout(()=>resolve(waitingScreen()),1800);
    network.then(response=>{clearTimeout(timer);resolve(response);});
  }));
});
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data?.json() || {}; } catch {}
  const sales = data.url === '/?paper=revenue#bao';
  const update = data.url === '/#dao' && typeof data.tag==='string' && /^gau-update-[0-9a-f]{40}$/.test(data.tag);
  const url = update ? '/#dao' : sales ? '/?paper=revenue#bao' : '/#bao';
  const tag = typeof data.tag==='string' && (/^(gau-(paper|sales)-\d{4}-\d{2}-\d{2}|gau-update-[0-9a-f]{40})$/.test(data.tag)) ? data.tag : 'gau-bao';
  event.waitUntil(self.registration.showNotification(
    update ? 'Gấu có bản cập nhật mới' : sales ? 'Báo cáo mới đã lên' : 'Báo mới đã lên',
    {body: update ? 'Mở Gấu để dùng bản cập nhật mới nhất.' : sales ? 'Mở Gấu để đọc báo cáo đã đối chiếu.' : 'Mở tab Báo để đọc số mới của dalgom coffee.',
      icon:'/icon-192.png', tag, data:{url}}
  ));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = event.notification.data?.url;
  const url = target === '/#dao' ? '/#dao' : target === '/?paper=revenue#bao' ? '/?paper=revenue#bao' : '/#bao';
  event.waitUntil((async () => {
    const target = new URL(url, self.location.origin).href;
    const windows = await self.clients.matchAll({type:'window', includeUncontrolled:true});
    for(const client of windows) {
      if(!client.url.startsWith(self.location.origin+'/')) continue;
      try {
        const shown = client.url===target ? client : await client.navigate(target);
        if(shown) return await shown.focus();
      } catch {}
    }
    return self.clients.openWindow(target);
  })());
});

self.addEventListener('message',e=>{if(e.data==='gau-update-push-ready')e.ports[0]?.postMessage(true);});
