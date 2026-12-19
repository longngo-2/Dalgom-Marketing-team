(() => {
  const pane = document.querySelector('#workspace-paper');
  if (!pane) return;
  const by = id => document.getElementById(id);
  const edition = by('paper-edition'), badge = by('paper-unread'), article = by('paper-page');
  const status = by('paper-status'), count = by('paper-count'), latestButton = by('paper-latest');
  const prevButton = by('paper-prev'), nextButton = by('paper-next');
  const key = 'dalgom-paper-read-v1';
  let read = new Set();
  try { const saved = JSON.parse(localStorage.getItem(key) || '[]'); if (Array.isArray(saved)) read = new Set(saved); } catch {}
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
  function setBadge() { badge.hidden = !latest || read.has(latest); }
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
  function renderMarket(row) {
    if (!row) {
      article.append(element('h2','Chưa có tin đủ căn cứ'),element('p','Mục này chưa có nguồn đã xác minh cho số báo đang đọc.'));
      return;
    }
    article.append(element('h2', row.title));
    for (const detail of [row.signal || row.summary, row.why || row.analysis, row.action, row.limits]) {
      if (typeof detail === 'string' && detail.trim()) article.append(element('p', detail));
    }
    for (const link of sourceLinks(row)) {
      const wrap = element('p');
      const a = element('a', link.label);a.href=link.url;a.target='_blank';a.rel='noopener noreferrer';
      wrap.append('Nguồn: ',a);article.append(wrap);
    }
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
  function render(turn=false) {
    const report = editions.get(selected);
    if (!active || !report) return;
    const pages = [...marketPages(report,true),...marketPages(report,false),
      {group:'Báo cáo quán',kind:'daily'},{group:'Báo cáo quán',kind:'weekly'}];
    const page = pages[index];
    const heading = element('p',page.group+' · '+report.date,'paper-kicker');
    article.replaceChildren(heading);
    if (page.kind) {
      renderSales(page.kind);
      void loadSales(report.date);
    } else renderMarket(page.row);
    article.hidden = false;
    article.classList.remove('turn-in');
    if (turn) {void article.offsetWidth;article.classList.add('turn-in');}
    prevButton.disabled=index===0;
    nextButton.disabled=index===pages.length-1;
    count.textContent=(index+1)+' / '+pages.length;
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
    if (date===selected && index>=8) render();
  }
  function select(date) {
    if (!editions.has(date)) return;
    selected=date;index=0;edition.value=date;
    render();
    if (active && date===latest) markRead(date);
  }
  function sync(payload, full) {
    if (Array.isArray(payload.history)) for (const report of payload.history) if (day(report?.date) && report.date!==latest) editions.set(report.date,report);
    if (day(payload.report?.date) && payload.report.date>=latest) {
      latest=payload.report.date;editions.set(latest,payload.report);
    }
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
        const response = await fetch('/api/insight/daily'+(full?'':'?latest=1'));
        if (!response.ok) throw Error(String(response.status));
        sync(await response.json(),full);
        if (full) fullChecked=Date.now();
      } catch { if (full && active) status.textContent='Chưa tải được bản tin. Mở lại tab Báo để thử lại.'; }
      finally {if(full)fullCheck=null;else pending=null;}
    })();
    if (full) fullCheck=work;else pending=work;
    return work;
  }
  function turn(delta) {
    const target = index+delta;
    if (!active || !selected || target<0 || target>=10) return;
    index=target;render(true);
  }
  prevButton.onclick=()=>turn(-1);nextButton.onclick=()=>turn(1);
  edition.onchange=()=>select(edition.value);
  latestButton.onclick=()=>select(latest);
  article.tabIndex=0;
  article.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turn(e.key==='ArrowRight'?1:-1);}});
  window.dalgomPaper={
    open(){active=true;if(selected)render();if(Date.now()-fullChecked>60_000)void refresh(true);},
    close(){active=false;}
  };
  const update=()=>{if(!document.hidden) void refresh(active);};
  if(location.hash!=='#bao') update();
  document.addEventListener('visibilitychange',update);
  setInterval(update,120_000);
})();
