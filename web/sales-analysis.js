// Day keys are calendar dates in Hanoi. Arithmetic uses UTC to avoid device TZ offsets.
window.SalesAnalysis=(()=>{
  const add=(rows,f)=>rows.reduce((a,r)=>a+f(r),0);
  const dates=x=>Object.keys(x.days).sort();
  const fmt=x=>Number.isFinite(x)?Math.round(x).toLocaleString('vi-VN'):'–';
  const money=x=>Number.isFinite(x)?fmt(x)+'đ':'–';
  const dec=x=>Number.isFinite(x)?x.toLocaleString('vi-VN',{maximumFractionDigits:1}):'–';
  const signed=(v,f=fmt)=> (v>0?'+':'')+f(v);
  const ratio=(a,b)=>b>0?a/b:null;
  const change=(v,b)=>b>0?signed(100*(v/b-1),dec)+'%':null;
  const label=d=>d.split('-').reverse().join('/');
  const short=d=>label(d).slice(0,5);
  const move=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
  const week=d=>(new Date(d+'T00:00:00Z').getUTCDay()+6)%7;
  const weekdays=['Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy','Chủ nhật'];
  const span=ks=>ks.length===1?label(ks[0]):short(ks[0])+' – '+label(ks.at(-1));
  const empty=()=>({version:2,catalog:{},days:{},hours:[]});
  const total=d=>d.s?d.s[0]:add(Object.values(d.p),v=>v[1]);
  const validDate=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&move(d,0)===d;
  const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const line=(r,n)=>Array.isArray(r)&&r.length===n&&r.every(v=>Number.isSafeInteger(v)&&Math.abs(v)<=1e13);
  function check(x){
    const fail=()=>{throw Error('Bản dữ liệu hỏng hoặc không đúng mẫu. Dữ liệu cũ vẫn giữ nguyên.')};
    if(!obj(x)||x.version!==2||!obj(x.days)||!obj(x.catalog)||!Array.isArray(x.hours))fail();
    for(const [id,c] of Object.entries(x.catalog)){
      if(!id||Object.hasOwn(Object.prototype,id)||id.length>180||!Array.isArray(c)||c.length!==2||c.some(t=>typeof t!=='string'||!t||t.length>180))fail();
    }
    for(const [d,r] of Object.entries(x.days)){
      if(!validDate(d)||!obj(r)||(!r.s&&!r.p)||(r.s&&(!line(r.s,2)||r.s[1]<0))||(r.partial!==undefined&&typeof r.partial!=='boolean'))fail();
      if(r.p){
        if(!obj(r.p)||Object.entries(r.p).some(([k,v])=>!Object.hasOwn(x.catalog,k)||!line(v,3)))fail();
        if(r.s&&add(Object.values(r.p),v=>v[1])!==r.s[0])throw Error('Tổng theo món không khớp doanh thu ngày '+label(d)+'.');
      }
    }
    for(const h of x.hours){
      if(!obj(h)||!Array.isArray(h.keys)||!h.keys.length||h.keys.some(k=>!validDate(k)||!x.days[k]?.s)||!Array.isArray(h.rows)||h.rows.length!==24||h.rows.some(r=>!line(r,2)))fail();
      if([0,1].some(i=>add(h.rows,r=>r[i])!==add(h.keys,k=>x.days[k].s[i])))fail();
    }
    return x;
  }
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function merge(source,batch){
    check(batch);
    const data=JSON.parse(JSON.stringify(source));
    const changed=new Set(),oldDates=[],newDates=[],stale=[],same=[],renamed=[];
    for(const [k,row] of Object.entries(batch.catalog)){
      if(data.catalog[k]&&!equal(data.catalog[k],row))renamed.push(row[0]);
      data.catalog[k]=row;
    }
    for(const d of dates(batch)){
      const incoming=batch.days[d],old=source.days[d],next={...old,...incoming};
      if(incoming.s&&!equal(incoming.s,old?.s))changed.add(d);
      if(next.s&&next.p&&next.s[0]!==add(Object.values(next.p),r=>r[1])){
        // Never combine unmatched exports. Removing a conflicting half requires a visible confirmation.
        if(incoming.s)delete next.p;
        else{delete next.s;changed.add(d)}
        stale.push(d);
      }
      const comparable=r=>[r.s,r.p&&Object.entries(r.p).sort(([a],[b])=>a.localeCompare(b)),!!r.partial];
      if(!old)newDates.push(d);
      else if(equal(comparable(old),comparable(next)))same.push(d);
      else oldDates.push(d);
      data.days[d]=next;
    }
    const hours=source.hours.filter(h=>!h.keys.some(d=>changed.has(d))&&!batch.hours.some(b=>equal(h.keys,b.keys)));
    data.hours=hours.concat(batch.hours).sort((a,b)=>b.keys.at(-1).localeCompare(a.keys.at(-1))||b.keys.length-a.keys.length);
    return {data:check(data),newDates,oldDates,stale,same,renamed};
  }
  function period(x,keys){
    const found=keys.filter(d=>x.days[d]);
    const rows=found.map(d=>x.days[d]);
    const rev=add(rows,total);
    const complete=rows.length===keys.length&&rows.every(d=>!d.partial);
    const count=rows.length&&rows.every(d=>d.s)?add(rows,d=>d.s[1]):null;
    const products=rows.length>0&&rows.every(d=>d.p);
    const items=new Map();
    if(products)for(const row of rows)for(const [id,[qty,net,gross]] of Object.entries(row.p)){
      const item=items.get(id)||{id,name:x.catalog[id][0],group:x.catalog[id][1],qty:0,net:0,gross:0,days:0};
      item.qty+=qty;item.net+=net;item.gross+=gross;item.days+=qty>0?1:0;items.set(id,item);
    }
    const gross=products?add([...items.values()],r=>r.gross):null;
    return {keys,found,complete,count,rev,aov:ratio(rev,count),products,items,gross,
      missing:keys.filter(d=>!x.days[d]),partial:found.filter(d=>x.days[d].partial)};
  }
  function compareItems(a,b,groups=false){
    const mergeGroups=p=>{
      if(!groups)return p.items;
      const out=new Map();
      for(const row of p.items.values()){
        const id=row.group;
        const r=out.get(id)||{id,name:id,group:id,qty:0,net:0,gross:0};
        for(const k of ['qty','net','gross'])r[k]+=row[k];
        out.set(id,r);
      }
      return out;
    };
    const x=mergeGroups(a),y=mergeGroups(b);
    return [...new Set([...x.keys(),...y.keys()])].map(id=>{
      const prev=x.get(id),cur=y.get(id);
      const {name,group}=cur||prev;
      const q0=prev?.qty||0,q1=cur?.qty||0,n0=prev?.net||0,n1=cur?.net||0;
      const f0=ratio(100*q0,a.count),f1=ratio(100*q1,b.count);
      return {id,name,group,q0,q1,n0,n1,f0,f1,dn:n1-n0,dq:q1-q0,netDay:cur?.days||0,
        rate:f0===null||f1===null?null:f1-f0,discount:(cur?.gross||0)-n1};
    }).sort((a,b)=>a.dn-b.dn);
  }
  function calculate(x,end,len){
    const keys=Array.from({length:len},(_,j)=>move(end,j+1-len));
    const previous=keys.map(d=>move(d,-(len===1?7:len)));
    const a=period(x,previous),b=period(x,keys),ok=a.complete&&b.complete;
    const orders=ok&&a.count>0&&b.count>0;
    const comparable=ok&&a.products&&b.products;
    const items=compareItems(a,b),groups=compareItems(a,b,true);
    const delta=b.rev-a.rev;
    const volume=orders?Math.round((b.count-a.count)*a.aov):null;
    const dayDetails=weekdays.map((name,i)=>{
      const by=p=>period(x,p.keys.filter(k=>week(k)===i));
      const before=by(a),now=by(b);
      return {name,i,before,now,dn:now.rev-before.rev,dq:orders?now.count-before.count:null};
    }).filter(r=>r.now.keys.length);
    const byDay=dayDetails.slice().sort((u,v)=>u.dn-v.dn);
    const weak=ok&&byDay[0]?.dn<0?byDay[0]:null;
    const strong=ok&&byDay.at(-1)?.dn>0?byDay.at(-1):null;
    const lost=comparable?items.find(r=>r.dn<0):null;
    const winner=comparable&&items.at(-1)?.dn>0?items.at(-1):null;
    const decline=comparable?items.filter(r=>r.q0>=5&&r.dn<0&&r.rate<0).sort((u,v)=>u.rate-v.rate):[];
    const sumRev=rows=>add(rows,r=>r.dn);
    const summary=[],actions=[];
    if(!ok){
      const why=(p)=>[p.missing.length?'thiếu '+p.missing.length+' ngày':'',p.partial.length?'có ngày chưa chốt '+p.partial.map(short).join(', '):''].filter(Boolean).join(', ');
      if(!b.complete)summary.push('Kỳ đang xem '+why(b)+'. Chỉ tính '+b.found.length+' ngày có số liệu, không quy ngày thiếu về 0.');
      if(!a.complete)summary.push('Kỳ đối chiếu '+span(a.keys)+' '+why(a)+'. Chưa kết luận tăng giảm.');
      actions.push(['Hoàn thiện kỳ đối chiếu','Bổ sung các ngày thiếu hoặc chọn kỳ ngắn hơn. Nếu đang bán, chờ chốt ca rồi nhập lại cùng ngày.']);
    }else{
      summary.push('Doanh thu '+signed(delta,money)+(a.rev>0?' ('+change(b.rev,a.rev)+')':'')+'.'+(orders?' Số hóa đơn '+signed(b.count-a.count)+' ('+change(b.count,a.count)+'), giá trị đơn '+change(b.aov,a.aov)+'.':''));
      if(orders)summary.push('Giữ mức chi cũ '+money(a.aov)+'/đơn, riêng thay đổi số đơn làm doanh thu '+signed(volume,money)+'. Mức chi mới trên '+fmt(b.count)+' đơn đóng góp '+signed(delta-volume,money)+'. Hai phần cộng lại bằng mức thay đổi thực tế.');
      if(len>1){
        const workdays=dayDetails.filter(r=>r.i<5),weekend=dayDetails.filter(r=>r.i>=5);
        const detail=rs=>signed(sumRev(rs),money)+(orders?' và '+signed(add(rs,r=>r.dq))+' đơn':'');
        summary.push('Thứ Hai–Sáu '+detail(workdays)+'. Cuối tuần '+detail(weekend)+'.');
      }
      if(weak){
        const same=weak.now.keys.filter((d,i)=>total(x.days[d])<total(x.days[weak.before.keys[i]])).length;
        summary.push(weak.name+' giảm nhiều nhất, '+money(-weak.dn)+(orders?' với '+signed(weak.dq)+' đơn':'')+'. Có '+same+'/'+weak.now.keys.length+' cặp cùng thứ giảm.'+(strong?' '+strong.name+' bù được '+money(strong.dn)+'.':'')+(len<=14?' Mỗi thứ mới có '+weak.now.keys.length+' cặp so sánh, cần theo dõi thêm.':''));
      }
      if(orders&&delta<0){
        const recover=Math.ceil(-delta/b.aov);
        summary.push('Để bù chênh lệch ở mức '+money(b.aov)+'/đơn cần khoảng '+recover+' đơn bổ sung trong '+len+' ngày, tương đương '+dec(recover/len)+' đơn/ngày. Đây là kịch bản giữ nguyên giá trị đơn, chưa tính chi phí.');
      }
      if(orders&&delta<0&&volume<0&&volume<=delta-volume){
        const priority=byDay.filter(w=>w.dq<0).sort((u,v)=>u.dq-v.dq).slice(0,2);
        const lostOrders=-add(priority,r=>r.dq);
        const target=Math.ceil(lostOrders/2);
        const baseline=add(priority,r=>r.now.count);
        const controls=dayDetails.filter(r=>r.i<5&&!priority.includes(r));
        actions.push(['Khôi phục lượt mua vào '+priority.map(w=>w.name).join(' và '),
          'Hai kỳ lệch '+lostOrders+' hóa đơn ở các ngày này. Kiểm tra giờ mở cửa, ca thiếu người, đơn giao hàng, ngày nghỉ và các đơn lớn bất thường. Trong '+len+' ngày tương đương tiếp theo, đưa một món chủ lực lên đầu bảng vào ngày thử, giữ giá.'+
          ' Đếm lượt ghé, số đơn trực tiếp và đơn giao riêng. Mục tiêu thử lấy lại một nửa phần hụt, từ '+baseline+' lên '+(baseline+target)+' đơn trên '+add(priority,w=>w.now.keys.length)+' ngày này.'+
          (controls.length?' Dùng '+controls[0].name+' làm mốc theo dõi biến động chung.':' Đối chiếu cùng thứ tuần sau.')+' Dừng nếu thuần mỗi giờ mở cửa giảm hoặc khách chờ lâu hơn.']);
      }else if(orders&&b.aov<a.aov){
        actions.push(['Khôi phục giá trị đơn','Bình quân đơn giảm '+money(a.aov-b.aov)+'. Giữ giá món chính. Luân phiên các ca có và không gợi ý bánh. Đo giá trị đơn, số hóa đơn và tiền lãi gộp mỗi giờ. Chỉ duy trì nếu lãi gộp mỗi giờ tăng mà số đơn không giảm.']);
      }else if(orders){
        actions.push(['Kiểm tra sức tăng có bền không','So cùng thứ trong hai tuần tới. Ghi lại đơn đoàn, ca hết món và thời gian chờ. Tách đơn đoàn khi đánh giá nhu cầu thường ngày. Giữ giá và kiểm tra xem doanh thu mỗi giờ có duy trì được không.']);
      }
    }
    const productNotes=[];
    if(ok&&len>=7&&orders){
      const shifted=byDay.filter(w=>w.dq<0).sort((u,v)=>u.dq-v.dq).slice(0,2);
      if(shifted.length===2&&b.count<a.count){
        const drop=-add(shifted,w=>w.dq);
        summary.push(shifted.map(w=>w.name).join(' và ')+' hụt '+drop+' đơn, bằng '+dec(100*drop/(a.count-b.count))+'% mức hụt ròng. Những ngày tăng đơn bù một phần cho các ngày giảm.');
      }
    }
    if(comparable){
      if(lost){
        const drag=groups.find(g=>g.dn<0);
        if(drag)productNotes.push('Nhóm '+drag.name+' giảm nhiều nhất ('+signed(drag.dn,money)+'). '+(delta<0?'Mức giảm này bằng '+dec(-100*drag.dn/Math.abs(delta))+'% mức giảm ròng của quán, các nhóm khác có thể tăng hoặc giảm đồng thời.':''));
        productNotes.push(lost.name+' giảm mạnh nhất về doanh thu, '+lost.q0+' → '+lost.q1+' phần ('+signed(lost.dn,money)+').'+(orders?' Sức bán '+dec(lost.f0)+' → '+dec(lost.f1)+' phần/100 đơn.':''));
        if(orders&&lost.q0>0){
          const expected=lost.q0*b.count/a.count;
          productNotes.push('Nếu giữ sức bán cũ ở '+b.count+' hóa đơn, '+lost.name+' ước đạt '+dec(expected)+' phần. Thực tế '+lost.q1+' phần. '+(expected>lost.q1?'Còn hụt khoảng '+dec(expected-lost.q1)+' phần sau khi đã xét lượng đơn.':'Sức bán trên mỗi đơn không giảm. Hãy kiểm tra đơn giá thực thu và cơ cấu đơn.')+' Chưa biết có hết hàng hay đổi tên món.');
        }
      }
      if(winner)productNotes.push('Tăng mạnh nhất là '+winner.name+' ('+winner.q0+' → '+winner.q1+' phần, '+signed(winner.dn,money)+').'+(lost&&winner.group===lost.group?' Cùng nhóm với '+lost.name+'. Chưa thể kết luận khách chuyển món vì không có mã khách.':''));
      if(a.gross!==null&&b.gross!==null){
        const cuts=(b.gross-b.rev)-(a.gross-a.rev);
        productNotes.push('Trước khấu trừ '+signed(b.gross-a.gross,money)+'. Khoản chênh gross và net '+money(a.gross-a.rev)+' → '+money(b.gross-b.rev)+'. '+(cuts===0?'Khoản này không đổi.':cuts<0?'Khấu trừ giảm giúp giữ lại '+money(-cuts)+'.':'Khấu trừ tăng làm hụt thêm '+money(cuts)+'.')+' Không suy ra hiệu quả khuyến mãi nếu thiếu mã chương trình.');
      }
      const flag=decline.find(d=>d.id===lost?.id)||decline[0]||lost;
      if(flag){
        const name=flag.name;
        actions.push(['Kiểm tra '+name+' trước khi hạ giá',
          'Đối chiếu số ngày có bán, giờ hết món và vị trí trên menu. '+(flag.rate<0?'Sức bán giảm '+dec(-flag.rate)+' phần/100 đơn. ':'')+
          'Nếu luôn đủ món, thử hai cách giới thiệu ở các ca tương đương trong 14 ngày, giữ nguyên giá. '+
          (orders&&flag.rate<0?'Mốc thử là '+dec((flag.f0+flag.f1)/2)+' phần/100 đơn, lấy lại nửa chênh lệch. ':'Theo dõi số lượng và doanh thu trên mỗi giờ. ')+
          'Đối chiếu cả nhóm '+flag.group+' để tránh đẩy một món lên bằng cách lấy đơn của món khác. Dừng nếu doanh thu nhóm trên 100 đơn giảm.']);
      }
      const growing=groups.filter(r=>r.dn>0&&r.dq>0&&r.q1>=5&&!r.group.toLowerCase().includes('topping')).at(-1);
      if(growing){
        const hero=items.filter(r=>r.group===growing.group&&r.dn>0).at(-1);
        if(hero)actions.push(['Thử đẩy '+hero.name+' trong nhóm '+growing.group,
          'Nhóm bán '+growing.q0+' → '+growing.q1+' phần ('+signed(growing.dn,money)+'). Riêng '+hero.name+' đóng góp '+signed(hero.dn,money)+'. Quay một cảnh pha cận món này. Giữ giá và so đúng thứ có đăng với cùng thứ không đăng. Ghi lượt hỏi, số phần và thuần cả nhóm/100 đơn. Nếu chỉ món này tăng mà nhóm đứng yên, chưa cần thêm biến thể.']);
      }
    }else if(ok)productNotes.push('Cần đủ báo cáo mặt hàng của cả hai kỳ để xếp hạng tăng giảm theo món.');
    if(ok&&!orders)summary.push('Thiếu số hóa đơn hoặc kỳ có 0 đơn. Chưa tách được ảnh hưởng của số đơn và giá trị đơn.');
    if(b.products&&!ok){
      const leader=items.slice().sort((u,v)=>v.n1-u.n1)[0];
      if(leader)productNotes.push('Trong những ngày có dữ liệu, '+leader.name+' dẫn doanh thu với '+money(leader.n1)+' từ '+leader.q1+' phần.');
    }
    if(len>=14&&b.complete){
      const p=period(x,keys.slice(-14,-7)),q=period(x,keys.slice(-7));
      summary.push('Riêng 7 ngày cuối so với 7 ngày liền trước, doanh thu '+signed(q.rev-p.rev,money)+(p.rev?' ('+change(q.rev,p.rev)+')':'')+(p.count!==null&&q.count!==null?', hóa đơn '+p.count+' → '+q.count:'')+'.'+(delta<0&&ok&&q.rev>p.rev?' Tuần gần nhất đã nhích lên, chưa nên kết luận doanh thu đang giảm liên tục.':''));
    }
    return {a,b,len,ok,orders,comparable,items,groups,summary,actions,productNotes,dayDetails};
  }
  return {dates,fmt,money,dec,signed,label,short,week,weekdays,move,span,empty,check,merge,calculate,total,period,change};
})();
