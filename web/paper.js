(() => {
  const pane = document.querySelector('#workspace-paper');
  if (!pane) return;
  const mini=/Opera Mini|OPiOS.*Mini/i.test(window.navigator?.userAgent||'');
  if(mini) pane.classList.add('paper-plain-type');
  const by = id => document.getElementById(id);
  const edition = by('paper-edition'), badge = by('paper-unread'), article = by('paper-page');
  const status = by('paper-status'), count = by('paper-count'), latestButton = by('paper-latest');
  const prevButton = by('paper-prev'), nextButton = by('paper-next');
  const launch = by('paper-launch'), book=by('paper-book'), gesture=by('paper-gesture');
  let known=new Set(), turning=null, pointer=null, suppressClickUntil=0, enterPending=false, openFromLaunch=false;
  const key = 'dalgom-paper-read-v1';
  let read = new Set();
  try { const saved = JSON.parse(localStorage.getItem(key) || '[]'); if (Array.isArray(saved)) read = new Set(saved); } catch {}
  const extraKey='dalgom-paper-extras-v1';
  let extraPending=false;
  const isExtra=r=>typeof r?.edition_id==='string' && /^extra-\d{8}-\d{6}$/.test(r.edition_id);
  let extraStatus;
  const visuals = [
    ['/ba-trieu/', 'https://solushanoi.vn/img/solus2/mat-tien.webp', 'Phối cảnh mặt tiền cơ sở Bà Triệu', 'SOLUS'],
    ['solushanoi.vn/menu/', 'https://solushanoi.vn/img/menu/cococloud.webp', 'Matcha Coco Cloud trên menu', 'SOLUS'],
    ['news_detail.php?id=10143', 'https://www.macutea.com.tw/source/%E5%92%96%E5%95%A1-%E5%AE%98%E7%B6%B2918x574.jpg', 'Ảnh giới thiệu dòng cà phê', 'MACU'],
    ['mega-mgccoffee.com/bbs/detail/', 'https://img.mega-mgccoffee.com/megahp/manager/upload/bbs/20261209195545288816680.jpg', 'Áp phích bộ món mùa đông', 'Mega MGC Coffee']
  ];
  let latest = '', selected = '', index = 0, active = false, editions = new Map(), fullChecked = 0;
  let fullCheck = null, pending = null, sales = new Map(), warmRetries = 0;
  const day = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const fold = value => String(value || '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  function element(tag, text, cls) {
    const node = document.createElement(tag);
    if (text != null) {
      const value=String(text);
      node.textContent=value.normalize?.('NFC')||value;
    }
    if (cls) node.className = cls;
    return node;
  }
  const nav=by('workspace-nav');
  if(nav?.before && launch?.prepend){
    const dock=element('div',null,'paper-dock');
    nav.before(dock);
    dock.append(nav,launch);
    const fallback=launch.querySelector('svg');
    const art=element('span',null,'paper-launch-art');
    const img=element('img',null,'paper-launch-image');
    art.hidden=true;
    art.setAttribute('aria-hidden','true');
    img.alt='';
    img.decoding='async';
    img.addEventListener('load',()=>{
      art.hidden=false;
      fallback?.classList.add('paper-launch-fallback-hidden');
    },{once:true});
    art.append(img);
    launch.prepend(art);
    img.src='/paper-launch-icon.webp';
  }
  const extraButton=element('button','＋ Tạo số mới','paper-create');
  extraButton.type='button';
  extraButton.setAttribute('aria-label','Tạo số mới từ nguồn tin công khai');
  extraStatus=element('p',null,'paper-create-status');
  extraStatus.setAttribute('role','status');
  latestButton.parentElement?.append(extraButton);
  latestButton.parentElement?.after?.(extraStatus);
  try{
    const saved=JSON.parse(localStorage.getItem(extraKey)||'[]');
    if(Array.isArray(saved)) for(const r of saved.slice(-5))if(isExtra(r)&&day(r.date)&&Array.isArray(r.items)&&r.items.length<=8)editions.set(r.edition_id,r);
  }catch {}
  function setBadge() {
    const unread=[...known].filter(date=>!read.has(date)).length;
    badge.hidden=unread===0;
    badge.textContent=unread;
    launch.setAttribute('aria-label',unread ? 'Báo Gấu Insight, '+unread+' số chưa đọc' : 'Báo Gấu Insight');
  }
  function markRead(date) {
    read.add(date);
    try { localStorage.setItem(key, JSON.stringify([...read].slice(-60))); } catch {}
    setBadge();
  }
  function sourceLinks(row) {
    const links = Array.isArray(row.sources) ? row.sources : row.url ? [{url:row.url, label:row.source}] : [];
    return links.flatMap(link => {
      try {
        const url = new URL(typeof link === 'string' ? link : link.url);
        if (!['https:','http:'].includes(url.protocol)) return [];
        return [{url:url.href, label:(link.label || link.title || link.name || url.hostname)}];
      } catch { return []; }
    });
  }
  const direct = row => sourceLinks(row).some(link => /(^|\.)(facebook|tiktok|instagram)\.com$/.test(new URL(link.url).hostname));
  function marketPages(report, local) {
    let rows = [...(Array.isArray(report.items) ? report.items : [])].filter(row => row?.title &&
      ((row.market === 'VN' || ['vn','viet nam','ha noi','hanoi'].includes(fold(row.region))) === local));
    if (!local) rows.push(...(Array.isArray(report.articles_vi) ? report.articles_vi : []).filter(row => row?.title));
    rows.sort((a,b) => (Number(a.priority)||9)-(Number(b.priority)||9) || Number(direct(b))-Number(direct(a)));
    const used = new Set();
    rows = rows.filter(row => {
      const id = fold(row.title);
      const url = sourceLinks(row)[0]?.url;
      if (used.has(id) || (url && used.has(url))) return false;
      used.add(id); if (url) used.add(url); return true;
    });
    return rows.slice(0,4);
  }
  function illustration(row) {
    const wrap=element('figure',null,'paper-illustration');
    const mark=element('div',null,'paper-engraving');
    mark.setAttribute('aria-hidden','true');
    mark.append(element('i'),element('i'),element('i'));
    const label=element('span',row?.segment || 'Cà phê & trà','paper-overline');
    wrap.append(mark,label,element('figcaption','Minh họa chuyên mục, không phải ảnh sản phẩm.'));
    return wrap;
  }
  function figure(row, eager=false) {
    const sources=sourceLinks(row || {});
    let photo = visuals.find(([needle]) => sources.some(link=>link.url.includes(needle)));
    if (row?.image?.url && typeof row.image.caption==='string' && typeof row.image.credit==='string') {
      try {
        const url=new URL(row.image.url);
        const source=sources.find(link=>link.url===row.image.source);
        if(source && url.protocol==='https:' && !url.username && !url.password && !url.port) {
          const host = new URL(source.url).hostname.replace(/^www\./,'');
          const imageHost=url.hostname.replace(/^www\./,'');
          if(imageHost===host || imageHost.endsWith('.'+host)) photo=[null,url.href,row.image.caption,row.image.credit];
        }
      } catch {}
    }
    if (!photo) return illustration(row);
    const img=element('img');
    img.alt=photo[2];img.referrerPolicy='no-referrer';img.decoding='async';
    if(!eager) img.loading='lazy';
    const frame=element('figure',null,'paper-figure');
    img.addEventListener('error',()=>{frame.replaceWith(illustration(row));},{once:true});
    img.src=photo[1];
    frame.append(img,element('figcaption',photo[2]+' · Ảnh: '+photo[3]));
    return frame;
  }
  function jump(target,text,cls) {
    const b=element('button',text,cls);b.type='button';b.onclick=()=>openPage(target);
    return b;
  }
  const groups=['Việt Nam','Quốc tế','Báo cáo quán','Góc quyết định'];
  function pageList(report) {
    if(!report)return [];
    const pages=[];
    for(const [n,local] of [true,false].entries()){
      const group=groups[n], rows=marketPages(report,local);
      for(let start=0;start<rows.length;start+=2)pages.push({group,rows:rows.slice(start,start+2),part:start/2});
      if(!isExtra(report)&&rows.length>=3&&rows.some(row=>row.action))pages.push({group,watch:rows});
    }
    if(!isExtra(report))pages.push({group:groups[2],kind:'daily'},{group:groups[2],kind:'weekly'});
    pages.push({group:groups[3],desk:0},{group:groups[3],desk:1});
    return pages;
  }
  const pageCount=()=>pageList(editions.get(selected)).length+1;
  const folio=n=>String(n).padStart(2,'0');
  function sectionIndex(pages){
    const rail=element('nav',null,'paper-index');
    rail.setAttribute('aria-label','Mục lục số báo');
    for(const group of groups){
      const i=pages.findIndex(p=>p.group===group);
      if(i!==-1)rail.append(jump(i+1,group+' · '+folio(i+1)));
    }
    return rail;
  }
  function teaser(group,title,text,target){
    const node=element('section',null,'paper-teaser');
    node.append(element('span',group+' · Trang '+folio(target)),jump(target,title,'paper-link-button'));
    if(text)node.append(element('p',text));
    return node;
  }
  function renderCover(report,pages) {
    const mast=element('header',null,'paper-mast');
    const extra=isExtra(report);
    const strap=element('p',null,'paper-overline');
    strap.append(element('span','dalgom coffee','paper-brand'),element('span',extra?' · '+report.edition_label:' · Nhật báo cà phê, matcha & trà'));
    mast.append(strap,
      element('h2','Báo Gấu Insight'),element('p','Hà Nội  /  '+report.date+'  /  '+(extra?'Ấn bản bổ sung':'Ấn bản buổi sáng'),'paper-dateline'));
    article.append(sectionIndex(pages),mast);
    const stories=pages.flatMap((page,i)=>(page.rows||[]).map(row=>({group:page.group,row,target:i+1})));
    const lead=stories[0];
    const grid=element('div',null,'paper-cover-grid');
    const main=element('section',null,'paper-cover-lead');
    if(lead){
      const {row,target,group}=lead;
      const headline=!extra&&report.title ? report.title : row.title;
      main.append(element('p','Tin trang nhất · '+group,'paper-overline'),element('h3',headline,'paper-cover-headline'));
      const story=element('div',null,'paper-cover-story'), text=element('div');
      if(row.signal||row.summary)text.append(element('p',row.signal||row.summary,'paper-deck'));
      if(row.why||row.analysis)text.append(element('p',row.why||row.analysis,'paper-cover-extract'));
      text.append(jump(target,'Đọc bài chính · trang '+folio(target)+' →','paper-link-button'));
      story.append(figure(row,true),text);main.append(story);
    }else main.append(element('h3','Chưa có bản tin đủ căn cứ','paper-cover-headline'));
    const side=element('aside',null,'paper-cover-side');
    side.append(element('h3','Điểm tin','paper-box-heading'));
    const other=stories.find(item=>item.group!==lead?.group);
    const selections=[stories[1],other,...stories.slice(2)].filter((entry,i,all)=>entry&&entry!==lead&&all.indexOf(entry)===i).slice(0,3);
    for(const {row,group,target} of selections)side.append(teaser(group,row.title,row.signal||row.summary,target));
    if(!selections.length)side.append(element('p','Không thêm tin khi nguồn chưa đủ.'));
    grid.append(main,side);article.append(grid);
    const lower=element('div',null,'paper-cover-below');
    const salesPage=pages.findIndex(page=>page.kind==='daily');
    const deskPage=pages.findIndex(page=>page.desk===0);
    if(salesPage>=0)lower.append(teaser(groups[2],'Quán bán thế nào?','Doanh thu, số hóa đơn và món bán nhiều. Đối chiếu cùng thứ, 7 ngày và tháng.',salesPage+1));
    if(deskPage>=0)lower.append(teaser(groups[3],report.editorial_desk?.[0]?.title||'Quán nên thử gì?',report.editorial_desk?.[0]?.intro||report.summary,deskPage+1));
    if(report.coverage)lower.append(element('p',report.coverage,'paper-coverage'));
    article.append(lower);
  }
  function renderSpread(page,eager){
    article.append(element('h2',page.group,'paper-section-title'));
    const layout=element('div',null,'paper-spread');
    for(const [i,row] of page.rows.entries()){
      const item=element('section',null,i?'paper-spread-side':'paper-spread-lead');
      item.append(element('p',i?'Tin cùng chuyên mục':page.part?'Đọc tiếp':'Bài chính','paper-overline'));
      renderMarket(item,row,eager,i===0);
      layout.append(item);
    }
    article.append(layout);
  }
  function renderWatch(page){
    article.append(element('h2',page.group,'paper-section-title'),element('h3','Điều cần theo dõi','paper-watch-title'));
    const layout=element('div',null,'paper-watch');
    for(const row of page.watch.filter(row=>row.action||row.limits||row.cons)){
      const note=element('section',null,'paper-teaser');
      note.append(element('h3',row.title));
      if(row.action)note.append(element('p',row.action));
      if(row.limits||row.cons)note.append(element('p',row.limits||row.cons,'paper-range'));
      layout.append(note);
    }
    article.append(layout);
  }
  function renderMarket(target,row,eager=false,withPhoto=true) {
    target.append(element('h3',row.title,'paper-story-headline'));
    const name=[row.brand||row.source,row.region].filter(Boolean).join(' · ');
    if(name)target.append(element('p',name,'paper-byline'));
    const lead = row.signal || row.summary;
    if(lead)target.append(element('p',lead,'paper-deck'));
    if(withPhoto||row.image)target.append(figure(row,eager));
    const body=element('div',null,'paper-columns');
    const details=Array.isArray(row.editorial)&&row.editorial.length
      ? row.editorial.slice(0,6).map(b=>[b?.title,b?.text])
      : [['Vì sao đáng đọc',row.why||row.analysis],['Gợi ý cho quán',row.action],['Giới hạn nguồn',row.limits||row.cons]];
    for (const [label,detail] of details) {
      if (typeof detail === 'string' && detail.trim()) {
        const section=element('section');
        section.append(element('h4',label || 'Phân tích'),element('p',detail));
        body.append(section);
      }
    }
    target.append(body);
    const sources=element('div',null,'paper-sources');
    for (const link of sourceLinks(row)) {
      const wrap = element('p');
      const a = element('a', link.label);a.href=link.url;a.target='_blank';a.rel='noopener noreferrer';
      wrap.append('Nguồn: ',a);sources.append(wrap);
    }
    target.append(sources);
  }
  const money = n => n == null ? 'chưa có' : new Intl.NumberFormat('vi-VN').format(n) + 'đ';
  const dayLabel = d => typeof d==='string' ? d.slice(8,10)+'/'+d.slice(5,7) : '—';
  const range = p=>p.start===p.end?dayLabel(p.end):dayLabel(p.start)+'–'+dayLabel(p.end);
  const signed = n=>n>0?'+':'';
  const chgMoney=n=>signed(n)+money(n);
  const percent=n=>n==null?'':(' ('+signed(n)+n.toLocaleString('vi-VN')+'%)');
  const rate=n=>n==null?'–':n.toLocaleString('vi-VN');
  function rowList(items) {
    const ul=element('ul',null,'paper-report-items');
    for (const item of items || []) ul.append(element('li',item.name+' · '+item.qty+' phần'+(Number.isFinite(item.net)?' · '+money(item.net):'')));
    return ul;
  }
  function renderCompare(cmp,{details=false}={}) {
    const block=element('section',null,'paper-compare');
    block.append(element('h3',cmp.label));
    block.append(element('p',range(cmp.current)+' so với '+range(cmp.reference),'paper-range'));
    if (!cmp.delta) {
      const coverage=p=>p.missing.length ? ((p.days||p.missing.length)-p.missing.length)+'/'+(p.days||p.missing.length)+' ngày' : 'đủ ngày';
      block.append(element('p','Chưa đủ dữ liệu: kỳ xem '+coverage(cmp.current)+', kỳ đối chiếu '+coverage(cmp.reference)+'. Không tính chênh lệch.'));
      const missing=element('details');
      missing.append(element('summary','Ngày còn thiếu'));
      for(const p of [cmp.current,cmp.reference]) if(p.missing.length)missing.append(element('p',range(p)+': '+p.missing.map(dayLabel).join(', ')));
      block.append(missing);
      return block;
    }
    const d=cmp.delta;
    const table=element('table',null,'paper-metrics');
    const hed=element('tr');
    for (const h of ['Chỉ số','Kỳ xem','Kỳ so','Chênh lệch']){const th=element('th',h);th.scope='col';hed.append(th);}
    const thead=element('thead');thead.append(hed);table.append(thead);
    const tbody=element('tbody');
    for(const values of [
      ['Doanh thu thuần',money(cmp.current.net),money(cmp.reference.net),chgMoney(d.net)+percent(d.net_pct)],
      ['Hóa đơn',cmp.current.orders,cmp.reference.orders,signed(d.orders)+d.orders+percent(d.orders_pct)],
      ['Tiền/hóa đơn',money(cmp.current.average),money(cmp.reference.average),d.average===null?'–':chgMoney(d.average)]]) {
      const tr=element('tr');const th=element('th',values[0]);th.scope='row';tr.append(th,...values.slice(1).map(v=>element('td',v)));tbody.append(tr);
    }
    table.append(tbody);
    const tableWrap=element('div',null,'paper-table-scroll');tableWrap.append(table);block.append(tableWrap);
    if(Number.isFinite(d.volume)){
      const main=Math.abs(d.volume)>=Math.abs(d.basket)?'số hóa đơn':'tiền trung bình mỗi hóa đơn';
      block.append(element('p','Phần thay đổi lớn hơn đến từ '+main+'. Tách theo số học: thay đổi lượng hóa đơn '+chgMoney(d.volume)+'; thay đổi giá trị mỗi hóa đơn '+chgMoney(d.basket)+'. Hai phần này không cho biết nguyên nhân.'));
    }
    if(cmp.product_complete===false){
      block.append(element('p','Có đủ A01 để so doanh thu và hóa đơn, chưa đủ B04 để xếp món tăng/giảm cho kỳ này.','paper-range'));
    }
    if(details){
      for(const [label,list] of [['Đóng góp tăng doanh thu',cmp.gains],['Đóng góp giảm doanh thu',cmp.losses]]){
        if(!list?.length)continue;
        const ul=element('ul',null,'paper-report-items');
        for(const item of list)ul.append(element('li',item.name+': '+item.old_qty+' → '+item.this_qty+' phần, '+chgMoney(item.delta_net)+'. Trên 100 hóa đơn: '+rate(item.old_rate)+' → '+rate(item.this_rate)+' phần.'));
        block.append(element('h4',label),ul);
      }
      if(cmp.gains?.length || cmp.losses?.length)block.append(element('p','Số phần trên 100 hóa đơn không phải tỷ lệ hóa đơn có món. Kiểm tra hết hàng, đổi mã, khuyến mãi hoặc thay đổi ca trước khi giải thích biến động.','paper-range'));
    }
    return block;
  }
  function renderSales(kind) {
    const data = sales.get(selected);
    const row = data?.[kind];
    article.append(element('h2', kind==='daily'?'Một ngày bán hàng nói được gì?':'Tuần và tháng: tăng nhờ đâu?'));
    if (!data) {article.append(element('p','Đang kiểm tra dữ liệu FABi…'));return;}
    if (!row) {article.append(element('p',data.error || 'Chưa có dữ liệu FABi.'));return;}
    article.append(element('p', data.snapshot ? 'Dữ liệu FABi đã xác minh tới ' + data.snapshot + (data.coverage_start?' · Từ '+data.coverage_start:'') + ' · Số nội bộ quán.' : 'Chưa có bản dữ liệu FABi đã xác minh.','paper-range'));
    if(kind==='daily'){
      article.append(element('h3','Ngày đã chốt '+dayLabel(row.end)));
      if(row.missing.length)article.append(element('p','Thiếu số ngày '+row.missing.map(dayLabel).join(', ')+'. Không dùng số tạm trong ca.'));
      else {
        article.append(element('p',money(row.net)+' doanh thu thuần · '+row.orders+' hóa đơn · '+money(row.average)+'/hóa đơn','paper-deck'));
        if(row.missing_items?.length)article.append(element('p','Có A01, chưa có B04 đã đối chiếu cho ngày này.'));
        else article.append(element('h4','Nhóm món bán nhiều'),rowList(row.items));
      }
      if(data.same_weekday) article.append(renderCompare(data.same_weekday,{details:true}));
      article.append(element('h3','Việc kiểm tra ở ca tới'),
        element('p','Dùng cùng thứ tuần trước làm nền trước khi đổi lịch người hoặc khuyến mãi. Chỉ kiểm tra một thay đổi mỗi lượt: số hóa đơn, số phần của món chủ lực trên 100 hóa đơn, hoặc trung bình tiền mỗi hóa đơn.'));
    }else{
      for (const [n,c] of (data.comparisons||[]).entries())article.append(renderCompare(c,{details:n<2}));
      if(!(data.comparisons||[]).length)article.append(element('p','Ứng dụng chưa trả được so sánh nhiều kỳ cho số này.'));
      article.append(element('h3','Chọn một việc để thử'),
        element('p','Nếu lượng hóa đơn là phần giảm lớn hơn, ưu tiên kiểm tra khung giờ và cách kéo khách. Nếu tiền/hóa đơn giảm dù lượng hóa đơn ổn, thử lời gợi ý bán kèm thay vì giảm giá. So lại đúng nhóm ca sau 7 ngày; chưa đủ dữ liệu thì không mở rộng thử nghiệm.'));
      article.append(element('p','Đây là doanh thu thuần, không phải lãi. Muốn kết luận về lãi cần giá vốn, phí kênh và chi phí vận hành.','paper-range'));
    }
  }
  function renderDesk(report, deskIndex){
    const summary=report.editorial_desk?.[deskIndex];
    article.append(element('h2',summary?.title||(deskIndex?'Sổ thử nghiệm tuần':'Từ tin thị trường đến quyết định')));
    if(summary?.intro)article.append(element('p',summary.intro,'paper-deck'));
    const body=element('div',null,'paper-columns');
    const fallback=[
      {title:'Đọc trước khi thử',text:'Chọn một việc từ số này và đọc đối chiếu số ngày, số tuần ở hai trang FABi trước khi quyết định.'},
      {title:'Đo được thì mới làm tiếp',text:'Giữ nguyên giá và công thức khi chỉ thử nội dung. Đếm số phần trên 100 hóa đơn và đối chiếu các ca cùng thứ. Không coi biến động một ngày là xu hướng.'}
    ];
    for(const row of (Array.isArray(summary?.sections)?summary.sections:fallback).slice(0,6)){
      if(typeof row?.text!=='string') continue;
      const part=element('section');part.append(element('h3',row.title||'Ghi chú'),element('p',row.text));body.append(part);
    }
    article.append(body);
  }
  function render(preview=false) {
    if(!preview && turning)return;
    const report=editions.get(selected);
    if(!active||!report)return;
    const pages=pageList(report),totalPages=pages.length+1;
    if(!preview)index=Math.min(index,pages.length);
    const page=pages[index-1];
    article.classList.toggle('paper-cover',index===0);
    if(index===0){article.replaceChildren();renderCover(report,pages);}
    else{
      const heading=element('div',null,'paper-folio');
      heading.append(jump(0,'Báo Gấu Insight','paper-link-button'),element('span',page.group+' · '+report.date),element('b',String(index).padStart(2,'0')));
      article.replaceChildren(heading);
      if(page.kind)renderSales(page.kind);
      else if(Number.isInteger(page.desk))renderDesk(report,page.desk);
      else if(page.rows)renderSpread(page,preview);
      else if(page.watch)renderWatch(page);
    }
    const corners=element('div',null,'paper-corners');
    if(index>0){const corner=jump(index-1,'','paper-corner paper-corner-left');corner.setAttribute('aria-label','Giở về trang trước');corners.append(corner);}
    if(index<totalPages-1){const corner=jump(index+1,'','paper-corner paper-corner-right');corner.setAttribute('aria-label','Giở sang trang sau');corners.append(corner);}
    article.append(corners);
    book.hidden=false;gesture.hidden=false;
    if(!preview)finishPage(report,pages);
    return {report,pages};
  }
  function finishPage(report,pages) {
    const totalPages=pages.length+1;
    book.dataset.first=String(index===0);book.dataset.last=String(index===totalPages-1);
    prevButton.disabled=index===0;nextButton.disabled=index===totalPages-1;
    count.textContent=index===0?'Trang nhất':index+' / '+(totalPages-1);
    count.parentElement.hidden=false;
    latestButton.hidden=selected===latest;
    latestButton.textContent=isExtra(report)?'Về số chính':'Số mới nhất';
    if(pages[index-1]?.kind)void loadSales(report.date);
    if(openFromLaunch&&index===0&&totalPages>1){
      openFromLaunch=false;enterPending=false;
      const date=selected;
      if(reduced()){openPage(1);return;}
      // Paint the cover before peeling it back. The first page below is live.
      frame(()=>frame(()=>{if(active&&selected===date&&index===0&&!turning)openPage(1);}));
    }else if(enterPending){
      enterPending=false;
      if(!reduced())oneShot(book,'paper-opening');
    }
  }
  async function loadSales(date) {
    if (sales.has(date)) return;
    sales.set(date,null);
    try {
      const result = await fetch('/api/insight/paper-sales?issue='+encodeURIComponent(date));
      sales.set(date,await result.json());
    } catch {sales.set(date,{error:'Chưa tải được báo cáo FABi.'});}
    if (date===selected && pageList(editions.get(selected))[index-1]?.kind) render();
  }
  function select(date) {
    if (!editions.has(date)) return;
    pointer=null;clearLeaf();book.style.minHeight='';
    selected=date;index=0;edition.value=date;
    render();
    if (active && day(date)) markRead(date);
  }
  function syncOptions() {
    const keys=[...editions.keys()].sort().reverse();
    edition.replaceChildren(...keys.map(k=>new Option(editions.get(k).edition_label||k,k)));
    edition.disabled=!keys.length;
    if(selected)edition.value=selected;
  }
  async function createExtra() {
    if(extraPending||!active)return;
    extraPending=true;extraButton.disabled=true;extraButton.setAttribute('aria-busy','true');
    extraButton.textContent='Đang quét nguồn…';
    extraStatus.textContent='Đang kiểm tra bài công khai. Số chính vẫn giữ nguyên.';
    try{
      const session=await fetch('/api/status').then(r=>r.ok?r.json():null);
      if(!session?.csrf) throw Error('Phiên đã hết hạn. Hãy tải lại web.');
      const seen=[];
      for(const report of [...editions.values()].filter(r=>isExtra(r)||r.date===latest).reverse()){
        for(const item of report.items||[])for(const link of sourceLinks(item))if(!seen.includes(link.url))seen.push(link.url);
      }
      const init={method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':session.csrf},
        body:JSON.stringify({seen:seen.slice(0,80)})};
      if(typeof AbortSignal!=='undefined'&&AbortSignal.timeout)init.signal=AbortSignal.timeout(30000);
      const response=await fetch('/api/insight/paper-extra',init);
      const data=await response.json();
      if(!response.ok)throw Error(data.error||'Chưa quét được nguồn. Số chính vẫn giữ nguyên.');
      if(!isExtra(data.report)||!Array.isArray(data.report.items)||!data.report.items.length){
        extraStatus.textContent=data.source_checks?.reached===0
          ? 'Nguồn tin chưa phản hồi. Số đang đọc vẫn giữ nguyên; thử lại sau.'
          : 'Chưa có thêm tin phù hợp sau lần quét này. Số đang đọc vẫn giữ nguyên.';return;
      }
      const report=data.report;
      editions.set(report.edition_id,report);
      const extras=[...editions.values()].filter(isExtra).sort((a,b)=>a.edition_id.localeCompare(b.edition_id));
      for(const old of extras.slice(0,-5))editions.delete(old.edition_id);
      try{localStorage.setItem(extraKey,JSON.stringify(extras.slice(-5)));}catch {}
      syncOptions();
      if(active)select(report.edition_id);
      extraStatus.textContent=report.edition_label+' · '+report.items.length+' tin đọc thêm. Số này lưu trên trình duyệt đang dùng.';
    }catch(err){
      extraStatus.textContent=err?.name==='TimeoutError'?'Nguồn chưa phản hồi kịp. Số đang đọc vẫn giữ nguyên.':
        (err?.message==='Failed to fetch'?'Chưa kết nối được nguồn. Thử lại sau.':err?.message||'Chưa tạo được số mới.');
    }finally{
      extraPending=false;extraButton.disabled=false;extraButton.removeAttribute('aria-busy');extraButton.textContent='＋ Tạo số mới';
    }
  }
  extraButton.onclick=()=>void createExtra();
  function sync(payload, full) {
    const previous=editions.get(selected);
    if (Array.isArray(payload.history)) for (const report of payload.history) if (day(report?.date) && report.date!==latest) editions.set(report.date,report);
    if (day(payload.report?.date) && payload.report.date>=latest) {
      latest=payload.report.date;editions.set(latest,payload.report);
    }
    if (Array.isArray(payload.dates)) known=new Set(payload.dates.filter(day));
    if (full && Array.isArray(payload.history)) known=new Set(payload.history.map(report=>report?.date).filter(day));
    if (latest) known.add(latest);
    setBadge();
    if (!full || !active) return;
    syncOptions();
    if (!latest) {status.textContent='Chưa có số báo đã xuất bản.';return;}
    if(!selected && payload.stale && payload.checking && warmRetries<2){
      warmRetries++;
      status.textContent='Đang lấy số đã xuất bản mới nhất…';
      setTimeout(()=>{if(active && !selected)void refresh(true);},3000);
      return;
    }
    status.textContent=payload.stale?'Chưa thấy số mới cho '+payload.expected+'. Đang hiện số đã xuất bản.':'';
    if (!selected) select(latest);
    else{
      edition.value=selected;
      if(!turning&&JSON.stringify(previous)!==JSON.stringify(editions.get(selected)))render();
    }
  }
  async function refresh(full=false) {
    if (full && fullCheck) return fullCheck;
    if (!full && pending) return pending;
    const work=(async()=>{
      try {
        const response = await fetch('/api/insight/daily'+(full?'':'?dates=1'));
        if (!response.ok) throw Error(String(response.status));
        sync(await response.json(),full);
        if (full) fullChecked=Date.now();
      } catch { if (full && active) status.textContent='Chưa tải được bản tin. Mở lại tab Báo để thử lại.'; }
      finally {if(full)fullCheck=null;else pending=null;}
    })();
    if (full) fullCheck=work;else pending=work;
    return work;
  }
  const reduced=()=>mini||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const canPeel=()=>!window.CSS?.supports||window.CSS.supports('clip-path','polygon(0 0, 100% 0, 0 100%)');
  const activeMotion=new WeakMap();
  function oneShot(node,name) {
    const old=activeMotion.get(node);
    if(old) node.classList.remove(old.name);
    const token={name};
    activeMotion.set(node,token);
    node.classList.add(name);
    setTimeout(()=>{
      if(activeMotion.get(node)!==token)return;
      node.classList.remove(name);activeMotion.delete(node);
    },420);
  }
  const frame=fn=>window.requestAnimationFrame?.(fn) ?? setTimeout(fn,16);
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function clearLeaf() {
    if(turning){turning.layer.remove();turning=null;book.style.minHeight='';}
  }
  const paperPolygon=points=>points.length<3?'polygon(0 0,0 0,0 0)':
    'polygon('+points.map(([x,y])=>x.toFixed(2)+'px '+y.toFixed(2)+'px').join(',')+')';
  function halfPlane(rect,mid,n,side) {
    const signed=([x,y])=>side*((x-mid[0])*n[0]+(y-mid[1])*n[1]);
    return rect.flatMap((p,i)=>{
      const q=rect[(i+1)%rect.length],a=signed(p),b=signed(q),out=[];
      if(a>=0)out.push(p);
      if((a>=0)!==(b>=0)){const t=a/(a-b);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}
      return out;
    });
  }
  function draw(flow,distance,dy=0) {
    if(turning!==flow)return;
    const w=flow.width,h=flow.height,d=clamp(distance,0,w*2),y=clamp(dy,-h,h);
    flow.distance=d;flow.dy=y;
    const corner=flow.corner,tx=corner[0]+(flow.forward?-d:d),ty=corner[1]+y;
    const dx=corner[0]-tx,dv=corner[1]-ty,len=Math.hypot(dx,dv);
    if(len<.4){
      flow.front.style.clipPath='none';flow.flap.hidden=true;flow.shadow.hidden=true;return;
    }
    const nx=dx/len,ny=dv/len,n=[nx,ny],mid=[(corner[0]+tx)/2,(corner[1]+ty)/2];
    const rect=[[0,0],[w,0],[w,h],[0,h]],folded=halfPlane(rect,mid,n,1);
    const plane=nx*mid[0]+ny*mid[1],cross=-2*nx*ny;
    const reflect=([x0,y0])=>{const u=2*(plane-nx*x0-ny*y0);return [x0+nx*u,y0+ny*u];};
    flow.front.style.clipPath=paperPolygon(halfPlane(rect,mid,n,-1));
    flow.flap.style.clipPath=paperPolygon(folded);
    // Reflect the lifted corner about the diagonal crease: it lands exactly
    // on the displaced grip (both x and y), rather than rotating a whole edge.
    flow.flap.style.transform='matrix('+[1-2*nx*nx,cross,cross,1-2*ny*ny,2*nx*plane,2*ny*plane].map(x=>x.toFixed(6)).join(',')+')';
    flow.shadowShape.style.clipPath=paperPolygon(folded.map(reflect));
    const soft=clamp(len*.18,7,42);
    flow.shade.style.width=soft+'px';
    flow.shade.style.transform='translate('+mid[0]+'px,'+mid[1]+'px) rotate('+Math.atan2(ny,nx)+'rad) translateY(-50%)';
    flow.shadow.style.opacity=(.26*clamp(len/36,0,1)*clamp((2*w-d)/(w*.32),0,1)).toFixed(3);
    flow.flap.hidden=folded.length<3;flow.shadow.hidden=flow.flap.hidden;
  }
  function prepareLeaf(target,gripY=null) {
    if(!active || !selected || target<0 || target>=pageCount() || target===index)return null;
    clearLeaf();
    const width=article.clientWidth,height=article.clientHeight;
    if(reduced() || !canPeel() || !width || !height)return null;
    book.classList.remove('paper-opening');
    const from=index,forward=target>from;
    const scroll=by('workspace-scroll'),view=scroll?.getBoundingClientRect?.(),sheet=article.getBoundingClientRect?.();
    const visibleBottom=view&&sheet?clamp(view.bottom-sheet.top-9,0,height):height;
    const corner=[forward?width:0,gripY===null?visibleBottom:clamp(gripY,0,height)];
    const layer=element('div',null,'paper-turn');
    layer.setAttribute('aria-hidden','true');layer.inert=true;
    layer.style.setProperty('--leaf-height',height+'px');
    const front=element('div',null,'paper-peel-front');
    const shadow=element('div',null,'paper-peel-shadow');
    const shadowShape=element('div',null,'paper-peel-silhouette');shadow.append(shadowShape);
    const flap=element('div',null,'paper-peel-flap');
    const shade=element('div',null,'paper-peel-crease');
    const outgoing=Array.from(article.childNodes||article.children);
    const copy=article.cloneNode(true);copy.removeAttribute('id');copy.removeAttribute('tabindex');
    front.append(copy);
    const reverse=copy.cloneNode(true);reverse.classList.add('paper-peel-ink');
    flap.append(reverse,shade);
    layer.append(front,shadow,flap);
    book.style.minHeight=height+'px';
    book.append(layer);
    const flow={layer,front,shadow,shadowShape,flap,shade,width,height,corner,from,target,forward,outgoing,distance:0,dy:0,settling:false,automatic:gripY===null};
    turning=flow;
    index=target;flow.next=render(true);index=from;
    draw(flow,0);
    return flow;
  }
  function alignBook() {
    const scroller=by('workspace-scroll');
    if(!scroller||!scroller.getBoundingClientRect||!book.getBoundingClientRect)return;
    const y=book.getBoundingClientRect().top-scroller.getBoundingClientRect().top;
    // The desktop buttons sit below tall pages. Bring the paper back into
    // view before the first animation frame, not after it has already turned.
    if(y < -10 || y > Math.min(190,scroller.clientHeight*.5))
      scroller.scrollTop=Math.max(0,scroller.scrollTop+y-8);
  }
  function settle(flow,commit,fast=false,velocity=0) {
    if(turning!==flow||flow.settling)return;
    flow.settling=true;
    const start=flow.distance,dy=flow.dy,end=commit?flow.width*2:0;
    const delta=end-start;
    const ms=fast?310:commit?385:275;
    // Match some of the release speed, then ease to rest without overshoot.
    const tangent=delta>0?clamp(velocity*ms/delta,0,2):0;
    let first,elapsed=0;
    const animate=now=>{
      if(turning!==flow)return;
      if(Number.isFinite(now)){first??=now;elapsed=now-first;}
      else elapsed+=16;
      const t=clamp(elapsed/ms,0,1),s=t*t*(3-2*t)+t*(1-t)*(1-t)*tangent;
      const arch=commit?Math.sin(Math.PI*s)*Math.min(flow.height*.18,flow.width*(flow.automatic ? .37 : .12)):0;
      const curlDirection=flow.corner[1]<flow.height*.33?1:-1;
      draw(flow,start+delta*s,dy*(1-s)+curlDirection*arch);
      if(t<1){frame(animate);return;}
      index=commit?flow.target:flow.from;
      if(!commit){
        // Put back the actual original nodes, including their existing images.
        article.classList.toggle('paper-cover',index===0);
        article.replaceChildren(...flow.outgoing);
      }
      clearLeaf();
      // The revealed page is already the real article. Never build it twice,
      // refocus it, or move the scroll position in this last frame.
      if(commit&&flow.next)finishPage(flow.next.report,flow.next.pages);
      if(commit&&flow.focus)article.focus?.({preventScroll:true});
    };
    frame(animate);
  }
  function openPage(target,focus=false) {
    if(!active || !selected || target<0 || target>=pageCount() || target===index || turning)return;
    alignBook();
    const flow=prepareLeaf(target);
    if(!flow){
      const direction=target>index?'paper-flat-next':'paper-flat-prev';
      index=target;render();
      if(focus)article.focus?.({preventScroll:true});
      if(!reduced()&&!canPeel()) oneShot(article,direction);
      return;
    }
    flow.focus=focus;
    frame(()=>settle(flow,true,true,flow.width*.005));
  }
  function turn(delta) {openPage(index+delta);}
  prevButton.onclick=()=>turn(-1);nextButton.onclick=()=>turn(1);
  edition.onchange=()=>select(edition.value);
  latestButton.onclick=()=>select(latest);
  book.addEventListener('pointerdown',e=>{
    if(!active || !selected || turning || mini || e.isPrimary===false || e.button!==0) return;
    if(e.target.closest?.('a,select,input,button:not(.paper-corner)')) return;
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp,move:null,flow:null,queued:false};
  });
  book.addEventListener('pointermove',e=>{
    const p=pointer;if(!p||p.id!==e.pointerId)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(!p.flow&&!p.direction){
      if(Math.abs(dy)>11 && Math.abs(dy)>Math.abs(dx)*1.1){pointer=null;return;}
      if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(dy)*1.15)return;
      p.direction=dx<0?-1:1;
      p.target=index-p.direction;
      if(p.target<0||p.target>=pageCount()){pointer=null;return;}
      p.flow=prepareLeaf(p.target,p.y-(article.getBoundingClientRect?.()?.top??0));
      book.setPointerCapture?.(e.pointerId);
    }
    if(!p.direction)return;
    const distance=Math.max(0,dx*p.direction);
    if(p.move&&e.timeStamp>p.move.at){
      const v=(distance-p.move.distance)/(e.timeStamp-p.move.at);
      p.velocity=(p.velocity??v)*.45+v*.55;
    }
    p.move={distance,dy,at:e.timeStamp};
    if(e.cancelable)e.preventDefault();
    if(p.flow&&!p.queued){p.queued=true;frame(()=>{
      p.queued=false;if(pointer===p && p.move)draw(p.flow,p.move.distance,p.move.dy);
    });}
  });
  function endPointer(e,cancelled=false) {
    const p=pointer;if(!p||p.id!==e.pointerId)return;
    pointer=null;
    if(!p.direction)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    const distance=cancelled?0:Math.max(0,dx*p.direction),elapsed=Math.max(1,e.timeStamp-p.at);
    const width=p.flow?.width||article.clientWidth||360;
    const quick=distance>=42&&elapsed<=245&&distance/elapsed>=.44;
    const commit=!cancelled&&(quick||distance>=width*.41)&&Math.abs(dx)>Math.abs(dy)*1.15;
    suppressClickUntil=Date.now()+280;
    if(p.flow){
      if(!cancelled)draw(p.flow,distance,dy);
      settle(p.flow,commit,quick,e.timeStamp-(p.move?.at??0)<90?(p.velocity??distance/elapsed):0);
    }else if(commit){index=p.target;render();}
  }
  book.addEventListener('pointerup',e=>endPointer(e));
  book.addEventListener('pointercancel',e=>endPointer(e,true));
  book.addEventListener('lostpointercapture',e=>endPointer(e,true));
  book.addEventListener('pointerleave',e=>{if(pointer?.id===e.pointerId&&!pointer.direction)pointer=null;});
  book.addEventListener('click',e=>{if(Date.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
  article.addEventListener('click',e=>{
    if(index!==0||e.button>0)return;
    if(e.target.closest?.('a,button,select,input,textarea')||window.getSelection?.()?.isCollapsed===false)return;
    openPage(1);
  });
  article.tabIndex=0;
  article.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();openPage(index+(e.key==='ArrowRight'?1:-1),true);}});
  launch?.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button>0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    openFromLaunch=true;
  });
  window.dalgomPaper={
    open(){
      if(!active){
        enterPending=true;
        if(openFromLaunch&&selected)index=0;
      }
      active=true;
      if(selected)render();
      if(!selected||Date.now()-fullChecked>60_000)void refresh(true);
    },
    close(){active=false;pointer=null;openFromLaunch=false;clearLeaf();book.style.minHeight='';}
  };
  const update=()=>{if(!document.hidden) void refresh(active);};
  if(location.hash!=='#bao') update();
  document.addEventListener('visibilitychange',update);
  window.addEventListener?.('storage',e=>{
    if(e.key===key){try{const saved=JSON.parse(e.newValue||'[]');if(Array.isArray(saved))read=new Set(saved);}catch{}setBadge();}
  });
  setInterval(update,120_000);
})();
