// In-memory only. The server exposes aggregates behind the studio sign-in.
window.dalgomFabiReports=(()=>{
  let pending;
  return ()=>pending ||= window.dalgomJSON('/api/insight/fabi').then(data=>{
    if(data.available)window.SalesAnalysis.check(data.ledger);
    return data;
  }).catch(err=>{pending=null;throw err});
})();
// Private sales workspace. Persist normalized days only, never the workbook.
window.createSalesDesk=function({e,grid,box,btn,fold,drop,note}){
  const A=window.SalesAnalysis;
  const {dates,fmt,money,dec,signed,label,short,week,weekdays,move,span,total,period}=A;
  const sum=(a,fn)=>a.reduce((s,v)=>s+fn(v),0);
  const today=()=>new Date(Date.now()+25200000).toISOString().slice(0,10);
  const root=e('div','','ins-stack sales-desk');
  const trial=e('div','','ins-stack');
  const summary=e('div','','ins-stack');
  const status=e('div','','sales-status');
  status.setAttribute('role','status');
  const preview=e('div','','sales-preview');
  const chatBox=box('Hỏi Gấu Insight','','sales-chat');
  const log=e('div','','sales-log');
  log.setAttribute('aria-live','polite');
  const chatError=e('small','','sales-error');
  const storeStatus=e('small');
  let x=A.empty(), end, len=14, current, db, loading, loaded=false, busy=false, trail=[], pendingChat=false;
  let storedAtLoad, fabiLatest;
  const stateKey='dalgom-ledger-v2';
  const openDB=()=>new Promise((resolve,reject)=>{
    const request=indexedDB.open(stateKey,1);
    request.onupgradeneeded=()=>request.result.createObjectStore('desk');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  });
  const read=key=>new Promise((resolve,reject)=>{
    const q=db.transaction('desk').objectStore('desk').get(key);
    q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
  });
  const persist=(next,previous)=>new Promise((resolve,reject)=>{
    const tx=db.transaction('desk','readwrite'),s=tx.objectStore('desk');
    tx.onabort=()=>reject(tx.error);
    if(previous)s.put(previous,'previous');else s.delete('previous');
    s.put(next,'ledger');
    tx.oncomplete=()=>{storedAtLoad=JSON.stringify(next);resolve()};
  });
  async function api(url,body){
    const options={cache:'no-store',signal:AbortSignal.timeout(80000)};
    if(body){
      const auth=await fetch('/api/status',{cache:'no-store',signal:AbortSignal.timeout(15000)});
      if(!auth.ok){if(auth.status===401)window.dalgomSignIn?.();throw Error('Chưa xác nhận được phiên đăng nhập. Hãy thử lại.')}
      options.method='POST';options.headers={'X-CSRF-Token':(await auth.json()).csrf};
      if(body instanceof FormData)options.body=body;
      else{options.headers['Content-Type']='application/json';options.body=JSON.stringify(body)}
    }
    const response=await fetch('/api/insight/'+url,options);
    if(response.status===401||response.status===403)window.dalgomSignIn?.();
    const json=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(json.error||'Máy chủ chưa trả dữ liệu. Hãy thử lại.');
    return json;
  }
  function friendly(err){
    if(err.name==='AbortError'||err.name==='TimeoutError'||err.name==='TypeError')return 'Chưa nhận được phản hồi. Kiểm tra kết nối rồi thử lại.';
    return err.message||'Chưa hoàn thành. Dữ liệu cũ vẫn được giữ.';
  }
  const upload=box('Báo cáo FABi','','sales-upload');
  const picker=e('input');picker.type='file';picker.multiple=true;picker.accept='.xlsx';picker.hidden=true;picker.id='fabi-files';
  const pick=btn('Chọn Excel theo ngày hoặc tuần',()=>picker.click());
  pick.className='sales-drop';
  const hint=e('small','Chọn cùng lúc file doanh thu và mặt hàng (.xlsx) hoặc nhập từng file. Có thể kéo thả vào đây.');
  const fabiStatus=e('p','','fabi-range');
  const tools=fold('Lưu trữ, sao lưu và kết nối FABi');
  const reports=fold('Mở báo cáo gốc trên FABi');
  note(reports,'Chọn cùng một cửa hàng và cùng kỳ','Ở cả hai báo cáo, chọn “Xuất báo cáo theo cửa hàng đã chọn”. Mẫu B04 xuất theo ngày chỉ có doanh thu trước giảm giá.');
  const links=e('div','','ins-actions');
  for(const [name,url] of [['A01 · Tổng doanh thu','sale-summary'],['B04 · Mặt hàng','categories/item']]){
    const a=e('a',name+' ↗');a.href='https://fabi.ipos.vn/report/revenue/'+url;
    a.rel='noopener noreferrer';a.target='_blank';links.append(a);
  }
  reports.append(links);
  const controls=e('div','','ins-actions');
  const restore=e('input');restore.type='file';restore.accept='.json';restore.hidden=true;
  const undo=btn('Hoàn tác lần nhập cuối',async()=>{
    if(!db||busy)return;
    try{
      const prev=await read('previous');
      if(!prev||!confirm('Trở về số liệu ngay trước lần nhập vừa rồi?'))return;
      await persist(A.check(prev),null);x=prev;undo.hidden=true;preview.replaceChildren();
      chooseLatest();draw();status.textContent='Đã hoàn tác lần nhập cuối.';
    }catch(err){status.textContent=friendly(err)}
  });
  undo.hidden=true;
  const download=btn('Tải bản sao',()=>{
    const a=e('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(x)],{type:'application/json'}));
    a.download='dalgom-bao-cao-'+(dates(x).at(-1)||today())+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  });
  controls.append(download,btn('Nhập bản sao',()=>restore.click()),undo,restore);
  const guide='Chào iPOS, quán dalgom coffee muốn đồng bộ dữ liệu bán hàng vào webapp riêng. Xin xác nhận gói FABi của quán có API chỉ đọc hoặc xuất báo cáo tự động theo ngày không. Quán cần ngày giờ, mã hóa đơn ẩn danh, mã món, số lượng, doanh thu trước và sau giảm, kênh bán và trạng thái hủy. Nhờ gửi tài liệu tích hợp, quy trình cấp quyền, giới hạn và chi phí nếu có. Không cần tên hay số điện thoại khách.';
  const fabi=fold('Xin quyền đồng bộ tự động');
  note(fabi,'','Chưa có đồng bộ tự động. Có thể hỏi iPOS về quyền tích hợp. Không cung cấp mật khẩu, OTP hay token hỗ trợ.');
  const request=e('textarea');request.value=guide;request.readOnly=true;request.rows=5;request.setAttribute('aria-label','Nội dung hỏi iPOS');
  const copy=btn('Sao chép để gửi iPOS',async()=>{try{await navigator.clipboard.writeText(guide);copy.textContent='Đã sao chép'}catch{request.select()}});
  fabi.append(request,copy);
  const fabiLogin=e('a','Mở trang đăng nhập chính thức của FABi');
  fabiLogin.href='https://fabi.ipos.vn/login';fabiLogin.rel='noopener noreferrer';fabiLogin.target='_blank';
  tools.append(storeStatus,controls,e('small','Bản sao có số liệu riêng của quán. Giữ ở nơi an toàn để đổi máy hoặc khôi phục khi xóa dữ liệu trình duyệt.'),fabiLogin,fabi);
  upload.append(fabiStatus,pick,picker,hint,status,preview,reports,tools);
  function lock(v){
    busy=v;pick.disabled=v;undo.disabled=v;restore.disabled=v;
  }
  picker.onchange=()=>{const selected=[...picker.files];picker.value='';ingest(selected)};
  restore.onchange=()=>{const selected=[...restore.files];restore.value='';ingest(selected,true)};
  for(const ev of ['dragover','drop','dragleave'])upload.addEventListener(ev,event=>{
    event.preventDefault();event.stopPropagation();pick.classList.toggle('dragging',ev==='dragover');
    if(ev==='drop')ingest([...event.dataTransfer.files]);
  });
  async function ingest(files,backup=false){
    if(!files.length||busy)return;
    preview.replaceChildren();lock(true);
    try{
      if(!loaded)await init();
      if(files.length>2||files.some(f=>!f.name.toLowerCase().endsWith(backup?'.json':'.xlsx')))throw Error(backup?'Chọn bản sao JSON của Gấu.':'Chọn 1–2 file Excel .xlsx của FABi.');
      if(sum(files,f=>f.size)>24.9*1024*1024)throw Error('Tổng file cần nhỏ hơn 25 MB.');
      status.textContent='Đang đọc và đối chiếu từng ngày…';
      const form=new FormData();files.forEach(f=>form.append('files',f));
      const batch=A.check(backup?JSON.parse(await files[0].text()):await api('import',form));
      const ks=dates(batch),last=ks.at(-1);
      if(!ks.length||last>today())throw Error('File trống hoặc có ngày bán trong tương lai.');
      if(!backup){
        if(last===today()||x.days[last]?.partial)batch.days[last].partial=true;
        for(const k of ks.slice(0,-1))if(x.days[k]?.partial)batch.days[k].partial=false;
      }
      let proposed;
      const rows=e('div');
      const confirmBtn=btn('Lưu và phân tích',async()=>{
        if(busy)return;
        confirmBtn.disabled=true;lock(true);
        try{
          if(!db)throw Error('Trình duyệt đang chặn lưu trữ. Hãy bật lưu dữ liệu trang rồi nhập lại.');
          const stored=await read('ledger');
          if(JSON.stringify(stored)!==storedAtLoad)throw Error('Dữ liệu đã đổi trong tab khác. Tải lại trang trước khi nhập.');
          await persist(proposed.data,x);
          x=proposed.data;undo.hidden=false;preview.replaceChildren();
          chooseLatest();
          if(last===dates(x).at(-1)&&!x.days[last].partial){
            if(ks.length===1)len=1;
            else if(ks.length===7)len=7;
          }
          draw();
          status.textContent='Đã lưu '+ks.length+' ngày trên trình duyệt này. '+(x.days[last].partial?'Ngày '+short(last)+' chưa chốt, được tách khỏi so sánh.':'Phân tích đã cập nhật.');
        }catch(err){status.textContent=friendly(err)}
        finally{lock(false);confirmBtn.disabled=false}
      });
      confirmBtn.className='sales-primary';
      const toggle=e('label','','sales-toggle'),check=e('input');check.type='checkbox';check.checked=!batch.days[last].partial;
      toggle.append(check,' Đã chốt ca ngày '+label(last));
      const review=()=>{
        if(!backup)batch.days[last].partial=!check.checked;
        proposed=A.merge(x,batch);
        const {newDates,oldDates,same,stale,renamed}=proposed;
        rows.replaceChildren();
        note(rows,'',newDates.length+' ngày mới · '+oldDates.length+' ngày cập nhật · '+same.length+' ngày giống bản cũ.');
        if(oldDates.length)note(rows,'Sẽ thay số cũ',oldDates.slice(0,8).map(short).join(', ')+(oldDates.length>8?'…':'')+'. Không cộng trùng.');
        if(stale.length)note(rows,'Lệch báo cáo',stale.map(short).join(', ')+'. Bổ sung file còn lại cùng thời điểm. Nếu lưu, phần cũ bị lệch sẽ được gỡ khỏi các ngày này.');
        if(renamed.length)note(rows,'Mã món đổi tên',renamed.slice(0,4).join(', ')+'. Các ngày trước sẽ dùng tên mới.');
        const duplicate=!newDates.length&&!oldDates.length&&!renamed.length&&batch.hours.every(h=>x.hours.some(i=>JSON.stringify(i)===JSON.stringify(h)));
        confirmBtn.disabled=duplicate;
        confirmBtn.textContent=duplicate?'Đã có đủ số liệu':stale.length?'Thay ngày lệch và phân tích':'Lưu và phân tích';
      };
      check.onchange=review;
      const sCount=ks.filter(k=>batch.days[k].s).length,pCount=ks.filter(k=>batch.days[k].p).length;
      status.textContent=A.span(ks)+' · '+money(sum(ks,k=>total(batch.days[k])))+' thuần';
      preview.append(e('small','Doanh thu và hóa đơn '+sCount+'/'+ks.length+' ngày · Mặt hàng '+pCount+'/'+ks.length+' ngày'));
      if(!backup)preview.append(toggle);
      review();preview.append(rows);
      const buttons=e('div','','ins-actions');
      buttons.append(confirmBtn,btn('Hủy',()=>{if(!busy){preview.replaceChildren();status.textContent='Đã giữ nguyên dữ liệu.'}}));
      preview.append(buttons);
    }catch(err){preview.replaceChildren();status.textContent=err.name==='SyntaxError'?'Không đọc được bản sao JSON.':friendly(err)}
    finally{lock(false)}
  }
  function chooseLatest(){
    const all=dates(x);end=all.filter(d=>!x.days[d].partial).at(-1)||all.at(-1);
    if(all.length<14)len=1;else if(all.length<28||end===fabiLatest)len=7;else len=14;
  }
  function init(){
    if(loaded)return Promise.resolve();
    if(loading)return loading;
    loading=(async()=>{
      let previous;
      try{db=await openDB();previous=await read('ledger');undo.hidden=!(await read('previous'))}catch{db=null}
      storeStatus.textContent=db?'Số mới lưu trong trình duyệt này. File Excel được máy chủ đọc để đối chiếu rồi bỏ. Chưa tự đồng bộ giữa thiết bị.':'Trình duyệt chặn lưu trữ. Chỉ có thể xem bản gốc.';
      storedAtLoad=JSON.stringify(previous);
      x=A.check(previous||await api('ledger'));
      try{
        const source=await window.dalgomFabiReports();
        if(source.available){
          const batch=source.ledger,ks=dates(batch);
          // Existing user-entered closed days win conflicts. Never write to IndexedDB on load.
          const conflicts=previous?ks.filter(d=>{
            const local=previous.days[d],next=batch.days[d];
            if(!local||local.partial)return false;
            if(local.s&&local.s.some((v,i)=>v!==next.s[i]))return true;
            const entries=x=>Object.entries(x).sort(([a],[b])=>a.localeCompare(b));
            return local.p&&JSON.stringify(entries(local.p))!==JSON.stringify(entries(next.p));
          }):[];
          const incoming={...batch,days:{...batch.days},hours:batch.hours.filter(h=>!h.keys.some(d=>conflicts.includes(d)))};
          for(const d of conflicts)delete incoming.days[d];
          for(const k of Object.keys(incoming.days))incoming.days[k]={...incoming.days[k],partial:false};
          if(previous)incoming.catalog={...batch.catalog,...previous.catalog};
          x=A.merge(x,incoming).data;
          fabiLatest=ks.at(-1);
          fabiStatus.textContent='Báo cáo của quán · '+span(ks)+' · A01 và B04.'+
            (conflicts.length?' Giữ số đã chốt trên máy cho '+conflicts.length+' ngày khác báo cáo.':'')+' Chưa tự đồng bộ.';
        }else fabiStatus.hidden=true;
      }catch(err){fabiStatus.textContent='Chưa tải được báo cáo FABi mới. Giữ nguyên dữ liệu cũ.'}
      loaded=true;chooseLatest();draw();
    })().catch(err=>{status.textContent=friendly(err);loading=null;throw err});
    return loading;
  }
  window.dalgomWidgetSales=async()=>{
    await init();
    const date=dates(x).filter(d=>d<today()&&!x.days[d].partial&&x.days[d].s).at(-1);
    if(!date)return null;
    const row=x.days[date].s,before=x.days[move(date,-7)];
    const diff=before?.s&&!before.partial?A.change(row[0],before.s[0]):null;
    return {date,revenue:money(row[0]),orders:fmt(row[1])+' đơn',
      compare:diff?'So với cùng thứ tuần trước  '+diff:''};
  };
  function rangeLine(p){
    return [span(p.keys),money(p.rev),p.count===null?'–':fmt(p.count),money(p.aov)];
  }
  function hourText(h){
    const rev=sum(h.rows,r=>r[0]);
    if(!rev)return 'Chưa có doanh thu theo giờ.';
    const peak=h.rows.reduce((best,r,i)=>r[0]>h.rows[best][0]?i:best,0);
    const share=(l,r)=>dec(100*sum(h.rows.slice(l,r),row=>row[0])/rev)+'%';
    return 'Theo file '+span(h.keys)+', '+peak+'–'+(peak+1)+'h đứng đầu ('+money(h.rows[peak][0])+'). Trước 10h chiếm '+share(0,10)+', 12–17h chiếm '+share(12,17)+' doanh thu. Không suy ra giờ bán của từng món.';
  }
  function hourBlock(keys){
    // Only use whole exported blocks. Never apportion hours from monthly aggregates to a week.
    return x.hours.find(h=>h.keys.join()===keys.join())||x.hours[0];
  }
  function makeContext(question){
    if(!current)return 'Chưa có báo cáo bán hàng. Vẫn trả lời câu hỏi theo nội dung người dùng cung cấp.';
    const r=current,{a,b}=r;
    const lines=['Đơn vị tiền đồng. Số hóa đơn khác số khách. Vắng số liệu ghi –. File tổng hợp không có mã từng đơn, giá vốn, danh tính, lượt ghé, kênh bán hay giờ theo món.',
      'Kỳ hiện tại, doanh thu, hóa đơn, TB/đơn: '+rangeLine(b).join(' | '),
      'Đối chiếu: '+rangeLine(a).join(' | '),...r.summary,...r.productNotes,
      'Mốc thử do hệ thống gợi ý, chưa triển khai: '+r.actions.map(a=>a[0]).join('. ')];
    const all=dates(x), stats=period(x,all);
    lines.push('Tất cả ngày có file (gồm ngày chưa chốt) '+span(all)+' '+all.length+' ngày, thuần '+money(stats.rev)+', '+(stats.count===null?'thiếu hóa đơn':fmt(stats.count)+' hóa đơn'));
    const months=[...new Set(all.map(d=>d.slice(0,7)))];
    for(const m of months.slice(-12)){
      const days=all.filter(k=>k.startsWith(m)&&!x.days[k].partial);
      if(days.length){
        const q=period(x,days);
        lines.push(m+' ('+days.length+' ngày có file đã chốt): '+money(q.rev)+' · '+(q.count??'–')+' hóa đơn');
      }
    }
    const recent=all.filter(d=>x.days[d].partial);
    for(const k of recent.slice(-3))lines.push('Chưa chốt '+k+' · '+money(total(x.days[k]))+' · '+(x.days[k].s?.[1]??'–')+' đơn');
    const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
    const asks=clean(question+' '+trail.slice(-4).map(t=>t.text).join(' '));
    const rank=r=>[...new Set(clean(r.name).split(/\s+/))].filter(t=>t.length>=3&&asks.includes(t)).length;
    const add=line=>{if(lines.join('\n').length+line.length<16000)lines.push(line)};
    if(b.products){
      add('Nhóm và món, thứ tự cột: tên | SL cũ | SL mới | thuần cũ | thuần mới | SL/100 đơn cũ | SL/100 mới | chênh gross-net mới. Chỉ so khi đủ dữ liệu.');
      for(const row of r.groups.concat(r.items.slice().sort((a,b)=>rank(b)-rank(a)))){
        add([row.name,r.comparable?row.q0:'–',row.q1,r.comparable?row.n0:'–',row.n1,r.comparable?dec(row.f0):'–',dec(row.f1),row.discount].join('|'));
      }
      const matched=r.items.filter(t=>rank(t)>0).sort((a,b)=>rank(b)-rank(a)).slice(0,4);
      for(const it of matched)add(it.name+' số lượng từng ngày kèm ngày: '+a.keys.concat(b.keys).map(k=>short(k)+'='+(x.days[k]?.p?(x.days[k].p[it.id]?.[0]||0):'–')).join(' '));
    }
    if(stats.products){
      add('Lũy kế toàn bộ file gồm cả ngày chưa chốt. Tên, số lượng, doanh thu thuần');
      for(const row of [...stats.items.values()].sort((a,b)=>rank(b)-rank(a)))add([row.name,row.qty,row.net].join('|'));
    }
    const h=hourBlock(b.keys);
    if(h)add(hourText(h)+' Giờ bắt đầu=thuần/số đơn '+h.rows.map(([v,n],i)=>i+'='+v+'/'+n).join(', '));
    add('Theo ngày gần đây, ngày | thứ | doanh thu thuần | hóa đơn | trạng thái');
    for(const k of all.slice(-120).reverse())add([k,weekdays[week(k)],total(x.days[k]),x.days[k].s?.[1]??'–',x.days[k].partial?'chưa chốt':''].join('|'));
    return lines.join('\n').slice(0,16100);
  }
  const chatForm=e('form'),question=e('textarea');
  const chatScope=e('small');
  chatBox.append(chatScope);
  question.maxLength=5000;question.rows=2;question.placeholder='Hỏi bất cứ điều gì, hoặc hỏi tiếp câu vừa rồi…';question.setAttribute('aria-label','Câu hỏi cho Gấu Insight');
  const share=e('input');share.type='checkbox';share.checked=true;
  const toggle=e('label','','sales-toggle');toggle.append(share,' Dùng số bán');
  const submit=btn('Gửi',null);submit.className='sales-primary';submit.type='submit';
  const clear=btn('Hỏi mới',()=>{trail=[];log.replaceChildren();question.value='';chatError.textContent=''});
  const chatControls=e('div','','ins-actions');chatControls.append(toggle,clear,submit);
  const aiNotice=e('small','Khi gửi, Cloudflare AI nhận câu hỏi, hội thoại và số tổng hợp nếu chọn. Mỗi câu dùng một lượt AI.');
  chatForm.append(question,chatControls,aiNotice,chatError);
  chatBox.append(log,chatForm);
  const drawLog=()=>{
    log.replaceChildren();
    for(const row of trail) {
      const p=e('div','',row.role==='user'?'sales-me':'sales-bear');
      const message=row.role==='user'?e('p',row.text):window.dalgomAnswer(row.text);
      // Long replies stay intact in the conversation, including follow-ups.
      if(row.role==='assistant'&&row.text.trim().split(/\s+/).length>160){
        const blocks=[...message.children];
        let cut=0,words=0;
        while(cut<blocks.length&&words<80){
          words+=blocks[cut].textContent.trim().split(/\s+/).length;cut++;
        }
        while(cut>0&&/^(H3|H4|HR)$/.test(blocks[cut-1].tagName))cut--;
        if(cut>0&&cut<blocks.length){
          const tail=fold('Xem phần còn lại');tail.append(...blocks.slice(cut));message.append(tail);
        }
      }
      p.append(e('small',row.role==='user'?'Bạn':'Gấu Insight'),message);log.append(p);
    }
    if(log.lastElementChild)log.scrollTop=log.lastElementChild.offsetTop;
  };
  share.onchange=()=>{chatScope.hidden=!share.checked;trail=[];log.replaceChildren();chatError.textContent='Đã mở hội thoại mới.'};
  question.onkeydown=event=>{
    if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing&&window.innerWidth>700){event.preventDefault();chatForm.requestSubmit()}
  };
  chatForm.onsubmit=async event=>{
    event.preventDefault();const text=question.value.trim();if(!text||pendingChat)return;
    pendingChat=true;
    share.disabled=clear.disabled=submit.disabled=question.disabled=true;
    submit.textContent='Đang nghĩ…';chatError.textContent='';
    try{
      const payload={question:text,history:trail.slice(-10),analysis:share.checked?makeContext(text):''};
      const res=await api('discuss',payload);
      if(!res.answer)throw Error('Gấu chưa trả lời được, câu hỏi vẫn ở đây.');
      trail.push({role:'user',text},{role:'assistant',text:res.answer});
      trail=trail.slice(-20);question.value='';drawLog();
      log.scrollIntoView({block:'nearest'});
    }catch(err){chatError.textContent=friendly(err)+' Câu hỏi vẫn được giữ để gửi lại.'}
    finally{share.disabled=clear.disabled=submit.disabled=question.disabled=false;submit.textContent='Gửi';pendingChat=false}
  };
  function suggest(text){
    if(pendingChat)return;
    question.value=text;chatBox.scrollIntoView({block:'center',behavior:'smooth'});question.focus({preventScroll:true});
  }
  function results(r){
    const {a,b,ok,orders,comparable,groups,items}=r;
    const cards=e('div','','ins-stack');
    const trend=box('Doanh thu thay đổi ở đâu?');
    const fact=(node,name,value,extra='')=>{
      const line=e('div','','sales-fact');
      line.append(e('span',name),e('strong',value));
      if(extra)line.append(e('small',extra));
      node.append(line);
    };
    if(ok&&orders){
      fact(trend,'Số đơn · '+fmt(a.count)+' → '+fmt(b.count),signed(r.volume,money),'Tính theo giá trị đơn kỳ trước');
      fact(trend,'Chi tiêu mỗi đơn · '+money(a.aov)+' → '+money(b.aov),signed(r.delta-r.volume,money),'Tính trên '+fmt(b.count)+' đơn kỳ này');
      if(r.weak&&r.len>1)fact(trend,r.weak.name+' giảm nhiều nhất',signed(r.weak.dn,money),signed(r.weak.dq)+' đơn so với cùng thứ');
    }else if(ok)fact(trend,'Doanh thu thuần',signed(r.delta,money),'Thiếu số đơn để tách riêng ảnh hưởng của lượng đơn và giá trị đơn.');
    else r.summary.slice(0,2).forEach(t=>note(trend,'',t));
    if(ok&&r.summary.length){
      const more=fold('Xem phân tích chi tiết');
      for(const t of r.summary)note(more,'',t);
      trend.append(more);
    }
    const day=fold('Đối chiếu từng ngày và từng thứ');
    day.append(grid(['Kỳ','Thuần','Đơn','TB/đơn'],[rangeLine(a),rangeLine(b)]));
    if(ok)day.append(grid(['Cùng thứ','Thu cũ','Thu mới','Chênh thu','Chênh đơn'],r.dayDetails.map(d=>[d.name,money(d.before.rev),money(d.now.rev),signed(d.dn,money),orders?signed(d.dq):'–'])));
    const dayRow=d=>[weekdays[week(d)]+' '+short(d),x.days[d]?money(total(x.days[d])):'Thiếu',x.days[d]?.s?.[1]??'–'];
    day.append(grid(['Kỳ mới','Thuần','Đơn','Kỳ cũ','Thuần','Đơn'],b.keys.map((d,i)=>[...dayRow(d),...dayRow(a.keys[i])])));
    trend.append(day);
    const h=hourBlock(b.keys);
    if(h){
      const detail=fold('Khung giờ · '+span(h.keys));
      note(detail,'',hourText(h));
      if(h.keys.join()!==b.keys.join())note(detail,'Phạm vi','Số theo giờ được FABi gộp cả file. Không dùng để gán doanh thu theo giờ cho kỳ đang chọn.');
      detail.append(grid(['Giờ','Thuần','Hóa đơn','TB/đơn'],h.rows.map(([v,n],i)=>[i+'–'+(i+1)+'h',money(v),n,n?money(v/n):'–'])));
      trend.append(detail);
    }
    cards.append(trend);
    const prod=box('Biến động theo món');
    if(comparable&&(r.lost||r.winner)){
      for(const item of [r.lost,r.winner].filter(Boolean)){
        fact(prod,item.name,signed(item.dn,money),fmt(item.q0)+' → '+fmt(item.q1)+' phần'+
          (orders?' · '+dec(item.f0)+' → '+dec(item.f1)+' phần/100 đơn':''));
      }
      const more=fold('Phân tích nhóm món và khấu trừ');
      r.productNotes.forEach(t=>note(more,'',t));prod.append(more);
    }else for(const t of r.productNotes)note(prod,'',t);
    if(b.products){
      const metrics=row=>[row.name,comparable?row.q0:'–',row.q1,money(row.n1),comparable?signed(row.dn,money):'–',comparable?dec(row.f0):'–',dec(row.f1)];
      const cols=['Nhóm','SL cũ','SL mới','Thuần mới','Chênh thu','Cũ/100 đơn','Mới/100 đơn'];
      const g=fold('So sánh các nhóm món');g.append(grid(cols,groups.map(metrics)));prod.append(g);
      const table=e('div'),detail=e('div'),search=e('input');search.type='search';search.placeholder='Tìm tên món';search.setAttribute('aria-label',search.placeholder);
      const filter=drop('Nhóm bán hàng',[['','Tất cả nhóm'],...groups.map(t=>[t.id,t.name])],'',()=>paint());
      const order=drop('Sắp xếp',[['loss','Giảm nhiều nhất'],['gain','Tăng nhiều nhất'],['qty','Bán nhiều nhất'],['value','Doanh thu cao nhất']],comparable?'loss':'qty',()=>paint());
      const paint=()=>{
        const clean=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
        const rows=items.filter(t=>(!filter.value||t.group===filter.value)&&clean(t.name).includes(clean(search.value)));
        rows.sort((u,v)=>({loss:u.dn-v.dn,gain:v.dn-u.dn,qty:v.q1-u.q1,value:v.n1-u.n1})[order.value]);
        table.replaceChildren();detail.replaceChildren();
        if(!rows.length){table.append(e('small','Không tìm thấy món.'));return}
        
        note(detail,'',rows.length+' món · '+fmt(sum(rows,t=>t.q1))+' phần · '+money(sum(rows,t=>t.n1))+' thuần.');
        const itemsTable=grid(['Món',...cols.slice(1)],rows.map(metrics));
        itemsTable.querySelectorAll('tbody tr').forEach((tr,i)=>{
          const it=rows[i];
          const button=btn(it.name,()=>suggest('Phân tích riêng '+it.name+' trong kỳ đang xem. So số phần mỗi 100 hóa đơn với cả nhóm, tìm cách kiểm chứng và đề xuất một thử nghiệm cụ thể.'));
          button.className='sales-item';tr.cells[0].replaceChildren(button);
        });
        table.append(itemsTable);
      };
      search.oninput=paint;
      const filterbar=e('div','','ins-actions');filterbar.append(filter,order,search);
      prod.append(filterbar,detail,table,e('small','Chạm tên món để hỏi Gấu. SL là số lượng bán. Cột trên 100 đơn đo số phần, không phải tỷ lệ người mua.'));paint();
    }else note(prod,'Còn thiếu','Nhập file mặt hàng theo ngày cho đủ kỳ mới để xem số lượng và doanh thu từng món.');
    cards.append(prod);
    const full=fold('Toàn bộ dữ liệu đã nhập');
    const all=dates(x),p=period(x,all);
    full.append(grid(['Ngày có file','Thuần','Đơn','TB/đơn'],[[all.length,money(p.rev),p.count??'–',money(p.aov)]]));
    note(full,'',span(all)+' · tính cả ngày chưa chốt. Không trừ giá vốn. Trống nghĩa là thiếu dữ liệu, không thay bằng 0.');
    full.append(grid(['Ngày','Thuần','Đơn','Mặt hàng','Trạng thái'],all.reverse().map(d=>[label(d),money(total(x.days[d])),x.days[d].s?.[1]??'–',x.days[d].p?'Có':'Thiếu',x.days[d].partial?'Chưa chốt':'Đã nhập'])));
    cards.append(full);
    return cards;
  }
  function plan(brief){
    const node=box('Việc nên làm trước','','ins-private');
    const alternatives=fold('Các thử nghiệm khác');
    brief.actions.forEach(([title,detail,fact],i)=>{
      const section=e('div');
      section.append(e('strong',title));
      if(fact)section.append(e('div',fact,'sales-evidence'));
      const recommendation=e('p');
      const chunks=detail.split(/(Mục tiêu thử là [0-9.]+ đơn)/);
      chunks.forEach((t,i)=>recommendation.append(i===1?e('strong',t):document.createTextNode(t)));
      section.append(recommendation);(i===0?node:alternatives).append(section);
    });
    if(brief.actions.length>1)node.append(alternatives);
    if(!brief.actions.length)note(node,'','Chưa đủ dữ liệu để chốt thử nghiệm. Hãy bổ sung số hóa đơn cho hai kỳ.');
    node.append(btn('Hỏi Gấu về đề xuất này',()=>suggest('Ngoài các gợi ý đang thấy, hãy phản biện giả định quan trọng nhất, đưa một phương án ít tốn chi phí và cách biết mình đã sai.')));
    return node;
  }
  function draw(){
    const ks=dates(x);
    summary.replaceChildren();trial.replaceChildren();
    if(!ks.length){summary.append(box('Chưa có dữ liệu','Chọn báo cáo FABi ở trên để bắt đầu.'));return}
    const pickDate=e('input');pickDate.type='date';pickDate.value=end;pickDate.min=ks[0];pickDate.max=ks.at(-1);pickDate.setAttribute('aria-label','Ngày cuối kỳ');
    pickDate.onchange=()=>{if(pickDate.value&&pickDate.validity.valid){end=pickDate.value;draw()}};
    const length=drop('Kỳ phân tích',[['1','1 ngày'],['7','7 ngày'],['14','14 ngày'],['28','28 ngày']],String(len),v=>{len=Number(v);draw()});
    const controls=e('div','','ins-actions sales-filter');controls.append(length,e('small','đến'),pickDate);
    const brief=current=A.calculate(x,end,len),{a,b,ok}=brief;
    chatScope.textContent='Đang xem '+span(b.keys)+' · đổi kỳ ở bảng bên dưới.';
    const header=box('Số bán của quán','','sales-kpi');
    header.append(controls,e('small',span(b.keys)+' so với '+span(a.keys)+(len===1?' · cùng thứ tuần trước':'')));
    const metrics=e('div','','ins-metrics');
    for(const [name,v,prior,f] of [['Doanh thu thuần',b.rev,a.rev,money],['Hóa đơn',b.count,a.count,fmt],['TB mỗi đơn',b.aov,a.aov,money]]){
      const cell=e('div');cell.append(e('small',name),e('strong',v===null||!b.found.length?'–':f(v)));
      if(ok&&v!==null&&prior>0)cell.append(e('small',A.change(v,prior),v<prior?'sales-down':'sales-up'));
      metrics.append(cell);
    }
    header.append(metrics);
    const last=ks.at(-1);
    if(x.days[last].partial)note(header,'Chưa chốt '+short(last),money(total(x.days[last]))+(x.days[last].s?' · '+x.days[last].s[1]+' hóa đơn':'')+'. Nhập lại khi chốt ca để so sánh.');
    if(!b.complete||!a.complete)note(header,'Chú ý','Chưa đủ hai kỳ đã chốt. Số hiển thị chỉ tính những ngày có dữ liệu.');
    if(brief.len===1 && b.complete){
      const priors=[7,14,21,28].map(n=>move(end,-n)).filter(k=>x.days[k]&&!x.days[k].partial);
      if(priors.length>=2){
        const avg=sum(priors,d=>total(x.days[d]))/priors.length;
        note(header,'So cùng thứ',weekdays[week(end)]+' này '+signed(b.rev-avg,money)+' so với bình quân '+money(avg)+' của '+priors.length+' tuần trước. Dùng mốc này để kiểm tra xem một ngày bất thường có làm lệch so sánh tuần không.');
      }
    }
    summary.append(header,plan(brief),results(brief));
    trial.append(e('small','Số bán · '+span(b.keys)),plan(brief));
  }
  root.append(upload,chatBox,summary);
  return {mount(node,isTrial){
    node.append(isTrial?trial:root);
    init().catch(()=>{if(!loaded){const restart=btn('Tải lại số liệu',()=>{loading=null;init().then(()=>restart.remove()).catch(()=>{})});summary.replaceChildren(restart)}});
  }};
};
