self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith(fetch(e.request).catch(()=>new Response('dalgom coffee cần Internet. Vui lòng kết nối lại.',{headers:{'Content-Type':'text/plain; charset=utf-8'}})));});
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data?.json() || {}; } catch {}
  const sales = data.url === '/?paper=revenue#bao';
  const url = sales ? '/?paper=revenue#bao' : '/#bao';
  const tag = typeof data.tag==='string' && /^gau-(paper|sales)-\d{4}-\d{2}-\d{2}$/.test(data.tag) ? data.tag : 'gau-bao';
  event.waitUntil(self.registration.showNotification(
    sales ? 'Báo cáo mới đã lên' : 'Báo mới đã lên',
    {body: sales ? 'Mở Gấu để đọc báo cáo đã đối chiếu.' : 'Mở tab Báo để đọc số mới của dalgom coffee.',
      icon:'/icon-192.png', tag, data:{url}}
  ));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = event.notification.data?.url === '/?paper=revenue#bao' ? '/?paper=revenue#bao' : '/#bao';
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
