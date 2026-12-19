const vm=require('node:vm'), fs=require('node:fs'), assert=require('node:assert/strict');
const web=require('node:path').join(__dirname,'../web');
const text=name=>fs.readFileSync(require('node:path').join(web,name),'utf8');
async function check() {
  const handlers={}, visible=[], followed=[];
  const ctx={URL,Response,self:{
    location:{origin:'https://example.com'},
    addEventListener:(k,v)=>{handlers[k]=v},
    registration:{showNotification:async (title,opts)=>{visible.push({title,opts})}},
    clients:{matchAll:async()=>[],openWindow:async u=>{followed.push(u)}},
  }};
  vm.runInNewContext(text('sw.js'),ctx);
  const eventFor=(shape)=>({...shape,waitUntil(p){this.task=p}});
  const p=eventFor({data:{json:()=>({url:'/?paper=revenue#bao',title:'private data',body:'private',tag:'gau-sales-2026-12-19'})}});
  handlers.push(p);await p.task;
  assert.equal(visible[0].title,'Báo cáo mới đã lên');
  assert.notEqual(visible[0].opts.body,'private');
  let wasClosed=false;
  let c=eventFor({notification:{close(){wasClosed=true},data:visible[0].opts.data}});
  handlers.notificationclick(c);await c.task;
  assert.equal(followed[0],'https://example.com/?paper=revenue#bao');assert.equal(wasClosed,true);
  c=eventFor({notification:{close(){},data:{url:'https://external.invalid/'}}});
  handlers.notificationclick(c);await c.task;
  assert.equal(followed[1],'https://example.com/#bao');

  const btn={hidden:true,setAttribute(){},addEventListener(_,fn){this.click=fn;}}, note={};
  const calls=[], local=new Map();
  const sub={toJSON:()=>({endpoint:'fake'}),unsubscribe:async()=>true,endpoint:'fake'};
  const key='AQ';
  const frontend={
    navigator:{standalone:true,userAgent:'iPhone',serviceWorker:{ready:Promise.resolve({
      pushManager:{getSubscription:async()=>null, subscribe:async()=>sub}
    })}},
    window:{PushManager:true,Notification:true},Notification:{permission:'default',requestPermission(){calls.push('permission');return Promise.resolve('granted')}},
    document:{getElementById:id=>id==='paper-push'?btn:note},
    localStorage:{getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v)},
    Uint8Array,atob,
    fetch:async (url, opts)=>{calls.push(opts.method||'config');return {ok:true,json:async()=>({enabled:true,public_key:key,csrf:'x'})}}
  };
  vm.runInNewContext(text('paper-push.js'),frontend);
  await new Promise(r=>setImmediate(r));
  assert.equal(btn.hidden,false);assert.match(btn.textContent,/Bật/);
  const flow=btn.click();assert.equal(calls.at(-1),'permission');
  await flow;assert.equal(calls.at(-1),'POST');assert.match(btn.textContent,/Tắt/);
  await btn.click();assert.equal(calls.at(-1),'DELETE');assert.match(btn.textContent,/Bật/);
}
check().then(()=>console.log('Push service-worker payload, links, mobile permission and unsubscribe passed.')).catch(e=>{console.error(e);process.exit(1);});
