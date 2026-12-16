window.createInsightRoom = function({reports,element:e,renderSources,openInsight,sendToWeekly}) {
  const list = x=>Array.isArray(x)?x:[];
  const date = s=>String(s).split('-').reverse().join('/');
  const num = x=>Math.round(x).toLocaleString('vi-VN');
  const cash = x=>num(x)+'đ';
  const pct = x=>(100*x).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%';
  const roles=['Khuyến mãi','Sản phẩm','Khách hàng','Thử nghiệm'];
  let active=-1, selected='', history=[], segment='', query='';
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
  const sales=window.createSalesDesk({e,grid,box,btn,fold,drop,note});
  function privatePanel(body,trial=false){sales.mount(body,trial)}
  function display(){
    const report=history.find(h=>h.date===selected)||history[0];
    if(!report){
      if(active===2){reports.replaceChildren();privatePanel(reports)}
      return;
    }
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
    const calendar=reports.firstChild;
    reports.append(nav);
    if(active!==2)reports.append(calendar,head);
    else calendar.remove();
    reports.append(body);
    const rows=list(report.items);
    const promos=rows.filter(x=>x.kind==='Ưu đãi');
    const index=active<0?(promos.length?0:1):active;
    roles.forEach((name,i)=>{
      const b=btn('Gấu '+name,()=>{active=i;segment=query='';window.history.replaceState(null,'',i===2?'#doanh-so':'#ban-tin');display();reports.querySelector('.ins-roles').scrollIntoView({block:'nearest'})});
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
  return {navigate(hash){
    if(hash==='#doanh-so'&&active!==2){active=2;display()}
    else if(hash==='#ban-tin'&&active===2){active=-1;display()}
  },render(next){
    if(!selected||selected===history[0]?.date||!next.find(r=>r.date===selected))selected=next[0]?.date||'';
    history=next;display();
  },refresh(){if(history.length)display()}};
};
