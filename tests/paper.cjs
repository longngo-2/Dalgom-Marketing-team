const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
class Node {
  constructor(){this.hidden=true;this.children=[];this.classList={add(){},remove(){},toggle(){}};}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;}
  addEventListener(){}
  setAttribute(){}
  set textContent(text){this.text=text;}
  get textContent(){return [this.text,...this.children.map(x=>x?.textContent??x)].filter(Boolean).join(' ');}
}
const ids = new Map(), get = id => { if(!ids.has(id)) ids.set(id,new Node()); return ids.get(id); };
get('paper-count').parentElement=new Node();
const storage = new Map();
let issue='2026-12-18', tick;
const report = date => ({date,items:[{title:'Tin Việt Nam',market:'VN'},{title:'Tin quốc tế',market:'INT'}]});
const ctx = {window:{},document:{querySelector:()=>get('paper'),getElementById:get,createElement:()=>new Node(),addEventListener(){}},
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  Option:class {constructor(label,value){Object.assign(this,{label,value});}},
  location:{hash:'#bao'}, setInterval:fn=>{tick=fn;}, URL,
  fetch:async url=>({ok:true,json:async()=>url.includes('paper-sales')?{snapshot:'2026-12-17',daily:{start:'2026-12-17',end:'2026-12-17',missing:[],net:20000,orders:1,average:20000,items:[]}}:{report:report(issue),history:[report('2026-12-17')],stale:false}})
};
const turn=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
  vm.runInNewContext(fs.readFileSync('web/paper.js','utf8'),ctx);
  ctx.window.dalgomPaper.open();await turn();
  assert.equal(get('paper-count').textContent,'Trang nhất');
  assert.match(get('paper-page').textContent,/Báo Gấu Insight/);
  get('paper-next').onclick();
  assert.equal(get('paper-count').textContent,'1 / 10');
  assert.match(get('paper-page').textContent,/Tin Việt Nam/);
  for(let i=0;i<4;i++) get('paper-next').onclick();
  assert.match(get('paper-page').textContent,/Tin quốc tế/);
  for(let i=0;i<4;i++) get('paper-next').onclick();
  await turn();
  assert.match(get('paper-page').textContent,/FABi đã xác minh tới/);
  get('paper-next').onclick();
  assert.equal(get('paper-count').textContent,'10 / 10');
  assert.equal(get('paper-next').disabled,true);
  get('paper-edition').value='2026-12-17';get('paper-edition').onchange();
  issue='2026-12-19';tick();await turn();
  assert.equal(get('paper-unread').hidden,false);
  get('paper-edition').value='2026-12-18';get('paper-edition').onchange();
  assert.equal(get('paper-unread').hidden,false,'reading old issue must not clear new one');
  get('paper-latest').onclick();
  assert.equal(get('paper-unread').hidden,true);
  assert.match(get('paper-page').textContent,/2026-12-19/);
  console.log('10 pages, both markets, private report, and old/new issue badge passed.');
})().catch(err=>{console.error(err);process.exitCode=1;});
