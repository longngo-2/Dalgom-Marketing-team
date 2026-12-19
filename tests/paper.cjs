const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
class Node {
  constructor(){this.hidden=true;this.children=[];this.dataset={};this.handlers={};this.style={setProperty:(k,v)=>this.style[k]=v};const flags=new Set();this.classList={add:k=>flags.add(k),remove:k=>flags.delete(k),toggle:(k,on)=>on?flags.add(k):flags.delete(k),contains:k=>flags.has(k)};}
  append(...items){for(const node of items){node.remove();this.children.push(node);node.parentElement=this;}}
  prepend(node){node.remove();this.children.unshift(node);node.parentElement=this;}
  before(node){const parent=this.parentElement;if(parent){parent.children.splice(parent.children.indexOf(this),0,node);node.parentElement=parent;}}
  querySelector(tag){return this.children.find(node=>node.tag===tag);}
  replaceChildren(...items){this.children=items;}
  addEventListener(event,handler){this.handlers[event]=handler;}
  setAttribute(){}
  removeAttribute(){}
  cloneNode(){return new Node();}
  remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(x=>x!==this);}
  set textContent(text){this.text=text;}
  get textContent(){return [this.text,...this.children.map(x=>x?.textContent??x)].filter(Boolean).join(' ');}
}
const ids = new Map(), get = id => { if(!ids.has(id)) ids.set(id,new Node()); return ids.get(id); };
get('paper-count').parentElement=new Node();
const toolbar=new Node();toolbar.append(get('paper-latest'));
const body=new Node(),nav=get('workspace-nav'),launcher=get('paper-launch'),symbol=Object.assign(new Node(),{tag:'svg'});
launcher.append(symbol,get('paper-unread'));body.append(nav,launcher);
let extraRequests=0, extraSeen=[];
const storage = new Map();
let issue='2026-12-18', tick, archive=['2026-12-17','2026-12-16'];
const report = date => ({date,items:[
  {title:'Tin Việt Nam',market:'VN',signal:'Tóm tắt bài chính',editorial:[{title:'Phân tích sâu',text:'Một so sánh đủ căn cứ.'}],action:'Việc cần thử'},
  {title:'Tin cùng khu',market:'VN',summary:'Nội dung tin cùng khu'},
  {title:'Tin Hà Nội thứ ba',market:'VN'}, {title:'Tin Hà Nội thứ tư',market:'VN'},
  {title:'Tin quốc tế',market:'INT',action:'Kiểm tra cơ sở'},
  {title:'Tin quốc tế thứ hai',market:'INT'}, {title:'Tin quốc tế thứ ba',market:'INT'}, {title:'Tin quốc tế thứ tư',market:'INT'}
],editorial_desk:[{title:'Quyết định thử',intro:'Đo theo ca.'}]});
const period=(start,end,days,net,orders)=>({start,end,days,net,orders,average:Math.round(net/orders),missing:[],missing_items:[]});
const one=period('2026-12-18','2026-12-18',1,200000,20), lastOne=period('2026-12-11','2026-12-11',1,100000,10);
const cmp=(current,reference)=>({label:'Kỳ đối chiếu',current,reference,delta:{net:current.net-reference.net,
    net_pct:100*(current.net-reference.net)/reference.net,orders:current.orders-reference.orders,
    volume:(current.orders-reference.orders)*reference.average,
    basket:current.net-reference.net-(current.orders-reference.orders)*reference.average},product_complete:false});
const salesFixture={snapshot:'2026-12-18',daily:{...one,items:[]},same_weekday:cmp(one,lastOne),comparisons:[
  cmp(period('2026-12-12','2026-12-18',7,750000,70),period('2026-12-05','2026-12-11',7,600000,65)),
  null,cmp(period('2026-12-01','2026-12-18',18,900000,50),period('2026-11-01','2026-11-18',18,1000000,80))
],intraday:{date:'2026-12-19',at:'22:00',net:140000,orders:2,qty:3,groups:[['Cà phê',3,140000]]}};
const queue=[],timers=[];
let touchPhone=false;
function mockElement(tag){
  const n=Object.assign(new Node(),{tag});
  Object.defineProperties(n,{
    clientWidth:{configurable:true,get(){return n.className==='paper-leaf-flow'?320:0;}},
    scrollWidth:{configurable:true,get(){return n.className==='paper-leaf-flow'?960:0;}}
  });
  return n;
}
const ctx = {window:{requestAnimationFrame:fn=>(queue.push(fn),queue.length),matchMedia:()=>({get matches(){return touchPhone;}})},setTimeout:fn=>(timers.push(fn),timers.length),document:{querySelector:()=>get('paper'),body,fonts:null,getElementById:get,createElement:mockElement,addEventListener(){}},
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  Option:class {constructor(label,value){Object.assign(this,{label,value});}},
  location:{hash:'#bao'},URLSearchParams, setInterval:fn=>{tick=fn;}, URL,
  fetch:async (url,init)=>{
    if(url==='/api/status')return {ok:true,json:async()=>({csrf:'secure-fixture'})};
    if(url==='/api/insight/paper-extra'){
      extraRequests++;
      assert.equal(init.method,'POST');
      assert.equal(init.headers['X-CSRF-Token'],'secure-fixture');
      extraSeen=JSON.parse(init.body).seen;
      return {ok:true,json:async()=>({report:{date:'2026-12-19',edition_id:'extra-20261219-110031',edition_label:'Số bổ sung 11:00 · 19/12',items:[{title:'Tin đọc thêm duy nhất',market:'VN',sources:[{url:'https://example.com/new'}]}]}})};
    }
    return {ok:true,json:async()=>url.includes('paper-sales')?salesFixture:{report:report(issue),history:archive.map(report),dates:[issue,...archive],stale:false}};}
};
const turn=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
  vm.runInNewContext(fs.readFileSync('web/paper.js','utf8'),ctx);
  const dock=body.children[0],art=launcher.children[0];
  assert.equal(dock.className,'paper-dock');
  assert.deepEqual(dock.children,[nav,launcher],'launcher is in its own slot, not inside nav');
  assert.equal(art.hidden,true,'fallback stays available until image loads');
  assert.equal(art.children[0].src,'/paper-launch-icon.webp');
  art.children[0].handlers.load();
  assert.equal(art.hidden,false);
  ctx.window.dalgomPaper.open();await turn();
  assert.equal(get('paper-count').textContent,'Trang nhất');
  assert.match(get('paper-page').textContent,/Báo Gấu Insight/);
  const sections=get('paper-page').children[0].children;
  assert.deepEqual(sections.map(x=>x.textContent),['Việt Nam · 01','Quốc tế · 04','Báo cáo quán · 07','Góc quyết định · 10']);
  const cover=get('paper-page').children.find(x=>x.className==='paper-cover-grid');
  assert.match(cover.children[0].textContent,/Tin Việt Nam/);
  assert.match(cover.children[1].textContent,/Tin cùng khu/);
  assert.doesNotMatch(cover.children[1].textContent,/Tin quốc tế/,'do not stack a tall sidebar beside the lead');
  const lowerStories=get('paper-page').children.find(x=>x.className==='paper-cover-more');
  assert.match(lowerStories.textContent,/Đọc tiếp.*Tin quốc tế/,'additional stories flow across the full row below');
  assert(cover.children[1].children.filter(x=>x.className==='paper-teaser').every(x=>x.children.some(y=>y.tag==='figure')));
  assert.equal(get('paper-unread').textContent,'2');
  get('paper-next').onclick();
  assert.equal(get('paper-count').textContent,'1 / 11');
  assert.match(get('paper-page').textContent,/Tin Việt Nam/);
  assert.match(get('paper-page').textContent,/Phân tích sâu/);
  assert.match(get('paper-page').textContent,/Nội dung tin cùng khu/,'the same page includes the second full story');
  get('paper-next').onclick();
  assert.match(get('paper-page').textContent,/Tin Hà Nội thứ ba.*Tin Hà Nội thứ tư/);
  get('paper-next').onclick();
  assert.match(get('paper-page').textContent,/Điều cần theo dõi/);
  assert.match(get('paper-page').textContent,/Việc cần thử/);
  get('paper-next').onclick();
  assert.match(get('paper-page').textContent,/Tin quốc tế.*Tin quốc tế thứ hai/);
  for(let i=0;i<3;i++) get('paper-next').onclick();
  await turn();
  assert.match(get('paper-page').textContent,/FABi đã chốt đến/);
  assert.match(get('paper-page').textContent,/Bảy ngày tốt hơn/);
  assert.match(get('paper-page').textContent,/Cập nhật FABi tối 19\/12.*140.000đ.*chưa xác nhận chốt ngày/);
  assert.match(get('paper-page').textContent,/66,7% mức tăng của cả kỳ/);
  assert.match(get('paper-page').textContent,/550.000đ so với 500.000đ.*50 so với 55 hóa đơn/);
  assert.match(get('paper-page').textContent,/khoảng 6 bill/);
  get('paper-next').onclick();
  assert.equal(get('paper-count').textContent,'8 / 11');
  get('paper-next').onclick();
  assert.equal(get('paper-count').textContent,'9 / 11');
  get('paper-next').onclick();
  assert.match(get('paper-page').textContent,/Quyết định thử/);
  get('paper-next').onclick();
  assert.equal(get('paper-count').textContent,'11 / 11');
  assert.equal(get('paper-next').disabled,true);
  get('paper-edition').value='2026-12-17';get('paper-edition').onchange();
  assert.equal(get('paper-unread').textContent,'1','reading an old issue clears just one');
  issue='2026-12-19';archive=['2026-12-18','2026-12-17','2026-12-16'];tick();await turn();
  assert.equal(get('paper-unread').hidden,false);
  get('paper-edition').value='2026-12-18';get('paper-edition').onchange();
  assert.equal(get('paper-unread').hidden,false,'reading old issue must not clear new one');
  get('paper-latest').onclick();
  assert.equal(get('paper-unread').textContent,'1','opening newest preserves an older unread edition');
  get('paper-edition').value='2026-12-16';get('paper-edition').onchange();
  assert.equal(get('paper-unread').hidden,true);
  get('paper-latest').onclick();
  assert.match(get('paper-page').textContent,/2026-12-19/);
  const book=get('paper-book'),page=get('paper-page');page.clientWidth=400;page.clientHeight=700;
  const evt=(x,y,t)=>({pointerId:7,isPrimary:true,button:0,clientX:x,clientY:y,timeStamp:t,target:new Node(),preventDefault(){},cancelable:true});
  const issueText=get('paper-count');
  const beforeAbort=page.children.slice();
  book.handlers.pointerdown(evt(360,400,1000));
  book.handlers.pointermove(evt(315,381,1340));
  while(queue.length)queue.shift()();
  const leaf=book.children.at(-1);
  const grip=(layer,x,y)=>{
    const [a,b,c,d,e,f]=layer.children[2].style.transform.slice(7,-1).split(',').map(Number);
    return [a*x+c*y+e,b*x+d*y+f];
  };
  const near=(p,q)=>p.every((v,i)=>Math.abs(v-q[i])<1);
  assert(near(grip(leaf,400,400),[355,381]),'folded corner follows the horizontal and vertical grip');
  assert.match(leaf.children[0].style.clipPath,/^polygon/,'old leaf is clipped at the diagonal crease');
  assert.equal(issueText.textContent,'Trang nhất','drag previews without committing');
  book.handlers.pointermove(evt(272,365,1690));while(queue.length)queue.shift()();
  assert(near(grip(leaf,400,400),[312,365]),'grip stays on the flap as the finger moves');
  book.handlers.pointerup(evt(272,365,1850));
  while(queue.length)queue.shift()();while(timers.length)timers.shift()();
  assert.equal(issueText.textContent,'Trang nhất','short slow pull settles back');
  assert(page.children.every((node,i)=>node===beforeAbort[i]),'an aborted peel keeps the actual original nodes');
  book.handlers.pointerdown(evt(360,400,2000));book.handlers.pointermove(evt(273,400,2070));while(queue.length)queue.shift()();
  book.handlers.pointerup(evt(260,400,2150));while(queue.length)queue.shift()();while(timers.length)timers.shift()();
  assert.equal(issueText.textContent,'1 / 11','quick swipe turns immediately');
  get('paper-next').onclick();
  assert.equal(issueText.textContent,'1 / 11','tap does not jump before the first frame');
  while(queue.length)queue.shift()();while(timers.length)timers.shift()();
  assert.equal(issueText.textContent,'2 / 11','tap performs smooth turn then changes page');
  book.handlers.pointerdown(evt(35,400,2400));book.handlers.pointermove(evt(45,480,2500));
  assert.equal(book.children.length,0,'vertical pan does not begin a leaf');
  book.handlers.pointerdown(evt(35,400,2600));book.handlers.pointermove(evt(235,430,2800));
  while(queue.length)queue.shift()();
  assert(near(grip(book.children.at(-1),0,400),[200,430]),'backward drag mirrors the curl and tracks the grip');
  book.handlers.pointercancel(evt(235,430,2850));while(queue.length)queue.shift()();
  assert.equal(issueText.textContent,'2 / 11','interrupted drag returns to the original page');
  ctx.window.matchMedia=()=>({matches:true});
  get('paper-prev').onclick();
  assert.equal(issueText.textContent,'1 / 11','reduced motion navigates without a curl');
  assert.equal(book.children.length,0);
  delete ctx.window.matchMedia;
  const create=toolbar.children.find(e=>e.className==='paper-create');
  create.onclick();create.onclick();await turn();
  assert.equal(extraRequests,1,'fast double-tap does not run two scans');
  assert(Array.isArray(extraSeen));
  assert.match(get('paper-page').textContent,/Tin đọc thêm duy nhất/);
  assert.doesNotMatch(get('paper-page').textContent,/Báo cáo quán/,'supplement has no FABi department');
  assert.doesNotMatch(get('paper-page').textContent,/Quốc tế ·/,'no empty section or dead link');
  assert.match(storage.get('dalgom-paper-extras-v1'),/extra-20261219/);
  get('paper-latest').onclick();
  assert.match(get('paper-page').textContent,/2026-12-19/);
  assert.doesNotMatch(get('paper-page').textContent,/Tin đọc thêm duy nhất/);
  const scroller=get('workspace-scroll');
  scroller.scrollTop=700;scroller.clientHeight=610;scroller.getBoundingClientRect=()=>({top:80});
  book.getBoundingClientRect=()=>({top:-500});
  ctx.window.matchMedia=query=>({matches:query.includes('pointer: fine')});
  page.handlers.click({target:new Node()});
  assert.equal(scroller.scrollTop,112,'desktop takes the visible area back to the book before the turn');
  assert.equal(issueText.textContent,'Trang nhất','desktop cover starts the animation before changing the page');
  for(let i=0;i<8&&queue.length;i++)queue.shift()();
  const autoGrip=grip(book.children.at(-1),400,700);
  assert(autoGrip[0]<400&&autoGrip[1]<690,'tap lifts and curls the lower corner diagonally');
  const revealed=page.children.slice();
  const currentScroll=scroller.scrollTop;
  // A feed refresh while the effect is settling must not replace the page underneath.
  tick();await turn();
  while(queue.length)queue.shift()();while(timers.length)timers.shift()();
  assert.equal(issueText.textContent,'1 / 11','desktop click anywhere on the cover opens page one');
  assert(page.children.every((node,i)=>node===revealed[i]),'handoff preserves the exact revealed nodes');
  assert.equal(scroller.scrollTop,currentScroll,'no scroll jump on the final animation frame');
  assert.match(page.textContent,/Tin Việt Nam/,'Vietnamese is composed before display');
  ctx.window.CSS={supports:()=>false};
  get('paper-next').onclick();
  assert.equal(issueText.textContent,'2 / 11','2D fallback navigates without the 3D curl');
  assert(page.classList.contains('paper-flat-next'));
  while(timers.length)timers.shift()();
  assert(!page.classList.contains('paper-flat-next'));
  delete ctx.window.CSS;
  ctx.window.dalgomPaper.close();
  launcher.handlers.click({button:0});
  ctx.window.dalgomPaper.open();
  assert.equal(issueText.textContent,'Trang nhất','opening through the launcher first paints the cover');
  let peeled=false;
  while(queue.length){queue.shift()();peeled ||= book.children.at(-1)?.className==='paper-turn';}
  assert(peeled,'the launcher visibly peels the cover instead of just switching tabs');
  assert.equal(issueText.textContent,'1 / 11','the launcher ends on the first page');
  ctx.window.dalgomPaper.close();
  touchPhone=true;
  ctx.window.CSS={supports:()=>true};
  ctx.window.matchMedia=()=>({matches:false});
  ctx.window.dalgomPaper.open();
  get('paper-edition').value='2026-12-19';get('paper-edition').onchange();
  assert(body.classList.contains('paper-reader-mobile'));
  assert.equal(issueText.textContent,'Trang nhất · 1/3');
  const track=()=>page.children.find(x=>x.className==='paper-leaf-window').children[0];
  assert.equal(track().style.transform,'translateX(0px)');
  get('paper-next').onclick();
  assert.equal(issueText.textContent,'Trang nhất · 1/3','mobile continuation animates before committing');
  while(queue.length)queue.shift()();
  assert.equal(issueText.textContent,'Trang nhất · 2/3');
  assert.equal(track().style.transform,'translateX(-320px)');
  get('paper-next').onclick();
  while(queue.length)queue.shift()();
  get('paper-next').onclick();
  while(queue.length)queue.shift()();
  assert.equal(issueText.textContent,'1 / 11 · 1/3','finishing the leaf opens the next section');
  get('paper-prev').onclick();while(queue.length)queue.shift()();
  assert.equal(issueText.textContent,'Trang nhất · 3/3','reverse navigation returns to the last leaf of the previous section');
  ctx.window.dalgomPaper.close();
  assert(!body.classList.contains('paper-reader-mobile'));
  console.log('Mobile leaf pagination, launcher, desktop animation, gestures, fallback, unread, and supplements passed.');
})().catch(err=>{console.error(err);process.exitCode=1;});
