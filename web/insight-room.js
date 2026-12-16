window.createInsightRoom = function({reports,element:e,renderSources,openInsight,sendToWeekly}) {
  const list = x=>Array.isArray(x)?x:[];
  const date = s=>String(s).split('-').reverse().join('/');
  const num = x=>Math.round(x).toLocaleString('vi-VN');
  const cash = x=>num(x)+'đ';
  const pct = x=>(100*x).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%';
  const roles=['Khuyến mãi','Sản phẩm','Khách hàng','Thử nghiệm'];
  let active=-1, selected='', history=[], sales, pending, segment='', query='', group='';
  function btn(name,fn) {
    const b=e('button',name);b.type='button';b.onclick=fn;return b;
  }
  function drop(label,options,value,change){
    const s=e('select');s.setAttribute('aria-label',label);
    options.forEach(([id,name])=>s.add(new Option(name,id)));
    s.value=value;s.onchange=()=>change(s.value);return s;
  }
  function note(container,key,value){
    if(!value || typeof value!=='string')return;
    const p=e('p');if(key)p.append(e('strong',key+' · '));p.append(document.createTextNode(value));container.append(p);
  }
  function box(title,desc,kind=''){
    const node=e('article','','market-item '+kind);node.append(e('h2',title));
    if(desc)note(node,'',desc);return node;
  }
  function fold(label){
    const d=e('details','','insight-more');d.append(e('summary',label));return d;
  }
  function grid(columns,rows){
    const wrap=e('div','','ins-table'),table=e('table');
    const tr=table.createTHead().insertRow();
    columns.forEach(x=>tr.append(e('th',x)));
    const body=table.createTBody();
    rows.forEach(r=>{const row=body.insertRow();r.forEach(x=>row.append(e('td',String(x))))});
    wrap.append(table);return wrap;
  }
  function buildCard(item,day){
    const card=box([item.brand,item.title].filter(Boolean).join(' · '));
    const meta=[item.region,item.period,item.status].filter(Boolean).join(' · ');
    if(meta)card.append(e('small',meta));
    note(card,'',item.signal);
    const details=fold('Phân tích và nguồn');
    for(const [key,label] of [['why','Vì sao'],['pros','Điểm mạnh'],['cons','Giới hạn'],['recipe','Gợi ý thử'],['poster','Hướng hình ảnh']])note(details,label,item[key]);
    note(details,'Đề xuất',item.action||item.short_action);
    const sources=renderSources({sources:list(item.sources)});
    if(sources){sources.open=true;details.append(sources)}
    const actions=e('div','','ins-actions');
    actions.append(btn('Hỏi thêm',()=>openInsight('Dựa vào bản tin '+date(day)+' về '+(item.brand||'')+' – '+item.title+'. '+(item.status||'')+' '+(item.period||'')+'. '+(item.signal||'')+' Phân tích rủi ro và cách thử ở dalgom coffee. Phân biệt dữ kiện với giả thuyết.')),
      btn('Thêm vào lịch quay',()=>sendToWeekly([{title:item.title,source:item.brand,date:day}])));
    details.append(actions);card.append(details);return card;
  }
  function productMatches(r){
    return r.kind==='Sản phẩm'||(r.kind==='Ưu đãi' && /mới|ra mắt|khoai môn/i.test(r.title+' '+r.signal))||!r.kind;
  }
  function listing(body,report,rows) {
    const tools=e('div','','ins-actions'),items=e('div','','ins-stack');
    const input=e('input');input.type='search';input.placeholder='Tìm quán hoặc món';input.setAttribute('aria-label',input.placeholder);input.value=query;
    const normalize=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
    const draw=()=>{
      items.replaceChildren();
      const match=rows.filter(r=>(!segment||r.segment===segment)&&normalize([r.title,r.brand,r.region,r.signal].join(' ')).includes(normalize(query.trim())));
      items.append(e('small',match.length+' ghi nhận · tình trạng tại ngày '+date(report.date)));
      match.forEach(r=>items.append(buildCard(r,report.date)));
    };
    input.oninput=()=>{query=input.value;draw()};
    const segments=['Cà phê','Matcha','Trà sữa','Khác'];
    tools.append(drop('Nhóm món',[['','Tất cả nhóm'],...segments.map(x=>[x,x])],segment,v=>{segment=v;draw()}),input);
    body.append(tools,items);draw();
  }
  function showStats(target,data) {
    const [revenue,orders,days]=data.total, [before,now]=data.periods;
    const previous=before[2]/before[3], current=now[2]/now[3];
    const info=box('Số bán của dalgom coffee',date(data.start)+' – '+date(data.end)+' · '+days+' ngày, tính đến lúc xuất file.','ins-private');
    info.append(e('small','Dữ liệu riêng từ hai báo cáo bán hàng · chưa đồng bộ trực tiếp với máy bán hàng.'));
    const metrics=e('div','','ins-metrics');
    for(const [label,value] of [['Doanh thu thuần',cash(revenue)],['Hóa đơn',num(orders)],['Bình quân đơn',cash(revenue/orders)]]){
      const x=e('div');x.append(e('small',label),e('strong',value));metrics.append(x);
    }
    info.append(metrics);
    note(info,'Đối chiếu',cash(data.gross)+' trước giảm, trừ '+cash(data.discount)+' giảm giá. Tổng doanh thu theo món khớp theo ngày. Chưa trừ giá vốn và chi phí vận hành.');
    target.append(info);
    const trend=box('Hai kỳ 14 ngày trọn vẹn','Mỗi kỳ có đủ hai lần mỗi thứ trong tuần. Loại ngày cuối vì có thể chưa chốt ca.');
    trend.append(grid(['Kỳ','Hóa đơn','TB/đơn','Doanh thu'],data.periods.map(r=>[date(r[0]).slice(0,5)+'–'+date(r[1]).slice(0,5),num(r[3]),cash(r[2]/r[3]),cash(r[2])])));
    const delta=x=>(x>0?'+':'')+pct(x);
    note(trend,'Thay đổi','Hóa đơn '+delta(now[3]/before[3]-1)+' · giá trị đơn '+delta(current/previous-1)+' · doanh thu '+delta(now[2]/before[2]-1)+'.');
    if(now[3]<before[3] && current>previous) note(trend,'Ưu tiên','Kiểm tra vì sao số đơn giảm. Giá trị đơn đã tăng. Đếm lượt vào cửa và số giao dịch theo kênh để tách thiếu lượt ghé khỏi giảm tỷ lệ mua.');
    target.append(trend);
    const timing=box('Khách mua vào lúc nào?');
    const sum=rows=>rows.reduce(([r,n,d],[a,b,c])=>[r+a,n+b,d+(c||0)],[0,0,0]);
    const [pm,pn]=sum(data.hours.slice(12,17)),[am,an]=sum(data.hours.slice(0,10));
    const [we,,wd]=sum(data.week.slice(5)), [wk,,wkd]=sum(data.week.slice(0,5));
    note(timing,'12–17h',pct(pm/revenue)+' doanh thu và '+num(pn)+' hóa đơn. Giữ ổn định tốc độ pha trong khung này.');
    note(timing,'Trước 10h',pct(am/revenue)+' doanh thu và '+num(an)+' hóa đơn. Kiểm tra giờ mở cửa thực tế trước khi thử chương trình sáng.');
    note(timing,'Cuối tuần',cash(we/wd)+'/ngày, so với '+cash(wk/wkd)+'/ngày trong tuần. Đã loại ngày cuối kỳ.');
    const slots=fold('Xem theo giờ và thứ');
    slots.append(grid(['Thứ','Ngày','Đơn/ngày','Thu/ngày'],data.week.map(([r,n,d],i)=>[['Hai','Ba','Tư','Năm','Sáu','Bảy','CN'][i],d,(n/d).toFixed(1),cash(r/d)])),grid(['Giờ','Đơn','Doanh thu','TB/đơn'],data.hours.map(([r,n],i)=>[i+'–'+(i+1)+'h',n,cash(r),n?cash(r/n):'–'])));
    timing.append(slots);target.append(timing);
    const products=box('Sức bán từng món','Hai cột cuối là số lượng bán trong hai kỳ 14 ngày ở trên. So thêm số ly trên 100 đơn để kiểm tra thay đổi cơ cấu.');
    const table=e('div'),insight=e('div');
    const draw=()=>{
      const rows=data.products.filter(r=>!group||r[1]===group);
      const units=rows.reduce((n,r)=>n+r[2],0);
      const field=idx=>rows.reduce((n,r)=>n+r[idx],0);
      insight.replaceChildren();
      note(insight,group||'Tổng',num(units)+' đơn vị · '+cash(field(3))+' thuần. '+rows[0][0]+' đứng đầu về số lượng ('+num(rows[0][2])+').');
      note(insight,'Trên 100 đơn',num(100*field(4)/before[3])+' → '+num(100*field(5)/now[3])+' đơn vị. Một đơn có thể có nhiều món.');
      table.replaceChildren(grid(['Món','SL','Thuần','Trước','Sau'],rows.map(r=>[r[0],r[2],cash(r[3]),r[4],r[5]])));
    };
    products.append(drop('Nhóm bán hàng',[['','Tất cả nhóm'],...Array.from(new Set(data.products.map(r=>r[1]))).map(k=>[k,k])],group,v=>{group=v;draw()}),insight,table);
    draw();
    note(products,'Giới hạn','Số lượng gồm cả bánh và topping. Không có mã từng đơn, kênh bán, mã khách hay giờ theo món. Chưa thể xác định ai quay lại, mua kèm gì hoặc món nào bán chạy lúc nào.');
    target.append(products);
  }
  async function privatePanel(container,trial=false){
    const target=e('div','','ins-stack');container.append(target);
    target.append(e('p','Đang đối chiếu số bán…'));
    try{
      if(!sales) {
        pending ||= fetch('/api/insight/sales',{cache:'no-store'}).then(async r=>{
          if(r.status===401)window.dalgomSignIn?.();
          if(!r.ok)throw Error('Chưa đọc được báo cáo bán hàng.');
          return r.json();
        }).finally(()=>pending=null);
        sales=await pending;
      }
      target.replaceChildren();
      if(!trial)showStats(target,sales);
      else{
        const [a,b]=sales.periods;
        const experiment=box('Thử tại quán · dựa trên số bán đến '+date(sales.end),'So '+date(a[0])+' – '+date(a[1])+' với '+date(b[0])+' – '+date(b[1])+'.','ins-private');
        const row=(name,group=false)=>sales.products.filter(x=>group?x[1]===name:x[0]===name).reduce(([m,n],x)=>[m+x[4],n+x[5]],[0,0]);
        const [c,d]=row('CAKE',true), [f,g]=row('MATCHA',true);
        note(experiment,'Bánh',c+' → '+d+' chiếc. Tương ứng '+(100*c/a[3]).toFixed(1)+' → '+(100*d/b[3]).toFixed(1)+' chiếc/100 đơn. Chỉ số này chưa cho biết bánh được mua cùng đồ uống nào.');
        note(experiment,'Matcha',f+' → '+g+' ly dù tổng số đơn '+a[3]+' → '+b[3]+'. So sánh tỷ lệ chọn matcha mới với mức nền '+(100*g/b[3]).toFixed(1)+' ly/100 đơn. Đo tổng số ly matcha để biết món mới có lấy khách của món cũ hay không.');
        note(experiment,'Cách đo','Thử một thay đổi mỗi lần trong 14 ngày. Giữ nguyên giá, luân phiên theo thứ. Đo thêm đơn trên mỗi giờ mở cửa và lãi gộp theo ca. Tách ngày lễ và ca hết hàng.');
        target.append(experiment);
      }
    }catch(err){target.replaceChildren(e('p','Chưa lấy được số bán của quán.'),btn('Thử lại',()=>{target.remove();privatePanel(container,trial)}))}
  }
  function display(){
    const report=history.find(h=>h.date===selected)||history[0];
    if(!report)return;
    reports.replaceChildren();
    reports.append(drop('Lịch sử bản tin',history.map((r,i)=>[r.date,date(r.date)+(i===0?' · Mới nhất':'')]),report.date,v=>{selected=v;query=segment='';display()}));
    const head=box(report.title||'Bản tin thị trường',report.summary,'ins-head');
    const scope=fold('Phạm vi và thay đổi');
    note(scope,'',report.coverage);note(scope,'',report.changes);
    if(list(report.gaps).length)note(scope,'Chưa đủ bằng chứng',report.gaps.join(', '));
    note(scope,'',report.note);
    const met=report.commentary_metrics;
    if(met&&met.sample>0)note(scope,'Bình luận',met.sample+' trong mẫu. '+(met.eligible>0&&Number.isFinite(met.replied)?pct(met.replied/met.eligible)+' phản hồi trên số cần trả lời.':'Chưa tính được tỷ lệ trả lời.'));
    if(scope.children.length>1)head.append(scope);
    const nav=e('div','','ins-roles'),body=e('div','','ins-stack');
    reports.append(head,nav,body);
    const rows=list(report.items);
    const promos=rows.filter(x=>x.kind==='Ưu đãi');
    const index=active<0?(promos.length?0:1):active;
    roles.forEach((name,i)=>{
      const b=btn('Gấu '+name,()=>{active=i;segment=query='';display();reports.querySelector('.ins-roles').scrollIntoView({block:'nearest'})});
      b.setAttribute('aria-pressed',String(index===i));nav.append(b);
    });
    if(index===0){
      listing(body,report,promos);
    }else if(index===1){
      for(const o of list(report.overlaps)) {
        const card=box(o.title,o.brands,'ins-overlap');note(card,'',o.analysis);body.append(card);
      }
      listing(body,report,rows.filter(productMatches));
    }else if(index===2){
      privatePanel(body);
      body.append(e('h2','Quan sát ngoài thị trường'));
      for(const r of list(report.behavior)){
        const card=box(r.title);note(card,'Bằng chứng',r.evidence);note(card,'Giả thuyết',r.hypothesis);note(card,'Cách kiểm tra',r.test);body.append(card);
      }
      rows.filter(r=>r.kind==='Hành vi').forEach(r=>body.append(buildCard(r,report.date)));
    }else{
      privatePanel(body,true);
      list(report.plan).forEach((plan,i)=>{
        if(typeof plan!=='string')return;
        const card=box('Gợi ý '+(i+1),plan);
        card.append(btn('Đưa vào lịch quay',()=>sendToWeekly([{title:plan,date:report.date}])));body.append(card);
      });
      if(!list(report.plan).length)note(body,'','Bản tin ngày này chưa có kế hoạch thử nghiệm.');
    }
  }
  return {render(next){
    if(!selected||selected===history[0]?.date||!next.find(r=>r.date===selected))selected=next[0]?.date||'';
    history=next;display();
  },refresh(){sales=null;if(history.length)display()}};
};
