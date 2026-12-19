(() => {
  const btn = document.getElementById('paper-push');
  const note = document.getElementById('paper-push-note');
  if (!btn || !note || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
  const standalone = () => navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;
  const needsHome = /iPhone|iPad|iPod/.test(navigator.userAgent) && !standalone();
  if (needsHome) {
    note.textContent='Muốn nhận thông báo trên iPhone, mở Gấu từ biểu tượng trên màn hình chính.';
    return;
  }
  const KEY='dalgom-paper-push-choice-v1';
  const remember = val => {try{localStorage.setItem(KEY,val);}catch{}};
  const picked = () => {try{return localStorage.getItem(KEY);}catch{return null}};
  let cfg, reg, existing, busy=false;
  const paint = () => {
    btn.disabled = busy;
    btn.setAttribute('aria-pressed',existing?'true':'false');
    btn.textContent = existing ? 'Tắt thông báo Báo' : 'Bật thông báo Báo';
  };
  const keyArray = x => Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-x.length%4)%4)), c=>c.charCodeAt(0));
  const send = async (method, obj) => {
    const res = await fetch('/api/insight/push-subscription',{method, credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':cfg.csrf},body:JSON.stringify(obj)});
    if(!res.ok) throw Error('not-saved');
  };
  btn.addEventListener('click',async () => {
    if(!cfg || !reg || busy) return;
    busy=true;paint(); note.textContent='';
    try {
      if(existing) {
        const ep=existing.endpoint;
        if(!await existing.unsubscribe()) throw Error('unsubscribe');
        existing=null;remember('off');
        await send('DELETE',{endpoint:ep});
        note.textContent='Đã tắt thông báo Báo trên thiết bị này.';
      } else {
        // On iOS this must begin inside the click, before any asynchronous work.
        const permission = await Notification.requestPermission();
        if(permission!=='granted') {
          note.textContent='Chưa được cấp quyền. Bạn có thể mở Cài đặt → Thông báo trên thiết bị.';
          return;
        }
        const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyArray(cfg.public_key)});
        try {await send('POST',sub.toJSON());}
        catch(e){await sub.unsubscribe().catch(()=>{});throw e;}
        existing=sub;remember('on');
        note.textContent='Đã bật thông báo số Báo và báo cáo quán mới.';
      }
    } catch {note.textContent='Chưa lưu được cài đặt thông báo. Thử lại sau.';}
    finally{busy=false;paint();}
  });
  (async () => {
    try {
      const response=await fetch('/api/insight/push-config',{credentials:'same-origin'});
      if(!response.ok)return;
      cfg=await response.json();
      if(!cfg.enabled || !cfg.csrf || !cfg.public_key)return;
      reg=await navigator.serviceWorker.ready;
      existing=await reg.pushManager.getSubscription();
      if(picked()==='off' && existing) {
        await existing.unsubscribe().catch(()=>{});
        existing=null;
      }
      btn.hidden=false; paint();
      if(existing && Notification.permission==='granted'){
        await send('POST',existing.toJSON());
        note.textContent='Đã bật thông báo Báo trên thiết bị này.';
      }
    } catch {
      if(reg)note.textContent='Chưa đồng bộ được thông báo trên thiết bị này.';
    }
  })();
})();
