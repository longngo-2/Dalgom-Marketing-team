(() => {
  const pane = document.querySelector('#workspace-paper');
  if (!pane) return;
  const by = id => document.getElementById(id);
  const edition = by('paper-edition'), badge = by('paper-unread'), article = by('paper-page');
  const status = by('paper-status'), count = by('paper-count'), latestButton = by('paper-latest');
  const prevButton = by('paper-prev'), nextButton = by('paper-next');
  const launch = by('paper-launch'), book=by('paper-book'), gesture=by('paper-gesture');
  let known=new Set(), turning=null;
  const key = 'dalgom-paper-read-v1';
  let read = new Set();
  try { const saved = JSON.parse(localStorage.getItem(key) || '[]'); if (Array.isArray(saved)) read = new Set(saved); } catch {}
  const totalPages = 11;
  const visuals = [
    ['/ba-trieu/', 'https://solushanoi.vn/img/solus2/mat-tien.webp', 'Phối cảnh mặt tiền cơ sở Bà Triệu', 'SOLUS'],
    ['solushanoi.vn/menu/', 'https://solushanoi.vn/img/menu/cococloud.webp', 'Matcha Coco Cloud trên menu', 'SOLUS'],
    ['news_detail.php?id=10143', 'https://www.macutea.com.tw/source/%E5%92%96%E5%95%A1-%E5%AE%98%E7%B6%B2918x574.jpg', 'Ảnh giới thiệu dòng cà phê', 'MACU'],
    ['mega-mgccoffee.com/bbs/detail/', 'https://img.mega-mgccoffee.com/megahp/manager/upload/bbs/20261209195545288816680.jpg', 'Áp phích bộ món mùa đông', 'Mega MGC Coffee']
  ];
  let latest = '', selected = '', index = 0, active = false, editions = new Map(), fullChecked = 0;
  let fullCheck = null, pending = null, sales = new Map();
  const day = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const fold = value => String(value || '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  function element(tag, text, cls) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = String(text);
    if (cls) node.className = cls;
    return node;
  }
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
    rows.sort((a,b) => Number(direct(b)) - Number(direct(a)));
    const used = new Set();
    rows = rows.filter(row => {
      const id = fold(row.title);
      const url = sourceLinks(row)[0]?.url;
      if (used.has(id) || (url && used.has(url))) return false;
      used.add(id); if (url) used.add(url); return true;
    });
    return Array.from({length:4}, (_,n) => ({group:local?'Việt Nam':'Quốc tế', row:rows[n]}));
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
  function renderCover(report,pages) {
    const mast=element('header',null,'paper-mast');
    mast.append(element('p','dalgom coffee · ấn bản mỗi sáng','paper-overline'),
      element('h2','Báo Gấu Insight'),element('p','HÀ NỘI  /  '+report.date+'  /  CÀ PHÊ, MATCHA & TRÀ','paper-dateline'));
    article.append(mast);
    const rail=element('nav',null,'paper-index');
    rail.setAttribute('aria-label','Mục lục số báo');
    rail.append(jump(1,'Việt Nam'),jump(5,'Quốc tế'),jump(9,'Báo cáo quán'));
    article.append(rail);
    const lead=pages.findIndex(p=>p.row);
    if(lead<0){
      article.append(element('h3','Chưa có bài đã xác minh', 'paper-cover-headline')); return;
    }
    const grid=element('div',null,'paper-cover-grid');
    const main=element('div',null,'paper-cover-lead');
    const row=pages[lead].row;
    main.append(element('p','TIN TRANG NHẤT','paper-overline'),element('h3',row.title,'paper-cover-headline'));
    const photo=figure(row,true);
    if(photo)main.append(photo);
    if (row.signal||row.summary) main.append(element('p',row.signal||row.summary,'paper-deck'));
    main.append(jump(lead+1,'Đọc bài · trang '+(lead+1)+' →','paper-link-button'));
    const side=element('aside',null,'paper-cover-side');
    side.append(element('p','TRONG SỐ NÀY','paper-overline'));
    for (const n of [lead===1?0:1,4,7]) {
      const entry=pages[n];
      if (!entry?.row || n===lead)continue;
      const block=element('div',null,'paper-teaser');
      block.append(element('span',entry.group+' · '+String(n+1).padStart(2,'0')),
        jump(n+1,entry.row.title,'paper-link-button'));
      side.append(block);
    }
    side.append(element('div','Báo cáo quán · trang 09–10','paper-cover-note'));
    grid.append(main,side);article.append(grid);
  }
  function renderMarket(row) {
    if (!row) {
      article.append(element('h2','Chưa có tin đủ căn cứ'),element('p','Mục này chưa có nguồn đã xác minh cho số báo đang đọc.'));
      return;
    }
    article.append(element('h2', row.title));
    const name=[row.brand||row.source,row.region].filter(Boolean).join(' · ');
    if(name)article.append(element('p',name,'paper-byline'));
    const lead = row.signal || row.summary;
    if(lead)article.append(element('p',lead,'paper-deck'));
    const photo=figure(row);
    if(photo)article.append(photo);
    const body=element('div',null,'paper-columns');
    for (const [label,detail] of [['Vì sao đáng đọc',row.why||row.analysis],['Gợi ý cho quán',row.action],['Giới hạn nguồn',row.limits]]) {
      if (typeof detail === 'string' && detail.trim()) {
        const section=element('section');
        section.append(element('h3',label),element('p',detail));
        body.append(section);
      }
    }
    article.append(body);
    const sources=element('div',null,'paper-sources');
    for (const link of sourceLinks(row)) {
      const wrap = element('p');
      const a = element('a', link.label);a.href=link.url;a.target='_blank';a.rel='noopener noreferrer';
      wrap.append('Nguồn: ',a);sources.append(wrap);
    }
    article.append(sources);
  }
  const money = n => n == null ? 'chưa có' : new Intl.NumberFormat('vi-VN').format(n) + 'đ';
  function renderSales(kind) {
    const data = sales.get(selected);
    const row = data?.[kind];
    article.append(element('h2', kind==='daily'?'Doanh số ngày đã chốt':'So sánh hai tuần đã chốt'));
    if (!data) {article.append(element('p','Đang kiểm tra dữ liệu FABi…'));return;}
    if (!row) {article.append(element('p',data.error || 'Chưa có dữ liệu FABi.'));return;}
    article.append(element('p', data.snapshot ? 'Dữ liệu FABi đã xác minh tới ' + data.snapshot + '. Đây là bản dữ liệu đã lưu, không phải đồng bộ trực tiếp.' : 'Chưa có bản dữ liệu FABi đã xác minh.'));
    article.append(element('p', row.start===row.end ? row.end : row.start+' – '+row.end));
    if (row.missing.length) {article.append(element('p','Thiếu: '+row.missing.join(', ')+'. Không ước tính số liệu.'));return;}
    article.append(element('p',money(row.net)+' doanh thu thuần · '+row.orders+' hóa đơn · '+money(row.average)+'/hóa đơn'));
    for (const item of row.items) article.append(element('p',item.name+' · '+item.qty+' phần'));
    if (kind === 'weekly') {
      const prior = data.previous;
      if (prior.missing.length) article.append(element('p','Chưa so sánh được kỳ trước. Thiếu: '+prior.missing.join(', ')+'.'));
      else {
        const delta = row.net - prior.net;
        article.append(element('p','Tuần trước ('+prior.start+' – '+prior.end+'): '+money(prior.net)+' · '+prior.orders+' hóa đơn.'));
        article.append(element('p','Chênh lệch: '+(delta>0?'+':'')+money(delta)+' doanh thu thuần.'));
      }
    }
  }
  function render() {
    const report = editions.get(selected);
    if (!active || !report) return;
    const pages = [...marketPages(report,true),...marketPages(report,false),
      {group:'Báo cáo quán',kind:'daily'},{group:'Báo cáo quán',kind:'weekly'}];
    const page = pages[index-1];
    article.classList.toggle('paper-cover',index===0);
    if(index===0) { article.replaceChildren(); renderCover(report,pages); }
    else {
      const heading=element('div',null,'paper-folio');
      heading.append(jump(0,'Báo Gấu Insight','paper-link-button'),element('span',page.group+' · '+report.date),element('b',String(index).padStart(2,'0')));
      article.replaceChildren(heading);
      if (page.kind) {renderSales(page.kind);void loadSales(report.date);}
      else renderMarket(page.row);
    }
    book.hidden=false;
    gesture.hidden=false;
    book.dataset.first=String(index===0);
    book.dataset.last=String(index===totalPages-1);
    const corners=element('div',null,'paper-corners');
    if(index>0){const corner=jump(index-1,'', 'paper-corner paper-corner-left');corner.setAttribute('aria-label','Giở về trang trước');corners.append(corner);}
    if(index<totalPages-1){const corner=jump(index+1,'','paper-corner paper-corner-right');corner.setAttribute('aria-label','Giở sang trang sau');corners.append(corner);}
    article.append(corners);
    prevButton.disabled=index===0;
    nextButton.disabled=index===totalPages-1;
    count.textContent=index===0?'Trang nhất':index+' / 10';
    count.parentElement.hidden=false;
    latestButton.hidden=report.date===latest;
  }
  async function loadSales(date) {
    if (sales.has(date)) return;
    sales.set(date,null);
    try {
      const result = await fetch('/api/insight/paper-sales?issue='+encodeURIComponent(date));
      sales.set(date,await result.json());
    } catch {sales.set(date,{error:'Chưa tải được báo cáo FABi.'});}
    if (date===selected && index>=9) render();
  }
  function select(date) {
    if (!editions.has(date)) return;
    selected=date;index=0;edition.value=date;
    render();
    if (active) markRead(date);
  }
  function sync(payload, full) {
    if (Array.isArray(payload.history)) for (const report of payload.history) if (day(report?.date) && report.date!==latest) editions.set(report.date,report);
    if (day(payload.report?.date) && payload.report.date>=latest) {
      latest=payload.report.date;editions.set(latest,payload.report);
    }
    if (Array.isArray(payload.dates)) known=new Set(payload.dates.filter(day));
    if (full && Array.isArray(payload.history)) known=new Set(payload.history.map(report=>report?.date).filter(day));
    if (latest) known.add(latest);
    setBadge();
    if (!full || !active) return;
    edition.replaceChildren(...[...editions.keys()].sort().reverse().map(d=>new Option(d,d)));
    edition.disabled=!latest;
    if (!latest) {status.textContent='Chưa có số báo đã xuất bản.';return;}
    status.textContent=payload.stale?'Chưa thấy số mới cho '+payload.expected+'. Đang hiện số đã xuất bản.':'';
    if (!selected) select(latest);
    else {edition.value=selected;render();}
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
  function openPage(target) {
    if (!active || !selected || target<0 || target>=totalPages || target===index) return;
    const forward=target>index;
    const animate=!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches && Boolean(article.clientHeight);
    // Keep an inert copy of the turning leaf, so the next page is underneath throughout.
    const oldPage=animate?article.cloneNode(true):null;
    const height=article.clientHeight;
    if(turning) {turning.remove();turning=null;}
    index=target;render();
    const scroller=by('workspace-scroll');
    if(scroller && scroller.scrollTop>book.offsetTop) scroller.scrollTop=Math.max(0,book.offsetTop-10);
    if(oldPage){
      const layer=element('div',null,'paper-turn '+(forward?'turn-forward':'turn-back'));
      layer.setAttribute('aria-hidden','true');layer.inert=true;
      oldPage.removeAttribute('id');oldPage.removeAttribute('tabindex');oldPage.classList.add('paper-sheet-front');
      layer.style.setProperty('--leaf-height',Math.min(height,article.clientHeight)+'px');
      const leaf=element('div',null,'paper-sheet');
      leaf.append(oldPage,element('div',null,'paper-sheet-back'));
      layer.append(leaf);book.append(layer);turning=layer;
      const done=()=>{layer.remove();if(turning===layer)turning=null;};
      leaf.addEventListener('animationend',done,{once:true});
      setTimeout(done,850);
    }
    article.focus?.({preventScroll:true});
  }
  function turn(delta) {openPage(index+delta);}
  prevButton.onclick=()=>turn(-1);nextButton.onclick=()=>turn(1);
  edition.onchange=()=>select(edition.value);
  latestButton.onclick=()=>select(latest);
  let touch;
  article.addEventListener('touchstart',e=>{if(e.touches.length===1)touch=[e.touches[0].clientX,e.touches[0].clientY];},{passive:true});
  article.addEventListener('touchcancel',()=>{touch=null;},{passive:true});
  article.addEventListener('touchend',e=>{
    if(!touch||e.changedTouches.length!==1)return;
    const dx=e.changedTouches[0].clientX-touch[0],dy=e.changedTouches[0].clientY-touch[1];touch=null;
    if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)*1.7)turn(dx<0?1:-1);
  },{passive:true});
  article.tabIndex=0;
  article.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turn(e.key==='ArrowRight'?1:-1);}});
  window.dalgomPaper={
    open(){active=true;if(selected)render();if(Date.now()-fullChecked>60_000)void refresh(true);},
    close(){active=false;if(turning){turning.remove();turning=null;}}
  };
  const update=()=>{if(!document.hidden) void refresh(active);};
  if(location.hash!=='#bao') update();
  document.addEventListener('visibilitychange',update);
  window.addEventListener?.('storage',e=>{
    if(e.key===key){try{const saved=JSON.parse(e.newValue||'[]');if(Array.isArray(saved))read=new Set(saved);}catch{}setBadge();}
  });
  setInterval(update,120_000);
})();
