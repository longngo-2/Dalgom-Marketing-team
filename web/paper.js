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
    ['/ba-trieu/', 'https://solushanoi.vn/img/solus2/mat-tien.webp', 'Phối cảnh mặt tiền cơ sở Bà Triệu', 'SOLUS', 'portrait'],
    ['matchavibe.vn/products/coconut-matcha-latte', 'https://cdn.hstatic.net/products/200000951169/e044ff805b1446fb31c4ab25c2096c5_large_a242d8652cb14ece9ad2bed8d4159552_534613a90bf44b6994aa2821b78efb8d_grande.jpg', 'Coconut Matcha trong bài so ba nền dừa', 'Matcha Vibe', 'product'],
    ['news_detail.php?id=10143', 'https://www.macutea.com.tw/source/%E5%92%96%E5%95%A1-%E5%AE%98%E7%B6%B2918x574.jpg', 'Ảnh giới thiệu dòng cà phê', 'MACU', 'wide'],
    ['dayungs.com/2026/12/15/', 'https://www.dayungs.com/wp-content/uploads/2026/12/天天抽草莓電子文宣_最新消息.jpg', 'Áp phích chương trình tặng dâu', 'Da Yung’s', 'wide']
  ];
  let latest = '', selected = '', index = 0, active = false, editions = new Map(), fullChecked = 0;
  let fullCheck = null, pending = null, sales = new Map(), warmRetries = 0;
  const phone=window.matchMedia?.('(max-width: 700px), (max-width: 950px) and (pointer: coarse)');
  const paged=()=>!!phone?.matches;
  let leaf=0,leaves=1,layoutFrame=0,mobileOptions,wasMobile=false,mobileCounter,mobileIndex,lastMobileKey='';
  // Safari's visual viewport can move independently of the layout viewport.
  // Keep only the reader shell anchored; never modify the article's own scroll.
  let viewportFrame=0,lastReaderWidth=0,lastReaderHeight=0,readerRestoreFrame=0,heroWidth=0,touchStory=null;
  function fitReaderViewport() {
    if(!wasMobile||!active)return;
    const vv=window.visualViewport;
    if(vv&&Math.abs(vv.scale-1)>.01)return; // keep pinch-to-zoom accessible
    const height=vv?.height||window.innerHeight;
    const width=document.documentElement.clientWidth;
    // The photo hero uses viewport-proportional height, but must not shrink
    // beneath a reading position when Safari toolbars expand. Recompute only
    // on entering the reader or changing orientation/width.
    if(width!==heroWidth&&height>0){heroWidth=width;document.documentElement.style.setProperty('--paper-hero-height',Math.min(350,Math.max(276,height*.45))+'px');}
    const keep=article.scrollTop,key=lastMobileKey,changed=height>0&&lastReaderHeight>0&&Math.abs(height-lastReaderHeight)>.5;
    if(height>0){lastReaderHeight=height;document.documentElement.style.setProperty('--paper-viewport-height',height+'px');}
    if(changed&&key){
      // Reapply after CSS layout and after browser viewport adjustment; clamp only at the real end of the story.
      const restore=()=>{if(active&&wasMobile&&lastMobileKey===key&&!touchStory)article.scrollTop=Math.min(keep,Math.max(0,article.scrollHeight-article.clientHeight));};
      restore();if(readerRestoreFrame)cancelAnimationFrame(readerRestoreFrame);readerRestoreFrame=requestAnimationFrame(()=>{readerRestoreFrame=0;restore();});
    }
    document.documentElement.style.setProperty('--paper-viewport-top',Math.max(0,vv?.offsetTop||0)+'px');
    if(Math.abs(window.scrollY)>1)window.scrollTo(0,0);
  }
  function scheduleReaderViewport(){
    if(!wasMobile||viewportFrame)return;
    viewportFrame=requestAnimationFrame(()=>{viewportFrame=0;fitReaderViewport();});
  }
  function setMobileReader(on) {
    if(!document.body?.classList)return;
    document.body.classList.toggle('paper-reader-mobile',on);
    document.documentElement.classList.toggle('paper-viewport-locked',on);
    pane.classList.toggle('paper-mobile',on);
    if(!on){pane.classList.remove('paper-mobile-reading');lastMobileKey='';by('return-island')?.setAttribute('aria-label','Về đảo');}
    if(mobileCounter)mobileCounter.hidden=!on;
    if(mobileIndex)mobileIndex.hidden=!on;
    if(mobileOptions&&on!==wasMobile)mobileOptions.open=false;
    const changed=on!==wasMobile;
    wasMobile=on;
    if(on){if(changed){lastReaderWidth=document.documentElement.clientWidth;window.scrollTo(0,0);}fitReaderViewport();}
    else{if(viewportFrame)cancelAnimationFrame(viewportFrame);if(readerRestoreFrame)cancelAnimationFrame(readerRestoreFrame);viewportFrame=0;readerRestoreFrame=0;lastReaderHeight=0;heroWidth=0;document.documentElement.style.removeProperty('--paper-hero-height');document.documentElement.style.removeProperty('--paper-viewport-height');document.documentElement.style.removeProperty('--paper-viewport-top');}
  }
  function step(delta) {return {index:index+delta,leaf:0};}
  function paginate(){leaf=0;leaves=1;}
  const paperQuery=new URLSearchParams(location.search||'');
  let landRevenue=['revenue','weekly'].includes(paperQuery.get('paper')), requestedIssue=paperQuery.get('issue')||'';
  const landWeekly=paperQuery.get('paper')==='weekly';
  const revenueId=date=>'revenue-'+date;
  const isWeekly=report=>report?.edition_kind==='weekly';
  const isRevenue=report=>report?.edition_kind==='revenue'||isWeekly(report);
  const weekId=date=>'weekly-'+date;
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
  const sharedHeader=document.querySelector('.workspace-header .workspace-container');
  const readerBack=by('return-island');
  readerBack?.addEventListener('click',e=>{if(active&&paged()&&index>0){e.preventDefault();e.stopImmediatePropagation();openPage(0);}},true);
  if(sharedHeader){mobileCounter=element('span','','paper-mag-counter');mobileCounter.hidden=true;sharedHeader.append(mobileCounter);}
  if(count.parentElement){mobileIndex=element('button','Mục lục','paper-mag-index');mobileIndex.type='button';mobileIndex.hidden=true;mobileIndex.onclick=()=>openPage(0);mobileIndex.setAttribute('aria-label','Mở mục lục số báo');count.parentElement.insertBefore?.(mobileIndex,count.nextSibling||null);}
  const extraButton=element('button','＋ Tạo số mới','paper-create');
  extraButton.type='button';
  extraButton.setAttribute('aria-label','Tạo số mới từ nguồn tin công khai');
  extraStatus=element('p',null,'paper-create-status');
  extraStatus.setAttribute('role','status');
  const headerControls=latestButton.parentElement;
  headerControls?.append(extraButton);
  headerControls?.after?.(extraStatus);
  if(pane.querySelector&&headerControls?.before){
    mobileOptions=element('details',null,'paper-edition-options');
    const summary=element('summary','Tùy chọn');
    const top=element('div',null,'paper-archive-bar');
    const archive=element('label',null,'paper-archive-picker');
    archive.append(element('span','Kho báo'),edition);
    edition.setAttribute('aria-label','Chọn số báo theo ngày');
    headerControls.before(top);
    top.append(archive,mobileOptions);
    const popup=element('div',null,'paper-options-popup');
    mobileOptions.append(summary,popup);
    popup.append(headerControls);
    const pushStatus=by('paper-push-note');if(pushStatus)popup.append(pushStatus);
    popup.append(extraStatus);
  }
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
  const artNotes={
    'dec19-local':['map','≈ 300 m','dalgom coffee ↔ NÂU cà hê','Khoảng cách đường chim bay giữa hai điểm; sơ đồ không theo tỷ lệ.'],
    'dec19-2':['drink','Cùng tên, khác nền','Nước dừa · trà nhài · sữa dừa','Ba cách xây nền cho matcha dừa trong bài.'],
    'dec19-1':['shop','171 Bà Triệu','Không gian dành cho khách nhóm','Minh họa chủ đề, không phải ảnh thực địa.'],
    'dec19-4':['cake','Matcha dâu + bánh','Gợi ý mua kèm','Minh họa cặp món được phân tích, không phải ảnh menu.'],
    'dec19-5':['fruit','Cam tươi','Cầu nối từ trà trái cây sang cà phê','Minh họa ý tưởng sản phẩm của bài.'],
    'dec19-6':['tea','Hojicha + sữa đậm','Đổi kết cấu, giữ vị trà rang','Minh họa thành phần chính; không biểu thị tỷ lệ công thức.'],
    'dec19-7':['gift','Dâu trong ly','Hương vị nối với quà tặng','Minh họa cơ chế của chương trình.'],
    'dec19-8':['cake','Món mùa đông','Đồ uống kéo khách · bánh bán kèm','Minh họa hai vai trò khác nhau của hai nhóm món.']
  };
  // Small, fixed line-art motifs. No remote inputs are interpreted as SVG markup.
  const motifs={
    map:'M18 49c-5-5-12-13-12-20a12 12 0 0 1 24 0c0 7-7 15-12 20Zm0-16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm98 25c-5-5-12-13-12-20a12 12 0 1 1 24 0c0 7-7 15-12 20Zm0-16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM26 52l6 2m8 2 6 1m8 1 6-1m8-2 6-1m8-1 6 1m8 2 7 2M10 66l15 4 19 4 21-3 19-5 20 5 18 5',
    drink:'M38 18h56l-8 52H46zM44 44h43M51 71h30M65 17l6-10h14M48 32l13 6m4-7 13 6',
    shop:'M24 34h86l-8-17H32zM31 34v35h71V34M62 68V46h17v22M39 45h13v12H39zM23 69h88M24 34q8 16 17 0 8 16 17 0 8 16 17 0 8 16 17 0 8 16 18 0',
    cake:'M23 53l54-35 34 35H23v16h88V53M45 38l28 15m-50 8h88M61 24l8-10 8 5',
    fruit:'M35 53a30 30 0 1 1 60 0 30 30 0 1 1-60 0m30-27v53m-26-27h53M46 35l38 37m0-37L46 72M66 22q8-16 23-13-6 13-23 13',
    tea:'M28 54q40 6 70-35 7 50-44 52-15 1-26-17Zm-6 20Q50 68 93 28m-56 1q8-12 18 0-9 10-18 0M95 65q10-12 19 0-8 11-19 0',
    gift:'M24 35h86v13H24zM31 48v25h72V48M61 34v39m12-39v39M67 34C28 23 48 10 56 19l11 15c38-11 18-24 10-15z',
    compare:'M27 29h80v43H27zM27 41h80M40 21v14m54-14v14M40 51h9m12 0h9m12 0h9M40 60h9m12 0h9m12 0h9',
    desk:'M29 12h65v62H29zM40 30l5 5 8-9m6 7h22M40 46l5 5 8-9m6 7h22M40 62h13m6 2h22'
  };
  function relatedArt(row){
    if(row?.art)return row.art;
    if(artNotes[row?.id])return artNotes[row.id];
    const subject=fold([row?.title,row?.segment,row?.kind,row?.category].filter(Boolean).join(' '));
    const variants=[[/banh|croffle|cake|pastry|dessert/,'cake'],[/tang qua|khuyen mai|voucher|uu dai|gift/,'gift'],[/khai truong|co so|mat tien|khong gian|store/,'shop'],
      [/trai cay|chanh|quyt|dao|cam tuoi|fruit/,'fruit'],[/hojicha|tra rang|o long|oolong|tra sua|tea/,'tea'],[/cafe|ca phe|coffee|matcha|latte|espresso|cold brew/,'drink']];
    const style=variants.find(([pattern])=>pattern.test(subject))?.[1]||'desk';
    const useful=String(row?.segment||row?.kind||'Phân tích').slice(0,42);
    return [style,useful,row?.brand||row?.region||'Gấu Insight','Minh họa chủ đề, không phải ảnh thực tế.'];
  }
  function illustration(row) {
    const [style,label,detail,caption]=relatedArt(row);
    const wrap=element('figure',null,'paper-illustration paper-art paper-art-'+style);
    const picture=element('div',null,'paper-art-box');
    if(document.createElementNS){
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 134 84');
      svg.setAttribute('aria-hidden','true');
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d',motifs[style]||motifs.desk);
      svg.append(path);picture.append(svg);
    }
    const labels=element('div',null,'paper-art-labels');
    labels.append(element('strong',label),element('span',detail));
    picture.append(labels);
    wrap.append(picture,element('figcaption',caption));
    return wrap;
  }
  function resolvePhoto(row) {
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
    return photo;
  }
  function figure(row,eager=false){
    let photo=resolvePhoto(row);
    if (!photo && row?.id==='dec19-local') photo=[null,'/paper-hoang-cau.svg','Minh họa phố cà phê quanh Hoàng Cầu','Gấu Insight','hero'];
    if (!photo) return illustration(row);
    const img=element('img');
    img.alt=photo[2];img.referrerPolicy='no-referrer';img.decoding='async';
    if(!eager) img.loading='lazy';
    const frame=element('figure',null,'paper-figure'+(photo[4]?' paper-figure-'+photo[4]:''));
    img.addEventListener('error',()=>{frame.replaceWith(illustration(row));},{once:true});
    img.src=photo[1];
    frame.append(img,element('figcaption',photo[4]==='hero' ? 'Minh họa Hoàng Cầu, không phải ảnh địa điểm.' : photo[2]+' · Ảnh: '+photo[3]));
    return frame;
  }
  function jump(target,text,cls) {
    const b=element('button',text,cls);b.type='button';b.onclick=()=>openPage(target);
    return b;
  }
  const groups=['Việt Nam','Quốc tế','Báo cáo quán','Góc đề xuất'];
  function pageList(report) {
    if(!report)return [];
    if(isWeekly(report))return [{group:groups[2],kind:"weeklyEdition"},{group:groups[3],kind:"weeklyDecisions"}];
    if(isRevenue(report))return [{group:groups[2],kind:"revenueEdition"},{group:groups[3],kind:"revenueDecisions"}];
    const pages=[];
    for(const [n,local] of [true,false].entries()){
      const group=groups[n], rows=marketPages(report,local);
      const perPage=paged()?1:2;
      for(let start=0;start<rows.length;start+=perPage)pages.push({group,rows:rows.slice(start,start+perPage),part:start/perPage});

    }
    if(!isExtra(report))pages.push({group:groups[2],kind:'revenue'},{group:groups[2],kind:'daily'},{group:groups[2],kind:'weekly'},{group:groups[3],kind:'revenueDecisions'});
    if(report.editorial_desk?.[0]?.sections?.length)pages.push({group:groups[3],desk:0});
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
  function teaser(group,title,text,target,visual){
    const node=element('section',null,'paper-teaser');
    node.append(element('span',group+' · Trang '+folio(target)),jump(target,title,'paper-link-button'));
    if(visual)node.append(figure(visual));
    if(text)node.append(element('p',text));
    return node;
  }
  function renderCover(report,pages) {
    const mast=element('header',null,'paper-mast');
    if(isRevenue(report)) {
      mast.append(element('p','dalgom coffee · Báo cáo quán','paper-overline'),
        element('h2',isWeekly(report)?'Phân tích tuần':'Báo doanh thu'),
        element('p','Hà Nội  /  '+dayLabel(report.date)+'  /  Số riêng','paper-dateline'));
      const main=element('section',null,'paper-cover-lead');
      main.append(element('h3',report.title,'paper-cover-headline'),
        element('p',report.editorial?'Đối chiếu FABi, biểu đồ và việc nên thử ở ca tới.':'Xem doanh thu, hóa đơn và các món đã đối chiếu cho ngày này.','paper-deck'),
        jump(1,isWeekly(report)?'Mở phân tích tuần →':'Mở báo doanh thu →','paper-link-button'));
      article.append(mast,main);return;
    }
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
      if(row.id==='dec19-local')text.append(element('p','NÂU cà hê cách dalgom coffee khoảng 300 m đường chim bay.','paper-cover-extract'));
      else if(row.why||row.analysis)text.append(element('p',row.why||row.analysis,'paper-cover-extract'));
      text.append(jump(target,'Đọc bài chính · trang '+folio(target)+' →','paper-link-button'));
      story.append(figure(row,true),text);main.append(story);
    }else main.append(element('h3','Chưa có bản tin đủ căn cứ','paper-cover-headline'));
    const side=element('aside',null,'paper-cover-side');
    side.append(element('h3','Điểm tin','paper-box-heading'));
    const other=stories.find(item=>item.group!==lead?.group);
    const selections=[stories[1],other,...stories.slice(2)].filter((entry,i,all)=>entry&&entry!==lead&&all.indexOf(entry)===i).slice(0,3);
    const featured=selections[0];
    if(featured) {
      const {row,group,target}=featured;
      side.append(teaser(group,row.title,row.signal||row.summary,target,row));
    }else grid.classList.add('paper-cover-single');
    grid.append(main);
    if(featured)grid.append(side);
    article.append(grid);
    // Independent full-width bands keep a tall news rail from dictating where following stories begin.
    if(selections.length>1){
      const more=element('section',null,'paper-cover-more');
      more.append(element('h3','Đọc tiếp','paper-box-heading'));
      const line=element('div',null,'paper-cover-more-grid');
      for(const {row,group,target} of selections.slice(1))line.append(teaser(group,row.title,row.signal||row.summary,target,row));
      more.append(line);article.append(more);
    }
    const lower=element('div',null,'paper-cover-below');
    const salesPage=pages.findIndex(page=>page.kind==='revenue');
    const deskPage=pages.findIndex(page=>page.desk===0);
    if(salesPage>=0)lower.append(teaser(groups[2],'Doanh thu quán','Nhìn từ một ngày đến cả tháng: khách gọi ít hóa đơn hơn hay mỗi bill thấp hơn?',salesPage+1,{art:salesArt}));
    if(deskPage>=0)lower.append(teaser(groups[3],report.editorial_desk?.[0]?.title||'Quán nên thử gì?',report.editorial_desk?.[0]?.intro||report.summary,deskPage+1,{art:deskArt}));
    if(report.coverage)lower.append(element('p',report.coverage,'paper-coverage'));
    article.append(lower);
  }
  const salesArt=['compare','Ngày · Tuần · Tháng','Các kỳ đối chiếu trong FABi','Sơ đồ các kỳ báo cáo, không phải biểu đồ doanh thu.'];
  const deskArt=['desk','Thử trước, đo sau','Việc làm · chỉ số · lúc xem lại','Sơ đồ đọc đề xuất của ban biên tập.'];
  function appendNewsParagraphs(target,value,css) {
    if(typeof value!=='string'||!value.trim())return;
    const sentences=value.trim().replace(/([.!?…])\s+/g,'$1\u0001').split('\u0001');
    let group=[];
    const flush=()=>{if(group.length){target.append(element('p',group.join(' '),css));group=[];}};
    for(const sentence of sentences){
      if(group.length&&(group.join(' ').length+sentence.length>240||group.length>=2))flush();
      group.push(sentence);
    }
    flush();
  }
  function renderMobileStory(page,report){
    const row=page.rows[0],photo=resolvePhoto(row);
    const hero=element('header',null,'paper-mag-hero');
    if(photo && photo[4]!=='hero'){
      hero.classList.add('has-photo');
      const img=element('img',null,'paper-mag-image');
      img.alt=photo[2];img.referrerPolicy='no-referrer';img.decoding='async';img.fetchPriority='high';
      img.addEventListener('error',()=>{img.remove();hero.classList.remove('has-photo');const caption=article.querySelector('.paper-mag-credit');if(caption)caption.textContent='Ảnh nguồn chưa tải được.';},{once:true});
      img.src=photo[1];hero.append(img);
    }
    const cover=element('div',null,'paper-mag-heading');
    const region=row.region||page.group;
    cover.append(element('span',region,'paper-mag-tag'),element('h2',row.title,'paper-mag-title'),
      element('p',dayLabel(report.date)+' · Gấu Insight','paper-mag-date'));
    hero.append(cover);article.append(hero);
    const body=element('div',null,'paper-mag-body');
    if(photo&&photo[4]!=='hero')body.append(element('p',photo[2]+' · Ảnh: '+photo[3],'paper-mag-credit'));
    const lead=row.signal||row.summary;
    if(lead)appendNewsParagraphs(body,lead,'paper-mag-lead');
    const why=row.why||row.analysis;
    if(why)appendNewsParagraphs(body,why,'paper-mag-copy');
    for(const section of Array.isArray(row.editorial)?row.editorial:[]){
      const title=Array.isArray(section)?section[0]:section?.title;
      const value=Array.isArray(section)?section[1]:section?.text;
      if(!title||!value||[lead,why,row.cons,row.limits].includes(value)||/^(góc đề xuất|quy trình gấu|giới hạn|điều chưa biết|dữ kiện từ nguồn|phân tích|phạm vi|tóm tắt|bối cảnh|ý nghĩa)/i.test(title))continue;
      body.append(element('h3',title,'paper-mag-subhead'));appendNewsParagraphs(body,value,'paper-mag-copy');
    }
    
    const links=element('div',null,'paper-mag-sources');
    for(const link of sourceLinks(row)){
      const a=element('a',link.label);a.href=link.url;a.target='_blank';a.rel='noopener noreferrer';
      const wrap=element('p');wrap.append('Nguồn: ',a);links.append(wrap);
    }
    body.append(links);article.append(body);
  }
  function renderMobileIndex(report,pages){
    const head=element('div',null,'paper-mag-indexhead');
    head.append(element('p','dalgom coffee · '+report.date,'paper-mag-kicker'),
      element('h2',isRevenue(report)?report.title:'Gấu Insight','paper-mag-index-title'),
      element('p',isRevenue(report)?'Đối chiếu FABi đã chốt':'Ấn bản hôm nay · chạm vào bài để đọc','paper-mag-index-desc'));
    article.append(head);
    for(const group of groups){
      const list=pages.map((page,i)=>({page,n:i+1})).filter(x=>x.page.group===group);
      if(!list.length)continue;
      article.append(element('h3',group,'paper-mag-section'));
      for(const {page,n} of list){
        const row=page.rows?.[0];
        const title=row?.title||(page.kind==='weeklyEdition'?'Phân tích tuần':page.kind==='revenueEdition'?'Doanh thu ngày chốt':page.desk===0?'Góc đề xuất':page.desk===1?'Phạm vi dữ liệu':page.kind==='daily'?'Doanh thu ngày':page.kind==='weekly'?'Chốt tuần':page.kind==='revenueDecisions'||page.kind==='weeklyDecisions'?'Việc nên làm':'Tổng quan doanh thu');
        const item=element('button',null,'paper-mag-list-item');item.type='button';item.onclick=()=>openPage(n);
        const thumb=row?resolvePhoto(row):null;
        if(thumb&&thumb[4]!=='hero'){
          const img=element('img',null,'paper-mag-thumb');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.src=thumb[1];img.addEventListener('error',()=>img.remove(),{once:true});item.append(img);
        }
        const box=element('span',null,'paper-mag-list-text');
        box.append(element('small',folio(n)+' · '+group),element('strong',title));
        item.append(box,element('span','›','paper-mag-chevron'));article.append(item);
      }
    }
  }
  function renderSpread(page,eager){
    article.append(element('h2',page.group,'paper-section-title'));
    const layout=element('div',null,'paper-spread');
    for(const [i,row] of page.rows.entries()){
      const item=element('section',null,i?'paper-spread-side':'paper-spread-lead');
      item.append(element('p',i?'Tin cùng chuyên mục':page.part?'Đọc tiếp':'Bài chính','paper-overline'));
      renderMarket(item,row,eager);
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

      
      layout.append(note);
    }
    article.append(layout);
  }
  function renderMarket(target,row,eager=false) {
    target.append(element('h3',row.title,'paper-story-headline'));
    const name=[row.brand||row.source,row.region].filter(Boolean).join(' · ');
    if(name)target.append(element('p',name,'paper-byline'));
    const lead = row.signal || row.summary;
    if(lead)target.append(element('p',lead,'paper-deck'));
    target.append(figure(row,eager));
    const detailRows=[];
    if(row.period)detailRows.push(['Thời gian',row.period]);
    if(row.status)detailRows.push(['Tình trạng',row.status]);
    const sourceWhy=row.why||row.analysis;
    if(sourceWhy)appendNewsParagraphs(target,sourceWhy,'paper-article-body');
    
    if(detailRows.length){const facts=reportTable(['Dữ kiện','Nội dung'],detailRows);facts.classList.add('paper-market-facts');target.append(facts);}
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
  function reportTable(headers, rows) {
    const table=element('table',null,'paper-metrics');
    const head=element('thead'), line=element('tr');
    for(const h of headers){const th=element('th',h);th.scope='col';line.append(th);}
    head.append(line);table.append(head);
    const body=element('tbody');
    for(const values of rows){
      const row=element('tr'), th=element('th',values[0]);th.scope='row';
      row.append(th,...values.slice(1).map(v=>element('td',v)));body.append(row);
    }
    table.append(body);
    const wrap=element('div',null,'paper-table-scroll');wrap.append(table);return wrap;
  }
  function rowList(items) {
    return reportTable(['Món','Phần','Doanh thu'],(items||[]).map(i=>[i.name,rate(i.qty),money(i.net)]));
  }
  function reportBars(cmp) {
    if(!cmp?.delta||!cmp.current||!cmp.reference||
       cmp.current.missing?.length||cmp.reference.missing?.length)return null;
    const chart=element('figure',null,'paper-report-chart');
    chart.append(element('figcaption','Nhìn nhanh · '+range(cmp.current)+' so với '+range(cmp.reference)));
    const grid=element('div',null,'paper-report-chart-grid');
    for(const [key,label,format] of [['net','Doanh thu thuần',money],['orders','Hóa đơn',rate],['average','Tiền/hóa đơn',money]]){
      const values=[cmp.current[key],cmp.reference[key]];
      if(!values.every(n=>Number.isFinite(n)&&n>=0))continue;
      const max=Math.max(...values,1), cell=element('div',null,'paper-report-chart-cell');
      cell.append(element('h4',label));
      const bars=element('div',null,'paper-report-chart-bars');
      for(const [i,n] of values.entries()){
        const box=element('div',null,'paper-report-chart-box');
        const bar=element('span',null,'paper-report-chart-bar'+(i?' paper-report-chart-ref':''));
        bar.setAttribute('style','height:'+Math.round(64*n/max)+'px');
        bar.setAttribute('aria-hidden','true');
        box.append(element('span',format(n),'paper-report-chart-value'),bar,element('small',i?'Kỳ so':'Kỳ xem'));
        bars.append(box);
      }
      cell.append(bars);grid.append(cell);
    }
    if(!grid.children.length)return null;
    chart.append(grid,element('p','Mỗi chỉ số có thang riêng, bắt đầu từ 0. Không so chiều cao giữa các chỉ số.','paper-range'));
    return chart;
  }
  function renderCompare(cmp,{details=false}={}) {
    const block=element('section',null,'paper-compare');
    block.append(element('h3',cmp.label));
    block.append(element('p',range(cmp.current)+' so với '+range(cmp.reference),'paper-range'));
    if (!cmp.delta) {
      const coverage=p=>p.missing.length ? ((p.days||p.missing.length)-p.missing.length)+'/'+(p.days||p.missing.length)+' ngày' : 'đủ ngày';
      block.append(element('p','Chưa đủ dữ liệu: kỳ xem '+coverage(cmp.current)+', kỳ đối chiếu '+coverage(cmp.reference)+'. Không tính chênh lệch.'));
      for(const [label,p] of [['Kỳ xem',cmp.current],['Kỳ đối chiếu',cmp.reference]]){
        if(!p.missing.length&&Number.isFinite(p.net)){
          block.append(reportTable(['Kỳ','Doanh thu thuần','Hóa đơn','Tiền/hóa đơn'],[[label,money(p.net),rate(p.orders),money(p.average)]]));
        }
      }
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
        block.append(element('h4',label),reportTable(['Món','Kỳ trước','Kỳ xem','Δ tiền'],
          list.map(item=>[item.name,rate(item.old_qty),rate(item.this_qty),chgMoney(item.delta_net)])));
      }
      if(cmp.gains?.length || cmp.losses?.length)block.append(element('p','Đơn vị số phần bán, không phải số khách. Kiểm tra hết hàng hoặc đổi mã trước khi suy nguyên nhân.','paper-range'));
    }
    return block;
  }
  function revenueNote(title,...paragraphs) {
    const section=element('section',null,'paper-revenue-chapter');
    section.append(element('h3',title));
    for(const text of paragraphs)if(text)section.append(element('p',text));
    article.append(section);
  }
  const pctLabel=n => n.toLocaleString('vi-VN',{maximumFractionDigits:1})+'%';
  const pctChange=(a,b)=>b>0?(a-b)/b*100:null;
  const average=p=>p.orders>0?p.net/p.orders:null;
  function sameEndpoint(a,b) {
    return a?.days===7&&b?.days===1&&a.end===b.end&&!a.missing?.length&&!b.missing?.length
      &&[a.net,b.net,a.orders,b.orders].every(Number.isFinite)&&a.orders>=b.orders&&b.orders>=0;
  }
  function weekWithoutLastDay(week,weekday) {
    if(!week?.delta||!weekday?.delta||!sameEndpoint(week.current,weekday.current)||!sameEndpoint(week.reference,weekday.reference))return null;
    const subtract=(a,b)=>({net:a.net-b.net,orders:a.orders-b.orders});
    const a=subtract(week.current,weekday.current),b=subtract(week.reference,weekday.reference);
    const day=new Date(weekday.current.end+'T12:00:00Z').getUTCDay();
    return {a,b,day:Number.isFinite(day)?['Chủ nhật','Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy'][day]:'Ngày cuối kỳ'};
  }
  function renderIntraday(now) {
    if(!now?.groups?.length)return;
    const section=element('section',null,'paper-revenue-chapter paper-revenue-intraday');
    section.append(element('h3','Cập nhật FABi tối '+dayLabel(now.date)),
      element('p','Lúc '+now.at+' (giờ Hà Nội), A01 và B04 cùng ghi '+money(now.net)+' doanh thu thuần. A01 có '+now.orders+' hóa đơn; B04 có '+now.qty+' phần, gồm cả topping. Bình quân '+money(now.orders>0?Math.round(now.net/now.orders):null)+'/bill.','paper-deck'));
    if(now.editorial) {
      const editor=now.editorial, ref=editor.reference;
      const asDay=r=>({start:r.date,end:r.date,days:1,net:r.net,orders:r.orders,
        average:r.orders?Math.round(r.net/r.orders):null});
      const comparison=reportBars({delta:{},current:asDay(now),reference:asDay(ref)});
      if(comparison)section.append(comparison);
      for(const [heading,body] of editor.sections) {
        const chapter=element('section',null,'paper-revenue-chapter');
        chapter.append(element('h3',heading),element('p',body));
        section.append(chapter);
      }
    }
    const list=element('ul',null,'paper-report-items');
    for(const [name,qty,net] of [...now.groups].sort((a,b)=>b[2]-a[2]))list.append(element('li',name+': '+qty+' phần · '+money(net)));
    section.append(list,element('p','Số tại thời điểm kiểm tra, chưa xác nhận chốt ngày. Không đưa số này vào các kỳ đóng sổ bên dưới.'));
    article.append(section);
  }
  function shiftTable(data){
    const s=data?.shift_summary;
    if(!s||s.current?.length!==4||s.previous?.length!==4)return null;
    const block=element('section',null,'paper-revenue-chapter');
    block.append(element('h3','Ba ca · '+dayLabel(s.date)+' và '+dayLabel(s.reference)));
    const labels=['07:00–12:30','12:30–17:30','17:30–23:00','Ngoài ca'];
    block.append(reportTable(['Ca','Doanh thu','Cùng thứ trước','Δ tiền'],
      labels.map((label,i)=>[label,money(s.current[i][0]),money(s.previous[i][0]),chgMoney(s.current[i][0]-s.previous[i][0])])));
    block.append(reportTable(['Ca','Đơn','Đơn kỳ so','TB/đơn kỳ xem','Thu/giờ kỳ xem'],
      labels.map((label,i)=>{const [net,n]=s.current[i];return [label,rate(n),rate(s.previous[i][1]),n?money(Math.round(net/n)):'—',i<3?money(Math.round(net/[5.5,5,5.5][i])):'—'];})));
    block.append(element('p','FABi C03: thời điểm thanh toán đến phút; cả hai kỳ đã khớp tổng A01. Ngoài ca không phân bổ lại.','paper-range'));
    return block;
  }
  function renderRevenueDashboard(row, cmp, {shift=null, periods=[], weekly=false}={}) {
    if(!row||row.missing?.length||!Number.isFinite(row.net))return false;
    const box=element('section',null,'rev-dash');
    const top=element('header',null,'rev-dash-title');
    const label=element('div');
    label.append(element('h2',weekly?'Doanh thu tuần':'Doanh thu'),element('small',weekly?range(row):'dalgom coffee · '+dayLabel(row.end)));
    top.append(label,element('span',weekly?'Tuần đã chốt':dayLabel(row.end),'rev-date'));
    box.append(top);
    const tabs=element('nav',null,'rev-tabs');tabs.setAttribute('aria-label','Chọn chi tiết doanh thu');
    const panels={};
    for(const [key,name] of [['summary','Tổng quan'],['groups','Danh mục'],['shifts','Theo ca']]){
      const button=element('button',name);button.type='button';
      button.dataset.revTab=key;button.setAttribute('aria-pressed',String(key==='summary'));
      const panel=element('div',null,'rev-panel');panel.hidden=key!=='summary';panels[key]=panel;
      button.onclick=()=>{for(const [k,v] of Object.entries(panels))v.hidden=k!==key;
        for(const el of tabs.children)el.setAttribute('aria-pressed',String(el.dataset.revTab===key));};
      tabs.append(button);
    }
    box.append(tabs,...Object.values(panels));
    const cat=cmp?.categories;
    const good=!!cat?.reference_complete;
    const styleDelta=n=>n==null?'rev-flat':n>0?'rev-positive':n<0?'rev-negative':'rev-flat';
    const count=n=>n==null?'–':rate(n);
    const delta=n=>n==null?'–':(n>0?'+':'')+rate(n);
    const comparisonDate=cmp?.reference?.end?dayLabel(cmp.reference.end):'kỳ trước';
    const hero=element('div',null,'rev-hero');
    const amount=element('div',null,'rev-hero-value');
    amount.append(element('small','DOANH THU THUẦN'),element('strong',money(row.net)));
    if(Number.isFinite(cmp?.delta?.net))amount.append(element('span',chgMoney(cmp.delta.net)+(cmp.delta.net_pct==null?'':' · '+signed(cmp.delta.net_pct)+pctLabel(cmp.delta.net_pct))+' so '+comparisonDate,'rev-hero-change'));
    hero.append(amount);
    const metrics=element('div',null,'rev-metrics');
    for(const [name,value] of [['Hóa đơn',count(row.orders)],['Ly / bánh',cat?count(cat.qty):'–'],['Tiền / đơn',money(row.average)]]){
      const tile=element('div');tile.append(element('small',name),element('b',value));metrics.append(tile);
    }
    hero.append(metrics);panels.summary.append(hero);
    function categoryCard(expandAll=false){
      const card=element('section',null,'rev-card');
      const heading=element('div',null,'rev-card-heading');heading.append(element('h3','Danh mục bán '+(weekly?'trong tuần':'trong ngày')));
      if(cat?.groups)heading.append(element('small',cat.groups.filter(g=>g.name!=='Điều chỉnh / topping').length+' nhóm'));
      card.append(heading);
      if(!cat?.groups){card.append(element('p','Có doanh thu, chưa có số lượng món đã đối chiếu.','rev-muted'));return card;}
      if(!good)card.append(element('p','Số lượng kỳ so chưa đủ; chỉ hiển thị số bán hiện tại.','rev-muted'));
      const hdr=element('div',null,'rev-group-cols rev-group-label');
      hdr.append(element('span','Danh mục'),element('span','SL'),element('span',good?'± SL':'Doanh thu'));
      if(good)hdr.append(element('span','Doanh thu'));
      card.append(hdr);
      const groups=cat.groups, max=Math.max(1,...groups.filter(g=>g.name!=='Điều chỉnh / topping').map(g=>g.qty||0));
      for(const g of groups){
        const adjust=g.name==='Điều chỉnh / topping';
        const line=element('details',null,'rev-group'+(g.name==='Bánh croffle'?' rev-cake-row':'')+(adjust?' rev-adjustment':''));
        line.open=expandAll;
        const summary=element('summary',null,'rev-group-cols'+(good?'':' rev-no-ref'));
        const name=element('div',null,'rev-group-name');
        name.append(element('b',g.name));
        if(!adjust){
          const bar=element('div',null,'rev-bar'),fill=element('i');
          fill.style.width=Math.min(100,Math.max(0,100*g.qty/max))+'%';bar.append(fill);name.append(bar);
        }
        summary.append(name,element('b',count(g.qty),'rev-qty'));
        if(good)summary.append(element('b',delta(g.delta_qty),styleDelta(g.delta_qty)));
        summary.append(element('span',money(g.net),'rev-money'));
        line.append(summary);
        const details=element('div',null,'rev-items');
        details.append(element('small',good?('So với '+comparisonDate+' · số lượng từng món'):'Số lượng từng món'));
        for(const item of g.items||[]){
          const r=element('div',null,'rev-item-row');
          r.append(element('span',item.name),element('b',good?count(item.old_qty)+' → '+count(item.qty):count(item.qty)),element('span',good?delta(item.delta_qty):money(item.net),good?styleDelta(item.delta_qty):'rev-money'));details.append(r);
        }
        if(!g.items?.length)details.append(element('small','0 '+(g.name==='Bánh croffle'?'chiếc':'phần')+' đã bán'));
        line.append(details);card.append(line);
      }
      if(cat.unknown_qty||groups.some(g=>g.name==='Điều chỉnh / topping'))card.append(element('small','Ly / bánh không cộng phụ thu, topping hoặc món chưa phân nhóm.','rev-muted'));
      card.append(element('small','Bấm một danh mục để xem từng món.','rev-muted'));
      return card;
    }
    panels.summary.append(categoryCard());
    const cake=cat?.groups?.find(g=>g.name==='Bánh croffle');
    if(cake){
      const focus=element('section',null,'rev-card rev-cake-focus');
      const cap=element('div',null,'rev-card-heading');
      cap.append(element('h3','Bánh croffle'),element('b',good?delta(cake.delta_qty)+' chiếc':count(cake.qty)+' chiếc',styleDelta(cake.delta_qty)));
      focus.append(cap);
      const stats=element('div',null,'rev-cake-stats');
      for(const [name,value,sub] of [[good?comparisonDate:'Đã bán',good?count(cake.old_qty):count(cake.qty),good?money(cake.old_net):'chiếc'],[good?dayLabel(row.end):'Doanh thu',good?count(cake.qty):money(cake.net),good?money(cake.net):''],['Δ tiền',good?chgMoney(cake.delta_net):'–','']]){
        const c=element('div');c.append(element('small',name),element('b',value));if(sub)c.append(element('small',sub));stats.append(c);
      }
      focus.append(stats);panels.summary.append(focus);
    }
    panels.groups.append(categoryCard(true));
    if(shift)panels.shifts.append(shift);
    else panels.shifts.append(element('p','Chưa có đủ hóa đơn theo ca cho kỳ này. Không phân bổ số ly hoặc bánh theo doanh thu.','rev-muted'));
    if(shift)panels.shifts.append(element('p','Doanh thu và hóa đơn theo ca. Số bánh theo ca chỉ có khi hóa đơn kèm chi tiết từng món đã được đối chiếu.','rev-muted'));
    if(periods.length){
      const extra=element('details',null,'rev-card rev-compare-extra');
      extra.append(element('summary','So sánh doanh thu theo kỳ'));
      for(const [name,c] of periods)if(c?.delta)extra.append(renderCompare(c,{details:false}));
      panels.summary.append(extra);
    }
    box.append(element('small','Nguồn: FABi · số liệu đã chốt.','rev-source'));
    article.append(box);return true;
  }
  function renderRevenue(data) {
    if(!data){article.append(element('h2','Doanh thu'),element('p','Đang lấy số đã chốt từ FABi…'));return;}
    const daily=data.daily;
    const periods=[['Cùng thứ',data.same_weekday],['7 ngày',data.comparisons?.[0]],['Tuần',data.comparisons?.[1]],['Tháng',data.comparisons?.[2]],['2 tháng',data.comparisons?.[3]]].filter(([,c])=>c);
    if(renderRevenueDashboard(daily,data.same_weekday,{shift:shiftTable(data),periods}))return;
    renderIntraday(data.intraday);
    if(!data.snapshot)article.append(element('p',data.error||'Chưa có số FABi đã chốt.'));
  }
  function renderRevenueDecisions(data){
    article.append(element('h2','Góc đề xuất · việc cần làm'));
    if(!data?.snapshot){article.append(element('p','Chưa đủ số đã chốt. Chưa quyết định đổi giá hay nhập thêm món.'));return;}
    const current=data.same_weekday?.delta || data.comparisons?.[0]?.delta;
    const picks=element('ol',null,'paper-report-picks');
    const first=current?.volume<0?'Ưu tiên khung giờ hụt số đơn:':'Ưu tiên tìm ca tăng trưởng còn có thể duy trì:';
    const second=current?.basket<0?'Ưu tiên cải thiện tiền mỗi đơn:':'Thử tăng giá trị mỗi đơn mà không đổi giá:';
    for(const [title,text] of [[first,'Ca trưởng ghi ba ca 07–12:30, 12:30–17:30, 17:30–23:00; so số đơn và doanh thu/giờ cùng thứ. Đo hai cặp ca rồi xem lại, chưa đổi lịch nếu kết quả không lặp lại.'],
      [second,'Thử gợi ý một món bánh còn hàng trong hai ca tương đương. So tiền mỗi đơn, số phần bán và bánh bỏ. Chỉ tính tỷ lệ hóa đơn có bánh khi có số liệu hóa đơn. Dừng nếu tăng hao hoặc làm chậm phục vụ.'],
      ['Tìm thêm nguồn khách đến:','Thử một nội dung về món thật và vị trí quán trong 7 ngày; giữ nguyên giá và menu. Ghi lượt chọn món, đơn và nguồn khách tự nhắc. Không lấy lượt xem làm doanh thu.']]){
      const li=element('li');li.append(element('strong',title),element('p',text));picks.append(li);
    }
    article.append(picks,element('p','Mỗi lượt chỉ thay một biến. Đây là đề xuất kiểm chứng, không phải kết luận nguyên nhân.','paper-range'));
  }
  function renderSales(kind) {
    const data = sales.get(selected);
    if(kind==='revenueDecisions'){renderRevenueDecisions(data);return;}
    if(kind==='weeklyEdition'||kind==='weeklyDecisions'){
      const cmp=data?.weekly_comparison, editorial=data?.weekly_editorial;
      article.append(element('h2',kind==='weeklyDecisions'?'Việc nên làm tuần tới':editorial?.title||'Phân tích tuần FABi'));
      if(!cmp){
        article.append(element('p',data?(data.error||'Chưa có dữ liệu đã chốt cho tuần này.'):'Đang đọc báo cáo tuần FABi…'));
        if(data?.error){
          const retry=element('button','Tải lại số báo','paper-link-button');
          retry.type='button';retry.onclick=()=>{sales.delete(selected);render();};article.append(retry);
        }
        return;
      }
      if(kind==='weeklyEdition'){
        const sh=data.weekly_shifts;
        let shift=null;
        if(sh&&Array.isArray(sh.current)&&Array.isArray(sh.reference)&&sh.current.length===4&&sh.reference.length===4){
          const labels=['07:00–12:30','12:30–17:30','17:30–23:00','Ngoài ca'];
          shift=element('section',null,'paper-revenue-chapter');
          shift.append(element('h3','Bảng điểm ba ca · doanh thu và số đơn'));
          shift.append(reportTable(['Ca','Tuần này','Đơn','Tuần trước','Đơn','Δ tiền'],labels.map((name,i)=>[name,money(sh.current[i][0]),sh.current[i][1],money(sh.reference[i][0]),sh.reference[i][1],chgMoney(sh.current[i][0]-sh.reference[i][0])])));
          shift.append(reportTable(['Ca','Tiền/đơn tuần này','Tiền/giờ tuần này','Tiền/giờ tuần trước'],labels.slice(0,3).map((name,i)=>[name,sh.current[i][1]?money(Math.round(sh.current[i][0]/sh.current[i][1])):'–',money(Math.round(sh.current[i][0]/([5.5,5,5.5][i]*7))),money(Math.round(sh.reference[i][0]/([5.5,5,5.5][i]*7)))])));
        }
        if(!renderRevenueDashboard(cmp.current,cmp,{weekly:true,shift,periods:[['Tuần',cmp]]})){
          const chart=reportBars(cmp);if(chart)article.append(chart);
          article.append(renderCompare(cmp,{details:true}));
        }
      }
      const sections=Array.isArray(editorial?.sections)?editorial.sections:[];
      for(const [heading,text] of sections.filter((_,i)=>kind==='weeklyEdition'?i<3:i>=3)){
        revenueNote(heading,text);
      }
      if(kind==='weeklyDecisions'&&!sections.length){
        revenueNote('Đo một thay đổi mỗi lần','Dùng cùng thứ và khung giờ để kiểm tra số hóa đơn, tiền mỗi hóa đơn và số phần bán thực tế. Nếu thiếu B04 hoặc chưa đủ ca đối chứng, chưa kết luận về từng món.');
      }
      article.append(element('p','Nguồn: FABi A01 (doanh thu thuần, hóa đơn) và B04 khi đã đối chiếu. Đây không phải lợi nhuận.','paper-range'));
      return;
    }
    if(kind==='revenueEdition'){
      const report=editions.get(selected);
      if(data?.daily?.end===report?.date&&!data.daily.missing?.length&&renderRevenueDashboard(data.daily,data.same_weekday,{shift:shiftTable(data),periods:(data.comparisons||[]).map(c=>[c.label,c])}))return;
      if(data?.intraday?.editorial){
        article.append(element('h2',data.intraday.editorial.title));
        renderIntraday(data.intraday);
        article.append(element('p','Nguồn: FABi A01 và B04 · dalgom coffee.','paper-range'));
        return;
      }
      if(data?.daily?.end===report?.date&&!data.daily.missing?.length)kind='daily';
      else{
        article.append(element('h2',report?.title||'Báo doanh thu'),
          element('p',data?(data.error||'Chưa có dữ liệu FABi cho số này.'):'Đang đọc số FABi…'));
        if(data?.error){
          const retry=element('button','Tải lại số báo','paper-link-button');
          retry.type='button';retry.onclick=()=>{sales.delete(selected);render();};
          article.append(retry);
        }
        return;
      }
    }
    if(kind==='revenue'){renderRevenue(data?.intraday?.editorial?{...data,intraday:null}:data);return;}
    const row = data?.[kind];
    if(kind==='daily'&&renderRevenueDashboard(row,data.same_weekday,{shift:shiftTable(data),periods:(data.comparisons||[]).map(c=>[c.label,c])}))return;
    article.append(element('h2', kind==='daily'?'Một ngày bán hàng nói được gì?':'Tuần và tháng: tăng nhờ đâu?'));
    article.append(illustration({art:salesArt}));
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
      if(data.same_weekday){const chart=reportBars(data.same_weekday);if(chart)article.append(chart);article.append(renderCompare(data.same_weekday,{details:true}));}
      const shift=shiftTable(data);if(shift)article.append(shift);

    }else{
      for (const [n,c] of (data.comparisons||[]).entries()){if(!c)continue;const chart=reportBars(c);if(chart)article.append(chart);article.append(renderCompare(c,{details:n<2}));}
      if(!(data.comparisons||[]).length)article.append(element('p','Ứng dụng chưa trả được so sánh nhiều kỳ cho số này.'));

      article.append(element('p','Đây là doanh thu thuần, không phải lãi. Muốn kết luận về lãi cần giá vốn, phí kênh và chi phí vận hành.','paper-range'));
    }
  }
  function renderDesk(report, deskIndex){
    const summary=report.editorial_desk?.[deskIndex];
    article.append(element('h2','Góc đề xuất'));
    article.append(illustration({art:deskArt}));
    if(summary?.intro)article.append(element('p',summary.intro,'paper-deck'));
    const body=element('div',null,'paper-columns');
    const fallback=[
      {title:'Đọc trước khi thử',text:'Chọn một việc từ số này và đọc đối chiếu số ngày, số tuần ở hai trang FABi trước khi quyết định.'},
      {title:'Đo được thì mới làm tiếp',text:'Giữ nguyên giá và công thức khi chỉ thử nội dung. Đếm số phần bán thực tế và đối chiếu các ca cùng thứ. Không coi biến động một ngày là xu hướng.'}
    ];
    for(const row of (Array.isArray(summary?.sections)?summary.sections:fallback).slice(0,6)){
      if(typeof row?.text!=='string') continue;
      const part=element('section');part.append(element('h3',row.title||'Ghi chú'),element('p',row.text));body.append(part);
    }
    article.append(body);
  }
  function render(preview=false) {
    if(!preview && turning)return;
    setMobileReader(active&&paged());
    if(mobileOptions&&!paged())mobileOptions.open=true;
    const report=editions.get(selected);
    if(!active||!report)return;
    const pages=pageList(report),totalPages=pages.length+1;
    if(!preview)index=Math.min(index,pages.length);
    const page=pages[index-1];
    const mobile=paged();
    const renderKey=selected+':'+index;
    const scrollBefore=mobile&&lastMobileKey===renderKey?article.scrollTop:0;
    if(mobile)lastMobileKey=renderKey;
    pane.classList.toggle('paper-mobile-reading',mobile&&index>0);
    article.classList.toggle('paper-mag-story',mobile&&!!page?.rows);
    article.classList.toggle('paper-cover',index===0);
    if(mobile&&index===0){article.replaceChildren();renderMobileIndex(report,pages);}
    else if(mobile&&page?.rows){article.replaceChildren();renderMobileStory(page,report);}
    else if(index===0){article.replaceChildren();renderCover(report,pages);}
    else{
      const heading=element('div',null,'paper-folio');
      heading.append(jump(0,'Báo Gấu Insight','paper-link-button'),element('span',page.group+' · '+report.date),element('b',String(index).padStart(2,'0')));
      article.replaceChildren(heading);
      if(page.kind)renderSales(page.kind);
      else if(Number.isInteger(page.desk))renderDesk(report,page.desk);
      else if(page.rows)renderSpread(page,preview);
      else if(page.watch)renderWatch(page);
    }
    book.hidden=false;gesture.hidden=mobile;
    paginate();
    if(mobile){
      article.scrollTop=scrollBefore||0;
      if(!preview)finishPage(report,pages);
      return {report,pages,leaf,leaves};
    }
    const corners=element('div',null,'paper-corners');
    if(index>0||leaf>0){const corner=jump(index-1,'','paper-corner paper-corner-left');corner.onclick=()=>turn(-1);corner.setAttribute('aria-label','Giở về trang trước');corners.append(corner);}
    if(index<totalPages-1||leaf<leaves-1){const corner=jump(index+1,'','paper-corner paper-corner-right');corner.onclick=()=>turn(1);corner.setAttribute('aria-label','Giở sang trang sau');corners.append(corner);}
    article.append(corners);
    if(!preview)finishPage(report,pages);
    return {report,pages,leaf,leaves};
  }
  function finishPage(report,pages) {
    const totalPages=pages.length+1;
    book.dataset.first=String(index===0&&leaf===0);book.dataset.last=String(index===totalPages-1&&leaf===leaves-1);
    prevButton.disabled=index===0&&leaf===0;nextButton.disabled=index===totalPages-1&&leaf===leaves-1;
    count.textContent=(index===0?'Trang nhất':index+' / '+(totalPages-1))+(leaves>1?' · '+(leaf+1)+'/'+leaves:'');
    const stories=pages.filter(p=>p.rows).length,storyNumber=pages.slice(0,index).filter(p=>p.rows).length;
    if(mobileCounter)mobileCounter.textContent=pages[index-1]?.rows?folio(storyNumber)+'/'+folio(stories):index===0?(stories?stories+' bài':'Báo quán'):'Báo quán';
    if(mobileIndex){mobileIndex.replaceChildren(element('span',index===0?'Mục lục':'Mục lục','paper-mag-index-label'));
      if(stories&&pages[index-1]?.rows){const dots=element('span',null,'paper-mag-dots');dots.setAttribute('aria-hidden','true');for(let i=1;i<=stories;i++)dots.append(element('i',null,i===storyNumber?'active':''));mobileIndex.append(dots);}
      mobileIndex.disabled=index===0;
    }
    if(paged()){prevButton.textContent='‹ Bài trước';nextButton.textContent='Bài sau ›';readerBack?.setAttribute('aria-label',index>0?'Về mục lục':'Về đảo');}else{prevButton.textContent='‹ Trang trước';nextButton.textContent='Trang sau ›';readerBack?.setAttribute('aria-label','Về đảo');}
    count.parentElement.hidden=false;
    latestButton.hidden=!latest||selected===latest;
    latestButton.textContent=isRevenue(report)||isExtra(report)?'Mở báo thị trường mới nhất':'Số mới nhất';
    if(pages[index-1]?.kind)void loadSales(selected);
    if(openFromLaunch&&paged()&&index===0&&totalPages>1){openFromLaunch=false;enterPending=false;openPage(1);}
    else if(openFromLaunch&&!paged()&&index===0&&totalPages>1){
      openFromLaunch=false;enterPending=false;
      const date=selected;
      if(reduced()){openPage(1);return;}
      // Paint the cover before peeling it back. The first page below is live.
      frame(()=>frame(()=>{if(active&&selected===date&&index===0&&!turning)openPage(1);}));
    }else if(enterPending){
      enterPending=false;openFromLaunch=false;
      if(!paged()&&!reduced())oneShot(book,'paper-opening');
    }
  }
  async function loadSales(date) {
    if (sales.has(date)) return;
    sales.set(date,null);
    try {
      const report=editions.get(date), standalone=isRevenue(report);
      const opts={cache:'no-store'};
      if(typeof AbortSignal!=='undefined'&&AbortSignal.timeout)opts.signal=AbortSignal.timeout(70000);
      const result = await fetch('/api/insight/paper-sales?issue='+encodeURIComponent(standalone?report.date:date)+(standalone?'&edition='+(isWeekly(report)?'weekly':'revenue'):''),opts);
      if(result.status===401)throw Error('Phiên đã hết hạn. Đăng nhập lại để đọc báo.');
      if(!result.ok)throw Error('Chưa tải được số báo FABi.');
      sales.set(date,await result.json());
    } catch (error) {sales.set(date,{error:error?.message||'Chưa tải được báo cáo FABi.'});}
    if (date===selected && pageList(editions.get(selected))[index-1]?.kind) render();
  }
  function select(date) {
    if (!editions.has(date)) return;
    pointer=null;clearLeaf();book.style.minHeight='';
    selected=date;index=0;leaf=0;leaves=1;edition.value=date;
    if(landRevenue){
      const target=pageList(editions.get(date)).findIndex(page=>page.kind==='revenue'||page.kind==='revenueEdition'||page.kind==='weeklyEdition');
      index=target+1;
      landRevenue=false;requestedIssue='';
    }
    render();
    if (active && (day(date)||isRevenue(editions.get(date)))) markRead(date);
  }
  function syncOptions() {
    const keyed=[...editions.entries()].sort((a,b)=>b[1].date.localeCompare(a[1].date)||Number(isRevenue(b[1]))-Number(isRevenue(a[1])));
    const dates=new Map();
    for(const [key,report] of keyed){
      if(!dates.has(report.date)){
        const group=element('optgroup');group.label=dayLabel(report.date);
        dates.set(report.date,group);
      }
      const type=isWeekly(report)?'Phân tích tuần':isRevenue(report)?'Báo doanh thu':isExtra(report)?'Số đọc thêm':'Báo thị trường';
      dates.get(report.date).append(new Option(dayLabel(report.date)+' · '+type+(isExtra(report)?' · '+report.edition_id.slice(-6).replace(/^(\d\d)(\d\d)(\d\d)$/,'$1:$2:$3'):''),key));
    }
    edition.replaceChildren(...dates.values());
    edition.disabled=!keyed.length;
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
    const revenue=[];
    if(Array.isArray(payload.revenue_editions))for(const issue of payload.revenue_editions){
      if(!day(issue?.date)||typeof issue.title!=='string')continue;
      const key=revenueId(issue.date);revenue.push(key);
      editions.set(key,{...issue,edition_kind:'revenue',items:[]});
      known.add(key);
      if(issue.weekly===true){
        const week=weekId(issue.date);
        editions.set(week,{date:issue.date,title:'Phân tích tuần kết thúc '+dayLabel(issue.date),edition_kind:'weekly',editorial:true,items:[]});
        known.add(week);
      }
    }
    if (latest) known.add(latest);
    setBadge();
    if (!full || !active) return;
    syncOptions();
    if (!latest && !revenue.length) {status.textContent='Chưa có số báo đã xuất bản.';return;}
    const requestedKey=paperQuery.get('paper')==='market'?requestedIssue:landWeekly?weekId(requestedIssue):revenueId(requestedIssue);
    const preferred=day(requestedIssue)&&editions.has(requestedKey)?requestedKey:null;
    if(payload.stale && payload.checking && warmRetries<2){
      warmRetries++;
      setTimeout(()=>{if(active)void refresh(true);},3000);
    }else if(!payload.stale){warmRetries=0;}
    const newestRevenue=revenue[0];
    const first=preferred || (landRevenue&&newestRevenue) || (newestRevenue&&(!latest||editions.get(newestRevenue).date>=latest)?newestRevenue:latest);
    status.textContent=payload.stale?(payload.checking?'Đang kiểm tra số thị trường mới nhất…':'Chưa thấy số thị trường '+payload.expected+'. Đang hiện số đã xuất bản.') : '';
    if (!selected) select(first);
    else{
      edition.value=selected;
      if(!turning&&JSON.stringify(previous)!==JSON.stringify(editions.get(selected)))render();
    }
  }
  async function refresh(full=false,force=false) {
    if (full && fullCheck) return fullCheck;
    if (!full && pending) return pending;
    const work=(async()=>{
      try {
        const response = await fetch('/api/insight/daily'+(force?'?refresh=1':full?'':'?dates=1'),{cache:'no-store'});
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
  function prepareLeaf(target,gripY=null,targetLeaf=0) {
    if(!active || !selected || target<0 || target>=pageCount() || (target===index&&targetLeaf===leaf))return null;
    clearLeaf();
    const width=article.clientWidth,height=article.clientHeight;
    if(paged() || reduced() || !canPeel() || !width || !height)return null;
    book.classList.remove('paper-opening');
    const from=index,fromLeaf=leaf,fromLeaves=leaves,forward=target>from||(target===from&&targetLeaf>fromLeaf);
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
    index=target;leaf=targetLeaf;flow.next=render(true);index=from;leaf=fromLeaf;leaves=fromLeaves;
    draw(flow,0);
    return flow;
  }
  function alignBook() {
    const scroller=by('workspace-scroll');
    if(paged()||!scroller||!scroller.getBoundingClientRect||!book.getBoundingClientRect)return;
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
      if(commit&&flow.next){leaf=flow.next.leaf;leaves=flow.next.leaves;finishPage(flow.next.report,flow.next.pages);}
      if(commit&&flow.focus)article.focus?.({preventScroll:true});
    };
    frame(animate);
  }
  function openPage(target,focus=false,targetLeaf=0) {
    if(!active || !selected || target<0 || target>=pageCount() || (target===index&&targetLeaf===leaf) || turning)return;
    if(paged()&&mobileOptions?.open)mobileOptions.open=false;
    if(paged()){index=target;leaf=0;lastMobileKey='';render();if(focus)article.focus?.({preventScroll:true});return;}
    alignBook();
    const flow=prepareLeaf(target,null,targetLeaf);
    if(!flow){
      const direction=(target>index||(target===index&&targetLeaf>leaf))?'paper-flat-next':'paper-flat-prev';
      index=target;leaf=targetLeaf;render();
      if(focus)article.focus?.({preventScroll:true});
      if(!reduced()&&!canPeel()) oneShot(article,direction);
      return;
    }
    flow.focus=focus;
    frame(()=>settle(flow,true,true,flow.width*.005));
  }
  function turn(delta,focus=false) {const to=step(delta);openPage(to.index,focus,to.leaf);}
  prevButton.onclick=()=>turn(-1);nextButton.onclick=()=>turn(1);
  edition.onchange=()=>{if(paged()&&mobileOptions)mobileOptions.open=false;select(edition.value);};
  latestButton.onclick=()=>select(latest);
  // A touch-specific path makes horizontal story swipes reliable on iOS,
  // without turning a vertical read into a page change or grabbing a table.
  book.addEventListener('touchstart',e=>{
    if(!active||!paged()||turning||e.touches.length!==1||e.target.closest?.('a,select,input,button,.paper-table-scroll')){touchStory=null;return;}
    const t=e.touches[0];touchStory={id:t.identifier,x:t.clientX,y:t.clientY,lastY:t.clientY,axis:null};
  },{passive:true});
  book.addEventListener('touchmove',e=>{
    const start=touchStory;if(!start||e.touches.length!==1)return;
    const t=Array.from(e.touches).find(t=>t.identifier===start.id);if(!t)return;
    const dx=t.clientX-start.x,dy=t.clientY-start.y,stepY=t.clientY-start.lastY;start.lastY=t.clientY;
    if(!start.axis && Math.max(Math.abs(dx),Math.abs(dy))>12)start.axis=Math.abs(dx)>Math.abs(dy)*1.5?'x':'y';
    if(start.axis==='x'&&e.cancelable)e.preventDefault();
    else if(start.axis==='y'&&e.cancelable&&article.contains(e.target)){
      // Prevent scroll chaining/rubber-band on older iOS at article edges only.
      const atTop=article.scrollTop<=1, atBottom=article.scrollTop+article.clientHeight>=article.scrollHeight-1;
      if((stepY>0&&atTop)||(stepY<0&&atBottom))e.preventDefault();
    }
  },{passive:false});
  book.addEventListener('touchend',e=>{
    const start=touchStory;touchStory=null;if(!start||start.axis==='y')return;
    const t=Array.from(e.changedTouches).find(t=>t.identifier===start.id);if(!t)return;
    const dx=t.clientX-start.x,dy=t.clientY-start.y;
    if(Math.abs(dx)>=65&&Math.abs(dx)>Math.abs(dy)*1.5){
      suppressClickUntil=0;turn(dx<0?1:-1);
    }
  },{passive:true});
  book.addEventListener('touchcancel',()=>{touchStory=null;},{passive:true});
  book.addEventListener('pointerdown',e=>{
    if(!active || !selected || turning || mini || (paged()&&e.pointerType==='touch') || e.isPrimary===false || e.button!==0) return;
    if(e.target.closest?.('a,select,input,button:not(.paper-corner),.paper-table-scroll')) return;
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp,move:null,flow:null,queued:false};
  });
  book.addEventListener('pointermove',e=>{
    const p=pointer;if(!p||p.id!==e.pointerId)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(!p.flow&&!p.direction){
      if(Math.abs(dy)>11 && Math.abs(dy)>Math.abs(dx)*1.1){pointer=null;return;}
      if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(dy)*1.15)return;
      p.direction=dx<0?-1:1;
      const to=step(-p.direction);
      p.target=to.index;p.leaf=to.leaf;
      if(p.target<0||p.target>=pageCount()){pointer=null;return;}
      p.flow=prepareLeaf(p.target,p.y-(article.getBoundingClientRect?.()?.top??0),p.leaf);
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
    const commit=!cancelled&&(paged()?distance>=65&&(Math.abs(dx)>Math.abs(dy)*1.5):((quick||distance>=width*.41)&&Math.abs(dx)>Math.abs(dy)*1.15));
    suppressClickUntil=Date.now()+280;
    if(p.flow){
      if(!cancelled)draw(p.flow,distance,dy);
      settle(p.flow,commit,quick,e.timeStamp-(p.move?.at??0)<90?(p.velocity??distance/elapsed):0);
    }else if(commit){if(paged())openPage(p.target);else{index=p.target;leaf=p.leaf;render();}}
  }
  book.addEventListener('pointerup',e=>endPointer(e));
  book.addEventListener('pointercancel',e=>endPointer(e,true));
  book.addEventListener('lostpointercapture',e=>endPointer(e,true));
  book.addEventListener('pointerleave',e=>{if(pointer?.id===e.pointerId&&!pointer.direction)pointer=null;});
  book.addEventListener('click',e=>{if(Date.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
  article.addEventListener('click',e=>{
    if(index!==0||e.button>0)return;
    if(e.target.closest?.('a,button,select,input,textarea')||window.getSelection?.()?.isCollapsed===false)return;
    if(!paged())openPage(1);
  });
  article.tabIndex=0;
  article.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turn(e.key==='ArrowRight'?1:-1,true);}});
  launch?.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button>0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    openFromLaunch=true;
  });
  window.dalgomPaper={
    async refresh(){
      warmRetries=0;
      if(fullCheck)await fullCheck;
      return refresh(true,true);
    },
    open(){
      if(!active){
        enterPending=true;
        if(openFromLaunch&&selected){if(latest&&editions.has(latest))select(latest);else{index=0;leaf=0;}}
      }
      active=true;setMobileReader(paged());
      if(selected)render();
      if(!selected||Date.now()-fullChecked>60_000)void refresh(true);
    },
    close(){active=false;pointer=null;openFromLaunch=false;clearLeaf();book.style.minHeight='';setMobileReader(false);}
  };
  const resizeReading=()=>{
    if(!active||(!paged()&&!pane.classList.contains('paper-mobile')))return;
    scheduleReaderViewport();
    // Pure height changes (browser chrome/keyboard) resize the CSS viewport,
    // not the article DOM. Preserve the exact paragraph and scroll position.
    if(paged()&&wasMobile&&lastReaderWidth===document.documentElement.clientWidth)return;
    lastReaderWidth=document.documentElement.clientWidth;
    if(layoutFrame)clearTimeout(layoutFrame);
    layoutFrame=setTimeout(()=>{
      if(!active)return;
      if(turning){pointer=null;clearLeaf();}
      render();
    },100);
  };
  phone?.addEventListener?.('change',resizeReading);
  window.addEventListener?.('resize',resizeReading);
  window.addEventListener?.('scroll',scheduleReaderViewport,{passive:true});
  window.visualViewport?.addEventListener('resize',scheduleReaderViewport,{passive:true});
  window.visualViewport?.addEventListener('scroll',scheduleReaderViewport,{passive:true});
  document.fonts?.ready?.then(resizeReading);
  const update=()=>{if(!document.hidden) void refresh(active);};
  if(location.hash!=='#bao') update();
  document.addEventListener('visibilitychange',update);
  window.addEventListener?.('storage',e=>{
    if(e.key===key){try{const saved=JSON.parse(e.newValue||'[]');if(Array.isArray(saved))read=new Set(saved);}catch{}setBadge();}
  });
  setInterval(update,120_000);
})();
