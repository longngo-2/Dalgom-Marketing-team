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
  let library=new Map();
  // The report is data, never HTML. Only open URLs already cited by this issue.
  function readings(report){
    const byURL=new Map(), cited=new Map();
    for(const row of list(report.items)){
      for(const source of list(row.sources)){
        const url=source?.url;
        if(typeof url!=='string'||!window.dalgomSourceLink(url,'Nguồn'))continue;
        if(!cited.has(url))cited.set(url,[]);
        cited.get(url).push(row);
      }
    }
    for(const a of list(report.articles_vi)){
      if(!a||!cited.has(a.url)||byURL.has(a.url)||!a.title||!['article','excerpt','headline'].includes(a.scope))continue;
      const full=a.scope!=='headline';
      byURL.set(a.url,{...a,points:full?list(a.points).filter(p=>typeof p==='string').slice(0,5):[],
        summary:full?a.summary:'',analysis:full?a.analysis:'',action:full?a.action:''});
    }
    // Older issues have observations only. Never present those as article translations.
    for(const [url,rows] of cited){
      if(byURL.has(url))continue;
      const intl=rows.filter(r=>r.market==='INT'||(!r.market&&/Hàn Quốc|Trung Quốc|Đài Loan|Nhật Bản|Đông Nam Á|Mỹ|Thái Lan|Singapore/.test(r.region)));
      if(!intl.length)continue;
      const first=intl[0];
      byURL.set(url,{url,scope:'archive',region:first.region,title:[first.brand,first.title].filter(Boolean).join(' · '),
        summary:first.signal,points:intl.slice(1).map(r=>[r.brand,r.signal].filter(Boolean).join(' · ')).filter(Boolean),
        analysis:first.why,action:first.action,limits:'Bản tin này chỉ lưu ghi nhận bằng tiếng Việt. Chưa có bản dịch riêng của bài gốc.'});
    }
    return byURL;
  }
  const scopes={article:'Đã đọc bài',excerpt:'Chỉ đọc được một đoạn',headline:'Chỉ có tiêu đề',archive:'Ghi nhận đã lưu'};
  function readArticle(a,day,inline=false){
    const headline=a.scope==='headline',legacy=a.scope==='archive';
    const card=inline?fold(legacy?'Xem ghi nhận đã lưu':headline?'Đọc tiêu đề tiếng Việt':'Đọc bản tiếng Việt'):e('article','','market-item');
    card.classList.add('ins-article');
    const meta=e('div','','reader-meta');
    meta.append(e('strong',a.region||'Quốc tế'),e('span',scopes[a.scope]));
    card.append(meta,e('h2',a.title));
    const credit=[a.source,a.date?date(a.date):''].filter(Boolean).join(' · ');
    if(credit)card.append(e('small',credit));
    note(card,'',a.summary);
    const body=inline||headline?card:fold(legacy?'Chi tiết đã lưu':'Ý chính và phân tích');
    if(body!==card)card.append(body);
    if(a.points.length){
      const points=e('ul');
      for(const point of a.points)points.append(e('li',point));
      body.append(e('h3',legacy?'Ghi nhận liên quan':'Ý chính từ bài báo'),points);
    }
    if(a.analysis){body.append(e('h3','Gấu Insight phân tích'));note(body,'',a.analysis)}
    note(body,'Giới hạn',a.limits||(headline?'Chưa có nội dung để kiểm chứng hoặc đề xuất thử tại quán.':''));
    if(a.action){
      const action=e('div','','reader-action');
      action.append(e('h3','Thử tại dalgom coffee'));note(action,'',a.action);body.append(action);
    }
    const tools=e('div','','ins-actions');
    if(!headline)tools.append(btn('Hỏi thêm về bài này',()=>openInsight([
      'Dựa vào bản tin ngày '+date(day)+', phân tích sâu hơn về '+a.title+'.',
      [credit,scopes[a.scope]].filter(Boolean).join(' · '),
      a.summary,...a.points,a.limits,
      'Tách riêng bằng chứng với nhận định, rủi ro và cách kiểm chứng tại dalgom coffee.'
    ].filter(Boolean).join('\n').slice(0,4500))));
    const link=window.dalgomSourceLink(a.url,[legacy?'Nguồn gốc':'Bản gốc',a.language].filter(Boolean).join(' · ')+' ↗');
    if(link)tools.append(link);body.append(tools);return card;
  }
  function international(report){
    const articles=[...library.values()],regions=[...new Set(articles.map(a=>a.region).filter(Boolean))];
    const bar=e('div','','reader-bar'),back=e('a','‹ Bản tin 9h');back.href='#ban-tin';
    const calendar=reports.firstChild;
    bar.append(back,calendar);reports.append(bar);
    const head=e('div','','reader-heading');
    head.append(e('h2','Đọc báo quốc tế'));
    const stack=e('div','','ins-stack');
    function draw(value){
      stack.replaceChildren();
      const chosen=articles.filter(a=>!value||a.region===value);
      for(const a of chosen)stack.append(readArticle(a,report.date));
      if(!chosen.length)note(stack,'','Chưa có bài quốc tế cho ngày này. Anh có thể chọn bản tin ngày khác.');
    }
    if(regions.length>1)head.append(drop('Chọn thị trường',[['','Tất cả'],...regions.map(x=>[x,x])],'',draw));
    reports.append(head,stack);draw('');
  }
  function buildCard(item,day){
    const card=box([item.brand,item.title].filter(Boolean).join(' · '));
    const meta=[item.region,item.period,item.status].filter(Boolean).join(' · ');
    if(meta)card.append(e('small',meta));
    note(card,'',item.signal);
    const details=fold('Phân tích');
    for(const [key,label] of [['why','Vì sao'],['pros','Điểm mạnh'],['cons','Giới hạn'],['recipe','Gợi ý thử'],['poster','Hướng hình ảnh']])note(details,label,item[key]);
    note(details,'Đề xuất',item.action||item.short_action);
    const extra=[];
    for(const source of list(item.sources)){
      const article=library.get(source?.url);
      if(article)card.append(readArticle(article,day,true));else extra.push(source);
    }
    const sources=renderSources({sources:extra});
    if(sources)card.append(sources);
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
    library=readings(report);
    if(active===4){international(report);return}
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
    if(active!==2){
      const bar=e('div','','reader-bar'),go=e('a','Đọc báo quốc tế'+(library.size?' · '+library.size:''));
      go.href='#quoc-te';bar.append(calendar,go);reports.append(bar,head);
    }
    else calendar.remove();
    reports.append(body);
    const rows=[...list(report.items)].sort((a,b)=>Number(a.market==='INT')-Number(b.market==='INT'));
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
    if(hash==='#quoc-te'&&active!==4){active=4;display()}
    else if(hash==='#doanh-so'&&active!==2){active=2;display()}
    else if(hash==='#ban-tin'&&(active===2||active===4)){active=-1;display()}
  },render(next){
    if(!selected||selected===history[0]?.date||!next.find(r=>r.date===selected))selected=next[0]?.date||'';
    history=next;display();
  },refresh(){if(history.length)display()}};
};
