(() => {
  if(!window.HTMLDialogElement?.prototype?.showModal)return;
  const make=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
  const trigger=make('button','Tổng quan','gau-board-open');
  trigger.type='button';trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls','gau-work-board');
  const strip=document.getElementById('today-strip');
  if(strip){const last=strip.lastElementChild;if(last)last.before(trigger);else strip.append(trigger);}
  else { trigger.classList.add('gau-board-fallback'); document.body.append(trigger); }
  const board=make('dialog','','gau-board');board.id='gau-work-board';board.setAttribute('aria-labelledby','gau-board-title');
  const shell=make('div','','gau-board-shell'),head=make('header','','gau-board-head'),label=make('div');
  const title=make('h2','Bảng công việc');title.id='gau-board-title';
  label.append(make('small','dalgom coffee'),title);const close=make('button','Đóng');close.type='button';
  head.append(label,close);shell.append(head);
  function link(label,href,primary=false){const a=make('a',label,primary?'main':'');a.href=href;a.onclick=()=>board.close('route');return a;}
  const actions=make('nav','','gau-board-actions');actions.setAttribute('aria-label','Việc thường làm');
  const photo=make('button','Gấu Ảnh');photo.type='button';photo.onclick=()=>{board.close('route');window.dalgomOpenPhoto?.();};
  actions.append(link('Đọc Báo','#bao',true),photo,link('Hỏi Gấu','#tro-li-gau'),link('Công thức và cost','#cost'));shell.append(actions);
  const cards=make('div','','gau-board-grid');
  function card(title){const c=make('section','','gau-board-card'),h=make('h3',title),p=make('strong','—'),list=make('ul');c.append(h,p,list);cards.append(c);return {p,list};}
  const news=card('Ngày có Báo'),images=card('Ảnh gần đây'),notes=card('Lịch quay trên máy');shell.append(cards);
  const status=make('p','Dữ liệu lấy từ kho Báo, Gấu Ảnh và lịch lưu trên trình duyệt.','gau-board-note');shell.append(status);
  board.append(shell);document.body.append(board);
  const labelDate=date=>/^\d{4}-\d{2}-\d{2}$/.test(date||'')?date.split('-').reverse().join('/'):'';
  function show(card,count,rows,empty){card.p.textContent=String(count);card.list.replaceChildren();
    if(!rows.length){card.list.append(make('li',empty,'gau-board-note'));return}
    for(const row of rows){const li=make('li');li.append(row.href?link(row.text,row.href):make('span',row.text));card.list.append(li);}
  }
  let active;
  async function start(){
    if(board.open)return;board.returnValue='';board.showModal();close.focus();active=new AbortController();
    const controller=active, fetchJson=async path=>{const r=await fetch(path,{signal:controller.signal,cache:'no-store'});if(!r.ok)throw Error();return r.json();};
    let plans=[];try{const p=JSON.parse(localStorage.getItem('dalgom-weekly-content-v1')||'[]');if(Array.isArray(p))plans=p.filter(x=>Array.isArray(x?.posts));}catch{}
    const ps=plans.flatMap(x=>x.posts).filter(x=>typeof x?.title==='string'&&x.title.trim()).slice(0,3);
    show(notes,plans.length,ps.map(x=>({text:x.title,href:'#noi-dung'})),'Chưa có lịch lưu trên trình duyệt này.');
    show(news,'…',[],'Đang tải kho Báo…');show(images,'…',[],'Đang tải lịch sử ảnh…');
    const values=await Promise.allSettled([fetchJson('/api/insight/daily?dates=1'),fetchJson('/api/photo-jobs/')]);if(controller.signal.aborted)return;
    const w=values[0].value, data=values[1].value;
    if(w){const dates=[...new Set([...(w.dates||[]),...(w.revenue_editions||[]).map(x=>x.date)].filter(labelDate))].sort().reverse();
      show(news,dates.length,dates.slice(0,4).map(x=>({text:labelDate(x),href:'/?paper=market&issue='+x+'#bao'})),'Chưa có số báo.');
    }else show(news,'—',[],'Không đọc được kho Báo.');
    if(data?.enabled){const done=(data.items||[]).filter(x=>x.state==='done');show(images,done.length,done.slice(0,3).map(x=>({text:String(x.prompt||'Ảnh đã chỉnh').slice(0,80)})),'Chưa có ảnh xong.');}
    else show(images,'—',[],data?'Gấu Ảnh chưa kết nối.':'Chưa đọc được lịch sử ảnh.');
  }
  trigger.onclick=start;close.onclick=()=>board.close();
  board.addEventListener('close',()=>{active?.abort();if(board.returnValue!=='route')trigger.focus();});
})();
