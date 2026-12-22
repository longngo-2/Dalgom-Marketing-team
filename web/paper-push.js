(() => {
  const btn = document.getElementById('paper-push');
  const note = document.getElementById('paper-push-note');
  if (!btn || !note) return;
  const standalone = () => navigator.standalone || window.matchMedia?.('(display-mode: standalone)').matches;
  const needsHome = /iPhone|iPad|iPod/.test(navigator.userAgent) && !standalone();
  if (needsHome) {
    note.textContent='Muốn nhận thông báo trên iPhone, mở Gấu từ biểu tượng trên màn hình chính.';
    return;
  }
  if(!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    note.textContent='Thiết bị hoặc trình duyệt này chưa hỗ trợ thông báo Báo. Bạn vẫn xem số chưa đọc ở chấm đỏ trên nút Báo.';
    return;
  }
  const test=typeof document.createElement==='function'?document.createElement('button'):null;
  if(test) {
    test.type='button';test.textContent='Thử thông báo trên máy này';test.hidden=true;
    btn.after(test);
  }
  const KEY='dalgom-paper-push-choice-v1';
  const remember = val => {try{localStorage.setItem(KEY,val);}catch{}};
  const picked = () => {try{return localStorage.getItem(KEY);}catch{return null}};
  let cfg, reg, existing, busy=false;
  const paint = () => {
    btn.disabled = busy;
    btn.setAttribute('aria-pressed',existing?'true':'false');
    btn.textContent = existing ? 'Tắt thông báo Gấu' : 'Bật thông báo Gấu';
    if(test)test.hidden=!existing||typeof reg?.showNotification!=='function';
  };
  const keyArray = x => Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-x.length%4)%4)), c=>c.charCodeAt(0));
  async function supportsUpdate(){
    if(!reg?.active||typeof MessageChannel==='undefined')return false;
    return new Promise(resolve=>{const port=new MessageChannel();const timer=setTimeout(()=>{port.port1.close();resolve(false)},700);port.port1.onmessage=e=>{clearTimeout(timer);port.port1.close();resolve(e.data===true)};reg.active.postMessage('gau-update-push-ready',[port.port2]);});
  }
  const send = async (method, obj) => {
    if(method==='POST')obj={...obj,update_ready:await supportsUpdate()};
    const res = await fetch('/api/insight/push-subscription',{method, credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':cfg.csrf},body:JSON.stringify(obj)});
    if(!res.ok) throw Error('not-saved');
  };
  test?.addEventListener('click',async ()=>{
    if(!existing||!reg||Notification.permission!=='granted')return;
    test.disabled=true;
    try{
      await reg.showNotification('Thông báo thử từ Gấu',{
        body:'Máy này đã cho phép Gấu hiển thị thông báo.',icon:'/icon-192.png',
        tag:'gau-paper-device-test',data:{url:'/#bao'}});
      note.textContent='Đã gửi thông báo thử trên máy này. Số mới sẽ báo khi được xuất bản, không báo lại số cũ.';
    }catch{note.textContent='Máy chưa hiển thị được thông báo thử. Bạn kiểm tra quyền Thông báo và chế độ Tập trung nhé.';}
    finally{test.disabled=false;}
  });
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
        note.textContent='Đã bật thông báo bài báo, báo cáo và bản cập nhật Gấu.';
      }
    } catch {note.textContent='Chưa lưu được cài đặt thông báo. Thử lại sau.';}
    finally{busy=false;paint();}
  });
  (async () => {
    try {
      const response=await fetch('/api/insight/push-config',{credentials:'same-origin'});
      if(!response.ok){note.textContent='Chưa kiểm tra được thông báo. Bạn tải lại Gấu một lần nhé.';return;}
      cfg=await response.json();
      if(!cfg.enabled || !cfg.csrf || !cfg.public_key){note.textContent='Thông báo Báo chưa sẵn sàng trên thiết bị này.';return;}
      const ready=navigator.serviceWorker.ready;
      reg=typeof setTimeout==='function'?await Promise.race([ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('worker-wait')),8000))]):await ready;
      existing=await reg.pushManager.getSubscription();
      if(picked()==='off' && existing) {
        await existing.unsubscribe().catch(()=>{});
        existing=null;
      }
      btn.hidden=false; paint();
      if(existing && Notification.permission==='granted'){
        await send('POST',existing.toJSON());
        note.textContent='Đã bật thông báo Báo và cập nhật Gấu trên thiết bị này.';
      }
    } catch {
      note.textContent='Chưa đồng bộ được thông báo trên thiết bị này. Bạn tải lại Gấu rồi mở mục Báo nhé.';
    }
  })();
})();
