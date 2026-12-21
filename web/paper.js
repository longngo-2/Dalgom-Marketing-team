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
  const phone=window.matchMedia?.('(max-width: 950px) and (pointer: coarse)');
  const paged=()=>!mini&&!!phone?.matches&&window.CSS?.supports?.('column-count','1')===true;
  let leaf=0,leaves=1,layoutFrame=0,mobileOptions,wasMobile=false;
  function setMobileReader(on) {
    if(!document.body?.classList)return;
    document.body.classList.toggle('paper-reader-mobile',on);
    pane.classList.toggle('paper-mobile',on);
    if(mobileOptions&&on!==wasMobile)mobileOptions.open=false;
    wasMobile=on;
  }
  function step(delta) {
    if(paged()&&delta>0&&leaf<leaves-1)return {index,leaf:leaf+1};
    if(paged()&&delta<0&&leaf>0)return {index,leaf:leaf-1};
    return {index:index+delta,leaf:paged()&&delta<0?-1:0};
  }
  function paginate() {
    leaves=1;
    if(!paged()){leaf=0;return;}
    const windowBox=element('div',null,'paper-leaf-window');
    const columns=element('div',null,'paper-leaf-flow');
    const nodes=Array.from(article.childNodes||article.children);
    columns.append(...nodes);windowBox.append(columns);article.append(windowBox);
    const width=columns.clientWidth;
    if(width>0)leaves=Math.max(1,Math.ceil((columns.scrollWidth-1)/width));
    leaf=leaf<0?leaves-1:Math.min(leaf,leaves-1);
    columns.style.transform='translateX('+(-leaf*width)+'px)';
    windowBox.scrollLeft=0;
    // Prevent focus on a link that currently belongs to a different leaf.
    const contentRect=windowBox.getBoundingClientRect?.();
    if(contentRect)for(const link of columns.querySelectorAll?.('a,button,summary')||[]){
      const rect=link.getBoundingClientRect();
      if(rect.right<=contentRect.left+1||rect.left>=contentRect.right-1)link.tabIndex=-1;
    }
  }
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
  const groups=['Việt Nam','Quốc tế','Báo cáo quán','Góc quyết định'];
  function pageList(report) {
    if(!report)return [];
    if(isWeekly(report))return [{group:groups[2],kind:"weeklyEdition"},{group:groups[3],kind:"weeklyDecisions"}];
    if(isRevenue(report))return [{group:groups[2],kind:"revenueEdition"}];
    const pages=[];
    for(const [n,local] of [true,false].entries()){
      const group=groups[n], rows=marketPages(report,local);
      for(let start=0;start<rows.length;start+=2)pages.push({group,rows:rows.slice(start,start+2),part:start/2});
      if(!isExtra(report)&&rows.length>=3&&rows.some(row=>row.action))pages.push({group,watch:rows});
    }
    if(!isExtra(report))pages.push({group:groups[2],kind:'revenue'},{group:groups[2],kind:'daily'},{group:groups[2],kind:'weekly'});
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
    if(salesPage>=0)lower.append(teaser(groups[2],'Chuyên đề: Đọc doanh thu quán','Nhìn từ một ngày đến cả tháng: khách gọi ít hóa đơn hơn hay mỗi bill thấp hơn?',salesPage+1,{art:salesArt}));
    if(deskPage>=0)lower.append(teaser(groups[3],report.editorial_desk?.[0]?.title||'Quán nên thử gì?',report.editorial_desk?.[0]?.intro||report.summary,deskPage+1,{art:deskArt}));
    if(report.coverage)lower.append(element('p',report.coverage,'paper-coverage'));
    article.append(lower);
  }
  const salesArt=['compare','Ngày · Tuần · Tháng','Các kỳ đối chiếu trong FABi','Sơ đồ các kỳ báo cáo, không phải biểu đồ doanh thu.'];
  const deskArt=['desk','Thử trước, đo sau','Việc làm · chỉ số · lúc xem lại','Sơ đồ đọc đề xuất của ban biên tập.'];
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
      if(row.action)note.append(element('p',row.action));
      if(row.limits||row.cons)note.append(element('p',row.limits||row.cons,'paper-range'));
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
  function renderRevenue(data) {
    const rolling=data?.comparisons?.[0];
    const month=data?.comparisons?.[2];
    const prior=data?.comparisons?.[3];
    const recent=rolling?.delta, current=month?.delta;
    const weekday=data?.same_weekday;
    const title=current?.net<0&&recent?.net>0?'Bảy ngày tốt hơn, vì sao tháng vẫn hụt?':
      current?.net>0&&recent?.net<0?'Tháng còn tăng, nhưng bảy ngày gần nhất đang chậm lại':
      'Doanh thu đổi vì số hóa đơn hay tiền mỗi bill?';
    article.append(element('h2',data?.intraday?.editorial?.title||title));
    if(!data){article.append(element('p','Đang lấy số đã chốt từ FABi…'));return;}
    renderIntraday(data.intraday);
    if(data.intraday?.editorial&&data.snapshot)article.append(element('h3','Bối cảnh từ các kỳ đã chốt'));
    if(!data.snapshot){article.append(element('p',data.error||'Chưa có số FABi đã chốt để viết phân tích.'));return;}
    const daily=data.daily;
    article.append(element('p','Dữ liệu nội bộ FABi đã chốt đến '+dayLabel(data.snapshot)+' · không phải số đang chạy trong ca hôm nay.','paper-range'));
    if(daily&&!daily.missing?.length&&Number.isFinite(daily.net)){
      article.append(element('p',dayLabel(daily.end)+': '+money(daily.net)+' doanh thu thuần từ '+daily.orders+' hóa đơn, trung bình '+money(daily.average)+'/bill.','paper-deck'));
    }
    if(!recent&&!current&&!weekday?.delta){
      article.append(element('p','Chưa có đủ kỳ đối chiếu. Không lấy một ngày bán hàng để suy ra xu hướng.'));
      return;
    }
    const strips=element('div',null,'paper-revenue-strip');
    for(const [label,cmp] of [['Cùng thứ tuần trước',weekday],['Bảy ngày gần nhất',rolling],['Cùng kỳ tháng trước',month]]){
      if(!cmp?.delta)continue;
      const card=element('section');
      card.append(element('h3',label),element('strong',cmp.delta.net_pct==null?chgMoney(cmp.delta.net):signed(cmp.delta.net_pct)+cmp.delta.net_pct.toLocaleString('vi-VN')+'%'),
        element('p',money(cmp.current.net)+' so với '+money(cmp.reference.net)));
      strips.append(card);
    }
    article.append(strips);
    const chart=reportBars(weekday?.delta?weekday:rolling?.delta?rolling:month);
    if(chart)article.append(chart);
    if(recent&&Number.isFinite(recent.volume)){
      const a=rolling.current,b=rolling.reference;
      const weeklyRead=recent.net>0&&recent.basket>0&&Math.abs(recent.basket)>Math.abs(recent.volume)
        ?'Tín hiệu đáng giữ là tiền mỗi bill tăng, không phải số hóa đơn đã phục hồi tương ứng.'
        : 'Hai phần này mô tả số học, không nói được khách đến vì món gì hay quay lại bao nhiêu lần.';
      revenueNote('01 / Bảy ngày: phần tăng đến từ đâu?',
        'Từ '+range(a)+' so với '+range(b)+', quán ghi '+a.orders+' so với '+b.orders+' hóa đơn. Tiền trung bình mỗi bill là '+money(a.average)+' so với '+money(b.average)+'.',
        'Trong chênh lệch '+chgMoney(recent.net)+', phần do thay đổi số hóa đơn là '+chgMoney(recent.volume)+', phần do tiền trên bill là '+chgMoney(recent.basket)+'. '+weeklyRead);
    }
    const split=weekWithoutLastDay(rolling,weekday);
    if(split){
      const {a,b,day}=split,change=pctChange(a.net,b.net);
      const share=recent.net>0&&weekday.delta.net>0 ? ' Riêng cặp ngày này chiếm '+pctLabel(100*weekday.delta.net/recent.net)+' mức tăng của cả kỳ.' : '';
      const read=a.orders<b.orders&&average(a)>average(b) ? 'Ở sáu ngày này hóa đơn ít hơn nhưng bill cao hơn: doanh thu lên không đồng nghĩa số lượt mua đã lên.' :
        'Đọc cả hóa đơn lẫn tiền mỗi bill; bỏ riêng một ngày chỉ là kiểm tra mức độ tập trung, không loại nó khỏi báo cáo.';
      revenueNote('02 / Tách '+day.toLocaleLowerCase('vi-VN')+' ra để nhìn phần còn lại',
        day+' '+dayLabel(weekday.current.end)+' so với '+dayLabel(weekday.reference.end)+': doanh thu '+chgMoney(weekday.delta.net)+', hóa đơn '+signed(weekday.delta.orders)+weekday.delta.orders+'.'+share,
        'Sáu ngày còn lại ghi '+money(a.net)+' so với '+money(b.net)+(change===null?'': ' ('+signed(change)+pctLabel(change)+')')+'; '+a.orders+' so với '+b.orders+' hóa đơn. Tiền/bill '+money(average(a)===null?null:Math.round(average(a)))+' so với '+money(average(b)===null?null:Math.round(average(b)))+'. '+read,
        'Chưa có số theo giờ, kênh hoặc nhóm đơn trong phép so này để gán cú tăng cho một ca, sự kiện hay chương trình nào.');
    }
    const main=month?.delta&&Number.isFinite(month.delta.volume)?month:rolling?.delta&&Number.isFinite(rolling.delta.volume)?rolling:weekday;
    const d=main?.delta;
    if(Number.isFinite(d?.volume)){
      article.append(element('h3',main===month?'03 / Vì sao tháng vẫn hụt?':'Điểm cần đọc kỹ'),
        element('p',main.label+': '+main.current.orders+' so với '+main.reference.orders+' hóa đơn, '+money(main.current.average)+' so với '+money(main.reference.average)+'/bill. Tách phần chênh lệch: số hóa đơn '+chgMoney(d.volume)+'; giá trị mỗi bill '+chgMoney(d.basket)+'. Đây là phép tách số học, không chứng minh nguyên nhân.'));
    }
    if(main===month&&d?.net<0&&d.volume<0&&d.basket>0&&main.current.average>0){
      const bills=Math.ceil(Math.abs(d.net)/main.current.average);
      article.append(element('p','Bill cao hơn bù được '+pctLabel(100*d.basket/Math.abs(d.volume))+' phần hụt do ít hóa đơn. Nếu mức chi trung bình giữ nguyên, phần doanh thu còn thiếu tương đương khoảng '+bills+' bill trong kỳ. Đây là quy đổi để hình dung, không phải dự báo hay mục tiêu đặt cho nhân viên.'));
    }
    if(prior?.delta)article.append(element('p','Đặt cạnh '+range(prior.reference)+' của hai tháng trước: '+money(prior.reference.net)+' và '+prior.reference.orders+' hóa đơn. '+range(prior.current)+' đạt '+money(prior.current.net)+percent(prior.delta.net_pct)+' so với kỳ đó. Một tháng thấp hơn tháng liền trước chưa đồng nghĩa đang giảm dài hạn.'));
    if(weekday?.product_complete&&weekday.gains?.length){
      const lead=weekday.gains[0];
      article.append(element('h3','Một món đáng xem lại'),element('p',lead.name+' tăng từ '+lead.old_qty+' lên '+lead.this_qty+' phần và đóng góp '+chgMoney(lead.delta_net)+' so cùng thứ trước. Xem lại món còn hàng và khung giờ bán trước khi gọi đây là món kéo khách.'));
    }else article.append(element('p','Chưa đủ B04 đối chiếu để quy phần thay đổi cho từng món. Không suy tỷ lệ mua kèm từ số phần trên 100 hóa đơn.','paper-range'));
    if(daily?.items?.length&&!daily.missing_items?.length&&daily.orders>0){
      const items=daily.items.slice(0,3).filter(row=>row.name&&Number.isFinite(row.qty));
      if(items.length)revenueNote('Món nào đáng kiểm tra ở ca kế tiếp?',
        'B04 ngày '+dayLabel(daily.end)+' ghi: '+items.map(row=>row.name+' '+row.qty+' phần').join('; ')+'. Đây là số phần bán ra, không phải số khách hay số hóa đơn có món.',
        'Muốn biết món nào tạo thêm tiền/bill, cần kiểm các dòng món theo hóa đơn và giá vốn đúng kỳ. Món bán nhiều chưa chắc là món nên dùng để bán kèm.');
    }
    article.append(element('h3',split?'04 / Tuần tới: kiểm một giả thuyết, chưa cần giảm giá':'Thử đúng một việc trong tuần tới'));
    if(d?.volume<0&&Math.abs(d.volume)>=Math.abs(d.basket)){
      article.append(element('p','Việc đầu tiên là kiểm FABi theo các khung 2 giờ, cùng thứ và cùng kênh. Lấy hai ca tương đương làm nền; đánh dấu mưa, sự kiện, đóng sớm hoặc hết món trước khi gọi một khung là vắng. Dùng hóa đơn/giờ mở bán để tránh so ca dài với ca ngắn.'),element('p','Sau đó chỉ thử một cách mời khách ghé lại trong đúng khung đã xác định, giữ nguyên giá, menu và số người phục vụ. Đo số hóa đơn/giờ trước, theo dõi tiền/bill và thời gian chờ để bảo đảm thêm bill không đổi lấy trải nghiệm tệ. Chỉ giữ cách làm nếu tín hiệu lặp lại ở hai cặp ca; nếu mẫu còn ít thì đo tiếp, không vội chạy khuyến mãi.'));
    }else if(d?.basket<0||recent?.basket>0){
      article.append(element('p','Giữ nguyên giá; thử một lời gợi ý croffle kèm đồ uống ở một nhóm ca, sau khi kiểm tra lãi đóng góp của chiếc bánh. So tiền/bill và số bánh trên 100 hóa đơn ở ca cùng thứ, cùng kênh; chỉ tính tỷ lệ hóa đơn mua kèm khi có dòng món theo từng hóa đơn.'));
    }else{
      article.append(element('p','Chưa đổi giá hay chạy voucher chỉ vì một ngày. Đếm số hóa đơn và tiền/bill theo từng ca, rồi so với ca cùng thứ trước khi chọn thử kéo khách hay bán kèm.'));
    }
    const picks=element('section',null,'paper-report-picks');
    picks.append(element('h3','Ba lựa chọn cho ca kế tiếp'));
    const options=element('ol');
    const ideas=[
      [d?.volume<0?'Ưu tiên: kiểm ca nào hụt hóa đơn':'Đo theo ca trước khi đổi lịch người',
       'Trưởng ca ghi hóa đơn theo từng khung 2 giờ trong hai ca cùng thứ, cùng kênh; đánh dấu ngày mưa, sự kiện hoặc hết món. Nếu mức hụt không lặp lại thì chưa đổi lịch hay chạy ưu đãi.'],
      [d?.basket<0?'Ưu tiên: thử một lời gợi ý, giữ giá':'Thử gợi ý một món kèm, giữ giá',
       'Ca trưởng chọn một món kèm còn hàng và đã kiểm lãi góp. Nhân viên chỉ gợi ý ở một ca, giữ một ca cùng thứ làm đối chiếu. Xem tiền/hóa đơn và số phần kèm trên 100 hóa đơn; dừng nếu bill không cải thiện hoặc quầy chậm hơn.'],
      ['Đo phản hồi món mới trước khi nhập thêm',
       'Trong hai ca, bar ghi số ly Coco Matcha hoặc cà phê muối được hỏi, bán và phải làm lại. Chốt sau hai ca cùng khung giờ; chưa thêm tồn nếu chưa có đủ mẫu hoặc có phản hồi lặp về vị/thời gian chờ.']
    ];
    for(const [name,action] of ideas){
      const li=element('li');li.append(element('strong',name),element('p',action));options.append(li);
    }
    picks.append(options);article.append(picks);
    article.append(element('p','Nguồn: FABi A01 (doanh thu, hóa đơn) và B04 đã đối chiếu khi có. Doanh thu thuần không phải lợi nhuận; khi tính kênh Grab dùng tiền về thực tế, không trừ 29% lần nữa nếu số đã sau phí.','paper-range'));
  }
  function renderSales(kind) {
    const data = sales.get(selected);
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
        const chart=reportBars(cmp);
        if(chart)article.append(chart);
        article.append(renderCompare(cmp,{details:true}));
      }
      const sections=Array.isArray(editorial?.sections)?editorial.sections:[];
      for(const [heading,text] of sections.filter((_,i)=>kind==='weeklyEdition'?i<3:i>=3)){
        revenueNote(heading,text);
      }
      if(kind==='weeklyDecisions'&&!sections.length){
        revenueNote('Đo một thay đổi mỗi lần','Dùng cùng thứ và khung giờ để kiểm tra số hóa đơn, tiền mỗi hóa đơn và số phần trên 100 hóa đơn. Nếu thiếu B04 hoặc chưa đủ ca đối chứng, chưa kết luận về từng món.');
      }
      article.append(element('p','Nguồn: FABi A01 (doanh thu thuần, hóa đơn) và B04 khi đã đối chiếu. Đây không phải lợi nhuận.','paper-range'));
      return;
    }
    if(kind==='revenueEdition'){
      const report=editions.get(selected);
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
    article.append(illustration({art:deskArt}));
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
    setMobileReader(active&&paged());
    if(mobileOptions&&!paged())mobileOptions.open=true;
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
    book.hidden=false;gesture.hidden=false;
    paginate();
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
    count.parentElement.hidden=false;
    latestButton.hidden=!latest||selected===latest;
    latestButton.textContent=isRevenue(report)||isExtra(report)?'Mở báo thị trường mới nhất':'Số mới nhất';
    if(pages[index-1]?.kind)void loadSales(selected);
    if(openFromLaunch&&!paged()&&index===0&&totalPages>1){
      openFromLaunch=false;enterPending=false;
      const date=selected;
      if(reduced()){openPage(1);return;}
      // Paint the cover before peeling it back. The first page below is live.
      frame(()=>frame(()=>{if(active&&selected===date&&index===0&&!turning)openPage(1);}));
    }else if(enterPending){
      enterPending=false;openFromLaunch=false;
      if(!reduced())oneShot(book,'paper-opening');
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
    const requestedKey=landWeekly?weekId(requestedIssue):revenueId(requestedIssue);
    const preferred=day(requestedIssue)&&editions.has(requestedKey)?requestedKey:null;
    if(!selected && !preferred && !revenue.length && payload.stale && payload.checking && warmRetries<2){
      warmRetries++;
      status.textContent='Đang lấy số đã xuất bản mới nhất…';
      setTimeout(()=>{if(active && !selected)void refresh(true);},3000);
      return;
    }
    const newestRevenue=revenue[0];
    const first=preferred || (landRevenue&&newestRevenue) || (newestRevenue&&(!latest||editions.get(newestRevenue).date>=latest)?newestRevenue:latest);
    status.textContent=payload.stale&&!revenue.length?'Chưa thấy số mới cho '+payload.expected+'. Đang hiện số đã xuất bản.':'';
    if (!selected) select(first);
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
  function prepareLeaf(target,gripY=null,targetLeaf=0) {
    if(!active || !selected || target<0 || target>=pageCount() || (target===index&&targetLeaf===leaf))return null;
    clearLeaf();
    const width=article.clientWidth,height=article.clientHeight;
    if(reduced() || !canPeel() || !width || !height)return null;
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
    const commit=!cancelled&&(quick||distance>=width*.41)&&Math.abs(dx)>Math.abs(dy)*1.15;
    suppressClickUntil=Date.now()+280;
    if(p.flow){
      if(!cancelled)draw(p.flow,distance,dy);
      settle(p.flow,commit,quick,e.timeStamp-(p.move?.at??0)<90?(p.velocity??distance/elapsed):0);
    }else if(commit){index=p.target;leaf=p.leaf;render();}
  }
  book.addEventListener('pointerup',e=>endPointer(e));
  book.addEventListener('pointercancel',e=>endPointer(e,true));
  book.addEventListener('lostpointercapture',e=>endPointer(e,true));
  book.addEventListener('pointerleave',e=>{if(pointer?.id===e.pointerId&&!pointer.direction)pointer=null;});
  book.addEventListener('click',e=>{if(Date.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
  article.addEventListener('click',e=>{
    if(index!==0||e.button>0)return;
    if(e.target.closest?.('a,button,select,input,textarea')||window.getSelection?.()?.isCollapsed===false)return;
    if(paged())turn(1);else openPage(1);
  });
  article.tabIndex=0;
  article.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turn(e.key==='ArrowRight'?1:-1,true);}});
  launch?.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button>0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    openFromLaunch=true;
  });
  window.dalgomPaper={
    open(){
      if(!active){
        enterPending=true;
        if(openFromLaunch&&selected){index=0;leaf=0;}
      }
      active=true;setMobileReader(paged());
      if(selected)render();
      if(!selected||Date.now()-fullChecked>60_000)void refresh(true);
    },
    close(){active=false;pointer=null;openFromLaunch=false;clearLeaf();book.style.minHeight='';setMobileReader(false);}
  };
  const resizeReading=()=>{
    if(!active||(!paged()&&!pane.classList.contains('paper-mobile')))return;
    if(layoutFrame)clearTimeout(layoutFrame);
    layoutFrame=setTimeout(()=>{
      if(!active)return;
      if(turning){pointer=null;clearLeaf();}
      render();
    },100);
  };
  phone?.addEventListener?.('change',resizeReading);
  window.addEventListener?.('resize',resizeReading);
  document.fonts?.ready?.then(resizeReading);
  const update=()=>{if(!document.hidden) void refresh(active);};
  if(location.hash!=='#bao') update();
  document.addEventListener('visibilitychange',update);
  window.addEventListener?.('storage',e=>{
    if(e.key===key){try{const saved=JSON.parse(e.newValue||'[]');if(Array.isArray(saved))read=new Set(saved);}catch{}setBadge();}
  });
  setInterval(update,120_000);
})();
